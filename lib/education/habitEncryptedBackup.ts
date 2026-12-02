import { parseSavedHabitDraft, type SavedHabitDraft } from './habitDraft';

export const ENCRYPTED_BACKUP_FORMAT = 'healthcrest-encrypted-habit-backup' as const;
export const ENCRYPTED_BACKUP_VERSION = 1 as const;
export const ENCRYPTED_BACKUP_MIN_PASSPHRASE_LENGTH = 12;
export const ENCRYPTED_BACKUP_MAX_PASSPHRASE_LENGTH = 256;
export const ENCRYPTED_BACKUP_MAX_BYTES = 200_000;
export const ENCRYPTED_BACKUP_DEFAULT_ITERATIONS = 600_000;
export const ENCRYPTED_BACKUP_MIN_ITERATIONS = 600_000;
export const ENCRYPTED_BACKUP_MAX_ITERATIONS = 2_000_000;

const SALT_BYTES = 16;
const IV_BYTES = 12;

export const ENCRYPTED_BACKUP_RECOVERY_WARNING =
  'Healthcrest never stores your backup or passphrase. If you forget your passphrase, this encrypted file cannot be recovered or decrypted.';

export type EncryptedHabitBackupEnvelope = {
  format: typeof ENCRYPTED_BACKUP_FORMAT;
  version: typeof ENCRYPTED_BACKUP_VERSION;
  kdf: 'PBKDF2';
  hash: 'SHA-256';
  iterations: number;
  cipher: 'AES-GCM';
  keyLength: 256;
  salt: string;
  iv: string;
  ciphertext: string;
};

export type BackupInspection =
  | { kind: 'plaintext'; draft: SavedHabitDraft }
  | { kind: 'encrypted'; envelope: EncryptedHabitBackupEnvelope }
  | { kind: 'invalid'; reason: string };

export type EncryptedBackupErrorCode =
  | 'CRYPTO_UNAVAILABLE'
  | 'WEAK_PASSPHRASE'
  | 'INVALID_DRAFT'
  | 'OVERSIZED_FILE'
  | 'INVALID_ENVELOPE'
  | 'UNSUPPORTED_ITERATIONS'
  | 'DECRYPTION_FAILED'
  | 'INVALID_DECRYPTED_DRAFT';

export class EncryptedBackupError extends Error {
  readonly code: EncryptedBackupErrorCode;

