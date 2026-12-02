#!/usr/bin/env node
/**
 * Bounded infrastructure-only retry wrapper for `npx playwright install --with-deps`.
 * Guards CI against transient Ubuntu apt mirror / Playwright CDN hangs without
 * ever retrying application build or test failures.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ALLOWED_BROWSERS = new Set(['chromium', 'firefox', 'webkit']);
export const DEFAULT_MAX_ATTEMPTS = 3;
export const DEFAULT_ATTEMPT_TIMEOUT_MS = 240_000;
export const DEFAULT_BACKOFF_MS = 15_000;

export function parseBrowsers(argv) {
  const browsers = argv.filter((arg) => !arg.startsWith('--'));
  if (browsers.length === 0) {
    throw new Error('At least one browser target (chromium, firefox, webkit) is required.');
  }
  for (const browser of browsers) {
    if (!ALLOWED_BROWSERS.has(browser)) {
      throw new Error(`Unsupported Playwright browser target: "${browser}".`);
    }
  }
  return browsers;
}

export async function installPlaywrightWithRetry({
  browsers,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  attemptTimeoutMs = DEFAULT_ATTEMPT_TIMEOUT_MS,
  backoffMs = DEFAULT_BACKOFF_MS,
  runAttempt = defaultRunAttempt,
  sleep = defaultSleep,
  log = console.error,
}) {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5) {
    throw new Error(`maxAttempts must be an integer between 1 and 5 (received ${maxAttempts}).`);
  }
  const validatedBrowsers = parseBrowsers(browsers);

  let lastResult = { status: 1, signal: null, error: null };
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    log(
      `[ci-install-playwright] Attempt ${attempt}/${maxAttempts}: installing ${validatedBrowsers.join(', ')} (timeout ${Math.round(attemptTimeoutMs / 1000)}s)`,
    );
    const result = await runAttempt(validatedBrowsers, attemptTimeoutMs, attempt);
    lastResult = result;
    if (result.status === 0 && !result.error) {
      return { ok: true, attempts: attempt };
    }
    const reason = result.error
      ? result.error.message
      : result.signal
        ? `terminated by ${result.signal}`
        : `exited with code ${result.status}`;
    log(`[ci-install-playwright] Attempt ${attempt}/${maxAttempts} failed (${reason}).`);
    if (attempt < maxAttempts) {
      const waitMs = backoffMs * attempt;
      log(`[ci-install-playwright] Retrying infrastructure install after ${Math.round(waitMs / 1000)}s...`);
      await sleep(waitMs);
    }
  }

  return {
    ok: false,
    attempts: maxAttempts,
    status: typeof lastResult.status === 'number' && lastResult.status > 0 ? lastResult.status : 1,
  };
}

function defaultRunAttempt(browsers, timeoutMs) {
  const res = spawnSync('npx', ['playwright', 'install', '--with-deps', ...browsers], {
    stdio: 'inherit',
    timeout: timeoutMs,
    killSignal: 'SIGTERM',
  });
  return { status: res.status ?? 1, signal: res.signal ?? null, error: res.error ?? null };
}

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  installPlaywrightWithRetry({ browsers: process.argv.slice(2) })
    .then((outcome) => {
      if (!outcome.ok) {
        process.exit(outcome.status);
      }
    })
    .catch((err) => {
      console.error(`[ci-install-playwright] Fatal configuration error: ${err.message}`);
      process.exit(2);
    });
}
