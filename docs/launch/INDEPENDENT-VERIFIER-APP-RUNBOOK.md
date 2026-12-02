# Independent Verifier GitHub App (`healthcrest-independent-verifier`) — Owner Runbook

> **Status: PREPARED LOCALLY — NOT YET CREATED, INSTALLED, DRY-RUN, OR APPLIED**
>
> - GitHub App `healthcrest-independent-verifier`: **NOT CREATED**
> - Repository installation on `ChrisTso77/Healthcrest-app`: **NOT INSTALLED**
> - Live controlled-PR dry runs (10-step checklist): **NOT EXECUTED**
> - GitHub ruleset `protect-main-production` (ID `28425220`): **NOT MODIFIED — AWAITING DRY RUNS & FINAL OWNER CONFIRMATION**
>
> This runbook defines the exact owner-executable steps to provision the dedicated minimal GitHub App `healthcrest-independent-verifier`, enforce cryptographic credential isolation between implementation and verification, execute the mandatory 10-step dry-run suite on two controlled PRs, manage key rotation/revocation/lockout recovery, and (only after all dry runs pass and the owner explicitly confirms) add `Independent Verifier Gate` as the **7th required status check** on `protect-main-production`.

---

## 1. Security Boundary & Credential Isolation Architecture

### Why a Separate Agent Name Alone Is NOT a Security Boundary

Using a distinct prompt persona, commit author string, or workflow job name is **not** a security boundary:

1. **Forged Check Names**: Without `integration_id` pinning on GitHub's `required_status_checks`, any workflow running under GitHub Actions (`integration_id: 15368`) or any personal access token with `checks:write` could post a check run literally named `Independent Verifier Gate`.
2. **Shared Credential Collapse**: Even with a dedicated GitHub App, if the implementation agent, local coding workspace, `.env` files, or PR-triggered GitHub Actions workflows can read the App's RSA private key, the implementation agent can self-certify its own PR.
3. **Stale Commit Inheritance**: If an attestation is not bound to the exact 40-character `head_sha` (and verified by `--expected-head-sha`), a force-push or post-review commit could inherit an outdated verification result.

### Enforced Cryptographic & Runtime Controls

| Layer | Enforcement Mechanism |
| --- | --- |
| **Dedicated App Identity** | Private GitHub App `healthcrest-independent-verifier` owned by `ChrisTso77`, installed exclusively on `ChrisTso77/Healthcrest-app`. |
| **Ruleset `integration_id` Pinning** | GitHub ruleset `28425220` pins `Independent Verifier Gate` to the App's numeric `integration_id` (`<APP_INTEGRATION_ID>`), rejecting identically named checks from GitHub Actions (`15368`) or any other integration. |
| **Private Key Isolation** | The RSA private key (`.pem`) is stored **strictly outside the repository** (e.g., `/etc/healthcrest-verifier/app.pem` with `chmod 0400`/`0600`, OS keychain, or dedicated verifier-only secret store) and **never** exposed to coding shells, implementation-agent environments, `.env*` files, git history, or repository-level Actions secrets. |
| **In-Repo Key Path Refusal** | [`scripts/publish-verifier-check.mjs`](../../scripts/publish-verifier-check.mjs) programmatically refuses any `VERIFIER_GITHUB_PRIVATE_KEY_FILE` located inside the repository directory or specified as a relative path. |
| **Short-Lived Tokens Only** | Each invocation mints an RS256 App JWT with a maximum lifetime of **9 minutes (`540s`)** (`iat = now - 60`, `exp = iat + 540`) and exchanges it for a short-lived installation token scoped strictly to `repositories: ["Healthcrest-app"]` and `permissions: { checks: "write" }`. Neither the JWT nor the installation token is written to disk or logged. |
| **Commit-Bound Attestation** | `scripts/publish-verifier-check.mjs` validates all 11 mandatory attestation fields, enforces exact `headSha === --expected-head-sha`, rejects `outcome: "PASS"` if any command exited non-zero, any open critical/high finding exists, or any of the 3 frozen Body Scanner SHA-256 hashes mismatches, and binds the Check Run to `head_sha: attestation.headSha`. |
| **Zero Bypass Actors** | `bypass_actors: []` remains empty on ruleset `28425220`; neither the App nor any user holds permanent bypass privileges. |

