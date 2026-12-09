import { createHash, createPrivateKey, sign, timingSafeEqual } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const CHECK_RUN_NAME = 'Independent Verifier Gate';
export const DEFAULT_REPOSITORY = 'ChrisTso77/Healthcrest-app';
export const DEFAULT_API_BASE_URL = 'https://api.github.com';
export const MAX_JWT_LIFETIME_SECONDS = 540;
export const DEFAULT_CLOCK_DRIFT_SECONDS = 60;
export const DEFAULT_MAX_ATTESTATION_AGE_SECONDS = 3600;
export const DEFAULT_MAX_FUTURE_SKEW_SECONDS = 300;

export function computeEvidenceDigest(evidencePayload) {
  const bytes = Buffer.isBuffer(evidencePayload)
    ? evidencePayload
    : Buffer.from(typeof evidencePayload === 'string' ? evidencePayload : JSON.stringify(evidencePayload), 'utf8');
  return createHash('sha256').update(bytes).digest('hex');
}

export const PROTECTED_BODY_SCAN_BASELINE_HASHES = Object.freeze({
  'components/BodyScanExplorer.tsx': 'af6535cf8a307dc8eff32a277e80fd725bf4c5336d779941a0ccdae2476bb686',
  'public/media/body-scan-female.webp': '0526596ee38b6cee620567557e14ddf51b9eaca18b025a63860ed32fb737d6aa',
  'public/media/body-scan-male.webp': 'eac28048c1100553b6875f6ef286efaf7aa2791acd95617909b3aa5b2e1ca8b6',
});

export const REQUIRED_ATTESTATION_FIELDS = Object.freeze([
  'prNumber',
  'headSha',
  'baseSha',
  'changedFiles',
  'checksExecuted',
  'securityFindings',
  'protectedIntegrity',
  'evidenceDigest',
  'outcome',
  'verifierIdentity',
  'verifiedAt',
]);

const ALLOWED_OUTCOMES = new Set(['PASS', 'FAIL']);
const ALLOWED_SEVERITIES = new Set(['critical', 'high', 'medium', 'low', 'info']);
const ALLOWED_FINDING_STATUSES = new Set(['open', 'resolved', 'mitigated', 'accepted', 'informational']);
const DISALLOWED_VERIFIER_IDENTITIES = new Set(['unknown', 'todo', 'tbd', 'none', 'self', 'n/a']);

const SHA40_RE = /^[a-f0-9]{40}$/;
const SHA256_RE = /^[a-f0-9]{64}$/;
const EVIDENCE_DIGEST_RE = /^(?:(?:sha256:)?[a-f0-9]{64}|(?:evidence:\/\/|urn:healthcrest:evidence:|private-evidence:)[A-Za-z0-9._:/-]{4,200})$/;
const ISO_UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const REPO_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9_.-]+$/;
const POSITIVE_INT_STRING_RE = /^[1-9]\d*$/;
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;
const SECRET_MARKER_RE = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----|gh[psour]_[A-Za-z0-9_]{10,}|github_pat_[A-Za-z0-9_]{10,}/;

const DEFAULT_REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertNoEmbeddedSecrets(value, fieldName) {
  if (typeof value === 'string' && SECRET_MARKER_RE.test(value)) {
    throw new Error(`Attestation field "${fieldName}" appears to contain credential or private-key material.`);
  }
}

