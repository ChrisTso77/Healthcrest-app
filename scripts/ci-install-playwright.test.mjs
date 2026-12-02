import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_ATTEMPT_TIMEOUT_MS,
  DEFAULT_BACKOFF_MS,
  DEFAULT_MAX_ATTEMPTS,
  installPlaywrightWithRetry,
  parseBrowsers,
} from './ci-install-playwright.mjs';

test('default retry and backoff budget stays strictly inside the 8-minute CI step timeout', () => {
  let totalBackoffMs = 0;
  for (let attempt = 1; attempt < DEFAULT_MAX_ATTEMPTS; attempt += 1) {
    totalBackoffMs += DEFAULT_BACKOFF_MS * attempt;
  }
  const worstCaseMs = DEFAULT_MAX_ATTEMPTS * DEFAULT_ATTEMPT_TIMEOUT_MS + totalBackoffMs;
  assert.ok(
    worstCaseMs <= 8 * 60 * 1000,
    `Expected worst-case budget (${worstCaseMs}ms) <= 480000ms (8 minutes)`,
  );
});

test('parseBrowsers accepts valid browser targets and rejects empty or unknown targets', () => {
  assert.deepEqual(parseBrowsers(['chromium']), ['chromium']);
  assert.deepEqual(parseBrowsers(['firefox', 'webkit']), ['firefox', 'webkit']);
  assert.throws(() => parseBrowsers([]), /At least one browser target/);
  assert.throws(() => parseBrowsers(['chromium; rm -rf /']), /Unsupported Playwright browser target/);
  assert.throws(() => parseBrowsers(['safari']), /Unsupported Playwright browser target/);
});

test('installPlaywrightWithRetry succeeds immediately on first attempt without sleeping', async () => {
  let sleeps = 0;
  let calls = 0;
  const result = await installPlaywrightWithRetry({
    browsers: ['chromium'],
    runAttempt: async () => {
      calls += 1;
      return { status: 0, signal: null, error: null };
    },
    sleep: async () => {
      sleeps += 1;
    },
    log: () => {},
  });
  assert.deepEqual(result, { ok: true, attempts: 1 });
  assert.equal(calls, 1);
  assert.equal(sleeps, 0);
});

test('installPlaywrightWithRetry recovers from transient mirror timeout within bounded retries', async () => {
  const backoffWaits = [];
  let calls = 0;
  const result = await installPlaywrightWithRetry({
    browsers: ['firefox', 'webkit'],
    maxAttempts: 3,
    backoffMs: 100,
    runAttempt: async () => {
      calls += 1;
      if (calls < 3) {
        return { status: 1, signal: 'SIGTERM', error: new Error('ETIMEDOUT') };
      }
      return { status: 0, signal: null, error: null };
    },
    sleep: async (ms) => {
      backoffWaits.push(ms);
    },
    log: () => {},
  });
  assert.deepEqual(result, { ok: true, attempts: 3 });
  assert.deepEqual(backoffWaits, [100, 200]);
});

test('installPlaywrightWithRetry stops at maxAttempts and preserves non-zero failure status', async () => {
  let calls = 0;
  const result = await installPlaywrightWithRetry({
    browsers: ['chromium'],
    maxAttempts: 2,
    backoffMs: 50,
    runAttempt: async () => {
      calls += 1;
      return { status: 100, signal: null, error: null };
    },
    sleep: async () => {},
    log: () => {},
  });
  assert.deepEqual(result, { ok: false, attempts: 2, status: 100 });
  assert.equal(calls, 2);
});

test('installPlaywrightWithRetry rejects unbounded maxAttempts (>5)', async () => {
  await assert.rejects(
    () =>
      installPlaywrightWithRetry({
        browsers: ['chromium'],
        maxAttempts: 10,
        runAttempt: async () => ({ status: 0, signal: null, error: null }),
        sleep: async () => {},
        log: () => {},
      }),
    /maxAttempts must be an integer between 1 and 5/,
  );
});
