# Emergency Content-Withdrawal Runbook (HC-701 / HC-601)

**Scope:** Emergency withdrawal and restoration of the four owner-approved interactive educational tools (`/learn/tools`: If–Then Obstacle Support, Weekly Movement Mix Translator, Shift-Friendly Sleep Timeline, Familiar-Meal Food Group Explorer) without altering production code.

> **Important Hosting Constraint (NOT Instantaneous):**
> Changing an environment variable in Vercel does **not** mutate already-running immutable deployments. Although every HealthCrest surface reads `approvedInteractiveToolsEnabled()` (`lib/education/tools/publication.ts`) dynamically at request time, **a Vercel redeployment is mandatory** after setting or removing `HEALTHCREST_DISABLE_APPROVED_TOOLS=1`. Never claim instantaneous withdrawal before the new deployment is live and verified.

---

## 1. Authoritative Control & Surfaces Governed

- **Kill switch environment variable:** `HEALTHCREST_DISABLE_APPROVED_TOOLS=1`
- **Single source of truth:** `approvedInteractiveToolsEnabled()` in `lib/education/tools/publication.ts` (decoupled from `HEALTHCREST_EDITORIAL_PREVIEW`).
- **Governed public surfaces (all 9 reconcile together on redeploy):**
  1. `GET /learn/tools` → returns `HTTP 404` with `<meta name="robots" content="noindex, nofollow">` and generic not-found title
  2. `GET /sitemap.xml` → omits `/learn/tools`
  3. Homepage (`/`) navigation & links
  4. Learn hub (`/learn`) tools entry
  5. Pillar guides (`/learn/[slug]`) tools links
  6. Habit Planner (`/next-step`) tools links
  7. Global footer (`SiteFooter`) tools link
  8. Habit Explorer (`/engine`) chrome links
  9. Metadata / canonical discovery (`app/learn/tools/page.tsx`)
- **Unchanged fail-closed boundaries:** Unpublished `/learn/library` and `/prototype/explorer-v2` remain strictly `HTTP 404 + noindex` regardless of `HEALTHCREST_DISABLE_APPROVED_TOOLS`.

---

## 2. Emergency Withdrawal Procedure (Vercel Production or Isolated Preview)

1. **Confirm target environment** (`Production` for an actual incident, or a single named Preview Git branch for a non-production drill — never modify shared wildcard `Preview` settings unintentionally).
2. In **Vercel Dashboard → Project Settings → Environment Variables**, add:
   - Name: `HEALTHCREST_DISABLE_APPROVED_TOOLS`
   - Value: `1`
   - Scope: exact target environment only.
3. **Trigger a clean redeployment** of the current verified `main` commit (or Preview branch) in Vercel Deployments → **Redeploy** (do not reuse stale build cache if verifying clean runtime propagation).
4. **Wait for deployment readiness** and record the exact elapsed withdrawal time (`T_env_set` → `T_live_verified`).
5. **Execute mandatory post-withdrawal verification commands** (substitute Preview URL for Preview drills):
   ```bash
   # 1. Confirm /learn/tools fails closed with HTTP 404 and noindex
   curl -sS -D - https://www.healthcrest.uk/learn/tools -o /tmp/hc-tools-check.html | head -n 15
   grep -i 'noindex' /tmp/hc-tools-check.html

   # 2. Confirm sitemap omits /learn/tools
   curl -sS https://www.healthcrest.uk/sitemap.xml | grep -c '/learn/tools' || true

   # 3. Confirm public routes omit /learn/tools links
   for path in / /learn /learn/movement-and-strength /next-step /engine /about; do
     count=$(curl -sS "https://www.healthcrest.uk${path}" | grep -c '/learn/tools' || true)
     echo "${path}: ${count}"
   done
   ```
   Expected result: `/learn/tools` = `HTTP 404` + `noindex`, `/sitemap.xml` count = `0`, all 6 routes count = `0`.

---

## 3. Restoration Procedure

1. Remove (or unset) `HEALTHCREST_DISABLE_APPROVED_TOOLS` in the target Vercel environment.
2. Trigger a clean Vercel redeployment of the verified commit.
3. Re-run the verification commands above and confirm:
   - `GET /learn/tools` returns `HTTP 200` without `noindex`.
   - `GET /sitemap.xml` includes `/learn/tools`.
   - Public routes render the approved tools links normally.

---

## 4. Verification Evidence Record (2 December 2026)

| Verification Mode | Commit SHA | Result | Measured Timings / Evidence |
| --- | --- | --- | --- |
| **Local production-build drill** (`next build` + `next start`, `HEALTHCREST_DISABLE_APPROVED_TOOLS=1` vs unset) | `17bae6a577992dfdb684c2ab6e848ac45c6d2acc` | **VERIFIED — PASS** | Local build `13s`; restart boot `1,476 ms` (withdrawn) / `1,450 ms` (restored). Withdrawn: `/learn/tools` `HTTP 404` + `noindex`, `/sitemap.xml` omitted, `0/6` sampled pages linked `/learn/tools`. Restored: `/learn/tools` `HTTP 200`, sitemap included, `6/6` sampled pages linked `/learn/tools`. |
| **CI dual-server E2E (`e2e/interactive-tools.spec.ts` ports `3101` vs `3102`)** | `1502ad2f` / `17bae6a5` | **VERIFIED — PASS** | Hosted CI run `46868603858` & post-merge `46870395972` PASS. |
| **Hosted Vercel Preview isolated disabled-state drill** | — | **BLOCKED** | No Vercel CLI or provider API credentials exist in the agent VM (`NO_VERCEL_ENV_IN_VM`). Must be executed by owner against an isolated Preview branch per Section 2 upon return home; do not modify shared provider settings. |
