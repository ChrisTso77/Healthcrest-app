import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, verify } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  CHECK_RUN_NAME,
  MAX_JWT_LIFETIME_SECONDS,
  PROTECTED_BODY_SCAN_BASELINE_HASHES,
  REQUIRED_ATTESTATION_FIELDS,
  buildCheckRunPayload,
  createAppJwt,
  exchangeInstallationToken,
  loadVerifierCredentials,
  parseCliArgs,
  publishCheckRun,
  redactSensitiveText,
  validateAttestation,
} from './publish-verifier-check.mjs';

const SCRIPT_PATH = fileURLToPath(new URL('./publish-verifier-check.mjs', import.meta.url));
const REPO_ROOT = path.resolve(path.dirname(SCRIPT_PATH), '..');

const HEAD_SHA = 'a'.repeat(40);
const STALE_SHA = 'b'.repeat(40);
const BASE_SHA = 'c'.repeat(40);
const EVIDENCE_SHA = 'd'.repeat(64);

const { privateKey: EPHEMERAL_PRIVATE_KEY_PEM, publicKey: EPHEMERAL_PUBLIC_KEY_PEM } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const { publicKey: OTHER_PUBLIC_KEY_PEM } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

function makeValidAttestation(overrides = {}) {
  return {
    prNumber: 161,
    headSha: HEAD_SHA,
    baseSha: BASE_SHA,
    changedFiles: ['scripts/publish-verifier-check.mjs', 'docs/launch/INDEPENDENT-VERIFIER-APP-RUNBOOK.md'],
    checksExecuted: [
      { command: 'npm run lint', exitCode: 0, summary: 'ESLint passed with 0 errors' },
      { command: './node_modules/.bin/tsc --noEmit --incremental false', exitCode: 0, summary: 'TypeScript check passed' },
    ],
    securityFindings: [],
    protectedIntegrity: { ...PROTECTED_BODY_SCAN_BASELINE_HASHES },
    evidenceDigest: EVIDENCE_SHA,
    outcome: 'PASS',
    verifierIdentity: 'healthcrest-verifier-runtime-v1',
    verifiedAt: '2026-12-01T16:15:00Z',
    ...overrides,
  };
}

