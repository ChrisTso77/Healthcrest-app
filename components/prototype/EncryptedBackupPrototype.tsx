'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { HabitPillar, SavedHabitDraft } from '@/lib/education/habitDraft';
import {
  ENCRYPTED_BACKUP_DEFAULT_ITERATIONS,
  ENCRYPTED_BACKUP_MAX_BYTES,
  ENCRYPTED_BACKUP_MIN_PASSPHRASE_LENGTH,
  ENCRYPTED_BACKUP_RECOVERY_WARNING,
  EncryptedBackupError,
  decryptHabitBackup,
  encryptHabitBackup,
  inspectPlannerBackupFile,
  validateBackupPassphrase,
  type EncryptedHabitBackupEnvelope,
} from '@/lib/education/habitEncryptedBackup';

const PILLAR_LABELS: Record<HabitPillar, string> = {
  Fitness: 'Movement',
  Nutrition: 'Food',
  Sleep: 'Sleep',
  Stress: 'Stress & support',
};

const INITIAL_SAMPLE_PLAN: SavedHabitDraft = {
  version: 3,
  selected: 'Fitness',
  drafts: {
    Fitness: {
      action: 'Take a 15-minute walk after lunch three days this week',
      cue: 'Right after washing lunch dishes',
      support: 'Keep trainers by the front door',
      reflection: 'Synthetic prototype note — never stored in browser storage.',
      week: null,
    },
    Nutrition: {
      action: 'Add one extra portion of frozen or fresh vegetables to dinner',
      cue: 'When starting evening meal prep',
      support: 'Keep frozen peas and spinach on hand',
      reflection: '',
      week: null,
    },
    Sleep: {
      action: 'Dim overhead lights 30 minutes before bed',
      cue: 'After setting tomorrow morning alarm',
      support: 'Use bedside lamp while reading',
      reflection: '',
      week: null,
    },
    Stress: {
      action: 'Pause for five slow breaths before opening morning inbox',
      cue: 'Sitting down at the desk',
      support: 'Small reminder card beside monitor',
      reflection: '',
      week: null,
    },
  },
};

type LoadedBackupState =
  | { kind: 'none' }
  | { kind: 'plaintext'; fileName: string; draft: SavedHabitDraft }
  | {
      kind: 'encrypted-locked';
      fileName: string;
      raw: string;
      envelope: EncryptedHabitBackupEnvelope;
    }
  | {
      kind: 'encrypted-unlocked';
      fileName: string;
      draft: SavedHabitDraft;
      decryptMs: number;
    };