function constantTimeHexEqual(leftHex, rightHex) {
  const left = Buffer.from(leftHex, 'utf8');
  const right = Buffer.from(rightHex, 'utf8');
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function isStrictIsoUtcTimestamp(value) {
  if (typeof value !== 'string' || !ISO_UTC_RE.test(value)) return false;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return false;
  const canonical = parsed.toISOString();
  const normalizedInput = value.includes('.')
    ? value.replace(/\.(\d{1,3})Z$/, (_, ms) => `.${ms.padEnd(3, '0')}Z`)
    : value.replace(/Z$/, '.000Z');
  return canonical === normalizedInput;
}

export const ALLOWED_REPOSITORIES = Object.freeze(new Set([DEFAULT_REPOSITORY]));

export function validateRepository(repository, { allowedRepositories = ALLOWED_REPOSITORIES } = {}) {
  if (typeof repository !== 'string' || !REPO_RE.test(repository)) {
    throw new Error('Repository must be a valid "owner/repo" identifier.');
  }
  const [owner, repo] = repository.split('/');
  if (['.', '..'].includes(owner) || ['.', '..'].includes(repo)) {
    throw new Error('Repository owner and name cannot be relative path segments.');
  }
  const fullName = `${owner}/${repo}`;
  if (allowedRepositories && !allowedRepositories.has(fullName)) {
    throw new Error(
      `Incorrect repository "${fullName}": verifier check runs may only target authorized repository (${[...allowedRepositories].join(', ')}).`,
    );
  }
  return { owner, repo, fullName };
}

export function validateProtectedIntegrity(protectedIntegrity, baselineHashes = PROTECTED_BODY_SCAN_BASELINE_HASHES) {
  if (!isPlainObject(protectedIntegrity)) {
    throw new Error('Attestation field "protectedIntegrity" must be an object mapping protected paths to SHA-256 hashes.');
  }

  const verifiedFiles = {};
  const mismatches = [];

  for (const [filePath, expectedSha] of Object.entries(baselineHashes)) {
    if (!Object.prototype.hasOwnProperty.call(protectedIntegrity, filePath)) {
      throw new Error(`Attestation field "protectedIntegrity" is missing required protected file "${filePath}".`);
    }
    const rawEntry = protectedIntegrity[filePath];
    const observedSha = typeof rawEntry === 'string'
      ? rawEntry
      : isPlainObject(rawEntry) && typeof rawEntry.sha256 === 'string'
        ? rawEntry.sha256
        : null;

    if (!observedSha || !SHA256_RE.test(observedSha)) {
      throw new Error(`Attestation field "protectedIntegrity[${filePath}]" must supply a 64-character lowercase SHA-256 hex digest.`);
    }

    const matched = constantTimeHexEqual(observedSha, expectedSha);
    verifiedFiles[filePath] = { expectedSha, observedSha, matched };
    if (!matched) {
      mismatches.push({ filePath, expectedSha, observedSha });
    }
  }

  return {
    allMatched: mismatches.length === 0,
    verifiedFiles,
    mismatches,
  };
}

export function validateAttestation(attestation, options = {}) {
  if (!isPlainObject(attestation)) {
    throw new Error('Attestation must be a JSON object.');
  }

  for (const field of REQUIRED_ATTESTATION_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(attestation, field) || attestation[field] === undefined || attestation[field] === null) {
      throw new Error(`Attestation is missing required field "${field}".`);
    }
  }

  const {
    prNumber,
    headSha,
    baseSha,
    changedFiles,
    checksExecuted,
    securityFindings,
    protectedIntegrity,
    evidenceDigest,
    outcome,
    verifierIdentity,
    verifiedAt,
  } = attestation;

  if (!Number.isSafeInteger(prNumber) || prNumber <= 0) {
    throw new Error('Attestation field "prNumber" must be a positive integer.');
  }

  if (typeof headSha !== 'string' || !SHA40_RE.test(headSha)) {
    throw new Error('Attestation field "headSha" must be a 40-character lowercase hex SHA.');
  }

  if (typeof baseSha !== 'string' || !SHA40_RE.test(baseSha)) {
    throw new Error('Attestation field "baseSha" must be a 40-character lowercase hex SHA.');
  }

  if (headSha === baseSha) {
    throw new Error('Attestation field "headSha" must differ from "baseSha" (cannot attest an empty PR diff).');
  }

  if (options.expectedHeadSha !== undefined && options.expectedHeadSha !== null) {
    if (typeof options.expectedHeadSha !== 'string' || !SHA40_RE.test(options.expectedHeadSha)) {
      throw new Error('Option "expectedHeadSha" must be a 40-character lowercase hex SHA.');
    }
    if (headSha !== options.expectedHeadSha) {
      throw new Error(
        `Stale or mismatched commit: attestation headSha (${headSha}) does not match expectedHeadSha (${options.expectedHeadSha}).`,
      );
    }
  }

  if (options.expectedBaseSha !== undefined && options.expectedBaseSha !== null) {
    if (typeof options.expectedBaseSha !== 'string' || !SHA40_RE.test(options.expectedBaseSha)) {
      throw new Error('Option "expectedBaseSha" must be a 40-character lowercase hex SHA.');
    }
    if (baseSha !== options.expectedBaseSha) {
      throw new Error(
        `Mismatched PR base commit: attestation baseSha (${baseSha}) does not match expectedBaseSha (${options.expectedBaseSha}).`,
      );
    }
  }

  if (!Array.isArray(changedFiles) || changedFiles.length === 0) {
    throw new Error('Attestation field "changedFiles" must be a non-empty array of repository paths.');
  }
  const normalizedChangedFiles = changedFiles.map((filePath, index) => {
    if (typeof filePath !== 'string' || !filePath.trim() || CONTROL_CHAR_RE.test(filePath)) {
      throw new Error(`Attestation field "changedFiles[${index}]" must be a valid non-empty repository path.`);
    }
    assertNoEmbeddedSecrets(filePath, `changedFiles[${index}]`);
    if (filePath.startsWith('/') || filePath.startsWith('\\') || filePath.split(/[\\/]/).includes('..')) {
      throw new Error(`Attestation field "changedFiles[${index}]" must be a safe repository-relative path.`);
    }
    return filePath;
  });

  if (!Array.isArray(checksExecuted) || checksExecuted.length === 0) {
    throw new Error('Attestation field "checksExecuted" must be a non-empty array of executed check records.');
  }
  const normalizedChecks = checksExecuted.map((check, index) => {
    if (!isPlainObject(check)) {
      throw new Error(`Attestation field "checksExecuted[${index}]" must be an object with command, exitCode, and summary.`);
    }
    if (typeof check.command !== 'string' || !check.command.trim() || CONTROL_CHAR_RE.test(check.command)) {
      throw new Error(`Attestation field "checksExecuted[${index}].command" must be a non-empty string.`);
    }
    if (!Number.isSafeInteger(check.exitCode)) {
      throw new Error(`Attestation field "checksExecuted[${index}].exitCode" must be an integer.`);
    }
    if (typeof check.summary !== 'string' || !check.summary.trim() || CONTROL_CHAR_RE.test(check.summary)) {
      throw new Error(`Attestation field "checksExecuted[${index}].summary" must be a non-empty string.`);
    }
    assertNoEmbeddedSecrets(check.command, `checksExecuted[${index}].command`);
    assertNoEmbeddedSecrets(check.summary, `checksExecuted[${index}].summary`);
    return {
      command: check.command.trim(),
      exitCode: check.exitCode,
      summary: check.summary.trim(),
    };
  });

  if (!Array.isArray(securityFindings)) {
    throw new Error('Attestation field "securityFindings" must be an array.');
  }
  const normalizedFindings = securityFindings.map((finding, index) => {
    if (!isPlainObject(finding)) {
      throw new Error(`Attestation field "securityFindings[${index}]" must be an object with severity and status.`);
    }
    if (typeof finding.severity !== 'string' || !ALLOWED_SEVERITIES.has(finding.severity)) {
      throw new Error(
        `Attestation field "securityFindings[${index}].severity" must be one of: critical, high, medium, low, info.`,
      );
    }
    if (typeof finding.status !== 'string' || !ALLOWED_FINDING_STATUSES.has(finding.status)) {
      throw new Error(
        `Attestation field "securityFindings[${index}].status" must be one of: open, resolved, mitigated, accepted, informational.`,
      );
    }
    const summary = finding.summary === undefined ? '' : finding.summary;
    if (typeof summary !== 'string' || CONTROL_CHAR_RE.test(summary)) {
      throw new Error(`Attestation field "securityFindings[${index}].summary" must be a string without control characters.`);
    }
    assertNoEmbeddedSecrets(summary, `securityFindings[${index}].summary`);
    const id = finding.id === undefined ? null : finding.id;
    if (id !== null && (typeof id !== 'string' || !id.trim() || CONTROL_CHAR_RE.test(id))) {
      throw new Error(`Attestation field "securityFindings[${index}].id" must be a non-empty string if provided.`);
    }
    if (id !== null) assertNoEmbeddedSecrets(id, `securityFindings[${index}].id`);
    return {
      ...(id ? { id: id.trim() } : {}),
      severity: finding.severity,
      status: finding.status,
      ...(summary.trim() ? { summary: summary.trim() } : {}),
    };
  });

  const integrityResult = validateProtectedIntegrity(
    protectedIntegrity,
    options.baselineHashes ?? PROTECTED_BODY_SCAN_BASELINE_HASHES,
  );

  if (typeof evidenceDigest !== 'string' || !EVIDENCE_DIGEST_RE.test(evidenceDigest)) {
    throw new Error(
      'Attestation field "evidenceDigest" must be a 64-character lowercase SHA-256 hex digest or a structured private evidence reference.',
    );
  }
  assertNoEmbeddedSecrets(evidenceDigest, 'evidenceDigest');

  if (options.evidenceBytes !== undefined && options.evidenceBytes !== null) {
    const normalizedExpectedHex = evidenceDigest.startsWith('sha256:')
      ? evidenceDigest.slice('sha256:'.length)
      : evidenceDigest;
    if (!SHA256_RE.test(normalizedExpectedHex)) {
      throw new Error(
        'Evidence authenticity check failed: attestation "evidenceDigest" must be a SHA-256 hex digest when --evidence-file is verified.',
      );
    }
    const actualHex = computeEvidenceDigest(options.evidenceBytes);
    if (!constantTimeHexEqual(actualHex, normalizedExpectedHex)) {
      throw new Error(
        'Evidence authenticity check failed: SHA-256 digest of supplied evidence bundle does not match attestation "evidenceDigest".',
      );
    }
  }

  if (typeof outcome !== 'string' || !ALLOWED_OUTCOMES.has(outcome)) {
    throw new Error('Attestation field "outcome" must be strictly "PASS" or "FAIL".');
  }

  if (
    typeof verifierIdentity !== 'string' ||
    verifierIdentity.trim().length < 3 ||
    verifierIdentity.trim().length > 128 ||
    CONTROL_CHAR_RE.test(verifierIdentity) ||
    DISALLOWED_VERIFIER_IDENTITIES.has(verifierIdentity.trim().toLowerCase())
  ) {
    throw new Error('Attestation field "verifierIdentity" must be a concrete verifier actor/runtime identifier.');
  }
  assertNoEmbeddedSecrets(verifierIdentity, 'verifierIdentity');
  const normalizedVerifierIdentity = verifierIdentity.trim();

  if (
    typeof options.implementationAuthor === 'string' &&
    options.implementationAuthor.trim() &&
    normalizedVerifierIdentity.toLowerCase() === options.implementationAuthor.trim().toLowerCase()
  ) {
    throw new Error('Attestation "verifierIdentity" must be independent of the implementation author.');
  }

  if (!isStrictIsoUtcTimestamp(verifiedAt)) {
    throw new Error('Attestation field "verifiedAt" must be a valid strict ISO-8601 UTC timestamp (YYYY-MM-DDTHH:MM:SSZ).');
  }

  if (options.maxAgeSeconds !== undefined && options.maxAgeSeconds !== null && options.maxAgeSeconds > 0) {
    if (!Number.isSafeInteger(options.maxAgeSeconds) || options.maxAgeSeconds < 60) {
      throw new Error('Option "maxAgeSeconds" must be an integer >= 60 (or 0 to disable age enforcement).');
    }
    const nowMs = typeof options.now === 'function' ? options.now() : Date.now();
    const verifiedMs = Date.parse(verifiedAt);
    const maxFutureSkewSeconds = options.maxFutureSkewSeconds ?? DEFAULT_MAX_FUTURE_SKEW_SECONDS;
    if (verifiedMs - nowMs > maxFutureSkewSeconds * 1000) {
      throw new Error(
        `Invalid future attestation timestamp: verifiedAt (${verifiedAt}) exceeds allowed clock skew (${maxFutureSkewSeconds}s).`,
      );
    }
    if (nowMs - verifiedMs > options.maxAgeSeconds * 1000) {
      throw new Error(
        `Stale attestation rejected: verifiedAt (${verifiedAt}) is older than maxAgeSeconds (${options.maxAgeSeconds}s).`,
      );
    }
  }

  const failedChecks = normalizedChecks.filter((check) => check.exitCode !== 0);
  const openBlockingFindings = normalizedFindings.filter(
    (finding) => finding.status === 'open' && (finding.severity === 'critical' || finding.severity === 'high'),
  );

  if (outcome === 'PASS') {
    if (failedChecks.length > 0) {
      throw new Error(
        `Cannot accept outcome "PASS": ${failedChecks.length} executed check(s) exited with non-zero status.`,
      );
    }
    if (!integrityResult.allMatched) {
      const mismatchedPaths = integrityResult.mismatches.map((entry) => entry.filePath).join(', ');
      throw new Error(
        `Cannot accept outcome "PASS": protected Body Scanner SHA-256 integrity mismatch for ${mismatchedPaths}.`,
      );
    }
    if (openBlockingFindings.length > 0) {
      throw new Error(
        `Cannot accept outcome "PASS": ${openBlockingFindings.length} open critical/high security finding(s) remain unresolved.`,
      );
    }
  }

  return {
    prNumber,
    headSha,
    baseSha,
    changedFiles: normalizedChangedFiles,
    checksExecuted: normalizedChecks,
    securityFindings: normalizedFindings,
    protectedIntegrity: integrityResult,
    evidenceDigest,
    outcome,
    verifierIdentity: normalizedVerifierIdentity,
    verifiedAt,
    failedChecksCount: failedChecks.length,
    openBlockingFindingsCount: openBlockingFindings.length,
  };
}

