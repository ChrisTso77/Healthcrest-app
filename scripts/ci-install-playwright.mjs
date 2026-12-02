#!/usr/bin/env node
/**
 * Bounded infrastructure-only wrapper for Playwright CI installation.
 *
 * Separates privileged OS dependency installation (`--mode=deps` ->
 * `npx playwright install-deps`) from unprivileged browser binary downloads
 * (`--mode=browsers` -> `npx playwright install`) so:
 * - Browser binaries can be safely cached in `~/.cache/ms-playwright` keyed to `package-lock.json`.
 * - A timed-out `deps` step NEVER retries against a still-running root-owned `sudo apt-get`
 *   process holding `/var/lib/dpkg/lock-frontend`, and NEVER deletes lock files or kills
 *   unrelated processes.
 * - Transient unprivileged browser CDN hangs cleanly terminate and retry within bounded budgets.
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ALLOWED_BROWSERS = new Set(['chromium', 'firefox', 'webkit']);
export const ALLOWED_MODES = new Set(['deps', 'browsers']);
export const FORCE_KILL_GRACE_MS = 5_000;

export const MODE_DEFAULTS = Object.freeze({
  deps: Object.freeze({
    maxAttempts: 2,
    attemptTimeoutMs: 420_000,
    backoffMs: 15_000,
    retryOnTimeout: false,
  }),
  browsers: Object.freeze({
    maxAttempts: 3,
    attemptTimeoutMs: 120_000,
    backoffMs: 15_000,
    retryOnTimeout: true,
  }),
});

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

export function parseInstallArgs(argv) {
  let mode = null;
  const browserArgs = [];
  for (const arg of argv) {
    if (arg.startsWith('--mode=')) {
      if (mode !== null) {
        throw new Error('Duplicate --mode option is not allowed.');
      }
      const candidate = arg.slice('--mode='.length);
      if (!ALLOWED_MODES.has(candidate)) {
        throw new Error(`Unsupported install mode: "${candidate}". Expected "deps" or "browsers".`);
      }
      mode = candidate;
    } else if (arg.startsWith('--')) {
      throw new Error(`Unsupported option: "${arg}".`);
    } else {
      browserArgs.push(arg);
    }
  }
  if (!mode) {
    throw new Error('Explicit --mode=deps or --mode=browsers is required.');
  }
  return { mode, browsers: parseBrowsers(browserArgs) };
}

export function buildPlaywrightArgs(mode, browsers) {
  if (!ALLOWED_MODES.has(mode)) {
    throw new Error(`Unsupported install mode: "${mode}".`);
  }
  const validatedBrowsers = parseBrowsers(browsers);
  return mode === 'deps'
    ? ['playwright', 'install-deps', ...validatedBrowsers]
    : ['playwright', 'install', ...validatedBrowsers];
}

export function computeWorstCaseBudgetMs(mode) {
  const defaults = MODE_DEFAULTS[mode];
  if (!defaults) {
    throw new Error(`Unsupported install mode: "${mode}".`);
  }
  let totalBackoffMs = 0;
  for (let attempt = 1; attempt < defaults.maxAttempts; attempt += 1) {
    totalBackoffMs += defaults.backoffMs * attempt;
  }
  return (
    defaults.maxAttempts * (defaults.attemptTimeoutMs + FORCE_KILL_GRACE_MS) + totalBackoffMs
  );
}

export async function installPlaywrightWithRetry({
  mode,
  browsers,
  maxAttempts,
  attemptTimeoutMs,
  backoffMs,
  retryOnTimeout,
  runAttempt = defaultRunAttempt,
  sleep = defaultSleep,
  log = console.error,
}) {
  if (!ALLOWED_MODES.has(mode)) {
    throw new Error(`Unsupported install mode: "${mode}". Expected "deps" or "browsers".`);
  }
  const defaults = MODE_DEFAULTS[mode];
  const resolvedMaxAttempts = maxAttempts ?? defaults.maxAttempts;
  const resolvedTimeoutMs = attemptTimeoutMs ?? defaults.attemptTimeoutMs;
  const resolvedBackoffMs = backoffMs ?? defaults.backoffMs;
  const resolvedRetryOnTimeout = retryOnTimeout ?? defaults.retryOnTimeout;

  if (!Number.isInteger(resolvedMaxAttempts) || resolvedMaxAttempts < 1 || resolvedMaxAttempts > 5) {
    throw new Error(
      `maxAttempts must be an integer between 1 and 5 (received ${resolvedMaxAttempts}).`,
    );
  }
  if (!Number.isFinite(resolvedTimeoutMs) || resolvedTimeoutMs < 10) {
    throw new Error(`attemptTimeoutMs must be a positive number (received ${resolvedTimeoutMs}).`);
  }
  const validatedBrowsers = parseBrowsers(browsers);

  let lastResult = { status: 1, signal: null, error: null, timedOut: false };
  for (let attempt = 1; attempt <= resolvedMaxAttempts; attempt += 1) {
    log(
      `[ci-install-playwright:${mode}] Attempt ${attempt}/${resolvedMaxAttempts}: ${validatedBrowsers.join(', ')} (timeout ${Math.round(resolvedTimeoutMs / 1000)}s)`,
    );
    const result = await runAttempt(mode, validatedBrowsers, resolvedTimeoutMs, attempt);
    lastResult = result;
    if (result.status === 0 && !result.error && !result.timedOut) {
      return { ok: true, mode, attempts: attempt };
    }
    const reason = result.error
      ? result.error.message
      : result.signal
        ? `terminated by ${result.signal}`
        : `exited with code ${result.status}`;
    log(`[ci-install-playwright:${mode}] Attempt ${attempt}/${resolvedMaxAttempts} failed (${reason}).`);

    if (result.timedOut && !resolvedRetryOnTimeout) {
      log(
        `[ci-install-playwright:${mode}] Aborting retries after timeout to avoid colliding with a running OS package-manager process.`,
      );
      return {
        ok: false,
        mode,
        attempts: attempt,
        timedOut: true,
        status: typeof result.status === 'number' && result.status > 0 ? result.status : 124,
      };
    }

    if (attempt < resolvedMaxAttempts) {
      const waitMs = resolvedBackoffMs * attempt;
      log(
        `[ci-install-playwright:${mode}] Retrying after ${Math.round(waitMs / 1000)}s backoff...`,
      );
      await sleep(waitMs);
    }
  }

  return {
    ok: false,
    mode,
    attempts: resolvedMaxAttempts,
    timedOut: Boolean(lastResult.timedOut),
    status: typeof lastResult.status === 'number' && lastResult.status > 0 ? lastResult.status : 1,
  };
}

function terminateUnprivilegedProcessTree(child, signal) {
  if (!child.pid) return;
  try {
    if (process.platform !== 'win32') {
      process.kill(-child.pid, signal);
    } else {
      child.kill(signal);
    }
  } catch {
    try {
      child.kill(signal);
    } catch {
      // Process already exited or elevated child cannot be signalled unprivileged.
    }
  }
}

function defaultRunAttempt(mode, browsers, timeoutMs) {
  const args = buildPlaywrightArgs(mode, browsers);
  return new Promise((resolve) => {
    const child = spawn('npx', args, {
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
      terminateUnprivilegedProcessTree(child, 'SIGTERM');
      forceKillTimer = setTimeout(() => {
        terminateUnprivilegedProcessTree(child, 'SIGKILL');
        // Guarantee settlement even if a privileged child holds stdio descriptors open.
        finish({
          status: 124,
          signal: 'SIGKILL',
          timedOut: true,
          error: new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s`),
        });
      }, FORCE_KILL_GRACE_MS);
    }, timeoutMs);

    child.on('error', (error) => {
      finish({ status: 1, signal: null, timedOut: false, error });
    });

    child.on('close', (code, signal) => {
      finish({
        status: timedOut ? 124 : (code ?? 1),
        signal: signal ?? null,
        timedOut,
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
  try {
    const { mode, browsers } = parseInstallArgs(process.argv.slice(2));
    installPlaywrightWithRetry({ mode, browsers })
      .then((outcome) => {
        if (!outcome.ok) {
          process.exit(outcome.status);
        }
      })
      .catch((err) => {
        console.error(`[ci-install-playwright] Fatal error: ${err.message}`);
        process.exit(2);
      });
  } catch (err) {
    console.error(`[ci-install-playwright] Fatal configuration error: ${err.message}`);
    process.exit(2);
  }
}
