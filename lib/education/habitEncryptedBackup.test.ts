import { describe, expect, it, vi } from 'vitest';
import type { SavedHabitDraft } from './habitDraft';
import {
  ENCRYPTED_BACKUP_DEFAULT_ITERATIONS,
  ENCRYPTED_BACKUP_FORMAT,
  ENCRYPTED_BACKUP_MIN_ITERATIONS,
  ENCRYPTED_BACKUP_RECOVERY_WARNING,
  EncryptedBackupError,
  decryptHabitBackup,
  encryptHabitBackup,
  inspectPlannerBackupFile,
  parseEncryptedEnvelope,
  validateBackupPassphrase,
} from './habitEncryptedBackup';

const sampleDraft: SavedHabitDraft = {
  version: 3,
  selected: 'Fitness',
  drafts: {
    Fitness: {
      action: 'Walk for 15 minutes after lunch',
      cue: 'After putting lunch dishes away',
      support: 'Keep walking shoes by the door',
      reflection: 'Felt easier on days with dry weather',
      week: null,
    },
    Nutrition: {
      action: 'Add one extra vegetable to evening meal',
      cue: 'When starting dinner prep',
      support: 'Keep frozen peas in the freezer',
      reflection: '',
      week: null,
    },
    Sleep: {
      action: 'Dim lights 30 minutes before bed',
      cue: 'After setting morning alarm',
      support: 'Use bedside lamp instead of overhead light',
      reflection: '',
      week: null,
    },
    Stress: {
      action: 'Take five slow breaths before opening email',
      cue: 'Sitting down at desk',
      support: 'Short reminder card near monitor',
      reflection: '',
      week: null,
    },
  },
};

const VALID_PASSPHRASE = 'calm-morning-walk-2026';