function escapeMarkdownCell(value) {
  return String(value).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export function buildCheckRunPayload(attestation, options = {}) {
  const validated = validateAttestation(attestation, options);
  const conclusion = validated.outcome === 'PASS' ? 'success' : 'failure';

  const summaryLines = [
    `### ${CHECK_RUN_NAME} — **${validated.outcome}**`,
    '',
    `- **PR**: #${validated.prNumber}`,
    `- **Head SHA**: \`${validated.headSha}\``,
    `- **Base SHA**: \`${validated.baseSha}\``,
    `- **Verifier Identity**: \`${validated.verifierIdentity}\``,
    `- **Verified At (UTC)**: \`${validated.verifiedAt}\``,
    `- **Evidence Digest / Ref**: \`${validated.evidenceDigest}\``,
    `- **Changed Files**: ${validated.changedFiles.length}`,
    `- **Protected Body Scanner Integrity**: ${validated.protectedIntegrity.allMatched ? 'MATCHED (3/3 frozen hashes)' : `MISMATCH (${validated.protectedIntegrity.mismatches.length} file(s))`}`,
    `- **Security Findings**: ${validated.securityFindings.length} total (${validated.openBlockingFindingsCount} open critical/high)`,
    '',
    '#### Checks Executed',
    '| Command | Exit Code | Summary |',
    '| --- | ---: | --- |',
    ...validated.checksExecuted.map(
      (check) => `| \`${escapeMarkdownCell(check.command)}\` | ${check.exitCode} | ${escapeMarkdownCell(check.summary)} |`,
    ),
    '',
    '#### Protected Body Scanner SHA-256 Verification',
    '| File | Status | Observed SHA-256 |',
    '| --- | --- | --- |',
    ...Object.entries(validated.protectedIntegrity.verifiedFiles).map(
      ([filePath, info]) => `| \`${escapeMarkdownCell(filePath)}\` | ${info.matched ? 'MATCH' : 'MISMATCH'} | \`${info.observedSha}\` |`,
    ),
  ];

  const textLines = [
    '#### Changed Files',
    ...validated.changedFiles.map((filePath) => `- \`${filePath}\``),
  ];

  if (validated.securityFindings.length > 0) {
    textLines.push('', '#### Security Findings');
    for (const finding of validated.securityFindings) {
      const idPrefix = finding.id ? `[${finding.id}] ` : '';
      const detail = finding.summary ? ` — ${finding.summary}` : '';
      textLines.push(`- ${idPrefix}**${finding.severity}** (${finding.status})${detail}`);
    }
  }

  return {
    name: CHECK_RUN_NAME,
    head_sha: validated.headSha,
    status: 'completed',
    completed_at: validated.verifiedAt,
    conclusion,
    external_id: `pr-${validated.prNumber}-${validated.headSha.slice(0, 12)}`,
    output: {
      title: `${CHECK_RUN_NAME}: ${validated.outcome} (PR #${validated.prNumber})`,
      summary: summaryLines.join('\n'),
      text: textLines.join('\n'),
    },
  };
}

export function redactSensitiveText(input, extraSecrets = []) {
  let output = String(input);
  output = output.replace(
    /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    '[REDACTED_PRIVATE_KEY]',
  );
  output = output.replace(/\b(?:gh[psour]_[A-Za-z0-9_]+|github_pat_[A-Za-z0-9_]+)\b/g, '[REDACTED_GITHUB_TOKEN]');
  output = output.replace(
    /Bearer\s+[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
    'Bearer [REDACTED_JWT]',
  );
  for (const secret of extraSecrets) {
    if (typeof secret === 'string' && secret.length >= 8) {
      output = output.split(secret).join('[REDACTED]');
    }
  }
  return output;
}

function normalizePem(rawPem) {
  if (typeof rawPem !== 'string' || !rawPem.trim()) {
    throw new Error('GitHub App private key PEM is missing or empty.');
  }
  return rawPem.includes('\\n') && !rawPem.includes('\n') ? rawPem.replace(/\\n/g, '\n') : rawPem;
}

function parseRsaPrivateKey(privateKeyPem) {
  const normalized = normalizePem(privateKeyPem);
  let keyObject;
  try {
    keyObject = createPrivateKey({ key: normalized, format: 'pem' });
  } catch {
    throw new Error('GitHub App private key could not be parsed as a valid PEM key.');
  }
  if (keyObject.type !== 'private' || keyObject.asymmetricKeyType !== 'rsa') {
    throw new Error('GitHub App private key must be an RSA private key.');
  }
  return keyObject;
}

export function createAppJwt({
  appId,
  privateKeyPem,
  now = () => Date.now(),
  lifetimeSeconds = MAX_JWT_LIFETIME_SECONDS,
  clockDriftSeconds = DEFAULT_CLOCK_DRIFT_SECONDS,
}) {
  const appIdStr = typeof appId === 'number' && Number.isSafeInteger(appId) && appId > 0
    ? String(appId)
    : typeof appId === 'string'
      ? appId.trim()
      : '';

  if (!POSITIVE_INT_STRING_RE.test(appIdStr)) {
    throw new Error('GitHub App ID ("appId") must be a positive integer.');
  }
  if (!Number.isSafeInteger(lifetimeSeconds) || lifetimeSeconds <= 0 || lifetimeSeconds > MAX_JWT_LIFETIME_SECONDS) {
    throw new Error(`GitHub App JWT lifetime must be an integer between 1 and ${MAX_JWT_LIFETIME_SECONDS} seconds (9 minutes max).`);
  }
  if (!Number.isSafeInteger(clockDriftSeconds) || clockDriftSeconds < 0 || clockDriftSeconds > 60) {
    throw new Error('GitHub App JWT clockDriftSeconds must be an integer between 0 and 60.');
  }

  const keyObject = parseRsaPrivateKey(privateKeyPem);
  const nowSec = Math.floor(now() / 1000);
  const iat = nowSec - clockDriftSeconds;
  const exp = iat + lifetimeSeconds;

  const headerB64 = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' }), 'utf8').toString('base64url');
  const payloadB64 = Buffer.from(JSON.stringify({ iat, exp, iss: appIdStr }), 'utf8').toString('base64url');
  const signingInput = `${headerB64}.${payloadB64}`;
  const signatureB64 = sign('RSA-SHA256', Buffer.from(signingInput, 'utf8'), keyObject).toString('base64url');

  return `${signingInput}.${signatureB64}`;
}

export function isPathInsideDirectory(candidatePath, directoryPath) {
  const resolvedCandidate = path.resolve(candidatePath);
  const resolvedDir = path.resolve(directoryPath);
  const relative = path.relative(resolvedDir, resolvedCandidate);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

export async function loadVerifierCredentials(environment = process.env, { repoRoot = DEFAULT_REPO_ROOT } = {}) {
  const appId = typeof environment.VERIFIER_GITHUB_APP_ID === 'string' ? environment.VERIFIER_GITHUB_APP_ID.trim() : '';
  const installationId = typeof environment.VERIFIER_GITHUB_INSTALLATION_ID === 'string'
    ? environment.VERIFIER_GITHUB_INSTALLATION_ID.trim()
    : '';
  const keyFile = typeof environment.VERIFIER_GITHUB_PRIVATE_KEY_FILE === 'string'
    ? environment.VERIFIER_GITHUB_PRIVATE_KEY_FILE.trim()
    : '';
  const keyPemEnv = typeof environment.VERIFIER_GITHUB_PRIVATE_KEY_PEM === 'string'
    ? environment.VERIFIER_GITHUB_PRIVATE_KEY_PEM.trim()
    : '';

  if (!POSITIVE_INT_STRING_RE.test(appId)) {
    throw new Error('VERIFIER_GITHUB_APP_ID must be set to the numeric GitHub App ID.');
  }
  if (!POSITIVE_INT_STRING_RE.test(installationId)) {
    throw new Error('VERIFIER_GITHUB_INSTALLATION_ID must be set to the numeric GitHub App installation ID.');
  }
  if (keyFile && keyPemEnv) {
    throw new Error(
      'Specify either VERIFIER_GITHUB_PRIVATE_KEY_FILE or VERIFIER_GITHUB_PRIVATE_KEY_PEM, not both.',
    );
  }
  if (!keyFile && !keyPemEnv) {
    throw new Error(
      'Provide VERIFIER_GITHUB_PRIVATE_KEY_FILE (outside the repository) or VERIFIER_GITHUB_PRIVATE_KEY_PEM.',
    );
  }

  let privateKeyPem;
  if (keyFile) {
    if (!path.isAbsolute(keyFile)) {
      throw new Error('VERIFIER_GITHUB_PRIVATE_KEY_FILE must be an absolute path outside the repository.');
    }
    if (isPathInsideDirectory(keyFile, repoRoot)) {
      throw new Error(
        'Refusing to read VERIFIER_GITHUB_PRIVATE_KEY_FILE from inside the repository; store verifier private keys strictly outside the repo.',
      );
    }
    let resolvedKeyFile;
    try {
      resolvedKeyFile = await realpath(keyFile);
    } catch {
      throw new Error('Unable to resolve VERIFIER_GITHUB_PRIVATE_KEY_FILE at the configured external path.');
    }
    let resolvedRepoRoot;
    try {
      resolvedRepoRoot = await realpath(repoRoot);
    } catch {
      resolvedRepoRoot = path.resolve(repoRoot);
    }
    if (isPathInsideDirectory(resolvedKeyFile, resolvedRepoRoot)) {
      throw new Error(
        'Refusing to read VERIFIER_GITHUB_PRIVATE_KEY_FILE because its resolved target lies inside the repository; store verifier private keys strictly outside the repo.',
      );
    }
    try {
      privateKeyPem = await readFile(resolvedKeyFile, 'utf8');
    } catch {
      throw new Error('Unable to read VERIFIER_GITHUB_PRIVATE_KEY_FILE from the configured external path.');
    }
  } else {
    privateKeyPem = keyPemEnv;
  }

  parseRsaPrivateKey(privateKeyPem);
  return { appId, installationId, privateKeyPem };
}

export function parseNextLinkUrl(linkHeader, apiBaseUrl = DEFAULT_API_BASE_URL) {
  if (typeof linkHeader !== 'string' || !linkHeader.trim()) return null;
  const expectedOrigin = new URL(apiBaseUrl).origin;
  const parts = linkHeader.split(',');
  for (const part of parts) {
    const match = part.match(/<([^>]+)>\s*;\s*rel="next"/i);
    if (match) {
      let parsed;
      try {
        parsed = new URL(match[1]);
      } catch {
        throw new Error('GitHub pagination Link header contained an invalid next URL.');
      }
      if (parsed.origin !== expectedOrigin) {
        throw new Error('Refusing cross-origin pagination URL returned by GitHub Link header.');
      }
      return parsed.href;
    }
  }
  return null;
}

export async function exchangeInstallationToken({
  appId,
  installationId,
  privateKeyPem,
  repository = DEFAULT_REPOSITORY,
  apiBaseUrl = DEFAULT_API_BASE_URL,
  fetchImpl = fetch,
  now = () => Date.now(),
}) {
  const { repo } = validateRepository(repository);
  const installationIdStr = String(installationId || '').trim();
  if (!POSITIVE_INT_STRING_RE.test(installationIdStr)) {
    throw new Error('GitHub App installation ID must be a positive integer.');
  }

  const jwt = createAppJwt({ appId, privateKeyPem, now });
  const baseUrl = apiBaseUrl.replace(/\/+$/, '');
  const endpoint = `${baseUrl}/app/installations/${encodeURIComponent(installationIdStr)}/access_tokens`;

  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${jwt}`,
        'Content-Type': 'application/json',
        'User-Agent': 'healthcrest-independent-verifier',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({
        repositories: [repo],
        permissions: { checks: 'write', pull_requests: 'read' },
      }),
    });
  } catch {
    throw new Error('GitHub App installation access token request failed due to a network or timeout error.');
  }

  if (!response.ok) {
    throw new Error(`GitHub App installation access token request was rejected (HTTP ${response.status}).`);
  }

  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error('GitHub App installation access token response was not valid JSON.');
  }

  if (!isPlainObject(body) || typeof body.token !== 'string' || !body.token.trim()) {
    throw new Error('GitHub App installation access token response did not contain a valid token.');
  }

  return {
    token: body.token,
    expiresAt: typeof body.expires_at === 'string' ? body.expires_at : null,
  };
}

export const MAX_DUPLICATE_CHECK_PAGES = 20;

export async function verifyLivePullRequestState({
  owner,
  repo,
  prNumber,
  expectedHeadSha,
  expectedBaseSha,
  installationToken,
  apiBaseUrl = DEFAULT_API_BASE_URL,
  fetchImpl = fetch,
}) {
  const baseUrl = apiBaseUrl.replace(/\/+$/, '');
  const prEndpoint = `${baseUrl}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(String(prNumber))}`;
  let prResponse;
  try {
    prResponse = await fetchImpl(prEndpoint, {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${installationToken}`,
        'User-Agent': 'healthcrest-independent-verifier',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
  } catch {
    throw new Error('GitHub pull request state query failed due to a network or timeout error.');
  }
  if (!prResponse.ok) {
    throw new Error(`GitHub pull request state query was rejected (HTTP ${prResponse.status}).`);
  }
  let prBody;
  try {
    prBody = await prResponse.json();
  } catch {
    throw new Error('GitHub pull request state response was not valid JSON.');
  }
  if (!isPlainObject(prBody) || typeof prBody.state !== 'string') {
    throw new Error('GitHub pull request state response was malformed.');
  }
  if (prBody.state !== 'open') {
    throw new Error(
      `Refusing to publish check run: PR #${prNumber} is not open (state: "${prBody.state}").`,
    );
  }
  const liveHeadSha = isPlainObject(prBody.head) ? prBody.head.sha : null;
  const liveBaseSha = isPlainObject(prBody.base) ? prBody.base.sha : null;
  if (liveHeadSha !== expectedHeadSha) {
    throw new Error(
      `Stale PR head rejected: live PR #${prNumber} head (${String(liveHeadSha)}) does not match attestation headSha (${expectedHeadSha}).`,
    );
  }
  if (liveBaseSha !== expectedBaseSha) {
    throw new Error(
      `Stale PR base rejected: live PR #${prNumber} base (${String(liveBaseSha)}) does not match attestation baseSha (${expectedBaseSha}).`,
    );
  }
}

export async function publishCheckRun({
  attestation,
  repository = DEFAULT_REPOSITORY,
  expectedHeadSha,
  expectedBaseSha,
  evidenceBytes,
  implementationAuthor,
  maxAgeSeconds,
  rejectDuplicates = false,
  verifyPrState = false,
  credentials,
  apiBaseUrl = DEFAULT_API_BASE_URL,
  fetchImpl = fetch,
  now = () => Date.now(),
  dryRun = false,
}) {
  const { owner, repo, fullName } = validateRepository(repository);
  const payload = buildCheckRunPayload(attestation, {
    expectedHeadSha,
    expectedBaseSha,
    evidenceBytes,
    implementationAuthor,
    maxAgeSeconds,
    now,
  });
  const endpointPath = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/check-runs`;

  if (dryRun) {
    return {
      dryRun: true,
      repository: fullName,
      endpoint: endpointPath,
      checkRunName: payload.name,
      headSha: payload.head_sha,
      conclusion: payload.conclusion,
      prNumber: attestation.prNumber,
      verifiedAt: attestation.verifiedAt,
      verifierIdentity: attestation.verifierIdentity,
      payload,
    };
  }

  if (!isPlainObject(credentials)) {
    throw new Error('Verifier GitHub App credentials are required when not running in --dry-run mode.');
  }

  const { token: installationToken } = await exchangeInstallationToken({
    appId: credentials.appId,
    installationId: credentials.installationId,
    privateKeyPem: credentials.privateKeyPem,
    repository: fullName,
    apiBaseUrl,
    fetchImpl,
    now,
  });

  const baseUrl = apiBaseUrl.replace(/\/+$/, '');

  if (verifyPrState) {
    await verifyLivePullRequestState({
      owner,
      repo,
      prNumber: attestation.prNumber,
      expectedHeadSha: attestation.headSha,
      expectedBaseSha: attestation.baseSha,
      installationToken,
      apiBaseUrl: baseUrl,
      fetchImpl,
    });
  }

  if (rejectDuplicates) {
    let nextUrl = `${baseUrl}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits/${encodeURIComponent(payload.head_sha)}/check-runs?check_name=${encodeURIComponent(CHECK_RUN_NAME)}&per_page=100`;
    let pagesFetched = 0;
    while (nextUrl) {
      if (pagesFetched >= MAX_DUPLICATE_CHECK_PAGES) {
        throw new Error(
          `GitHub duplicate check-run query exceeded maximum pagination bound (${MAX_DUPLICATE_CHECK_PAGES} pages); failing closed.`,
        );
      }
      pagesFetched += 1;
      let existingResponse;
      try {
        existingResponse = await fetchImpl(nextUrl, {
          method: 'GET',
          redirect: 'error',
          signal: AbortSignal.timeout(15_000),
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${installationToken}`,
            'User-Agent': 'healthcrest-independent-verifier',
            'X-GitHub-Api-Version': '2022-11-28',
          },
        });
      } catch {
        throw new Error('GitHub duplicate check-run query failed due to a network or timeout error.');
      }
      if (!existingResponse.ok) {
        throw new Error(`GitHub duplicate check-run query was rejected (HTTP ${existingResponse.status}).`);
      }
      let existingBody;
      try {
        existingBody = await existingResponse.json();
      } catch {
        throw new Error('GitHub duplicate check-run response was not valid JSON.');
      }
      const existingRuns = Array.isArray(existingBody?.check_runs) ? existingBody.check_runs : [];
      const duplicate = existingRuns.find(
        (run) =>
          isPlainObject(run) &&
          run.name === CHECK_RUN_NAME &&
          run.external_id === payload.external_id &&
          run.status === 'completed',
      );
      if (duplicate) {
        throw new Error(
          `Duplicate or replayed check run rejected: "${CHECK_RUN_NAME}" (${payload.external_id}) already exists for commit ${payload.head_sha}.`,
        );
      }
      const linkHeader = typeof existingResponse.headers?.get === 'function'
        ? existingResponse.headers.get('link')
        : null;
      nextUrl = parseNextLinkUrl(linkHeader, baseUrl);
    }
  }

  const endpoint = `${baseUrl}${endpointPath}`;

  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${installationToken}`,
        'Content-Type': 'application/json',
        'User-Agent': 'healthcrest-independent-verifier',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('GitHub Check Run API request failed due to a network or timeout error.');
  }

  if (!response.ok) {
    throw new Error(`GitHub Check Run API request was rejected (HTTP ${response.status}).`);
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('GitHub Check Run API response was not valid JSON.');
  }

  return {
    dryRun: false,
    repository: fullName,
    checkRunId: isPlainObject(result) && Number.isSafeInteger(result.id) ? result.id : null,
    htmlUrl: isPlainObject(result) && typeof result.html_url === 'string' ? result.html_url : null,
    checkRunName: payload.name,
    headSha: payload.head_sha,
    conclusion: payload.conclusion,
    prNumber: attestation.prNumber,
    verifiedAt: attestation.verifiedAt,
    verifierIdentity: attestation.verifierIdentity,
  };
}

export function parseCliArgs(argv) {
  const options = {
    attestationPath: null,
    evidenceFilePath: null,
    repository: null,
    expectedHeadSha: null,
    expectedBaseSha: null,
    implementationAuthor: null,
    maxAgeSeconds: null,
    rejectDuplicates: false,
    dryRun: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--reject-duplicates') {
      options.rejectDuplicates = true;
    } else if (arg === '--max-age-seconds') {
      const raw = argv[++i] ?? null;
      if (!raw || !/^\d+$/.test(raw)) {
        throw new Error('Flag --max-age-seconds requires a non-negative integer value.');
      }
      options.maxAgeSeconds = Number(raw);
    } else if (arg === '--attestation') {
      options.attestationPath = argv[++i] ?? null;
      if (!options.attestationPath) throw new Error('Flag --attestation requires a file path.');
    } else if (arg === '--evidence-file') {
      options.evidenceFilePath = argv[++i] ?? null;
      if (!options.evidenceFilePath) throw new Error('Flag --evidence-file requires a file path.');
    } else if (arg === '--repository') {
      options.repository = argv[++i] ?? null;
      if (!options.repository) throw new Error('Flag --repository requires an owner/repo value.');
    } else if (arg === '--expected-head-sha') {
      options.expectedHeadSha = argv[++i] ?? null;
      if (!options.expectedHeadSha) throw new Error('Flag --expected-head-sha requires a 40-char lowercase hex SHA.');
    } else if (arg === '--expected-base-sha') {
      options.expectedBaseSha = argv[++i] ?? null;
      if (!options.expectedBaseSha) throw new Error('Flag --expected-base-sha requires a 40-char lowercase hex SHA.');
    } else if (arg === '--reject-author') {
      options.implementationAuthor = argv[++i] ?? null;
      if (!options.implementationAuthor) throw new Error('Flag --reject-author requires an actor identifier.');
    } else {
      throw new Error(`Unknown CLI option: ${arg}`);
    }
  }

  return options;
}

export function resolveEffectiveCliOptions(cli) {
  if (cli.dryRun) {
    return {
      ...cli,
      verifyPrState: false,
    };
  }
  if (!cli.expectedHeadSha) {
    throw new Error(
      'Fail-closed live mode requires --expected-head-sha <40-char-sha> (use --dry-run for offline validation).',
    );
  }
  if (cli.maxAgeSeconds === 0) {
    throw new Error(
      'Fail-closed live mode prohibits --max-age-seconds 0; attestations must enforce a bounded freshness window.',
    );
  }
  return {
    ...cli,
    maxAgeSeconds: cli.maxAgeSeconds ?? DEFAULT_MAX_ATTESTATION_AGE_SECONDS,
    rejectDuplicates: true,
    verifyPrState: true,
  };
}

function usageText() {
  return [
    'Usage: node scripts/publish-verifier-check.mjs --attestation <file.json> [options]',
    '',
    'Options:',
    '  --attestation <path>        Path to the verification attestation JSON file (required)',
    '  --expected-head-sha <sha>   Guard: require attestation.headSha to match this exact 40-char SHA (required in live mode)',
    '  --expected-base-sha <sha>   Guard: require attestation.baseSha to match this exact 40-char SHA',
    '  --evidence-file <path>      Guard: cryptographically verify SHA-256 of evidence bundle matches attestation.evidenceDigest',
    '  --reject-author <actor>     Guard: reject if verifierIdentity matches implementation author',
    `  --max-age-seconds <sec>     Guard: reject attestations older than <sec> seconds (live default: ${DEFAULT_MAX_ATTESTATION_AGE_SECONDS}; 0 prohibited in live mode)`,
    '  --reject-duplicates         Guard: paginated duplicate check-run guard (always ON in live mode)',
    `  --repository <owner/repo>   Target repository (default: ${DEFAULT_REPOSITORY})`,
    '  --dry-run                   Validate attestation & print redacted Check Run payload without contacting GitHub',
    '  -h, --help                  Show this usage message',
    '',
    'Environment (required only without --dry-run; keys MUST live outside the repository):',
    '  VERIFIER_GITHUB_APP_ID',
    '  VERIFIER_GITHUB_INSTALLATION_ID',
    '  VERIFIER_GITHUB_PRIVATE_KEY_FILE  (or VERIFIER_GITHUB_PRIVATE_KEY_PEM)',
  ].join('\n');
}

async function main() {
  try {
    const parsedCli = parseCliArgs(process.argv.slice(2));
    if (parsedCli.help) {
      console.log(usageText());
      return;
    }
    if (!parsedCli.attestationPath) {
      throw new Error('Missing required flag --attestation <file.json>. Use --help for usage.');
    }
    const cli = resolveEffectiveCliOptions(parsedCli);

    let rawJson;
    try {
      rawJson = await readFile(cli.attestationPath, 'utf8');
    } catch {
      throw new Error(`Unable to read attestation file at "${cli.attestationPath}".`);
    }

    let attestation;
    try {
      attestation = JSON.parse(rawJson);
    } catch {
      throw new Error('Attestation file does not contain valid JSON.');
    }

    let evidenceBytes = null;
    if (cli.evidenceFilePath) {
      try {
        evidenceBytes = await readFile(cli.evidenceFilePath);
      } catch {
        throw new Error(`Unable to read evidence bundle file at "${cli.evidenceFilePath}".`);
      }
    }

    const repository = cli.repository || process.env.VERIFIER_GITHUB_REPOSITORY || DEFAULT_REPOSITORY;
    const credentials = cli.dryRun ? null : await loadVerifierCredentials(process.env);
    const result = await publishCheckRun({
      attestation,
      repository,
      expectedHeadSha: cli.expectedHeadSha,
      expectedBaseSha: cli.expectedBaseSha,
      evidenceBytes,
      implementationAuthor: cli.implementationAuthor,
      maxAgeSeconds: cli.maxAgeSeconds,
      rejectDuplicates: cli.rejectDuplicates,
      verifyPrState: cli.verifyPrState,
      credentials,
      dryRun: cli.dryRun,
    });

    const serialized = redactSensitiveText(JSON.stringify(result, null, 2));
    console.log(serialized);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected verifier publisher failure.';
    console.error(redactSensitiveText(message));
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main();
}
