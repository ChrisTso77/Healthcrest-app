# HC-609 — Optional Encrypted Habit Planner Backup Prototype & Architecture Assessment

**Status:** `ISOLATED PROTOTYPE ONLY — NOT WIRED INTO PRODUCTION UI — NOT DEPLOYED`  
**Branch:** `proto/hc-609-encrypted-backup`  
**Owner Approval Required Before Production Integration:** YES (Model 2 Planner remains unchanged until explicitly authorised)

## 1. Purpose & Non-Goals
HealthCrest's current **Model 2 Habit Planner** (`/next-step`) keeps all personal drafts strictly in volatile browser memory until the visitor explicitly exports a JSON backup file to their own device. While this eliminates browser-storage exposure on shared devices, an unencrypted JSON file saved on a shared OS account or cloud-synced downloads folder can be read by anyone with file access.

`HC-609` prototypes an **optional, user-controlled, client-side encrypted backup format** (`lib/education/habitEncryptedBackup.ts`) so visitors who want passphrase protection for downloaded backups can opt in without weakening Model 2 confidentiality.

**Strict Non-Goals:**
- Does **NOT** add automatic browser persistence (`localStorage`, `sessionStorage`, `IndexedDB`, or cookies).
- Does **NOT** add user accounts, server-side storage, or network transmission of Planner content.
- Does **NOT** replace or remove standard plaintext JSON exports (full backward compatibility preserved).
- Does **NOT** touch live `components/HabitPlanner.tsx` in this prototype branch.

## 2. Cryptographic Design (Standard Web Crypto API Only)
Uses only browser-native `globalThis.crypto.subtle` and `globalThis.crypto.getRandomValues` (zero third-party cryptographic dependencies):

| Control | Parameter / Behaviour | Rationale |
|---|---|---|
| **KDF** | `PBKDF2` with `SHA-256` | Universally supported across Chromium, Firefox, and Safari WebKit via Web Crypto without WASM dependencies. |
| **Iterations** | Default `600,000` (enforced import bounds `[600,000, 2,000,000]`) | Meets OWASP Password Storage guidance for PBKDF2-HMAC-SHA256; rejects both downgrade attacks (`<600,000`) and CPU-exhaustion DoS files (`>2,000,000`). |
| **Salt** | 128-bit (`16 bytes`) fresh CSPRNG per export | Prevents rainbow tables and cross-file key reuse. |
| **Cipher** | `AES-256-GCM` (authenticated encryption) | Provides confidentiality + integrity/authenticity in one NIST-standard primitive. |
| **IV / Nonce** | 96-bit (`12 bytes`) fresh CSPRNG per export | Standard AES-GCM nonce size; unique per export under a fresh derived key. |
| **AAD** | Canonical JSON of envelope header (`format`, `version`, `kdf`, `hash`, `iterations`, `cipher`, `keyLength`, `salt`, `iv`) | Any modification to envelope parameters immediately fails GCM tag verification. |
| **Passphrase Policy** | Minimum 12 non-whitespace characters, max 256 characters | Discourages trivial passphrases while supporting memorable multi-word passphrases. |
| **Post-Decryption Validation** | Mandatory `parseSavedHabitDraft()` validation | Even an authenticated file must pass all length, schema, and control-character checks before reaching Planner state. |
| **Size Ceiling** | `200,000` bytes max input/output | Prevents memory/CPU exhaustion on untrusted file uploads. |

## 3. Envelope Schema (`version: 1`)
```json
{
  "format": "healthcrest-encrypted-habit-backup",
  "version": 1,
  "kdf": "PBKDF2",
  "hash": "SHA-256",
  "iterations": 600000,
  "cipher": "AES-GCM",
  "keyLength": 256,
  "salt": "<base64 16 bytes>",
  "iv": "<base64 12 bytes>",
  "ciphertext": "<base64 AES-256-GCM ciphertext + 16-byte tag>"
}
```

## 4. Backward Compatibility & UX / Accessibility Plan (Future Integration)
1. **Import Flow (`inspectPlannerBackupFile`):**
   - Visitor selects any `.json` file.
   - If plaintext v1/v2/v3 HealthCrest backup → imports identically to today (zero breaking change).
   - If `format === "healthcrest-encrypted-habit-backup"` → prompts cleanly with an accessible passphrase input (`autocomplete="off"`, show/hide toggle with `aria-pressed`, keyboard-accessible submit/cancel, `role="alert"` on error) and clears the passphrase state immediately after decryption or cancel.
2. **Export Flow (Opt-in Toggle):**
   - Default export remains plain JSON or explicitly lets the user choose **"Standard backup (.json)"** vs **"Passphrase-protected backup (.json)"**.
   - Displays mandatory plain-English warning (`ENCRYPTED_BACKUP_RECOVERY_WARNING`): *"Healthcrest never stores your backup or passphrase. If you forget your passphrase, this encrypted file cannot be recovered or decrypted."*
   - Requires passphrase confirmation input before generating the Blob download; clears passphrase fields from React state immediately after download completes.
3. **Zero Telemetry / Zero Persistence:**
   - No `localStorage`/`sessionStorage` write, no cookie, no analytics event, no error log containing the passphrase or decrypted content.

## 5. Threat Model & Residual Limitations
- **Protected against:** Casual inspection of downloaded files on shared computers, unauthorised cloud-drive access, silent tampering with backup JSON or KDF metadata, PBKDF2 downgrade/DoS files.
- **NOT protected against (must be disclosed plainly):**
  - **Forgotten passphrase:** Permanent data loss for that file; HealthCrest has no recovery mechanism.
  - **Compromised browser/OS or malware/keylogger** active while the visitor types or views their plan in memory.
  - **Weak user-chosen dictionary passphrases** (even ≥12 chars can be offline-attacked if chosen from common phrases; Argon2id would improve GPU resistance further if Web Crypto adds native Argon2 support in future, or if a vetted WASM module is approved).

## 6. Verification & Pre-Deployment Gates
- **Prototype Automated Tests:** `lib/education/habitEncryptedBackup.test.ts` verifies passphrase validation, 600k-iteration round-trip, unique salt/IV per export, zero plaintext/passphrase leakage, plaintext backward compatibility, wrong-passphrase rejection, ciphertext tampering, AAD header tampering, PBKDF2 downgrade/DoS rejection, and oversized-file rejection.
- **Required Before Any Production UI Wiring:**
  1. Explicit Owner approval to expose opt-in encrypted export/import UI in `/next-step`.
  2. Independent agent + qualified human cryptographic/security review.
  3. Full Playwright E2E, keyboard/screen-reader accessibility (`axe`), and Firefox/WebKit compatibility testing of the opt-in UI.