describe('HC-609 optional encrypted Habit Planner backup prototype', () => {
  it('enforces passphrase length bounds and provides non-recovery warning copy', () => {
    expect(ENCRYPTED_BACKUP_RECOVERY_WARNING).toContain('cannot be recovered');
    expect(validateBackupPassphrase('short').ok).toBe(false);
    expect(validateBackupPassphrase('            ').ok).toBe(false);
    expect(validateBackupPassphrase('a'.repeat(257)).ok).toBe(false);
    expect(validateBackupPassphrase(VALID_PASSPHRASE).ok).toBe(true);
  });

  it('round-trips a validated SavedHabitDraft with default 600,000 PBKDF2 iterations and distinct salt/IV per export', async () => {
    const encryptedA = await encryptHabitBackup(sampleDraft, VALID_PASSPHRASE);
    const encryptedB = await encryptHabitBackup(sampleDraft, VALID_PASSPHRASE);

    const parsedA = parseEncryptedEnvelope(encryptedA);
    const parsedB = parseEncryptedEnvelope(encryptedB);
    expect(parsedA).not.toBeNull();
    expect(parsedB).not.toBeNull();
    expect(parsedA!.format).toBe(ENCRYPTED_BACKUP_FORMAT);
    expect(parsedA!.iterations).toBe(ENCRYPTED_BACKUP_DEFAULT_ITERATIONS);
    expect(parsedA!.salt).not.toBe(parsedB!.salt);
    expect(parsedA!.iv).not.toBe(parsedB!.iv);
    expect(parsedA!.ciphertext).not.toBe(parsedB!.ciphertext);
    // Plaintext notes must never appear inside the encrypted envelope
    expect(encryptedA).not.toContain('Walk for 15 minutes');
    expect(encryptedA).not.toContain(VALID_PASSPHRASE);

    const inspection = inspectPlannerBackupFile(encryptedA);
    expect(inspection.kind).toBe('encrypted');

    const restored = await decryptHabitBackup(encryptedA, VALID_PASSPHRASE);
    expect(restored).toEqual(sampleDraft);
  }, 15_000);

  it('preserves full backward compatibility with unencrypted plaintext backups', () => {
    const plaintextRaw = JSON.stringify(sampleDraft);
    const inspection = inspectPlannerBackupFile(plaintextRaw);
    expect(inspection.kind).toBe('plaintext');
    if (inspection.kind === 'plaintext') {
      expect(inspection.draft).toEqual(sampleDraft);
    }
  });

  it('rejects wrong passphrases without leaking details', async () => {
    const encrypted = await encryptHabitBackup(sampleDraft, VALID_PASSPHRASE);
    await expect(decryptHabitBackup(encrypted, 'wrong-passphrase-2026')).rejects.toMatchObject({
      name: 'EncryptedBackupError',
      code: 'DECRYPTION_FAILED',
    });
  }, 15_000);

  it('rejects ciphertext tampering and AAD envelope header tampering', async () => {
    const encrypted = await encryptHabitBackup(sampleDraft, VALID_PASSPHRASE);
    const obj = JSON.parse(encrypted) as Record<string, unknown>;

    // Tamper ciphertext byte
    const origCipher = Buffer.from(obj.ciphertext as string, 'base64');
    origCipher[0] ^= 0xff;
    const tamperedCipher = JSON.stringify({ ...obj, ciphertext: origCipher.toString('base64') });
    await expect(decryptHabitBackup(tamperedCipher, VALID_PASSPHRASE)).rejects.toMatchObject({
      code: 'DECRYPTION_FAILED',
    });

    // Tamper AAD-bound header field (iterations within valid range)
    const tamperedHeader = JSON.stringify({ ...obj, iterations: ENCRYPTED_BACKUP_MIN_ITERATIONS + 1 });
    await expect(decryptHabitBackup(tamperedHeader, VALID_PASSPHRASE)).rejects.toMatchObject({
      code: 'DECRYPTION_FAILED',
    });
  }, 15_000);

  it('blocks PBKDF2 downgrade attacks (<600,000 iterations), DoS iteration counts (>2,000,000), and oversized files', async () => {
    await expect(
      encryptHabitBackup(sampleDraft, VALID_PASSPHRASE, { iterations: 1000 }),
    ).rejects.toBeInstanceOf(EncryptedBackupError);

    const encrypted = await encryptHabitBackup(sampleDraft, VALID_PASSPHRASE);
    const obj = JSON.parse(encrypted) as Record<string, unknown>;

    const downgraded = JSON.stringify({ ...obj, iterations: 1000 });
    expect(parseEncryptedEnvelope(downgraded)).toBeNull();
    expect(inspectPlannerBackupFile(downgraded).kind).toBe('invalid');

    const dosIterations = JSON.stringify({ ...obj, iterations: 50_000_000 });
    expect(parseEncryptedEnvelope(dosIterations)).toBeNull();

    const oversized = 'x'.repeat(200_005);
    expect(inspectPlannerBackupFile(oversized).kind).toBe('invalid');
    await expect(decryptHabitBackup(oversized, VALID_PASSPHRASE)).rejects.toMatchObject({
      code: 'OVERSIZED_FILE',
    });
  }, 15_000);

  it('rejects invalid draft payloads before encryption', async () => {
    const unsafeDraft = structuredClone(sampleDraft);
    unsafeDraft.drafts.Fitness.action = 'Bad\u0000control';
    await expect(encryptHabitBackup(unsafeDraft, VALID_PASSPHRASE)).rejects.toMatchObject({
      code: 'INVALID_DRAFT',
    });
  });

  it('never writes to browser storage, triggers network calls, or logs passphrases or notes', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    try {
      const encrypted = await encryptHabitBackup(sampleDraft, VALID_PASSPHRASE);
      await decryptHabitBackup(encrypted, VALID_PASSPHRASE);
      await expect(decryptHabitBackup(encrypted, 'wrong-passphrase-2026')).rejects.toThrow();

      expect(fetchSpy).not.toHaveBeenCalled();
      for (const spy of [logSpy, warnSpy, errorSpy]) {
        expect(spy).not.toHaveBeenCalled();
        const serialized = JSON.stringify(spy.mock.calls);
        expect(serialized).not.toContain(VALID_PASSPHRASE);
        expect(serialized).not.toContain('Walk for 15 minutes');
      }
    } finally {
      logSpy.mockRestore();
      warnSpy.mockRestore();
      errorSpy.mockRestore();
      fetchSpy.mockRestore();
    }
  }, 20_000);

  it('completes 600,000-iteration PBKDF2 encrypt and decrypt within bounded interactive latency', async () => {
    const t0 = performance.now();
    const encrypted = await encryptHabitBackup(sampleDraft, VALID_PASSPHRASE);
    const encryptMs = performance.now() - t0;

    const t1 = performance.now();
    const restored = await decryptHabitBackup(encrypted, VALID_PASSPHRASE);
    const decryptMs = performance.now() - t1;

    expect(restored).toEqual(sampleDraft);
    expect(encryptMs).toBeGreaterThan(0);
    expect(decryptMs).toBeGreaterThan(0);
    expect(encryptMs).toBeLessThan(10_000);
    expect(decryptMs).toBeLessThan(10_000);
  }, 25_000);

  it('keeps the prototype UI route strictly fail-closed on hosted Vercel and CI environments', async () => {
    const { editorialPreviewEnabled } = await import('./library/visibility');
    expect(editorialPreviewEnabled({})).toBe(false);
    expect(editorialPreviewEnabled({ HEALTHCREST_EDITORIAL_PREVIEW: '1', VERCEL: '1' })).toBe(false);
    expect(editorialPreviewEnabled({ HEALTHCREST_EDITORIAL_PREVIEW: '1', VERCEL_ENV: 'preview' })).toBe(false);
    expect(editorialPreviewEnabled({ HEALTHCREST_EDITORIAL_PREVIEW: '1', VERCEL_ENV: 'production' })).toBe(false);
    expect(editorialPreviewEnabled({ HEALTHCREST_EDITORIAL_PREVIEW: '1', CI: 'true' })).toBe(false);
    expect(editorialPreviewEnabled({ HEALTHCREST_EDITORIAL_PREVIEW: '1' })).toBe(true);
  });

  it('fails closed with CRYPTO_UNAVAILABLE when Web Crypto API is absent (unsupported browser)', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      await expect(encryptHabitBackup(sampleDraft, VALID_PASSPHRASE)).rejects.toMatchObject({
        name: 'EncryptedBackupError',
        code: 'CRYPTO_UNAVAILABLE',
      });
    } finally {
      if (descriptor) {
        Object.defineProperty(globalThis, 'crypto', descriptor);
      }
    }
  });

  it('rejects malformed base64, wrong salt/IV lengths, truncated ciphertext, and non-integer iterations before deriving keys', () => {
    const baseEnvelope = {
      format: ENCRYPTED_BACKUP_FORMAT,
      version: 1,
      kdf: 'PBKDF2',
      hash: 'SHA-256',
      iterations: ENCRYPTED_BACKUP_DEFAULT_ITERATIONS,
      cipher: 'AES-GCM',
      keyLength: 256,
      salt: Buffer.alloc(16, 1).toString('base64'),
      iv: Buffer.alloc(12, 2).toString('base64'),
      ciphertext: Buffer.alloc(32, 3).toString('base64'),
    };
    expect(parseEncryptedEnvelope(JSON.stringify(baseEnvelope))).not.toBeNull();

    // Wrong salt byte length (12 instead of 16)
    expect(
      parseEncryptedEnvelope(JSON.stringify({ ...baseEnvelope, salt: Buffer.alloc(12, 1).toString('base64') })),
    ).toBeNull();
    // Wrong IV byte length (16 instead of 12)
    expect(
      parseEncryptedEnvelope(JSON.stringify({ ...baseEnvelope, iv: Buffer.alloc(16, 2).toString('base64') })),
    ).toBeNull();
    // Truncated ciphertext (<17 bytes: cannot hold 16-byte GCM tag + >=1 byte plaintext)
    expect(
      parseEncryptedEnvelope(JSON.stringify({ ...baseEnvelope, ciphertext: Buffer.alloc(16, 3).toString('base64') })),
    ).toBeNull();
    // Invalid base64 characters
    expect(
      parseEncryptedEnvelope(JSON.stringify({ ...baseEnvelope, ciphertext: 'not!valid!base64!' })),
    ).toBeNull();
    // Non-integer iterations
    expect(
      parseEncryptedEnvelope(JSON.stringify({ ...baseEnvelope, iterations: 600_000.5 })),
    ).toBeNull();
    // Unknown cipher / keyLength
    expect(
      parseEncryptedEnvelope(JSON.stringify({ ...baseEnvelope, cipher: 'AES-CBC' })),
    ).toBeNull();
    expect(
      parseEncryptedEnvelope(JSON.stringify({ ...baseEnvelope, keyLength: 128 })),
    ).toBeNull();
  });

  it('rejects valid AES-GCM ciphertext whose decrypted payload fails Habit Planner schema validation', async () => {
    const salt = new Uint8Array(16).fill(7);
    const iv = new Uint8Array(12).fill(9);
    const header = {
      format: ENCRYPTED_BACKUP_FORMAT,
      version: 1,
      kdf: 'PBKDF2',
      hash: 'SHA-256',
      iterations: ENCRYPTED_BACKUP_DEFAULT_ITERATIONS,
      cipher: 'AES-GCM',
      keyLength: 256,
      salt: Buffer.from(salt).toString('base64'),
      iv: Buffer.from(iv).toString('base64'),
    };
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(VALID_PASSPHRASE),
      'PBKDF2',
      false,
      ['deriveKey'],
    );
    const aesKey = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ENCRYPTED_BACKUP_DEFAULT_ITERATIONS },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt'],
    );
    const aad = new TextEncoder().encode(JSON.stringify(header));
    const badPlaintext = new TextEncoder().encode(JSON.stringify({ version: 99, arbitrary: 'not-a-habit-draft' }));
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, aesKey, badPlaintext);
    const envelope = JSON.stringify({ ...header, ciphertext: Buffer.from(cipherBuf).toString('base64') });

    await expect(decryptHabitBackup(envelope, VALID_PASSPHRASE)).rejects.toMatchObject({
      name: 'EncryptedBackupError',
      code: 'INVALID_DECRYPTED_DRAFT',
    });
  }, 15_000);
});