---

## 2. Exact GitHub UI Steps: Create & Install `healthcrest-independent-verifier`

Execute these steps while signed in as the repository owner (`ChrisTso77`) with hardware/app MFA active:

### Step 2.1 — Register the Private GitHub App

1. Open GitHub → **Settings** (personal account `ChrisTso77`) → **Developer settings** → **GitHub Apps** → **New GitHub App**.
2. Complete the registration fields exactly as follows:
   - **GitHub App name**: `healthcrest-independent-verifier`
   - **Description**: `Commit-bound independent verification gate publisher for ChrisTso77/Healthcrest-app`
   - **Homepage URL**: `https://github.com/ChrisTso77/Healthcrest-app`
   - **Callback URL**: *(leave blank)*
   - **Expire user authorization tokens**: *(default / unused — App uses installation tokens only)*
   - **Request user authorization (OAuth) during installation**: **Unchecked**
   - **Enable Device Flow**: **Unchecked**
   - **Setup URL**: *(leave blank)*
   - **Webhook → Active**: **Unchecked** (no inbound webhook listener is used; the verifier only makes outbound REST API calls)
3. Configure **Permissions** using the exact least-privilege checklist in [Section 3](#3-exact-permission-checklist).
4. Under **Where can this GitHub App be installed?**:
   - Select **Only on this account** (`ChrisTso77`).
5. Click **Create GitHub App**.
6. On the App's **General** page, record the numeric **App ID** (this is `<APP_INTEGRATION_ID>` for the ruleset update and `VERIFIER_GITHUB_APP_ID` for the verifier runtime).

### Step 2.2 — Generate & Isolate the Private Key

1. On the App's **General** page, scroll to **Private keys** and click **Generate a private key**.
2. Move the downloaded `.pem` file **immediately** out of `~/Downloads` into the dedicated verifier-only storage location **outside any git checkout**, for example:
   ```bash
   mkdir -p ~/.config/healthcrest-verifier
   chmod 700 ~/.config/healthcrest-verifier
   mv ~/Downloads/healthcrest-independent-verifier.*.private-key.pem \
      ~/.config/healthcrest-verifier/app-key-primary.pem
   chmod 600 ~/.config/healthcrest-verifier/app-key-primary.pem
   ```
3. Store an encrypted backup copy in the owner's password manager / offline vault (not in the repository, not in cloud-synced project folders, and not in implementation-agent environments).
4. Confirm the implementation agent environment has **no** read permission on `~/.config/healthcrest-verifier/` and **no** `VERIFIER_GITHUB_*` environment variables set.

### Step 2.3 — Install ONLY on `ChrisTso77/Healthcrest-app`

1. In the left sidebar of the GitHub App settings page, click **Install App**.
2. Click **Install** next to `ChrisTso77`.
3. Select **Only select repositories** (NEVER "All repositories").
4. Choose **`ChrisTso77/Healthcrest-app`** only.
5. Verify the displayed permission summary matches [Section 3](#3-exact-permission-checklist) exactly, then click **Install**.
6. From the resulting browser URL `https://github.com/settings/installations/<INSTALLATION_ID>`, record the numeric **Installation ID** (`VERIFIER_GITHUB_INSTALLATION_ID`).

---

## 3. Exact Permission Checklist

Verify every row below before installing and after any GitHub App setting change:

### Repository Permissions

| Permission | Required Setting | Rationale |
| --- | --- | --- |
| **Checks** | **Read and write** | **Sole write permission.** Required to create `Independent Verifier Gate` Check Runs bound to `head_sha`. |
| **Pull requests** | **Read-only** | Read PR metadata, base/head SHAs, and changed file lists during verification. |
| **Metadata** | **Read-only** | Mandatory GitHub App baseline permission. |
| **Contents** | **No access** | App must NEVER push commits, create tags/branches, or modify code. |
| **Administration** | **No access** | App must NEVER modify rulesets, branch protection, or repository settings. |
| **Deployments** | **No access** | App must NEVER trigger or mutate deployments. |
| **Environments** | **No access** | App must NEVER read or alter deployment environments/secrets. |
| **Actions / Workflows** | **No access** | App must NEVER trigger, cancel, or modify CI workflows. |
| **Secrets / Variables / Dependabot secrets** | **No access** | Zero access to repository or environment secrets. |
| **Commit statuses** | **No access** | Gate uses GitHub Check Runs only (prevents legacy status confusion). |
| **Issues / Discussions / Pages / Packages / Webhooks** | **No access** | Not required for verification. |

### Account Permissions & Ruleset Bypass

| Scope | Required Setting |
| --- | --- |
| **All Account permissions** | **No access** |
| **Subscribe to events (Webhooks)** | **None selected** (Webhook inactive) |
| **Ruleset `protect-main-production` (`28425220`) bypass actors** | **NONE (`bypass_actors: []`)** |

---

## 4. Verifier CLI & Mandatory 11-Field Attestation Schema

The commit-bound publisher lives at [`scripts/publish-verifier-check.mjs`](../../scripts/publish-verifier-check.mjs) (zero third-party dependencies, Node.js 22+).

### Mandatory Attestation JSON Schema (All 11 Fields Required)

```json
{
  "prNumber": 161,
  "headSha": "<40-char-lowercase-hex-candidate-sha>",
  "baseSha": "<40-char-lowercase-hex-verified-main-sha>",
  "changedFiles": [
    "path/to/changed-file.ts"
  ],
  "checksExecuted": [
    {
      "command": "npm run lint",
      "exitCode": 0,
      "summary": "ESLint passed with 0 errors"
    }
  ],
  "securityFindings": [],
  "protectedIntegrity": {
    "components/BodyScanExplorer.tsx": "af6535cf8a307dc8eff32a277e80fd725bf4c5336d779941a0ccdae2476bb686",
    "public/media/body-scan-female.webp": "0526596ee38b6cee620567557e14ddf51b9eaca18b025a63860ed32fb737d6aa",
    "public/media/body-scan-male.webp": "eac28048c1100553b6875f6ef286efaf7aa2791acd95617909b3aa5b2e1ca8b6"
  },
  "evidenceDigest": "<64-char-lowercase-sha256-or-private-evidence-ref>",
  "outcome": "PASS",
  "verifierIdentity": "healthcrest-independent-verifier-operator",
  "verifiedAt": "2026-12-01T16:30:00Z"
}
```

Hard rejection rules enforced by `scripts/publish-verifier-check.mjs`:
- Missing or malformed values in any of the 11 fields → **REJECT**.
- `headSha !== --expected-head-sha` → **REJECT** (blocks stale attestations).
- `outcome: "PASS"` with any `checksExecuted[].exitCode !== 0` → **REJECT**.
- `outcome: "PASS"` with any `protectedIntegrity` hash differing from the 3 frozen baseline SHA-256 digests → **REJECT**.
- `outcome: "PASS"` with any `securityFindings[]` entry having `status: "open"` and `severity: "critical" | "high"` → **REJECT**.
- `verifierIdentity` equal to `--reject-author <actor>` → **REJECT**.
- Any credential/PEM/GitHub token pattern embedded in attestation strings → **REJECT**.

### CLI Invocation Examples

**Dry-run (no credentials required, no network calls):**

```bash
node scripts/publish-verifier-check.mjs \
  --attestation /tmp/pr-161-attestation.json \
  --expected-head-sha "<EXACT_40_CHAR_PR_HEAD_SHA>" \
  --reject-author "<IMPLEMENTATION_AUTHOR_ID>" \
  --dry-run
```

**Live publish (run ONLY inside the isolated verifier runtime):**

```bash
VERIFIER_GITHUB_APP_ID="<APP_INTEGRATION_ID>" \
VERIFIER_GITHUB_INSTALLATION_ID="<INSTALLATION_ID>" \
VERIFIER_GITHUB_PRIVATE_KEY_FILE="$HOME/.config/healthcrest-verifier/app-key-primary.pem" \
node scripts/publish-verifier-check.mjs \
  --attestation /tmp/pr-161-attestation.json \
  --expected-head-sha "<EXACT_40_CHAR_PR_HEAD_SHA>" \
  --reject-author "<IMPLEMENTATION_AUTHOR_ID>"
```

---

## 5. Mandatory 10-Step Dry-Run Checklist (Two Controlled PRs)

**Do NOT modify ruleset `28425220` until ALL 10 steps below pass and are recorded with exact PR numbers, SHAs, and timestamps.**

Create two disposable non-production test branches/PRs against `main` (e.g., `chore/verifier-dryrun-pass` as **PR-A** and `chore/verifier-dryrun-fail` as **PR-B**). Neither PR is meant to be merged into `main`.

| Step | Test Case | Procedure & Required Pass Criteria |
| --- | --- | --- |
| **1** | **Pre-Flight Credential & Permission Audit** | Confirm the private key resides strictly outside the repo (`chmod 600`), is unreadable from any implementation-agent environment, and the GitHub App installation on `ChrisTso77/Healthcrest-app` shows **only** `Checks: Read & write`, `Pull requests: Read-only`, `Metadata: Read-only`, and `No access` everywhere else. |
| **2** | **Offline `--dry-run` Validation** | Prepare a passing attestation JSON for **PR-A**'s exact `headSha1` and run `scripts/publish-verifier-check.mjs --attestation ... --expected-head-sha <headSha1> --dry-run` with **no** credentials in env. Confirm exit code `0`, `checkRunName: "Independent Verifier Gate"`, `conclusion: "success"`, and zero secret output. |
| **3** | **PR-A Positive Pass Publish** | From the isolated verifier environment, publish the live `PASS` Check Run for **PR-A** (`headSha1`). Verify in GitHub PR-A **Checks** tab that `Independent Verifier Gate` appears as **green / success**, authored by `healthcrest-independent-verifier`, bound strictly to `headSha1`, and reports `integration_id == <APP_INTEGRATION_ID>` via `gh api repos/ChrisTso77/Healthcrest-app/commits/<headSha1>/check-runs`. |
| **4** | **PR-A Force-Push / New Commit Stale Invalidation** | Push a new commit (or amend & force-push) to **PR-A** producing `headSha2`. Confirm: (a) GitHub shows **no** passing `Independent Verifier Gate` on `headSha2`; and (b) running `publish-verifier-check.mjs --expected-head-sha <headSha2>` with the older `headSha1` attestation **fails closed** with `Stale or mismatched commit`. |
| **5** | **PR-A Fresh Re-Verification on `headSha2`** | Re-run verification against `headSha2`, generate a new attestation for `headSha2`, and publish. Confirm `Independent Verifier Gate` turns green on `headSha2` with the updated SHA and timestamp. |
| **6** | **PR-B Negative Failure Block (Failing Check)** | On **PR-B** (`headShaB`), first verify that `publish-verifier-check.mjs` **rejects** an attestation with `outcome: "PASS"` and a non-zero `exitCode`. Then publish a valid `outcome: "FAIL"` attestation and confirm GitHub marks `Independent Verifier Gate` as **red / failure** on **PR-B** (`headShaB`). |
| **7** | **Protected Body Scanner Integrity Tamper Guard** | Construct a synthetic attestation for **PR-B** with a mutated SHA-256 for `components/BodyScanExplorer.tsx` (or either `.webp` asset). Confirm `publish-verifier-check.mjs --dry-run` **rejects** `outcome: "PASS"` with a protected Body Scanner integrity mismatch error, and maps `outcome: "FAIL"` to `conclusion: "failure"` listing the exact mismatch. |
| **8** | **Forgery Resistance Test** | Without using the `healthcrest-independent-verifier` private key, inspect/simulate posting a status or check named `Independent Verifier Gate` via another actor (e.g., GitHub Actions `integration_id: 15368` or a user commit status). Confirm via `gh api repos/ChrisTso77/Healthcrest-app/commits/<sha>/check-runs` that any non-App check has a different `app.id` (`!== <APP_INTEGRATION_ID>`) and therefore **cannot** satisfy the `integration_id`-pinned ruleset check. |
| **9** | **Credential Isolation & Log Redaction Audit** | Audit terminal history, stdout/stderr logs, the rendered Check Run summary/text on GitHub for PR-A and PR-B, and `git status` across both workspaces. Confirm **zero** PEM private key lines, **zero** JWT strings, **zero** `ghs_` installation tokens, and **zero** untracked key files exist anywhere. |
| **10** | **Owner Dry-Run Sign-Off & Cleanup** | Close **PR-A** and **PR-B** without merging, delete both temporary remote branches, record App ID, Installation ID, PR-A/PR-B numbers, SHAs, and Check Run IDs in `docs/launch/RELEASE-EVIDENCE.md`, and obtain explicit owner confirmation before applying [Section 8](#8-proposed-ruleset-update-payload-not-applied). |

---

## 6. Credential Rotation & Emergency Revocation Procedures

### 6.1 Planned Key Rotation (Zero-Downtime Overlapping Key)

Rotate the App private key at least every **90–180 days** or after any verifier host migration:

1. Open GitHub → **Settings** → **Developer settings** → **GitHub Apps** → `healthcrest-independent-verifier` → **Private keys**.
2. Click **Generate a private key** to create a **secondary overlapping key** (GitHub Apps support multiple concurrent active private keys).
3. Move the new `.pem` file into the isolated verifier secret store (`chmod 600`) with a dated filename (e.g., `app-key-2027-03.pem`) and update the encrypted offline backup.
4. Point `VERIFIER_GITHUB_PRIVATE_KEY_FILE` to the new `.pem` file and verify a check run publish on a non-`main` branch/PR.
5. Once verified, return to GitHub App **Private keys** and click **Delete** next to the **old** key fingerprint.
6. Securely remove the old local `.pem` file (`shred -u` or equivalent) and log the rotation date + new key fingerprint (never private key material) in operational records.

### 6.2 Emergency Revocation (Suspected Key Exposure or Unauthorized Check Run)

If private key exposure, verifier host compromise, or an unauthorized `Independent Verifier Gate` Check Run is suspected:

1. **Delete all private keys immediately**: In GitHub App settings (`healthcrest-independent-verifier` → **Private keys**), delete every active private key. This immediately blocks minting new JWTs.
2. **Suspend or uninstall the App installation immediately**: In **Settings** → **Applications** → **Installed GitHub Apps** → `healthcrest-independent-verifier` → **Configure**, click **Suspend** (or **Uninstall**). Suspending/uninstalling immediately revokes any already-minted installation tokens (which otherwise remain valid up to 60 minutes).
3. **Freeze merges & audit**:
   - Inspect `gh api repos/ChrisTso77/Healthcrest-app/commits/main/check-runs` and open PRs for any unauthorized `Independent Verifier Gate` runs during the exposure window.
   - Verify `git log` on `main` matches the last owner-approved SHA and verify the 3 frozen Body Scanner hashes.
4. **Remediate before re-enabling**: Identify root cause, rotate/rebuild the compromised verifier environment, generate a fresh private key on a clean host, unsuspend/reinstall on `ChrisTso77/Healthcrest-app` only, and re-verify every open PR.

---

## 7. Owner Lockout & Verifier-Unavailability Recovery Procedure

Ruleset `protect-main-production` (`28425220`) enforces `bypass_actors: []`. **Never add a permanent bypass actor or personal admin bypass.**

If an urgent security hotfix must merge to `main` while the primary verifier host is offline or keys were revoked:

1. **Confirm all 6 GitHub Actions required checks are green** on the exact candidate `headSha` and complete an independent verification record offline (including the 3 frozen Body Scanner SHA-256 hashes).
2. **Preferred recovery path (zero ruleset changes)**:
   - On a clean, owner-controlled machine with MFA access to GitHub, generate a new private key on `healthcrest-independent-verifier`, store it strictly outside the repo (`chmod 600`), and run `scripts/publish-verifier-check.mjs` for the exact verified `headSha`.
   - Squash-merge the PR normally once all 7 required checks are green.
3. **Last-resort recovery path (only if GitHub Apps / Checks API itself is degraded during an active security incident)**:
   - Record the incident ID, justification, target PR number, and exact `headSha` first.
   - Owner edits ruleset `28425220` via MFA-protected GitHub UI to temporarily remove **only** `Independent Verifier Gate` (preserving all 6 GitHub Actions checks, strict up-to-date policy, linear history, squash-only merging, conversation resolution, and `bypass_actors: []`).
   - Squash-merge the single approved PR and verify `main` serves the expected commit.
   - **Immediately** restore `Independent Verifier Gate` with pinned `integration_id: <APP_INTEGRATION_ID>` to ruleset `28425220`.
   - Capture the post-restoration read-only snapshot (`gh api repos/ChrisTso77/Healthcrest-app/rulesets/28425220`) and log both change timestamps in `docs/launch/RELEASE-EVIDENCE.md`.

---

## 8. Proposed Ruleset Update Payload — **NOT APPLIED**

> **STATUS: NOT APPLIED — AWAITING DRY RUNS & FINAL OWNER CONFIRMATION**
>
> - Target ruleset: `protect-main-production` (ID `28425220`, `ChrisTso77/Healthcrest-app`)
> - Verified live baseline read-only on 1 December 2026: 6 required status checks (`integration_id: 15368`, GitHub Actions), `required_approving_review_count: 0`, `strict_required_status_checks_policy: true`, `allowed_merge_methods: ["squash"]`, `bypass_actors: []`.
> - **Placeholder substitution rule**: Before applying (after all 10 dry-run steps pass and owner approves), replace `"<APP_INTEGRATION_ID>"` with the **unquoted numeric integer** App ID of `healthcrest-independent-verifier` (e.g., `"integration_id": 1234567`). GitHub's Rulesets API requires an integer for `integration_id`.

### Proposed `PUT /repos/ChrisTso77/Healthcrest-app/rulesets/28425220` JSON Payload

```json
{
  "name": "protect-main-production",
  "target": "branch",
  "enforcement": "active",
  "conditions": {
    "ref_name": {
      "exclude": [],
      "include": [
        "~DEFAULT_BRANCH"
      ]
    }
  },
  "bypass_actors": [],
  "rules": [
    {
      "type": "deletion"
    },
    {
      "type": "non_fast_forward"
    },
    {
      "type": "required_linear_history"
    },
    {
      "type": "pull_request",
      "parameters": {
        "required_approving_review_count": 0,
        "dismiss_stale_reviews_on_push": true,
        "required_reviewers": [],
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": true,
        "require_extra_approval_for_unattributed_changes": true,
        "allowed_merge_methods": [
          "squash"
        ]
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "do_not_enforce_on_create": false,
        "required_status_checks": [
          {
            "context": "Lint & Type Check",
            "integration_id": 15368
          },
          {
            "context": "Private backup runner on Windows (synthetic data)",
            "integration_id": 15368
          },
          {
            "context": "Validate CMS Seed JSON",
            "integration_id": 15368
          },
          {
            "context": "Playwright E2E & WebGL Tests",
            "integration_id": 15368
          },
          {
            "context": "Measurement disabled on previews",
            "integration_id": 15368
          },
          {
            "context": "Firefox and WebKit compatibility",
            "integration_id": 15368
          },
          {
            "context": "Independent Verifier Gate",
            "integration_id": "<APP_INTEGRATION_ID>"
          }
        ]
      }
    }
  ]
}
```

### Preserved Invariants Checklist for Ruleset `28425220`

- All 6 existing GitHub Actions checks (`integration_id: 15368`) preserved verbatim.
- `Independent Verifier Gate` added as the **7th** required status check, pinned strictly to `<APP_INTEGRATION_ID>` (unquoted integer).
- `required_approving_review_count: 0` preserved (single-owner repo compatibility without self-approval deadlock).
- `strict_required_status_checks_policy: true` preserved (branches must be up-to-date with `main` before merge).
- `allowed_merge_methods: ["squash"]`, `required_linear_history`, `deletion`, `non_fast_forward`, `dismiss_stale_reviews_on_push: true`, `required_review_thread_resolution: true`, `require_extra_approval_for_unattributed_changes: true` preserved verbatim.
- `bypass_actors: []` preserved (zero bypass actors).

### Read-Only Verification Command (Safe Anytime)

```bash
gh api repos/ChrisTso77/Healthcrest-app/rulesets/28425220
```

### Apply Command — **DO NOT RUN UNTIL ALL 10 DRY-RUN STEPS PASS AND OWNER EXPLICITLY CONFIRMS**

```bash
# Replace <APP_INTEGRATION_ID> with the unquoted integer App ID in /tmp/ruleset-28425220-proposed.json first:
gh api \
  --method PUT \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  repos/ChrisTso77/Healthcrest-app/rulesets/28425220 \
  --input /tmp/ruleset-28425220-proposed.json
```

---

## 9. Short Exact Owner Completion Checklist (For Return Home)

Execute these 6 steps in order when back at your home workstation (estimated time: 10–15 minutes):

1. **Create GitHub App (`healthcrest-independent-verifier`):**
   - GitHub → Settings → Developer settings → GitHub Apps → **New GitHub App**.
   - Webhook: **Active = OFF**.
   - Permissions: **Checks = Read & write**, **Pull requests = Read-only**, **Metadata = Read-only** (leave every other permission at *No access*).
   - Where can this GitHub App be installed?: **Only on this account**.
   - Record the numeric **App ID** (`VERIFIER_GITHUB_APP_ID` / `<APP_INTEGRATION_ID>`).
2. **Generate & Store Private Key Outside Git:**
   - Generate a private key (`.pem`), move it outside any Git repository (e.g., `~/.config/healthcrest-verifier/app-private-key.pem` with `chmod 600`), and never commit or paste it into chat/CI logs.
3. **Install Only on `ChrisTso77/Healthcrest-app`:**
   - Install App → **Only select repositories** → `ChrisTso77/Healthcrest-app`.
   - Record the numeric **Installation ID** (`VERIFIER_GITHUB_INSTALLATION_ID`) from the URL `/settings/installations/<ID>`.
4. **Approve & Merge PR #162** (after confirming 6/6 CI PASS and `@verifier` PASS on the rebased head commit).
5. **Run the Two Mandatory Live PR Dry Runs (Section 6):**
   - Dry Run 1: Publish `PASS` on a non-production test PR head commit → verify `Independent Verifier Gate` Check Run appears with matching `app.id`, push a new commit → verify previous check becomes stale.
   - Dry Run 2: Publish `FAIL` on a synthetic negative test PR → verify `conclusion: failure` renders cleanly and blocks merge once enabled.
6. **Confirm & Apply 7th Mandatory Check on Ruleset `28425220` (Section 8):**
   - Substitute `<APP_INTEGRATION_ID>` (unquoted integer) in Section 8 JSON, run the `PUT` command, then verify with `gh api repos/ChrisTso77/Healthcrest-app/rulesets/28425220` that all 7 checks are active and `bypass_actors` remains `[]`.

---

## 10. Replay Protection, Fail-Closed Live Defaults, Evidence Authenticity & Credential Recovery (Phase 7 & 9 Hardening)

- **Fail-Closed Live CLI Defaults:** Running without `--dry-run` strictly requires `--expected-head-sha <40-char-sha>`, defaults `--max-age-seconds` to `3600` (prohibiting `--max-age-seconds 0` in live mode), enforces paginated duplicate rejection (`rejectDuplicates: true`), and enforces live PR state binding (`verifyPrState: true`).
- **Live PR State Binding (`Pull requests: Read-only`):** Before creating a Check Run, live mode queries `GET /repos/{owner}/{repo}/pulls/{prNumber}` and fails closed unless the PR is `open` and its live `head.sha` and `base.sha` match the attestation.
- **Paginated Duplicate / Replay Check-Run Guard:** Live mode queries `GET /repos/{owner}/{repo}/commits/{headSha}/check-runs?check_name=Independent+Verifier+Gate&per_page=100`, follows same-origin RFC 5988 `Link: rel="next"` pagination headers (bounded to 20 pages), and rejects replaying any completed `external_id` (`pr-<N>-<sha12>`).
- **Symlink-Safe External Key Check:** `loadVerifierCredentials` resolves `VERIFIER_GITHUB_PRIVATE_KEY_FILE` and `repoRoot` with `fs.realpath` before validating outside-repo isolation, rejecting symlinks pointing inside the repository.
- **Evidence Authenticity (`--evidence-file` & `computeEvidenceDigest`):** Supply `--evidence-file <path>` to cryptographically verify (via constant-time SHA-256 comparison) that the immutable verification evidence bundle matches `attestation.evidenceDigest`.
- **Credential Compromise / Loss Recovery:**
  1. Immediately revoke the compromised private key in GitHub App Settings → **Private keys** → **Delete** (invalidates all future JWT signing instantly; installation tokens expire automatically within 1 hour).
  2. Generate a new RSA private key outside any Git repository (`chmod 600` / owner-only Windows ACLs) and audit recent Check Runs on `ChrisTso77/Healthcrest-app` for unauthorized attestations.
  3. If an operational outage prevents publishing `Independent Verifier Gate` during an emergency hotfix, do **not** add permanent bypass actors — revert ruleset `28425220` only via explicit owner decision and re-enable once the App key is rotated and dry-run verified.