export function EncryptedBackupPrototype() {
  const id = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const restoreSeqRef = useRef(0);

  useEffect(
    () => () => {
      restoreSeqRef.current += 1;
    },
    [],
  );

  // In-memory synthetic plan only (Model 2: zero localStorage/sessionStorage persistence)
  const [plan, setPlan] = useState<SavedHabitDraft>(() => structuredClone(INITIAL_SAMPLE_PLAN));

  // Export state
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [showExportPassphrase, setShowExportPassphrase] = useState(false);
  const [showConfirmPassphrase, setShowConfirmPassphrase] = useState(false);
  const [isEncrypting, setIsEncrypting] = useState(false);
  const [exportStatus, setExportStatus] = useState('');
  const [exportError, setExportError] = useState('');
  const [lastExport, setLastExport] = useState<{
    kind: 'encrypted' | 'plaintext';
    fileName: string;
    json: string;
    elapsedMs: number;
  } | null>(null);

  // Restore state
  const [loaded, setLoaded] = useState<LoadedBackupState>({ kind: 'none' });
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [showRestorePassphrase, setShowRestorePassphrase] = useState(false);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [restoreStatus, setRestoreStatus] = useState('');
  const [restoreError, setRestoreError] = useState('');

  function triggerDownload(fileName: string, content: string) {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleEncryptedExport(event: React.FormEvent) {
    event.preventDefault();
    setExportError('');
    setExportStatus('');

    const validation = validateBackupPassphrase(exportPassphrase);
    if (!validation.ok) {
      setExportError(validation.reason);
      return;
    }
    if (exportPassphrase !== confirmPassphrase) {
      setExportError('Passphrases do not match. Re-enter both fields before exporting.');
      return;
    }

    setIsEncrypting(true);
    setExportStatus(
      `Deriving AES-256-GCM key locally with PBKDF2-SHA256 (${ENCRYPTED_BACKUP_DEFAULT_ITERATIONS.toLocaleString()} iterations)…`,
    );

    const startedAt = performance.now();
    try {
      const encryptedJson = await encryptHabitBackup(plan, exportPassphrase);
      const elapsedMs = Math.max(1, Math.round(performance.now() - startedAt));
      const fileName = 'healthcrest-habit-backup-encrypted.json';
      setLastExport({ kind: 'encrypted', fileName, json: encryptedJson, elapsedMs });
      // Clear passphrases from React state immediately after encryption completes
      setExportPassphrase('');
      setConfirmPassphrase('');
      setShowExportPassphrase(false);
      setShowConfirmPassphrase(false);
      setExportStatus(
        `Encrypted backup created locally in ${elapsedMs} ms (AES-256-GCM + PBKDF2-SHA256). Passphrase fields have been cleared.`,
      );
    } catch (error) {
      const message =
        error instanceof EncryptedBackupError
          ? error.message
          : 'Could not encrypt backup on this device. Your page draft is unchanged.';
      setExportError(message);
      setExportStatus('');
    } finally {
      setIsEncrypting(false);
    }
  }

  function handlePlaintextExport() {
    setExportError('');
    const startedAt = performance.now();
    const plaintextJson = JSON.stringify(plan, null, 2);
    const elapsedMs = Math.max(1, Math.round(performance.now() - startedAt));
    const fileName = 'healthcrest-habit-backup-plaintext.json';
    setLastExport({ kind: 'plaintext', fileName, json: plaintextJson, elapsedMs });
    setExportStatus(
      'Standard unencrypted JSON backup prepared (Model 2 backward-compatible format).',
    );
  }

  function inspectRawPayload(raw: string, fileName: string) {
    restoreSeqRef.current += 1;
    setIsDecrypting(false);
    setRestoreError('');
    setRestoreStatus('');
    setRestorePassphrase('');
    setShowRestorePassphrase(false);

    if (raw.length === 0 || raw.length > ENCRYPTED_BACKUP_MAX_BYTES) {
      setLoaded({ kind: 'none' });
      setRestoreError(
        `Choose a non-empty backup up to ${Math.round(ENCRYPTED_BACKUP_MAX_BYTES / 1000)} KB. Your current page draft is unchanged.`,
      );
      return;
    }

    const inspection = inspectPlannerBackupFile(raw);
    if (inspection.kind === 'invalid') {
      setLoaded({ kind: 'none' });
      setRestoreError(`${inspection.reason} Your current page draft is unchanged.`);
      return;
    }

    if (inspection.kind === 'plaintext') {
      setLoaded({ kind: 'plaintext', fileName, draft: inspection.draft });
      setRestoreStatus(
        'Standard unencrypted Healthcrest v3 backup detected. Backward compatibility preserved — review before replacing your page draft.',
      );
      return;
    }

    setLoaded({
      kind: 'encrypted-locked',
      fileName,
      raw,
      envelope: inspection.envelope,
    });
    setRestoreStatus(
      `Encrypted Healthcrest backup detected (${inspection.envelope.cipher}, ${inspection.envelope.iterations.toLocaleString()} PBKDF2 iterations). Enter your passphrase to decrypt locally.`,
    );
  }

  async function handleFileSelect(file: File | undefined) {
    const seq = ++restoreSeqRef.current;
    setIsDecrypting(false);
    if (!file) return;
    if (file.size === 0 || file.size > ENCRYPTED_BACKUP_MAX_BYTES) {
      if (fileInputRef.current) fileInputRef.current.value = '';
      setLoaded({ kind: 'none' });
      setRestoreError(
        `Choose a non-empty backup up to ${Math.round(ENCRYPTED_BACKUP_MAX_BYTES / 1000)} KB. Your current page draft is unchanged.`,
      );
      return;
    }
    try {
      const raw = await file.text();
      if (seq !== restoreSeqRef.current) return;
      inspectRawPayload(raw, file.name.slice(0, 120));
    } catch {
      if (seq !== restoreSeqRef.current) return;
      setLoaded({ kind: 'none' });
      setRestoreError('The selected file could not be read. Your current page draft is unchanged.');
    }
  }

  async function handleDecrypt(event: React.FormEvent) {
    event.preventDefault();
    if (loaded.kind !== 'encrypted-locked') return;
    const seq = ++restoreSeqRef.current;
    setRestoreError('');

    if (restorePassphrase.length === 0) {
      setRestoreError('Enter your passphrase to decrypt this backup, or cancel to keep your current draft.');
      return;
    }

    setIsDecrypting(true);
    setRestoreStatus('Decrypting backup locally in this browser…');
    const startedAt = performance.now();
    try {
      const draft = await decryptHabitBackup(loaded.raw, restorePassphrase);
      if (seq !== restoreSeqRef.current) return;
      const decryptMs = Math.max(1, Math.round(performance.now() - startedAt));
      setLoaded({
        kind: 'encrypted-unlocked',
        fileName: loaded.fileName,
        draft,
        decryptMs,
      });
      setRestorePassphrase('');
      setShowRestorePassphrase(false);
      setRestoreStatus(
        `Backup decrypted locally in ${decryptMs} ms and validated against the Habit Planner schema. Review below before replacing your page draft.`,
      );
    } catch (error) {
      if (seq !== restoreSeqRef.current) return;
      const message =
        error instanceof EncryptedBackupError
          ? error.message
          : 'Could not decrypt this backup. Check your passphrase or confirm the file has not been modified.';
      setRestoreError(`${message} Your current page draft is unchanged.`);
      setRestoreStatus('');
    } finally {
      if (seq === restoreSeqRef.current) {
        setIsDecrypting(false);
      }
    }
  }

  function handleApplyRestored(draft: SavedHabitDraft) {
    restoreSeqRef.current += 1;
    setIsDecrypting(false);
    setPlan(structuredClone(draft));
    setLoaded({ kind: 'none' });
    setRestorePassphrase('');
    setShowRestorePassphrase(false);
    setRestoreError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    setRestoreStatus(
      'Restored backup applied to in-memory page draft only. Nothing was written to browser storage or uploaded.',
    );
  }

  function handleCancelRestore() {
    restoreSeqRef.current += 1;
    setIsDecrypting(false);
    setLoaded({ kind: 'none' });
    setRestorePassphrase('');
    setShowRestorePassphrase(false);
    setRestoreError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    setRestoreStatus('Backup restore cancelled. Passphrase cleared and current page draft unchanged.');
  }

  function loadCorruptedSample() {
    const sample = lastExport?.kind === 'encrypted' ? lastExport.json : null;
    if (sample) {
      const parsed = JSON.parse(sample) as EncryptedHabitBackupEnvelope;
      const tampered = JSON.stringify({
        ...parsed,
        ciphertext:
          (parsed.ciphertext.startsWith('A') ? 'B' : 'A') + parsed.ciphertext.slice(1),
      });
      inspectRawPayload(tampered, 'corrupted-ciphertext-sample.json');
      return;
    }
    inspectRawPayload(
      JSON.stringify({
        format: 'healthcrest-encrypted-habit-backup',
        version: 1,
        kdf: 'PBKDF2',
        hash: 'SHA-256',
        iterations: ENCRYPTED_BACKUP_DEFAULT_ITERATIONS,
        cipher: 'AES-GCM',
        keyLength: 256,
        salt: 'AAAAAAAAAAAAAAAAAAAAAA==',
        iv: 'AAAAAAAAAAAAAAAA',
        ciphertext: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
      }),
      'corrupted-ciphertext-sample.json',
    );
  }

  function loadUnsupportedSample() {
    inspectRawPayload(
      JSON.stringify({ format: 'unknown-backup-tool', version: 99, notes: 'unsupported' }),
      'unsupported-format-sample.json',
    );
  }

  function loadPlaintextSample() {
    inspectRawPayload(
      JSON.stringify(INITIAL_SAMPLE_PLAN, null, 2),
      'legacy-plaintext-v3-sample.json',
    );
  }

  const previewDraft =
    loaded.kind === 'plaintext'
      ? loaded.draft
      : loaded.kind === 'encrypted-unlocked'
        ? loaded.draft
        : null;

  return (
    <main className="hc-enc-proto">
      <div className="hc-enc-proto-inner">
        <header className="hc-enc-banner">
          <span className="hc-enc-badge">Local Design Prototype · HC-609 / HC-702 · Not Live</span>
          <h1>Optional Encrypted Habit Planner Backup</h1>
          <p>
            Isolated demonstration of client-side Web Crypto AES-256-GCM + PBKDF2-SHA256
            ({ENCRYPTED_BACKUP_DEFAULT_ITERATIONS.toLocaleString()} iterations) backup export and
            restore. Live production remains on Model 2 unencrypted JSON until owner approval.
          </p>
        </header>

        <section className="hc-enc-disclaimers" aria-label="Important security and recovery disclosures">
          <div className="hc-enc-notice">
            <h2>No passphrase recovery</h2>
            <p>{ENCRYPTED_BACKUP_RECOVERY_WARNING}</p>
          </div>
          <div className="hc-enc-notice">
            <h2>Browser &amp; XSS boundary</h2>
            <p>
              Encryption protects the exported file at rest on your device or cloud storage. It
              cannot protect notes if your browser, installed extensions, or device are compromised
              while this page is open.
            </p>
          </div>
        </section>

        <section className="hc-enc-card" aria-labelledby={`${id}-draft-heading`}>
          <div className="hc-enc-actions" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 id={`${id}-draft-heading`}>Synthetic in-memory sample plan</h2>
              <p className="hc-enc-muted">
                Stays in page memory only (zero localStorage, zero network requests). Edit the
                movement action below to verify round-trip encryption and restore.
              </p>
            </div>
            <button
              type="button"
              className="hc-enc-btn hc-enc-btn-subtle"
              onClick={() => {
                setPlan(structuredClone(INITIAL_SAMPLE_PLAN));
                setExportStatus('Sample plan reset to synthetic defaults.');
              }}
            >
              Reset sample plan
            </button>
          </div>
          <div className="hc-enc-field">
            <label htmlFor={`${id}-movement-action`}>Movement next-step draft (synthetic)</label>
            <textarea
              id={`${id}-movement-action`}
              rows={2}
              value={plan.drafts.Fitness.action}
              onChange={(event) =>
                setPlan((current) => ({
                  ...current,
                  drafts: {
                    ...current.drafts,
                    Fitness: { ...current.drafts.Fitness, action: event.target.value },
                  },
                }))
              }
            />
          </div>
        </section>

        <div className="hc-enc-grid">
          <section className="hc-enc-card" aria-labelledby={`${id}-export-heading`}>
            <h2 id={`${id}-export-heading`}>1. Export backup</h2>
            <p className="hc-enc-muted">
              Choose a passphrase of at least {ENCRYPTED_BACKUP_MIN_PASSPHRASE_LENGTH} non-whitespace
              characters. Each export generates a fresh random 128-bit salt and 96-bit AES-GCM IV.
            </p>

            <form onSubmit={handleEncryptedExport} className="hc-enc-field" style={{ gap: '0.85rem' }}>
              <div className="hc-enc-field">
                <label htmlFor={`${id}-export-pass`}>Backup passphrase</label>
                <div className="hc-enc-input-row">
                  <input
                    id={`${id}-export-pass`}
                    type={showExportPassphrase ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={exportPassphrase}
                    onChange={(event) => setExportPassphrase(event.target.value)}
                    placeholder="At least 12 characters (e.g. four random words)"
                    disabled={isEncrypting}
                  />
                  <button
                    type="button"
                    className="hc-enc-toggle"
                    aria-pressed={showExportPassphrase}
                    aria-controls={`${id}-export-pass`}
                    onClick={() => setShowExportPassphrase((visible) => !visible)}
                  >
                    {showExportPassphrase ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <div className="hc-enc-field">
                <label htmlFor={`${id}-confirm-pass`}>Confirm passphrase</label>
                <div className="hc-enc-input-row">
                  <input
                    id={`${id}-confirm-pass`}
                    type={showConfirmPassphrase ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassphrase}
                    onChange={(event) => setConfirmPassphrase(event.target.value)}
                    placeholder="Re-enter your passphrase"
                    disabled={isEncrypting}
                  />
                  <button
                    type="button"
                    className="hc-enc-toggle"
                    aria-pressed={showConfirmPassphrase}
                    aria-controls={`${id}-confirm-pass`}
                    onClick={() => setShowConfirmPassphrase((visible) => !visible)}
                  >
                    {showConfirmPassphrase ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <div className="hc-enc-actions">
                <button type="submit" className="hc-enc-btn" disabled={isEncrypting}>
                  {isEncrypting ? 'Encrypting locally…' : 'Create encrypted backup'}
                </button>
                <button
                  type="button"
                  className="hc-enc-btn hc-enc-btn-secondary"
                  disabled={isEncrypting}
                  onClick={handlePlaintextExport}
                >
                  Create plaintext backup
                </button>
              </div>
            </form>

            {exportError && (
              <p role="alert" className="hc-enc-error">
                {exportError}
              </p>
            )}
            {exportStatus && (
              <p role="status" className="hc-enc-status">
                {exportStatus}
              </p>
            )}

            {lastExport && (
              <div className="hc-enc-preview-box">
                <h3>Ready: {lastExport.fileName}</h3>
                <p className="hc-enc-muted">
                  Format: <strong>{lastExport.kind === 'encrypted' ? 'Encrypted AES-256-GCM envelope' : 'Standard plaintext v3 JSON'}</strong> ·{' '}
                  {new Blob([lastExport.json]).size} bytes
                </p>
                <div className="hc-enc-actions">
                  <button
                    type="button"
                    className="hc-enc-btn hc-enc-btn-secondary"
                    onClick={() => triggerDownload(lastExport.fileName, lastExport.json)}
                  >
                    Download JSON file
                  </button>
                  <button
                    type="button"
                    className="hc-enc-btn hc-enc-btn-subtle"
                    onClick={() => inspectRawPayload(lastExport.json, lastExport.fileName)}
                  >
                    Test in Restore panel →
                  </button>
                </div>
                <details className="hc-enc-details">
                  <summary>Inspect generated JSON payload</summary>
                  <pre className="hc-enc-code">{lastExport.json}</pre>
                </details>
              </div>
            )}
          </section>

          <section className="hc-enc-card" aria-labelledby={`${id}-restore-heading`}>
            <h2 id={`${id}-restore-heading`}>2. Restore backup (encrypted or plaintext)</h2>
            <p className="hc-enc-muted">
              Supports both new encrypted backups and existing Model 2 unencrypted v1/v2/v3 backups.
              Files are inspected locally in browser memory only.
            </p>

            <div className="hc-enc-field">
              <label htmlFor={`${id}-restore-file`}>Choose a backup file (.json)</label>
              <input
                ref={fileInputRef}
                id={`${id}-restore-file`}
                type="file"
                accept=".json,application/json"
                onChange={(event) => {
                  void handleFileSelect(event.currentTarget.files?.[0]);
                }}
              />
            </div>

            <div>
              <p className="hc-enc-muted" style={{ marginBottom: '0.45rem' }}>
                Or run synthetic review scenarios:
              </p>
              <div className="hc-enc-actions">
                <button
                  type="button"
                  className="hc-enc-btn hc-enc-btn-subtle"
                  onClick={loadPlaintextSample}
                >
                  Load plaintext v3 sample
                </button>
                <button
                  type="button"
                  className="hc-enc-btn hc-enc-btn-subtle"
                  onClick={loadCorruptedSample}
                >
                  Test corrupted ciphertext
                </button>
                <button
                  type="button"
                  className="hc-enc-btn hc-enc-btn-subtle"
                  onClick={loadUnsupportedSample}
                >
                  Test unsupported format
                </button>
              </div>
            </div>

            {restoreError && (
              <p role="alert" className="hc-enc-error">
                {restoreError}
              </p>
            )}
            {restoreStatus && (
              <p role="status" className="hc-enc-status">
                {restoreStatus}
              </p>
            )}

            {loaded.kind === 'encrypted-locked' && (
              <form onSubmit={handleDecrypt} className="hc-enc-preview-box">
                <h3>Locked encrypted backup: {loaded.fileName}</h3>
                <p className="hc-enc-muted">
                  Algorithm: {loaded.envelope.cipher}-{loaded.envelope.keyLength} ·{' '}
                  {loaded.envelope.kdf}-{loaded.envelope.hash} ({loaded.envelope.iterations.toLocaleString()} iterations)
                </p>
                <div className="hc-enc-field">
                  <label htmlFor={`${id}-restore-pass`}>Enter passphrase to decrypt</label>
                  <div className="hc-enc-input-row">
                    <input
                      id={`${id}-restore-pass`}
                      type={showRestorePassphrase ? 'text' : 'password'}
                      autoComplete="off"
                      value={restorePassphrase}
                      onChange={(event) => setRestorePassphrase(event.target.value)}
                      placeholder="Passphrase used when exporting"
                      disabled={isDecrypting}
                    />
                    <button
                      type="button"
                      className="hc-enc-toggle"
                      aria-pressed={showRestorePassphrase}
                      aria-controls={`${id}-restore-pass`}
                      onClick={() => setShowRestorePassphrase((visible) => !visible)}
                    >
                      {showRestorePassphrase ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
                <div className="hc-enc-actions">
                  <button type="submit" className="hc-enc-btn" disabled={isDecrypting}>
                    {isDecrypting ? 'Decrypting locally…' : 'Decrypt & preview backup'}
                  </button>
                  <button
                    type="button"
                    className="hc-enc-btn hc-enc-btn-secondary"
                    onClick={handleCancelRestore}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {previewDraft && (
              <div className="hc-enc-preview-box">
                <h3>
                  Ready to restore:{' '}
                  {loaded.kind === 'plaintext' || loaded.kind === 'encrypted-unlocked'
                    ? loaded.fileName
                    : ''}
                </h3>
                <ul className="hc-enc-pillar-list">
                  {(Object.keys(PILLAR_LABELS) as HabitPillar[]).map((pillar) => (
                    <li key={pillar}>
                      <strong>{PILLAR_LABELS[pillar]}:</strong>{' '}
                      {previewDraft.drafts[pillar].action || 'No action written'}
                    </li>
                  ))}
                </ul>
                <div className="hc-enc-actions">
                  <button
                    type="button"
                    className="hc-enc-btn"
                    onClick={() => handleApplyRestored(previewDraft)}
                  >
                    Replace in-memory draft
                  </button>
                  <button
                    type="button"
                    className="hc-enc-btn hc-enc-btn-secondary"
                    onClick={handleCancelRestore}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