  constructor(code: EncryptedBackupErrorCode, message: string) {
    super(message);
    this.name = 'EncryptedBackupError';
    this.code = code;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function requireWebCrypto(): Crypto {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.subtle || typeof cryptoApi.getRandomValues !== 'function') {
    throw new EncryptedBackupError(
      'CRYPTO_UNAVAILABLE',
      'Your browser does not provide the Web Crypto API required for local encrypted backups.',
    );
  }
  return cryptoApi;
}

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(encoded: string): Uint8Array | null {
  if (typeof encoded !== 'string' || encoded.length === 0 || encoded.length > ENCRYPTED_BACKUP_MAX_BYTES) {
    return null;
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4 !== 0) {
    return null;
  }
  try {
    if (typeof Buffer !== 'undefined') {
      const buf = Buffer.from(encoded, 'base64');
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function encodeEnvelopeAad(envelope: Omit<EncryptedHabitBackupEnvelope, 'ciphertext'>): Uint8Array<ArrayBuffer> {
  const canonical = JSON.stringify({
    format: envelope.format,
    version: envelope.version,
    kdf: envelope.kdf,
    hash: envelope.hash,
    iterations: envelope.iterations,
    cipher: envelope.cipher,
    keyLength: envelope.keyLength,
    salt: envelope.salt,
    iv: envelope.iv,
  });
  return new TextEncoder().encode(canonical);
}

function toOwnedBuffer(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy;
}

export function validateBackupPassphrase(passphrase: string): { ok: true } | { ok: false; reason: string } {
  if (typeof passphrase !== 'string') {
    return { ok: false, reason: 'Enter a passphrase to protect your backup.' };
  }
  if (passphrase.trim().length < ENCRYPTED_BACKUP_MIN_PASSPHRASE_LENGTH) {
    return {
      ok: false,
      reason: `Use at least ${ENCRYPTED_BACKUP_MIN_PASSPHRASE_LENGTH} non-whitespace characters for your backup passphrase.`,
    };
  }
  if (passphrase.length > ENCRYPTED_BACKUP_MAX_PASSPHRASE_LENGTH) {
    return {
      ok: false,
      reason: `Keep your passphrase under ${ENCRYPTED_BACKUP_MAX_PASSPHRASE_LENGTH} characters.`,
    };
  }
  return { ok: true };
}

async function deriveAesKey(
  cryptoApi: Crypto,
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  usages: KeyUsage[],
): Promise<CryptoKey> {
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  return cryptoApi.subtle.deriveKey(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: toOwnedBuffer(salt),
      iterations,
    },
    keyMaterial,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    usages,
  );
}

export function parseEncryptedEnvelope(raw: string): EncryptedHabitBackupEnvelope | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > ENCRYPTED_BACKUP_MAX_BYTES) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  if (
    parsed.format !== ENCRYPTED_BACKUP_FORMAT ||
    parsed.version !== ENCRYPTED_BACKUP_VERSION ||
    parsed.kdf !== 'PBKDF2' ||
    parsed.hash !== 'SHA-256' ||
    parsed.cipher !== 'AES-GCM' ||
    parsed.keyLength !== 256
  ) {
    return null;
  }
  if (
    typeof parsed.iterations !== 'number' ||
    !Number.isInteger(parsed.iterations) ||
    parsed.iterations < ENCRYPTED_BACKUP_MIN_ITERATIONS ||
    parsed.iterations > ENCRYPTED_BACKUP_MAX_ITERATIONS
  ) {
    return null;
  }
  if (
    typeof parsed.salt !== 'string' ||
    typeof parsed.iv !== 'string' ||
    typeof parsed.ciphertext !== 'string'
  ) {
    return null;
  }
  const saltBytes = fromBase64(parsed.salt);
  const ivBytes = fromBase64(parsed.iv);
  const cipherBytes = fromBase64(parsed.ciphertext);
  if (!saltBytes || saltBytes.byteLength !== SALT_BYTES) return null;
  if (!ivBytes || ivBytes.byteLength !== IV_BYTES) return null;
  // AES-GCM outputs at least a 16-byte authentication tag
  if (!cipherBytes || cipherBytes.byteLength < 17) return null;

  return {
    format: ENCRYPTED_BACKUP_FORMAT,
    version: ENCRYPTED_BACKUP_VERSION,
    kdf: 'PBKDF2',
    hash: 'SHA-256',
    iterations: parsed.iterations,
    cipher: 'AES-GCM',
    keyLength: 256,
    salt: parsed.salt,
    iv: parsed.iv,
    ciphertext: parsed.ciphertext,
  };
}

/**
 * Inspects a user-selected backup file without persisting or transmitting anything.
 * Preserves full backward compatibility with existing unencrypted v1/v2/v3 Habit Planner backups.
 */
export function inspectPlannerBackupFile(raw: string): BackupInspection {
  if (typeof raw !== 'string' || raw.length === 0) {
    return { kind: 'invalid', reason: 'Backup file is empty.' };
  }
  if (raw.length > ENCRYPTED_BACKUP_MAX_BYTES) {
    return { kind: 'invalid', reason: 'Backup file exceeds the maximum supported size.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { kind: 'invalid', reason: 'Backup file is not valid JSON.' };
  }

  if (isRecord(parsed) && parsed.format === ENCRYPTED_BACKUP_FORMAT) {
    const envelope = parseEncryptedEnvelope(raw);
    if (!envelope) {
      return {
        kind: 'invalid',
        reason: 'Encrypted backup header is malformed, unsupported, or uses unsafe parameters.',
      };
    }
    return { kind: 'encrypted', envelope };
  }

  const plaintext = parseSavedHabitDraft(raw);
  if (plaintext) {
    return { kind: 'plaintext', draft: plaintext };
  }

  return { kind: 'invalid', reason: 'Backup file does not match a valid Healthcrest Habit Planner backup.' };
}

/**
 * Encrypts a validated SavedHabitDraft purely in memory using Web Crypto PBKDF2-SHA256 + AES-256-GCM.
 * Never writes to browser storage and never performs network I/O.
 */
export async function encryptHabitBackup(
  draft: SavedHabitDraft,
  passphrase: string,
  options?: { iterations?: number },
): Promise<string> {
  const cryptoApi = requireWebCrypto();

  const passphraseCheck = validateBackupPassphrase(passphrase);
  if (!passphraseCheck.ok) {
    throw new EncryptedBackupError('WEAK_PASSPHRASE', passphraseCheck.reason);
  }

  const serializedDraft = JSON.stringify(draft);
  const validatedDraft = parseSavedHabitDraft(serializedDraft);
  if (!validatedDraft) {
    throw new EncryptedBackupError('INVALID_DRAFT', 'Habit plan data failed schema validation before encryption.');
  }

  const iterations = options?.iterations ?? ENCRYPTED_BACKUP_DEFAULT_ITERATIONS;
  if (
    !Number.isInteger(iterations) ||
    iterations < ENCRYPTED_BACKUP_MIN_ITERATIONS ||
    iterations > ENCRYPTED_BACKUP_MAX_ITERATIONS
  ) {
    throw new EncryptedBackupError(
      'UNSUPPORTED_ITERATIONS',
      `Key derivation iterations must be an integer between ${ENCRYPTED_BACKUP_MIN_ITERATIONS} and ${ENCRYPTED_BACKUP_MAX_ITERATIONS}.`,
    );
  }

  const salt = new Uint8Array(SALT_BYTES);
  const iv = new Uint8Array(IV_BYTES);
  cryptoApi.getRandomValues(salt);
  cryptoApi.getRandomValues(iv);

  const header: Omit<EncryptedHabitBackupEnvelope, 'ciphertext'> = {
    format: ENCRYPTED_BACKUP_FORMAT,
    version: ENCRYPTED_BACKUP_VERSION,
    kdf: 'PBKDF2',
    hash: 'SHA-256',
    iterations,
    cipher: 'AES-GCM',
    keyLength: 256,
    salt: toBase64(salt),
    iv: toBase64(iv),
  };

  const key = await deriveAesKey(cryptoApi, passphrase, salt, iterations, ['encrypt']);
  const plaintextBytes = new TextEncoder().encode(JSON.stringify(validatedDraft));
  const encryptedBuffer = await cryptoApi.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toOwnedBuffer(iv),
      additionalData: encodeEnvelopeAad(header),
    },
    key,
    plaintextBytes,
  );