test('valid PASS attestation builds exact Independent Verifier Gate Check Run payload bound to headSha', () => {
  const attestation = makeValidAttestation();
  const payload = buildCheckRunPayload(attestation, { expectedHeadSha: HEAD_SHA });

  assert.equal(payload.name, 'Independent Verifier Gate');
  assert.equal(payload.name, CHECK_RUN_NAME);
  assert.equal(payload.head_sha, HEAD_SHA);
  assert.equal(payload.status, 'completed');
  assert.equal(payload.conclusion, 'success');
  assert.equal(payload.completed_at, attestation.verifiedAt);
  assert.equal(payload.external_id, `pr-161-${HEAD_SHA.slice(0, 12)}`);
  assert.match(payload.output.title, /Independent Verifier Gate: PASS \(PR #161\)/);
  assert.match(payload.output.summary, /MATCHED \(3\/3 frozen hashes\)/);
  assert.match(payload.output.summary, new RegExp(HEAD_SHA));
  assert.match(payload.output.summary, new RegExp(BASE_SHA));
  assert.match(payload.output.summary, /healthcrest-verifier-runtime-v1/);
  assert.match(payload.output.text, /scripts\/publish-verifier-check\.mjs/);
});

test('valid FAIL attestation maps to conclusion failure even when commands failed or hashes mismatched', () => {
  const failingChecksAttestation = makeValidAttestation({
    outcome: 'FAIL',
    checksExecuted: [
      { command: 'npm run test:unit', exitCode: 1, summary: '2 unit tests failed' },
    ],
    securityFindings: [
      { id: 'SEC-01', severity: 'high', status: 'open', summary: 'Synthetic blocking finding for negative test' },
    ],
  });
  const payload = buildCheckRunPayload(failingChecksAttestation);
  assert.equal(payload.name, CHECK_RUN_NAME);
  assert.equal(payload.conclusion, 'failure');
  assert.equal(payload.head_sha, HEAD_SHA);
  assert.match(payload.output.title, /Independent Verifier Gate: FAIL \(PR #161\)/);
  assert.match(payload.output.text, /\[SEC-01\] \*\*high\*\* \(open\)/);

  const hashMismatchFailAttestation = makeValidAttestation({
    outcome: 'FAIL',
    protectedIntegrity: {
      ...PROTECTED_BODY_SCAN_BASELINE_HASHES,
      'components/BodyScanExplorer.tsx': '0'.repeat(64),
    },
  });
  const mismatchPayload = buildCheckRunPayload(hashMismatchFailAttestation);
  assert.equal(mismatchPayload.conclusion, 'failure');
  assert.match(mismatchPayload.output.summary, /MISMATCH \(1 file\(s\)\)/);
});

test('rejects PASS when any executed command has non-zero exitCode', () => {
  const attestation = makeValidAttestation({
    outcome: 'PASS',
    checksExecuted: [
      { command: 'npm run lint', exitCode: 0, summary: 'OK' },
      { command: 'npm run test:unit', exitCode: 2, summary: 'Test suite failed' },
    ],
  });
  assert.throws(
    () => buildCheckRunPayload(attestation),
    /Cannot accept outcome "PASS": 1 executed check\(s\) exited with non-zero status/,
  );
});

test('rejects PASS when any protected Body Scanner SHA-256 hash mismatches', () => {
  for (const protectedPath of Object.keys(PROTECTED_BODY_SCAN_BASELINE_HASHES)) {
    const tampered = makeValidAttestation({
      outcome: 'PASS',
      protectedIntegrity: {
        ...PROTECTED_BODY_SCAN_BASELINE_HASHES,
        [protectedPath]: 'f'.repeat(64),
      },
    });
    assert.throws(
      () => buildCheckRunPayload(tampered),
      new RegExp(`Cannot accept outcome "PASS": protected Body Scanner SHA-256 integrity mismatch for ${protectedPath.replace('.', '\\.')}`),
    );
  }
});

test('rejects PASS when open critical or high security finding is present, allows resolved/low findings', () => {
  const openHigh = makeValidAttestation({
    outcome: 'PASS',
    securityFindings: [{ severity: 'high', status: 'open', summary: 'Unresolved high issue' }],
  });
  assert.throws(() => validateAttestation(openHigh), /open critical\/high security finding/);

  const resolvedHigh = makeValidAttestation({
    outcome: 'PASS',
    securityFindings: [
      { severity: 'high', status: 'resolved', summary: 'Fixed and retested' },
      { severity: 'low', status: 'open', summary: 'Minor hardening note' },
    ],
  });
  const validated = validateAttestation(resolvedHigh);
  assert.equal(validated.outcome, 'PASS');
  assert.equal(validated.openBlockingFindingsCount, 0);
});

test('rejects stale or mismatched expectedHeadSha so a new push/rebase cannot inherit an older attestation', () => {
  const attestation = makeValidAttestation({ headSha: STALE_SHA });
  assert.throws(
    () => buildCheckRunPayload(attestation, { expectedHeadSha: HEAD_SHA }),
    /Stale or mismatched commit/,
  );
  assert.throws(
    () => buildCheckRunPayload(attestation, { expectedHeadSha: 'not-a-sha' }),
    /expectedHeadSha/,
  );
});

test('rejects missing required fields across all 11 mandatory fields', () => {
  assert.equal(REQUIRED_ATTESTATION_FIELDS.length, 11);
  for (const field of REQUIRED_ATTESTATION_FIELDS) {
    const partial = makeValidAttestation();
    delete partial[field];
    assert.throws(() => validateAttestation(partial), new RegExp(`missing required field "${field}"`));
  }
});

test('rejects invalid values for prNumber, SHAs, changedFiles, checksExecuted, securityFindings, protectedIntegrity, evidenceDigest, outcome, verifierIdentity, and verifiedAt', () => {
  const invalidCases = [
    [{ prNumber: 0 }, /prNumber/],
    [{ prNumber: -5 }, /prNumber/],
    [{ prNumber: 1.5 }, /prNumber/],
    [{ prNumber: '161' }, /prNumber/],
    [{ headSha: 'ABCDEF'.repeat(6) + '1234' }, /headSha/],
    [{ headSha: 'short' }, /headSha/],
    [{ baseSha: 'g'.repeat(40) }, /baseSha/],
    [{ changedFiles: [] }, /changedFiles/],
    [{ changedFiles: ['../outside.txt'] }, /safe repository-relative path/],
    [{ changedFiles: ['/etc/passwd'] }, /safe repository-relative path/],
    [{ checksExecuted: [] }, /checksExecuted/],
    [{ checksExecuted: [{ command: '', exitCode: 0, summary: 'ok' }] }, /command/],
    [{ checksExecuted: [{ command: 'npm run lint', exitCode: '0', summary: 'ok' }] }, /exitCode/],
    [{ securityFindings: 'none' }, /securityFindings/],
    [{ securityFindings: [{ severity: 'blocker', status: 'open' }] }, /severity/],
    [{ securityFindings: [{ severity: 'low', status: 'ignored' }] }, /status/],
    [{ protectedIntegrity: { 'components/BodyScanExplorer.tsx': PROTECTED_BODY_SCAN_BASELINE_HASHES['components/BodyScanExplorer.tsx'] } }, /missing required protected file/],
    [{ protectedIntegrity: { ...PROTECTED_BODY_SCAN_BASELINE_HASHES, 'components/BodyScanExplorer.tsx': 'not-sha256' } }, /64-character lowercase SHA-256/],
    [{ evidenceDigest: 'https://public.example.test/evidence' }, /evidenceDigest/],
    [{ evidenceDigest: 'short' }, /evidenceDigest/],
    [{ outcome: 'SUCCESS' }, /outcome/],
    [{ verifierIdentity: '  ' }, /verifierIdentity/],
    [{ verifierIdentity: 'unknown' }, /verifierIdentity/],
    [{ verifiedAt: '2026-12-01T16:15:00+00:00' }, /verifiedAt/],
    [{ verifiedAt: '2026-02-30T16:15:00Z' }, /verifiedAt/],
    [{ verifiedAt: 'not-a-timestamp' }, /verifiedAt/],
  ];

  for (const [patch, expectedPattern] of invalidCases) {
    assert.throws(() => validateAttestation(makeValidAttestation(patch)), expectedPattern);
  }

  // Accepts valid structured private evidence reference
  const privateRef = validateAttestation(
    makeValidAttestation({ evidenceDigest: 'urn:healthcrest:evidence:pr-161:2026-12-01' }),
  );
  assert.equal(privateRef.evidenceDigest, 'urn:healthcrest:evidence:pr-161:2026-12-01');

  // Rejects verifierIdentity equal to implementation author when guard is supplied
  assert.throws(
    () => validateAttestation(makeValidAttestation({ verifierIdentity: 'impl-agent-1' }), { implementationAuthor: 'IMPL-AGENT-1' }),
    /independent of the implementation author/,
  );

  // Rejects accidentally embedded PEM/token material inside attestation fields
  assert.throws(
    () => validateAttestation(makeValidAttestation({
      checksExecuted: [{ command: 'echo test', exitCode: 0, summary: 'leaked ghs_1234567890abcdef' }],
    })),
    /credential or private-key material/,
  );
});

test('RS256 JWT signs valid header/claims, verifies cryptographically against ephemeral public key, and never leaks PEM', () => {
  const fixedNowMs = Date.UTC(2026, 11, 1, 16, 20, 0);
  const fixedNowSec = Math.floor(fixedNowMs / 1000);
  const jwt = createAppJwt({
    appId: '987654',
    privateKeyPem: EPHEMERAL_PRIVATE_KEY_PEM,
    now: () => fixedNowMs,
  });

  const parts = jwt.split('.');
  assert.equal(parts.length, 3);
  const [headerB64, payloadB64, signatureB64] = parts;

  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
  const claims = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));

  assert.deepEqual(header, { alg: 'RS256', typ: 'JWT' });
  assert.equal(claims.iss, '987654');
  assert.equal(claims.iat, fixedNowSec - 60);
  assert.equal(claims.exp, claims.iat + MAX_JWT_LIFETIME_SECONDS);
  assert.ok(claims.exp > claims.iat);
  assert.ok(claims.exp <= claims.iat + 600);
  assert.ok(claims.exp - claims.iat <= 540);

  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
  const signature = Buffer.from(signatureB64, 'base64url');

  assert.equal(verify('RSA-SHA256', signingInput, EPHEMERAL_PUBLIC_KEY_PEM, signature), true);
  assert.equal(verify('RSA-SHA256', signingInput, OTHER_PUBLIC_KEY_PEM, signature), false);
  assert.equal(verify('RSA-SHA256', Buffer.from(`${headerB64}.${payloadB64}x`, 'utf8'), EPHEMERAL_PUBLIC_KEY_PEM, signature), false);

  assert.equal(jwt.includes('PRIVATE KEY'), false);
  assert.equal(jwt.includes(EPHEMERAL_PRIVATE_KEY_PEM.slice(30, 80)), false);

  // Rejects lifetime over 9 minutes (540s)
  assert.throws(
    () => createAppJwt({ appId: '987654', privateKeyPem: EPHEMERAL_PRIVATE_KEY_PEM, lifetimeSeconds: 601 }),
    /9 minutes max/,
  );

  // Invalid PEM throws sanitized error without leaking PEM text
  const fakeBadSecret = '-----BEGIN PRIVATE KEY-----\nSUPER_SECRET_SENTINEL_MATERIAL\n-----END PRIVATE KEY-----';
  assert.throws(
    () => createAppJwt({ appId: '987654', privateKeyPem: fakeBadSecret }),
    (error) => {
      assert.match(error.message, /could not be parsed/);
      assert.equal(error.message.includes('SUPER_SECRET_SENTINEL_MATERIAL'), false);
      return true;
    },
  );
});

test('loadVerifierCredentials enforces external-only key path and rejects keys inside the repository', async () => {
  const insideRepoPath = path.join(REPO_ROOT, 'fake-verifier-key.pem');
  await assert.rejects(
    loadVerifierCredentials({
      VERIFIER_GITHUB_APP_ID: '123456',
      VERIFIER_GITHUB_INSTALLATION_ID: '654321',
      VERIFIER_GITHUB_PRIVATE_KEY_FILE: insideRepoPath,
    }, { repoRoot: REPO_ROOT }),
    /Refusing to read VERIFIER_GITHUB_PRIVATE_KEY_FILE from inside the repository/,
  );

  await assert.rejects(
    loadVerifierCredentials({
      VERIFIER_GITHUB_APP_ID: '123456',
      VERIFIER_GITHUB_INSTALLATION_ID: '654321',
      VERIFIER_GITHUB_PRIVATE_KEY_FILE: './relative-key.pem',
    }, { repoRoot: REPO_ROOT }),
    /must be an absolute path/,
  );

  const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'hc-verifier-key-test-'));
  try {
    const externalKeyPath = path.join(tmpDir, 'ephemeral-test-app.pem');
    await writeFile(externalKeyPath, EPHEMERAL_PRIVATE_KEY_PEM, { mode: 0o600 });

    const creds = await loadVerifierCredentials({
      VERIFIER_GITHUB_APP_ID: '123456',
      VERIFIER_GITHUB_INSTALLATION_ID: '654321',
      VERIFIER_GITHUB_PRIVATE_KEY_FILE: externalKeyPath,
    }, { repoRoot: REPO_ROOT });
    assert.equal(creds.appId, '123456');
    assert.equal(creds.installationId, '654321');
    assert.equal(creds.privateKeyPem, EPHEMERAL_PRIVATE_KEY_PEM);

    // Rejects ambiguous both-set configuration
    await assert.rejects(
      loadVerifierCredentials({
        VERIFIER_GITHUB_APP_ID: '123456',
        VERIFIER_GITHUB_INSTALLATION_ID: '654321',
        VERIFIER_GITHUB_PRIVATE_KEY_FILE: externalKeyPath,
        VERIFIER_GITHUB_PRIVATE_KEY_PEM: EPHEMERAL_PRIVATE_KEY_PEM,
      }, { repoRoot: REPO_ROOT }),
      /not both/,
    );
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('publishCheckRun exchanges RS256 JWT for scoped installation token and posts commit-bound Check Run without leaking secrets', async () => {
  const requests = [];
  const syntheticInstallToken = 'ghs_SyntheticInstallationTokenForUnitTestOnly12345';

  const result = await publishCheckRun({
    attestation: makeValidAttestation(),
    repository: 'ChrisTso77/Healthcrest-app',
    expectedHeadSha: HEAD_SHA,
    credentials: {
      appId: '777111',
      installationId: '888222',
      privateKeyPem: EPHEMERAL_PRIVATE_KEY_PEM,
    },
    fetchImpl: async (url, options) => {
      requests.push({ url, options });
      if (url.endsWith('/app/installations/888222/access_tokens')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({ token: syntheticInstallToken, expires_at: '2026-12-01T17:15:00Z' }),
        };
      }
      if (url.endsWith('/repos/ChrisTso77/Healthcrest-app/check-runs')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({ id: 424242, html_url: 'https://github.com/ChrisTso77/Healthcrest-app/runs/424242' }),
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  });

  assert.equal(requests.length, 2);

  // 1. Installation token exchange request
  const tokenReq = requests[0];
  assert.equal(tokenReq.options.method, 'POST');
  assert.equal(tokenReq.options.redirect, 'error');
  assert.match(tokenReq.options.headers.Authorization, /^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  const jwt = tokenReq.options.headers.Authorization.slice('Bearer '.length);
  const [h, p, s] = jwt.split('.');
  assert.equal(verify('RSA-SHA256', Buffer.from(`${h}.${p}`), EPHEMERAL_PUBLIC_KEY_PEM, Buffer.from(s, 'base64url')), true);
  assert.deepEqual(JSON.parse(tokenReq.options.body), {
    repositories: ['Healthcrest-app'],
    permissions: { checks: 'write', pull_requests: 'read' },
  });

  // 2. Check Run creation request
  const checkReq = requests[1];
  assert.equal(checkReq.options.method, 'POST');
  assert.equal(checkReq.options.redirect, 'error');
  assert.equal(checkReq.options.headers.Authorization, `Bearer ${syntheticInstallToken}`);
  const checkBody = JSON.parse(checkReq.options.body);
  assert.equal(checkBody.name, 'Independent Verifier Gate');
  assert.equal(checkBody.head_sha, HEAD_SHA);
  assert.equal(checkBody.conclusion, 'success');

  // 3. Result contains zero key/token material
  const serializedResult = JSON.stringify(result);
  assert.equal(result.dryRun, false);
  assert.equal(result.checkRunId, 424242);
  assert.equal(result.conclusion, 'success');
  assert.equal(serializedResult.includes(syntheticInstallToken), false);
  assert.equal(serializedResult.includes('PRIVATE KEY'), false);
  assert.equal(serializedResult.includes(jwt), false);
});

test('GitHub API rejections fail closed and redact sensitive material', async () => {
  await assert.rejects(
    exchangeInstallationToken({
      appId: '777111',
      installationId: '888222',
      privateKeyPem: EPHEMERAL_PRIVATE_KEY_PEM,
      fetchImpl: async () => ({ ok: false, status: 401 }),
    }),
    (error) => {
      assert.match(error.message, /HTTP 401/);
      assert.equal(error.message.includes('PRIVATE KEY'), false);
      return true;
    },
  );

  const redacted = redactSensitiveText(
    `Error with ${EPHEMERAL_PRIVATE_KEY_PEM} and token ghs_TestSecretToken123456 and Bearer aaaaaaaaaa.bbbbbbbbbb.cccccccccc`,
  );
  assert.equal(redacted.includes('PRIVATE KEY-----'), false);
  assert.equal(redacted.includes('ghs_TestSecretToken123456'), false);
  assert.equal(redacted.includes('aaaaaaaaaa.bbbbbbbbbb.cccccccccc'), false);
  assert.match(redacted, /\[REDACTED_PRIVATE_KEY\]/);
  assert.match(redacted, /\[REDACTED_GITHUB_TOKEN\]/);
  assert.match(redacted, /Bearer \[REDACTED_JWT\]/);
});

test('parseCliArgs parses flags cleanly and rejects unknown flags', () => {
  const parsed = parseCliArgs([
    '--attestation', '/tmp/att.json',
    '--expected-head-sha', HEAD_SHA,
    '--reject-author', 'impl-bot',
    '--dry-run',
  ]);
  assert.deepEqual(parsed, {
    attestationPath: '/tmp/att.json',
    evidenceFilePath: null,
    repository: null,
    expectedHeadSha: HEAD_SHA,
    expectedBaseSha: null,
    implementationAuthor: 'impl-bot',
    maxAgeSeconds: null,
    rejectDuplicates: false,
    dryRun: true,
    help: false,
  });
  const hardened = parseCliArgs([
    '--attestation',
    '/tmp/att.json',
    '--max-age-seconds',
    '1800',
    '--reject-duplicates',
  ]);
  assert.equal(hardened.maxAgeSeconds, 1800);
  assert.equal(hardened.rejectDuplicates, true);
  assert.throws(() => parseCliArgs(['--unknown-flag']), /Unknown CLI option/);
});

test('CLI --dry-run executes end-to-end with synthetic fixture without requiring credentials and enforces --expected-head-sha', async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'hc-verifier-cli-test-'));
  try {
    const fixturePath = path.join(tmpDir, 'attestation.json');
    await writeFile(fixturePath, JSON.stringify(makeValidAttestation(), null, 2), 'utf8');

    const stdout = execFileSync(
      process.execPath,
      [SCRIPT_PATH, '--attestation', fixturePath, '--expected-head-sha', HEAD_SHA, '--dry-run'],
      {
        encoding: 'utf8',
        env: { PATH: process.env.PATH || '' },
      },
    );

    const parsed = JSON.parse(stdout);
    assert.equal(parsed.dryRun, true);
    assert.equal(parsed.repository, 'ChrisTso77/Healthcrest-app');
    assert.equal(parsed.checkRunName, 'Independent Verifier Gate');
    assert.equal(parsed.headSha, HEAD_SHA);
    assert.equal(parsed.conclusion, 'success');
    assert.equal(parsed.payload.name, 'Independent Verifier Gate');
    assert.equal(parsed.payload.head_sha, HEAD_SHA);
    assert.equal(stdout.includes('PRIVATE KEY'), false);

    // Negative CLI check: stale/mismatched --expected-head-sha exits non-zero
    assert.throws(
      () => execFileSync(
        process.execPath,
        [SCRIPT_PATH, '--attestation', fixturePath, '--expected-head-sha', STALE_SHA, '--dry-run'],
        {
          encoding: 'utf8',
          stdio: 'pipe',
          env: { PATH: process.env.PATH || '' },
        },
      ),
      (err) => err.status === 1 && /Stale or mismatched commit/.test(String(err.stderr)),
    );
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('rejects incorrect or unauthorized target repositories before any token exchange or API call', async () => {
  let fetchCalled = false;
  await assert.rejects(
    publishCheckRun({
      attestation: makeValidAttestation(),
      repository: 'attacker/other-repo',
      expectedHeadSha: HEAD_SHA,
      credentials: {
        appId: '777111',
        installationId: '888222',
        privateKeyPem: EPHEMERAL_PRIVATE_KEY_PEM,
      },
      fetchImpl: async () => {
        fetchCalled = true;
        throw new Error('fetch should not be called');
      },
    }),
    /Incorrect repository "attacker\/other-repo"/,
  );
  assert.equal(fetchCalled, false);

  await assert.rejects(
    publishCheckRun({
      attestation: makeValidAttestation(),
      repository: 'ChrisTso77/wrong-repo',
      dryRun: true,
    }),
    /Incorrect repository "ChrisTso77\/wrong-repo"/,
  );
});

test('rejects attestations with headSha === baseSha and invalid verdict strings', () => {
  assert.throws(
    () => validateAttestation(makeValidAttestation({ headSha: HEAD_SHA, baseSha: HEAD_SHA })),
    /headSha" must differ from "baseSha/,
  );

  for (const invalidVerdict of ['NEUTRAL', 'SKIPPED', 'pass', 'fail', 'APPROVED', '']) {
    assert.throws(
      () => validateAttestation(makeValidAttestation({ outcome: invalidVerdict })),
      /outcome/,
    );
  }
});

test('handles GitHub API failure modes (403, 422, 500, network timeout, malformed JSON, missing token) fail-closed without leaking secrets', async () => {
  const baseCreds = {
    appId: '777111',
    installationId: '888222',
    privateKeyPem: EPHEMERAL_PRIVATE_KEY_PEM,
  };
  const syntheticToken = 'ghs_NeverLeakThisTokenInErrorOutput987654321';

  // 1. Check Run endpoint HTTP 403 / 422 / 500
  for (const status of [403, 422, 500]) {
    await assert.rejects(
      publishCheckRun({
        attestation: makeValidAttestation(),
        expectedHeadSha: HEAD_SHA,
        credentials: baseCreds,
        fetchImpl: async (url) => {
          if (url.endsWith('/access_tokens')) {
            return { ok: true, status: 201, json: async () => ({ token: syntheticToken }) };
          }
          return { ok: false, status };
        },
      }),
      (err) => {
        assert.match(err.message, new RegExp(`HTTP ${status}`));
        assert.equal(err.message.includes(syntheticToken), false);
        assert.equal(err.message.includes('PRIVATE KEY'), false);
        return true;
      },
    );
  }

  // 2. Network error on token exchange
  await assert.rejects(
    exchangeInstallationToken({
      ...baseCreds,
      fetchImpl: async () => {
        throw new Error(`ECONNRESET ${EPHEMERAL_PRIVATE_KEY_PEM}`);
      },
    }),
    (err) => {
      assert.match(err.message, /network or timeout error/);
      assert.equal(err.message.includes('PRIVATE KEY'), false);
      return true;
    },
  );

  // 3. Missing token in installation access_tokens response
  await assert.rejects(
    exchangeInstallationToken({
      ...baseCreds,
      fetchImpl: async () => ({ ok: true, status: 201, json: async () => ({ expires_at: '2026-12-01T17:15:00Z' }) }),
    }),
    /did not contain a valid token/,
  );

  // 4. Malformed JSON from Check Run endpoint
  await assert.rejects(
    publishCheckRun({
      attestation: makeValidAttestation(),
      expectedHeadSha: HEAD_SHA,
      credentials: baseCreds,
      fetchImpl: async (url) => {
        if (url.endsWith('/access_tokens')) {
          return { ok: true, status: 201, json: async () => ({ token: syntheticToken }) };
        }
        return {
          ok: true,
          status: 201,
          json: async () => {
            throw new SyntaxError('Unexpected token <');
          },
        };
      },
    }),
    /not valid JSON/,
  );
});

test('computeEvidenceDigest produces deterministic 64-char SHA-256 hex digest', async () => {
  const { computeEvidenceDigest } = await import('./publish-verifier-check.mjs');
  const d1 = computeEvidenceDigest({ checks: ['lint', 'unit'], sha: HEAD_SHA });
  const d2 = computeEvidenceDigest({ checks: ['lint', 'unit'], sha: HEAD_SHA });
  assert.equal(d1, d2);
  assert.match(d1, /^[a-f0-9]{64}$/);
});

test('validateAttestation rejects stale attestations and future timestamps when maxAgeSeconds is set', () => {
  const freshNow = () => Date.parse('2026-12-01T16:30:00Z');
  const attestation = makeValidAttestation({ verifiedAt: '2026-12-01T16:15:00Z' });
  assert.equal(
    validateAttestation(attestation, { maxAgeSeconds: 3600, now: freshNow }).outcome,
    'PASS',
  );

  const staleNow = () => Date.parse('2026-12-01T18:30:00Z');
  assert.throws(
    () => validateAttestation(attestation, { maxAgeSeconds: 3600, now: staleNow }),
    /Stale attestation rejected/,
  );

  const futureAttestation = makeValidAttestation({ verifiedAt: '2026-12-01T17:00:00Z' });
  assert.throws(
    () => validateAttestation(futureAttestation, { maxAgeSeconds: 3600, now: freshNow }),
    /Invalid future attestation timestamp/,
  );
});

test('publishCheckRun rejects duplicate/replayed completed check runs when rejectDuplicates is enabled', async () => {
  const attestation = makeValidAttestation();
  const expectedExternalId = `pr-${attestation.prNumber}-${attestation.headSha.slice(0, 12)}`;
  const requests = [];

  const mockFetch = async (url, init) => {
    requests.push({ url, method: init.method });
    if (url.includes('/access_tokens')) {
      return new Response(JSON.stringify({ token: 'ghs_ephemeral_test_token_12345678' }), { status: 201 });
    }
    if (init.method === 'GET' && url.includes('/check-runs?check_name=')) {
      return new Response(
        JSON.stringify({
          check_runs: [
            {
              id: 999,
              name: CHECK_RUN_NAME,
              status: 'completed',
              external_id: expectedExternalId,
            },
          ],
        }),
        { status: 200 },
      );
    }
    throw new Error(`Unexpected POST after duplicate detection: ${url}`);
  };

  await assert.rejects(
    () =>
      publishCheckRun({
        attestation,
        expectedHeadSha: HEAD_SHA,
        rejectDuplicates: true,
        credentials: {
          appId: '12345',
          installationId: '67890',
          privateKeyPem: EPHEMERAL_PRIVATE_KEY_PEM,
        },
        fetchImpl: mockFetch,
      }),
    /Duplicate or replayed check run rejected/,
  );
  assert.equal(requests.length, 2);
  assert.equal(requests[1].method, 'GET');
});

test('resolveEffectiveCliOptions enforces fail-closed defaults in live mode and allows offline dry-run', async () => {
  const { parseCliArgs, resolveEffectiveCliOptions, DEFAULT_MAX_ATTESTATION_AGE_SECONDS } =
    await import('./publish-verifier-check.mjs');

  assert.throws(
    () => resolveEffectiveCliOptions(parseCliArgs(['--attestation', '/tmp/a.json'])),
    /Fail-closed live mode requires --expected-head-sha/,
  );
  assert.throws(
    () =>
      resolveEffectiveCliOptions(
        parseCliArgs(['--attestation', '/tmp/a.json', '--expected-head-sha', HEAD_SHA, '--max-age-seconds', '0']),
      ),
    /prohibits --max-age-seconds 0/,
  );

  const live = resolveEffectiveCliOptions(
    parseCliArgs(['--attestation', '/tmp/a.json', '--expected-head-sha', HEAD_SHA]),
  );
  assert.equal(live.maxAgeSeconds, DEFAULT_MAX_ATTESTATION_AGE_SECONDS);
  assert.equal(live.rejectDuplicates, true);
  assert.equal(live.verifyPrState, true);

  const dry = resolveEffectiveCliOptions(parseCliArgs(['--attestation', '/tmp/a.json', '--dry-run']));
  assert.equal(dry.dryRun, true);
  assert.equal(dry.verifyPrState, false);
});

test('loadVerifierCredentials resolves symlinks via realpath and rejects external symlinks pointing inside repo', async () => {
  const { mkdtemp, symlink, writeFile, rm } = await import('node:fs/promises');
  const os = await import('node:os');
  const pathMod = await import('node:path');
  const { loadVerifierCredentials } = await import('./publish-verifier-check.mjs');

  const fakeRepo = await mkdtemp(pathMod.join(os.tmpdir(), 'hc-verifier-repo-'));
  const externalDir = await mkdtemp(pathMod.join(os.tmpdir(), 'hc-verifier-ext-'));
  try {
    const insideKey = pathMod.join(fakeRepo, 'leaked.pem');
    await writeFile(insideKey, EPHEMERAL_PRIVATE_KEY_PEM, 'utf8');
    const externalSymlink = pathMod.join(externalDir, 'link-to-repo.pem');
    await symlink(insideKey, externalSymlink);

    await assert.rejects(
      () =>
        loadVerifierCredentials(
          {
            VERIFIER_GITHUB_APP_ID: '12345',
            VERIFIER_GITHUB_INSTALLATION_ID: '67890',
            VERIFIER_GITHUB_PRIVATE_KEY_FILE: externalSymlink,
          },
          { repoRoot: fakeRepo },
        ),
      /resolved target lies inside the repository/,
    );
  } finally {
    await rm(fakeRepo, { recursive: true, force: true });
    await rm(externalDir, { recursive: true, force: true });
  }
});

test('publishCheckRun follows Link pagination for duplicate detection and rejects cross-origin Link URLs', async () => {
  const { parseNextLinkUrl } = await import('./publish-verifier-check.mjs');
  assert.throws(
    () =>
      parseNextLinkUrl('<https://evil.example/repos/x/y/check-runs?page=2>; rel="next"', 'https://api.github.com'),
    /Refusing cross-origin pagination URL/,
  );

  const attestation = makeValidAttestation();
  const expectedExternalId = `pr-${attestation.prNumber}-${attestation.headSha.slice(0, 12)}`;
  const visited = [];

  const mockFetch = async (url, init) => {
    visited.push(`${init.method} ${url}`);
    if (url.includes('/access_tokens')) {
      return new Response(JSON.stringify({ token: 'ghs_ephemeral_test_token_12345678' }), { status: 201 });
    }
    if (url.includes('page=2')) {
      return new Response(
        JSON.stringify({
          check_runs: [
            { id: 1002, name: CHECK_RUN_NAME, status: 'completed', external_id: expectedExternalId },
          ],
        }),
        { status: 200 },
      );
    }
    if (url.includes('/check-runs?check_name=')) {
      assert.match(url, /per_page=100/);
      return new Response(
        JSON.stringify({
          check_runs: [{ id: 1001, name: CHECK_RUN_NAME, status: 'completed', external_id: 'pr-1-000000000000' }],
        }),
        {
          status: 200,
          headers: {
            link: '<https://api.github.com/repos/ChrisTso77/Healthcrest-app/commits/abc/check-runs?page=2>; rel="next"',
          },
        },
      );
    }
    throw new Error(`Unexpected call: ${url}`);
  };

  await assert.rejects(
    () =>
      publishCheckRun({
        attestation,
        expectedHeadSha: HEAD_SHA,
        rejectDuplicates: true,
        credentials: { appId: '12345', installationId: '67890', privateKeyPem: EPHEMERAL_PRIVATE_KEY_PEM },
        fetchImpl: mockFetch,
      }),
    /Duplicate or replayed check run rejected/,
  );
  assert.equal(visited.length, 3);
});

test('publishCheckRun live PR state guard rejects closed PR, mismatched live head, and mismatched live base', async () => {
  const attestation = makeValidAttestation();
  const creds = { appId: '12345', installationId: '67890', privateKeyPem: EPHEMERAL_PRIVATE_KEY_PEM };

  const makeFetch = (prPayload) => async (url) => {
    if (url.includes('/access_tokens')) {
      return new Response(JSON.stringify({ token: 'ghs_ephemeral_test_token_12345678' }), { status: 201 });
    }
    if (url.includes(`/pulls/${attestation.prNumber}`)) {
      return new Response(JSON.stringify(prPayload), { status: 200 });
    }
    throw new Error(`Should not POST check run when PR state fails: ${url}`);
  };

  await assert.rejects(
    () =>
      publishCheckRun({
        attestation,
        expectedHeadSha: HEAD_SHA,
        verifyPrState: true,
        credentials: creds,
        fetchImpl: makeFetch({ state: 'closed', head: { sha: HEAD_SHA }, base: { sha: BASE_SHA } }),
      }),
    /PR #\d+ is not open/,
  );

  await assert.rejects(
    () =>
      publishCheckRun({
        attestation,
        expectedHeadSha: HEAD_SHA,
        verifyPrState: true,
        credentials: creds,
        fetchImpl: makeFetch({ state: 'open', head: { sha: '9'.repeat(40) }, base: { sha: BASE_SHA } }),
      }),
    /Stale PR head rejected/,
  );

  await assert.rejects(
    () =>
      publishCheckRun({
        attestation,
        expectedHeadSha: HEAD_SHA,
        verifyPrState: true,
        credentials: creds,
        fetchImpl: makeFetch({ state: 'open', head: { sha: HEAD_SHA }, base: { sha: '8'.repeat(40) } }),
      }),
    /Stale PR base rejected/,
  );
});

test('validateAttestation verifies expectedBaseSha and cryptographic evidenceBytes SHA-256 authenticity', async () => {
  const { computeEvidenceDigest } = await import('./publish-verifier-check.mjs');
  const rawEvidence = Buffer.from('{"suite":"phase9","status":"pass"}', 'utf8');
  const realDigest = computeEvidenceDigest(rawEvidence);

  const validAtt = makeValidAttestation({ evidenceDigest: `sha256:${realDigest}` });
  assert.equal(
    validateAttestation(validAtt, { expectedBaseSha: BASE_SHA, evidenceBytes: rawEvidence }).outcome,
    'PASS',
  );

  assert.throws(
    () => validateAttestation(validAtt, { expectedBaseSha: '7'.repeat(40) }),
    /Mismatched PR base commit/,
  );

  assert.throws(
    () => validateAttestation(validAtt, { evidenceBytes: Buffer.from('tampered', 'utf8') }),
    /SHA-256 digest of supplied evidence bundle does not match/,
  );

  const nonHexAtt = makeValidAttestation({ evidenceDigest: 'private-evidence:report-001' });
  assert.throws(
    () => validateAttestation(nonHexAtt, { evidenceBytes: rawEvidence }),
    /must be a SHA-256 hex digest when --evidence-file is verified/,
  );
});



