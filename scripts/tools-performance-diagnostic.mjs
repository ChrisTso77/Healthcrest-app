/**
 * HC-905 diagnostic-only mobile Lighthouse baseline for /learn/tools.
 *
 * Uses the exact same Lighthouse 13.6.0 mobile configuration and budget evaluator as
 * `scripts/mobile-performance.mjs`, without creating a mandatory release gate yet.
 * Records LCP, TBT, CLS, accessibility, JS bootup, main-thread breakdown, long tasks,
 * and route-specific client bundle size into `artifacts/mobile-performance/tools-diagnostic.json`.
 */
import { spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '@playwright/test';
import { assessPerformanceReport, PERFORMANCE_BUDGET } from './performance-budget.mjs';
import { lighthouseProfileArgs } from './performance-profiles.mjs';

const outputDir = 'artifacts/mobile-performance';
const port = 3002;
const url = `http://127.0.0.1:${port}/learn/tools`;

function measureRouteBundleBytes() {
  const manifestPath = path.join('.next', 'server', 'app', 'learn', 'tools', 'page_client-reference-manifest.js');
  if (!existsSync(manifestPath)) {
    return { manifestFound: false, chunkCount: 0, totalBytes: 0, chunks: [] };
  }
  return readFile(manifestPath, 'utf8').then((raw) => {
    const chunkPaths = [...new Set([...raw.matchAll(/static\/chunks\/[^"\\]+\.js/g)].map((m) => m[0]))].sort();
    const chunks = chunkPaths.map((rel) => {
      const abs = path.join('.next', rel);
      const bytes = existsSync(abs) ? statSync(abs).size : 0;
      return { path: rel, bytes };
    });
    return {
      manifestFound: true,
      chunkCount: chunks.length,
      totalBytes: chunks.reduce((sum, item) => sum + item.bytes, 0),
      chunks,
    };
  });
}

function runAudit(targetUrl, outBase) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'npx',
      [
        '--yes',
        'lighthouse@13.6.0',
        targetUrl,
        '--output=json',
        `--output-path=${outBase}`,
        '--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage',
        ...lighthouseProfileArgs('mobile'),
        '--no-enable-error-reporting',
      ],
      {
        stdio: 'inherit',
        env: { ...process.env, CHROME_PATH: process.env.HEALTHCREST_CHROMIUM_PATH || chromium.executablePath() },
      },
    );
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error('Diagnostic Lighthouse audit timed out for /learn/tools'));
    }, 180_000);
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`Diagnostic Lighthouse exited with code ${code}`));
    });
  });
}

await mkdir(outputDir, { recursive: true });
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
  stdio: 'inherit',
  env: process.env,
});

try {
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(1000) })).ok) {
        ready = true;
        break;
      }
    } catch {
      // Wait for production server startup.
    }
    await delay(250);
  }
  if (!ready) throw new Error('Diagnostic server did not become ready for /learn/tools');

  const outFile = `${outputDir}/learn-tools-mobile.report.json`;
  await runAudit(url, outFile);
  const report = JSON.parse(await readFile(outFile, 'utf8'));
  const assessment = assessPerformanceReport(report, { formFactor: 'mobile', url });
  const routeBundle = await measureRouteBundleBytes();

  const summary = {
    diagnosticOnly: true,
    page: 'learn-tools-mobile',
    path: '/learn/tools',
    lighthouseVersion: report?.lighthouseVersion,
    formFactor: report?.configSettings?.formFactor,
    scores: Object.fromEntries(
      Object.entries(assessment.metrics.scores).map(([key, value]) => [key, Math.round(value * 100)]),
    ),
    lcpMs: assessment.metrics.lcpMs,
    cls: assessment.metrics.cls,
    totalBlockingMs: assessment.metrics.totalBlockingMs,
    analyticsRequests: assessment.analyticsRequests,
    wouldPassExistingBudget: assessment.passed,
    budgetReference: PERFORMANCE_BUDGET,
    budgetFailures: assessment.failures,
    mainthreadBreakdown: (report?.audits?.['mainthread-work-breakdown']?.details?.items ?? [])
      .slice(0, 6)
      .map((item) => ({ group: item.groupLabel, durationMs: Math.round(item.duration) })),
    bootupTime: (report?.audits?.['bootup-time']?.details?.items ?? [])
      .slice(0, 6)
      .map((item) => ({
        script: String(item.url || '').split('/').pop(),
        totalMs: Math.round(item.total),
        scriptingMs: Math.round(item.scripting),
      })),
    longTasks: (report?.audits?.['long-tasks']?.details?.items ?? []).map((item) => ({
      script: String(item.url || '').split('/').pop(),
      durationMs: Math.round(item.duration),
    })),
    routeBundle,
  };

  await writeFile(`${outputDir}/tools-diagnostic.json`, JSON.stringify(summary, null, 2));
  console.log('LIGHTHOUSE_DIAGNOSTIC_TOOLS ' + JSON.stringify(summary));
} finally {
  server.kill('SIGTERM');
}