  const envelope: EncryptedHabitBackupEnvelope = {
    ...header,
    ciphertext: toBase64(new Uint8Array(encryptedBuffer)),
  };

  const output = JSON.stringify(envelope, null, 2);
  if (output.length > ENCRYPTED_BACKUP_MAX_BYTES) {
    throw new EncryptedBackupError('OVERSIZED_FILE', 'Encrypted backup exceeded maximum allowed file size.');
  }
  return output;
}

/**
 * Decrypts and validates an encrypted Healthcrest Habit Planner backup purely in memory.
 */
export async function decryptHabitBackup(raw: string, passphrase: string): Promise<SavedHabitDraft> {
  const cryptoApi = requireWebCrypto();

  if (typeof raw !== 'string' || raw.length > ENCRYPTED_BACKUP_MAX_BYTES) {
    throw new EncryptedBackupError('OVERSIZED_FILE', 'Backup file exceeds the maximum supported size.');
  }

  const envelope = parseEncryptedEnvelope(raw);
  if (!envelope) {
    throw new EncryptedBackupError('INVALID_ENVELOPE', 'Backup file is not a valid encrypted Healthcrest backup.');
  }

  if (typeof passphrase !== 'string' || passphrase.length === 0 || passphrase.length > ENCRYPTED_BACKUP_MAX_PASSPHRASE_LENGTH) {
    throw new EncryptedBackupError('DECRYPTION_FAILED', 'Passphrase could not unlock this backup.');
  }

  const salt = fromBase64(envelope.salt);
  const iv = fromBase64(envelope.iv);
  const ciphertext = fromBase64(envelope.ciphertext);
  if (!salt || !iv || !ciphertext) {
    throw new EncryptedBackupError('INVALID_ENVELOPE', 'Encrypted backup payload encoding is invalid.');
  }

  const key = await deriveAesKey(cryptoApi, passphrase, salt, envelope.iterations, ['decrypt']);
  let decryptedBuffer: ArrayBuffer;
  try {
    decryptedBuffer = await cryptoApi.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toOwnedBuffer(iv),
        additionalData: encodeEnvelopeAad(envelope),
      },
      key,
      toOwnedBuffer(ciphertext),
    );
  } catch {
    throw new EncryptedBackupError(
      'DECRYPTION_FAILED',
      'Could not unlock this backup. Check your passphrase or confirm the file has not been altered.',
    );
  }

  const decryptedText = new TextDecoder('utf-8', { fatal: false }).decode(decryptedBuffer);
  const draft = parseSavedHabitDraft(decryptedText);
  if (!draft) {
    throw new EncryptedBackupError(
      'INVALID_DECRYPTED_DRAFT',
      'Decrypted content did not match a valid Healthcrest Habit Planner schema.',
    );
  }

  return draft;
}
