import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Authoritative frozen Body Scanner asset hashes (updated 8 December 2026 via
 * owner-authorised PR #175 female illustration upgrade; previous female asset
 * `0526596ee38b6cee620567557e14ddf51b9eaca18b025a63860ed32fb737d6aa` remains
 * recoverable from Git at `01908471a64c127b16fee453b817b42aa5b22ae1`).
 */
const PROTECTED_BODY_SCANNER_ASSETS = {
  'components/BodyScanExplorer.tsx':
    'af6535cf8a307dc8eff32a277e80fd725bf4c5336d779941a0ccdae2476bb686',
  'public/media/body-scan-female.webp':
    '46f2a9cc7c5e1e69cc2e88daeb8d3d6a614e83c7fe481e30ed4c0725b6994116',
  'public/media/body-scan-male.webp':
    'eac28048c1100553b6875f6ef286efaf7aa2791acd95617909b3aa5b2e1ca8b6',
};

const FORBIDDEN_WEBP_METADATA_CHUNKS = new Set(['EXIF', 'XMP ', 'ICCP']);
const MAX_WEBP_BYTES = 150 * 1024;

function sha256File(relPath) {
  const fullPath = path.join(repoRoot, relPath);
  const bytes = fs.readFileSync(fullPath);
  return {
    bytes,
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  };
}

function parseWebpChunks(bytes) {
  assert.ok(bytes.length >= 12, 'WebP file must be at least 12 bytes');
  assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF', 'Missing RIFF signature');
  assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP', 'Missing WEBP signature');
  const riffSize = bytes.readUInt32LE(4);
  assert.equal(
    riffSize,
    bytes.length - 8,
    `RIFF length ${riffSize} must equal file size minus 8 (${bytes.length - 8}) with zero trailing bytes`,
  );

  const chunks = [];
  let offset = 12;
  while (offset < bytes.length) {
    assert.ok(offset + 8 <= bytes.length, `Truncated WebP chunk header at offset ${offset}`);
    const type = bytes.subarray(offset, offset + 4).toString('ascii');
    const size = bytes.readUInt32LE(offset + 4);
    const nextOffset = offset + 8 + size + (size & 1);
    assert.ok(nextOffset <= bytes.length, `Truncated WebP chunk ${type} at offset ${offset}`);
    chunks.push({ type, size });
    offset = nextOffset;
  }
  assert.equal(offset, bytes.length, 'WebP container must have zero trailing bytes');
  return chunks;
}

for (const [relPath, expectedSha256] of Object.entries(PROTECTED_BODY_SCANNER_ASSETS)) {
  test(`protected Body Scanner asset SHA-256 matches frozen baseline: ${relPath}`, () => {
    const { sha256 } = sha256File(relPath);
    assert.equal(
      sha256,
      expectedSha256,
      `${relPath} hash changed without explicit owner authorisation`,
    );
  });
}

for (const webpPath of ['public/media/body-scan-female.webp', 'public/media/body-scan-male.webp']) {
  test(`protected Body Scanner WebP container is valid, bounded and metadata-free: ${webpPath}`, () => {
    const { bytes } = sha256File(webpPath);
    assert.ok(
      bytes.length <= MAX_WEBP_BYTES,
      `${webpPath} exceeds ${MAX_WEBP_BYTES} bytes (${bytes.length})`,
    );
    const chunks = parseWebpChunks(bytes);
    const forbidden = chunks.filter((chunk) => FORBIDDEN_WEBP_METADATA_CHUNKS.has(chunk.type));
    assert.deepEqual(
      forbidden,
      [],
      `${webpPath} contains forbidden metadata chunks: ${forbidden.map((c) => c.type).join(', ')}`,
    );
  });
}
