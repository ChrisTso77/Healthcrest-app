import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MODE_DEFAULTS,
  buildPlaywrightArgs,
  computeWorstCaseBudgetMs,
  installPlaywrightWithRetry,
  parseBrowsers,
  parseInstallArgs,
} from './ci-install-playwright.mjs';

test('worst-case retry, timeout, grace, and backoff budgets stay strictly inside CI step caps', () => {
  const stepCapsMs = {
    deps: 15 * 60 * 1000,
    browsers: 8 * 60 * 1000,
  };
  for (const mode of ['deps', 'browsers']) {
    const worstCaseMs = computeWorstCaseBudgetMs(mode);
    assert.ok(
      worstCaseMs <= stepCapsMs[mode],
      `Expected ${mode} worst-case budget (${worstCaseMs}ms) <= ${stepCapsMs[mode]}ms`,
    );
  }
  assert.equal(MODE_DEFAULTS.deps.retryOnTimeout, false);
  assert.equal(MODE_DEFAULTS.browsers.retryOnTimeout, true);
});

test('parseInstallArgs and parseBrowsers validate modes, options, and browser targets strictly', () => {
  assert.deepEqual(parseInstallArgs(['--mode=deps', 'chromium']), {
    mode: 'deps',
    browsers: ['chromium'],
  });
  assert.deepEqual(parseInstallArgs(['--mode=browsers', 'firefox', 'webkit']), {
    mode: 'browsers',
    browsers: ['firefox', 'webkit'],
  });
  assert.throws(() => parseInstallArgs(['chromium']), /Explicit --mode=deps or --mode=browsers/);
  assert.throws(() => parseInstallArgs(['--mode=all', 'chromium']), /Unsupported install mode/);
  assert.throws(
    () => parseInstallArgs(['--mode=deps', '--mode=browsers', 'chromium']),
    /Duplicate --mode/,
  );
  assert.throws(() => parseInstallArgs(['--mode=deps', '--unknown', 'chromium']), /Unsupported option/);
  assert.throws(() => parseBrowsers([]), /At least one browser target/);
  assert.throws(() => parseBrowsers(['chromium; rm -rf /']), /Unsupported Playwright browser target/);
  assert.throws(() => parseBrowsers(['safari']), /Unsupported Playwright browser target/);
});

test('buildPlaywrightArgs strictly separates install-deps from unprivileged install (never --with-deps)', () => {
  const depsArgs = buildPlaywrightArgs('deps', ['firefox', 'webkit']);
  assert.deepEqual(depsArgs, ['playwright', 'install-deps', 'firefox', 'webkit']);
  assert.ok(!depsArgs.includes('--with-deps'));

  const browserArgs = buildPlaywrightArgs('browsers', ['chromium']);
  assert.deepEqual(browserArgs, ['playwright', 'install', 'chromium']);
  assert.ok(!browserArgs.includes('--with-deps'));
});

test('deps mode aborts immediately on timeout without retrying against a running root apt-get process', async () => {
  let calls = 0;
  let sleeps = 0;
  const result = await installPlaywrightWithRetry({
    mode: 'deps',
    browsers: ['firefox', 'webkit'],
    runAttempt: async () => {
      calls += 1;
      return {
        status: 124,
        signal: 'SIGKILL',
        timedOut: true,
        error: new Error('Timed out after 210s'),
      };
    },
    sleep: async () => {
      sleeps += 1;
    },
    log: () => {},
  });
  assert.deepEqual(result, { ok: false, mode: 'deps', attempts: 1, timedOut: true, status: 124 });
  assert.equal(calls, 1);
  assert.equal(sleeps, 0);
});

test('deps mode retries once on clean non-timeout mirror error when apt-get exited cleanly', async () => {
  const waits = [];
  let calls = 0;
  const result = await installPlaywrightWithRetry({
    mode: 'deps',
    browsers: ['chromium'],
    backoffMs: 50,
    runAttempt: async () => {
      calls += 1;
      if (calls === 1) {
        return { status: 100, signal: null, timedOut: false, error: null };
      }
      return { status: 0, signal: null, timedOut: false, error: null };
    },
    sleep: async (ms) => {
      waits.push(ms);
    },
    log: () => {},
  });
  assert.deepEqual(result, { ok: true, mode: 'deps', attempts: 2 });
  assert.deepEqual(waits, [50]);
});

test('browsers mode succeeds on first attempt without sleeping', async () => {
  let sleeps = 0;
  let calls = 0;
  const result = await installPlaywrightWithRetry({
    mode: 'browsers',
    browsers: ['chromium'],
    runAttempt: async () => {
      calls += 1;
      return { status: 0, signal: null, timedOut: false, error: null };
    },
    sleep: async () => {
      sleeps += 1;
    },
    log: () => {},
  });
  assert.deepEqual(result, { ok: true, mode: 'browsers', attempts: 1 });
  assert.equal(calls, 1);
  assert.equal(sleeps, 0);
});

test('browsers mode retries bounded unprivileged CDN timeouts and recovers', async () => {
  const waits = [];
  let calls = 0;
  const result = await installPlaywrightWithRetry({
    mode: 'browsers',
    browsers: ['firefox', 'webkit'],
    maxAttempts: 3,
    backoffMs: 100,
    runAttempt: async () => {
      calls += 1;
      if (calls < 3) {
        return { status: 124, signal: 'SIGTERM', timedOut: true, error: new Error('Timed out') };
      }
      return { status: 0, signal: null, timedOut: false, error: null };
    },
    sleep: async (ms) => {
      waits.push(ms);
    },
    log: () => {},
  });
  assert.deepEqual(result, { ok: true, mode: 'browsers', attempts: 3 });
  assert.deepEqual(waits, [100, 200]);
});

test('stops at maxAttempts and preserves exact non-zero failure status', async () => {
  let calls = 0;
  const result = await installPlaywrightWithRetry({
    mode: 'browsers',
    browsers: ['chromium'],
    maxAttempts: 2,
    backoffMs: 25,
    runAttempt: async () => {
      calls += 1;
      return { status: 42, signal: null, timedOut: false, error: null };
    },
    sleep: async () => {},
    log: () => {},
  });
  assert.deepEqual(result, { ok: false, mode: 'browsers', attempts: 2, timedOut: false, status: 42 });
  assert.equal(calls, 2);
});

test('rejects unbounded maxAttempts (>5) and invalid mode', async () => {
  await assert.rejects(
    () =>
      installPlaywrightWithRetry({
        mode: 'browsers',
        browsers: ['chromium'],
        maxAttempts: 10,
        runAttempt: async () => ({ status: 0, signal: null, timedOut: false, error: null }),
        sleep: async () => {},
        log: () => {},
      }),
    /maxAttempts must be an integer between 1 and 5/,
  );
  await assert.rejects(
    () =>
      installPlaywrightWithRetry({
        mode: 'invalid',
        browsers: ['chromium'],
        runAttempt: async () => ({ status: 0, signal: null, timedOut: false, error: null }),
        sleep: async () => {},
        log: () => {},
      }),
    /Unsupported install mode/,
  );
});
