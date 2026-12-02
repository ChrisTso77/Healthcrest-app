#!/usr/bin/env node
/**
 * Bounded infrastructure-only retry wrapper for `npx playwright install --with-deps`.
 * Guards CI against transient Ubuntu apt mirror / Playwright CDN hangs without
 * ever retrying application build or test failures.
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ALLOWED_BROWSERS = new Set(['chromium', 'firefox', 'webkit']);
export const DEFAULT_MAX_ATTEMPTS = 3;
export const DEFAULT_ATTEMPT_TIMEOUT_MS = 140_000;
export const DEFAULT_BACKOFF_MS = 15_000;
const FORCE_KILL_GRACE_MS = 5_000;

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

function terminateProcessTree(child, signal) {
  if (!child.pid) return;
  try {
    if (process.platform !== 'win32') {
      // Kill the entire detached process group so child apt-get/dpkg processes do not orphan locks.
      process.kill(-child.pid, signal);
    } else {
      child.kill(signal);
    }
  } catch {
    try {
      child.kill(signal);
    } catch {
      // Process already exited.
    }
  }
}

function defaultRunAttempt(browsers, timeoutMs) {
  return new Promise((resolve) => {
    const child = spawn('npx', ['playwright', 'install', '--with-deps', ...browsers], {
      stdio: 'inherit',
      detached: process.platform !== 'win32',
    });

    let settled = false;
    let timedOut = false;
    let forceKillTimer = null;

    const finish = (outcome) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutTimer);
      if (forceKillTimer) clearTimeout(forceKillTimer);
      resolve(outcome);
    };

    const timeoutTimer = setTimeout(() => {
      timedOut = true;
      terminateProcessTree(child, 'SIGTERM');
      forceKillTimer = setTimeout(() => {
        terminateProcessTree(child, 'SIGKILL');
      }, FORCE_KILL_GRACE_MS);
    }, timeoutMs);

    child.on('error', (error) => {
      finish({ status: 1, signal: null, error });
    });

    child.on('close', (code, signal) => {
      finish({
        status: code ?? 1,
        signal: signal ?? null,
        error: timedOut ? new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s`) : null,
      });
    });
  });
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
