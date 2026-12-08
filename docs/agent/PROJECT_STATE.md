# Current engineering state

Updated 8 December 2026. Reconciled against verified protected `main` and live canonical `https://www.healthcrest.uk` at `c92970ff749377c943607d41d7fb9c194f941bbc`. Historical sections below remain intact as their original revision records.

## Verified production baseline — 8 December 2026

- Protected `main` and live `https://www.healthcrest.uk` serve `c92970ff749377c943607d41d7fb9c194f941bbc`, with GitHub ruleset `protect-main-production` (`28425220`) active (PR required, all 6 CI checks required, strict up-to-date branches, squash merge, conversation resolution, zero bypass actors).
- Sequentially integrated and live-smoke-verified PRs since `cc0a79b4`:
  - **PR #171 (`ce367325`)**: `HC-708` governance ledger, OWASP ASVS 5.0.0 register, and `docs/launch/EMERGENCY-CONTENT-WITHDRAWAL-RUNBOOK.md` reconciliation (`smoke 46914771154` PASS).
  - **PR #172 (`55e2f884`)**: `HC-902` CI Playwright reliability — separated Chromium OS deps (`retryOnTimeout: false`) from SHA-pinned cached binaries and moved `Firefox and WebKit compatibility` to digest-pinned `mcr.microsoft.com/playwright:v1.64.1-noble@sha256:2f05f8a7…` with `HOME: /root` (PR CI `46928637815` 6/6 PASS, post-merge `main` CI `46950576875` 6/6 PASS, `smoke 46950724120` PASS). Controlled `HC-903` 1-worker vs 2-worker benchmark (PR #173, closed without merging) retained `workers: 1` (`4.9m` vs `5.3m`).
  - **PR #174 (`01908471`)**: `HC-904` homepage hummingbird poster preload (`fetchPriority="high"`) + video `preload="none"` and `HC-905` non-gating hosted `/learn/tools` diagnostic baseline (`scripts/tools-performance-diagnostic.mjs`); PR CI `46951080397` 6/6 PASS, post-merge `main` CI `46953173068` 6/6 PASS (`home` LCP `1070.86 ms` / Perf `100`; `/learn/tools` TBT `69.5 ms` / Perf `100`), `smoke 46953325614` PASS (`52s`).
  - **PR #175 (`c92970ff`)**: Owner-authorised female Body Scanner visual upgrade replacing only `public/media/body-scan-female.webp` (`520×780` transparent RGBA WebP, `49,216 B`, `-4.5%`, zero metadata); `@clinical` APPROVE, `@security` PASS, `@verifier` PASS, PR CI `48053272389` 6/6 PASS, post-merge `main` CI `48054870147` 6/6 PASS, `smoke 48055196136` PASS (`1m 12s`).
- **Frozen Body Scanner Baseline (enforced by `scripts/body-scanner-integrity.test.mjs`):**
  - `components/BodyScanExplorer.tsx`: `af6535cf8a307dc8eff32a277e80fd725bf4c5336d779941a0ccdae2476bb686` (unchanged)
  - `public/media/body-scan-female.webp`: `46f2a9cc7c5e1e69cc2e88daeb8d3d6a614e83c7fe481e30ed4c0725b6994116` (authorised PR #175 upgrade; previous `0526596ee38b6cee620567557e14ddf51b9eaca18b025a63860ed32fb737d6aa` preserved in Git at `01908471`)
  - `public/media/body-scan-male.webp`: `eac28048c1100553b6875f6ef286efaf7aa2791acd95617909b3aa5b2e1ca8b6` (unchanged)
- **Held-open / Deferred PRs (NOT merged, NOT deployed):**
  - **PR #162 (`0af7d6c1`, OPEN, 6/6 CI `46918997873` PASS):** Hardened commit-bound `Independent Verifier Gate` publisher (on hold pending owner GitHub App provisioning & Phase 2.3 live dry-run evidence; ruleset `28425220` untouched).
  - **PR #169 (`00fc1017`, DRAFT, 6/6 CI `46919005583` PASS):** Deferred post-launch encrypted Habit Planner backup prototype (owner Option C; absent from production).
- **Security & Privacy Invariants:** Optional telemetry remains OFF. Strict nonce CSP remains Report-Only while upstream `vercel/next.js#102630` stays OPEN (`0` comments). Dedicated under-18 experiences remain CLOSED. `npm audit --omit=dev` and `npm audit` both report `0 vulnerabilities` (distinct from unverified Dependabot Alert `#18`, `HTTP 403` in VM).
- **Pending Owner / Specialist Launch Blockers:** Urgent Windows Sanity backup freshness, independent encrypted off-device copy & isolated non-prod restore rehearsal (`L08`); live Sanity CMS `SG-01` preset sync (`preset-integrated-harmony` / `preset-uk-cmo-optimal` to `alcoholUnits: 0`, only after backup/restore passes); Dependabot Alert `#18` inspection; hosted Vercel Preview `HC-701` withdrawal drill; PR #162 GitHub App provisioning & 7th check; 36 batched clinical sign-offs (`HC-705`); DPIA/AADC/Safeguarding Policy adoption (`L05`); physical-device/AT matrix (`M-01–M-08`, `L04`); `L01` qualified independent human security review; rollback rehearsal (`L09`); monitoring/Search Console (`D06`); final `Gates A–D` sign-off.

## Historical production baseline — 2 December 2026

- Protected `main` and live `https://www.healthcrest.uk` served `cc0a79b4ec92b641c99fa527f96b2929af3b6c5c`, with GitHub ruleset `protect-main-production` (`28425220`) active (PR required, all 6 CI checks required, strict up-to-date branches, squash merge, conversation resolution, zero bypass actors).
- Sequentially integrated and live-smoke-verified PRs since 1 December baseline `35cb1eda`:
  - **PR #160 (`32fbffbf`)**: Salvaged historical security policies, ASVS 5.0.0 register & preview-release script (`#139/#140`).
  - **PR #164 (`40cae08`)**: `SG-01`–`SG-06` all-ages safeguarding controls (`alcoholUnits: 0` optimal presets, age-scope notices, UK 4-nation/Childline/Shout/BSL `<UrgentSupport />`, external adult-only Body Scanner wrapper notice, `Clear page now`).
  - **PR #165 (`0fb1de9f`)**: Phase 5 owner-approved publication of the four interactive educational tools at `/learn/tools`.
  - **PR #161 (`09a521b`)**: `HC-403` Explorer mobile TBT optimization (lazy settings drawer, dynamic legacy import, desktop-scoped backdrop blur).
  - **PR #163 (`d83ea655`)**: UI and accessibility polish (unfocused skip-link clipping, Planner duplicate print `<h1>`, hero video letterboxing, Return-to-plan CTA parity).
  - **PR #168 (`801c54dc`)**: `HC-606` dependency security and CI reliability (`npm audit --omit=dev` and `npm audit` both **0 vulnerabilities**; bounded `scripts/ci-install-playwright.mjs` helper; `smoke 46868573553` PASS; post-merge CI `46868449629` PASS).
  - **PR #166 (`17bae6a5`)**: `HC-601` unified publication and emergency withdrawal controls (`HEALTHCREST_DISABLE_APPROVED_TOOLS=1` across `/learn/tools`, `/sitemap.xml`, and all nav/footer surfaces; retained cancelled smoke `46872027015` due to Ubuntu mirror Chromium install timeout; retry `smoke 46873222841` PASS; post-merge CI `46870395972` PASS).
  - **PR #167 (`7775159c`)**: `HC-602 / HC-608` accessible per-tool `Reset tool` controls with live-region status and anchor spacing on `/learn/tools` (`smoke 46873547548` PASS; initial Firefox/WebKit job `143424289972` failed on orphaned `apt-get` lock during Ubuntu mirror retry and passed on rerun `143430195851`).
  - **PR #170 (`cc0a79b4`)**: `HC-703 / HC-706` App Router error boundaries (`app/error.tsx`, `app/global-error.tsx`), WebGL context-loss 2D fallback, bounded 8s Sanity timeout in `/api/presets`, and CI 140s attempt cap + process-group orphan-lock cleanup (`scripts/ci-install-playwright.mjs` wired into `production-smoke.yml`); PR CI `46886508020` 6/6 PASS, `smoke 46888563796` PASS. Retained initial CI failure `46873626766`/`143434330673` on `c0623d0c` (`e2e/explorer-v2.spec.ts:409` scanner `maxChannelDifference = 21`); unproven scanner test edit reverted to `main` per Phase 8 isolation authority after reproducing pre-existing Chromium/Skia rounded-corner AA nondeterminism (`maxChannelDifference = 8` on 4 pixels `(557..559, 1..3)`) on unmodified `main` `7775159c` (`3/9` local runs) while preserving frozen `BodyScanExplorer.tsx`, assets, and `<= 2` tolerance.
- **Held-open PRs awaiting owner decision/approval (NOT merged, NOT deployed):**
  - **PR #162** (`security/independent-verifier-app`): Commit-bound `Independent Verifier Gate` GitHub App publisher with stale-attestation & duplicate-replay guards (awaiting owner GitHub App provisioning + live dry runs).
  - **PR #169 (DRAFT)** (`proto/hc-609-encrypted-backup`, `4e91248a`, 6/6 CI `46886511202` PASS): Isolated local-only `HC-609 / HC-702 / HC-803` optional encrypted Habit Planner backup prototype (`404 + noindex` in production/Vercel/CI; live Model 2 `HabitPlanner.tsx` untouched; expanded negative/interrupted-import assurance + Owner Decision Package completed).
- **Frozen Body Scanner & Privacy Invariants:** `components/BodyScanExplorer.tsx`, `body-scan-female.webp`, and `body-scan-male.webp` remain 3/3 SHA-256 identical. Optional telemetry remains OFF. Strict nonce CSP remains Report-Only while upstream `vercel/next.js#102630` stays OPEN. Dedicated under-18 experiences remain CLOSED.
- **Pending launch & owner blockers remain OPEN:** all 14 live clinical renewals (`G1–G4`, `S1–S8`, `C1`, `B1`) + 22 unpublished clinical corrections/drafts (`E1–E7`, `N1–N7`, `NS1–NS3`, `M1–M5`, `clinicalReviewer: null`); `L01` qualified independent human security review; Dependabot Alert `#18` inspection; GitHub App provisioning & 7th check activation; hosted Vercel Preview `HC-701` withdrawal drill; `D01–D03` privacy/legal/DPIA/AADC/Safeguarding Policy adoption; **URGENT 2 December 2026 Windows Sanity backup 30-day retention boundary** (do NOT delete existing archives) + off-device copy + isolated restore rehearsal (`L08`); `D09`/`L04` physical-device/AT manual matrix (`M-01`–`M-08`).

## Historical production baseline — 1 December 2026

- Protected `main` and live `https://www.healthcrest.uk` served `35cb1eda41d400298812eea4998c4e280dcc4277`, with GitHub ruleset `protect-main-production` (`28425220`) active (PR required, all 6 CI checks required, strict up-to-date branches, squash merge, conversation resolution, zero bypass actors).
- Sequentially integrated and live-smoke-verified PRs since `6598a05e`:
  - **PR #150 (`4ae0afc1`)**: Next.js `16.4.6`, lazy validated Sanity client, `/api/presets` caching/slug validation/non-reflective errors (`smoke 46508197835` PASS). Superseded PR #148 closed.
  - **PR #149 (`b3115b4c`)**: SHA-pinned CI actions, `Permissions-Policy`, `Strict-Transport-Security`, `--audit-level=moderate`, `cross-spawn@7.1.2` critical fix (`smoke 46591714932` PASS).
  - **PR #151 (`2371da71`)**: Explorer V2 modal focus trap, `>=7:1` dark focus ring, landscape fix, honest reduced-motion controls (`smoke 46593024017` PASS).
  - **PR #152 (`e2e754fc`)**: Restored `<UrgentSupport />` on Explorer V2 default Stress view (`smoke 46610679822` PASS).
  - **PR #153 (`b5625f7f`) + Hotfix PR #157 (`a2146f85`)**: Report-Only nonce CSP via `proxy.ts` + externalized `/no-script.css` (zero inline `<style>` tags). Retained failed smoke `46612392849` on `b5625f7f` (`Missing page is not marked noindex`); resolved in PR #157 via `app/not-found.tsx` metadata `robots: { index: false, follow: false }` (`smoke 46651395088` PASS). Live Vercel Report-Only observation proved framework `<script>` tags on Vercel receive `0/13` nonces at `b5625f7f`/`a2146f85` (`0/12` on `/` and `0/14` on `/engine` at `eee7ea3e`, vs `12/12` on `/` and `14/14` on `/engine` locally) while `next.config.ts` holds enforced baseline containment CSP — **strict CSP MUST remain Report-Only (NOT enforced)** pending dedicated Vercel nonce-ownership remediation.
  - **PR #154 (`c9ef8375`)**: Model 2 Planner confidentiality — page-memory editing only (zero `localStorage.setItem` in Planner), read-only legacy v1–v3 recovery, separate removal confirmation, dirty-edit navigation guard (`PlannerNavigationGuard`), inline shared-device privacy warning, non-encrypted JSON disclosure (`smoke 46654902203` PASS).
  - **PR #155 (`db4c14a4`)**: Design-token consolidation and Learn/Start/Guide/UrgentSupport UI polish. Retained initial CI failure (`212ms > 200ms` TBT on `142479926985`); paired 12-run diagnostic proved PR #155 reduced TBT vs `main`; post-rebase CI `46655170430` passed all 8 Lighthouse profiles (`explorer-2d-mobile` TBT `132ms`, unchanged `200ms` budget; `smoke 46657108608` PASS).
  - **PR #156 (`eee7ea3e`)**: Four gated interactive educational prototypes at `/learn/tools` — fail-closed HTTP `404` in production (`leaksPreviewTitle: false`, `leaksToolContent: false`, excluded from sitemap/navigation, zero persistence/transmission, Cross-Pillar Map excluded; `smoke 46659794825` PASS).
  - **PR #158 (`35cb1eda`)**: `HC-401` all-13-routes WCAG 2.2 AA Playwright accessibility suite (`all-routes-accessibility.e2e.spec.ts`) + manual physical-device/AT testing matrix (`docs/launch/MANUAL-DEVICE-TESTING-MATRIX.md`; `smoke 46667626037` PASS).
- Frozen Body Scanner source (`components/BodyScanExplorer.tsx`) and original media assets (`body-scan-female.webp`, `body-scan-male.webp`) remain bit-for-bit identical across all releases. Optional telemetry remains OFF (`HEALTHCREST_TELEMETRY_ENABLED` unset/false). Production dependency audit (`--omit=dev --audit-level=moderate`): `0 vulnerabilities` (dev-only `minimatch` `GHSA-g3hv-75wg-m249` retained per `DECISIONS.md`).
- **Pending launch & owner blockers remain OPEN:** all 14 live clinical items (`G1–G4`, `S1–S8`, `C1`, `B1`) overdue for owner renewal; draft Evidence Library & `/learn/tools` remain unpublished (`clinicalReviewer: null`); L01 qualified independent human security review; D01/D02/D03 provider/company/retention disclosures; D07/L09 current Windows Sanity backup freshness, off-device encrypted copy, isolated non-production restore rehearsal, and separately approved production rollback drill; D09 physical-device/AT manual matrix (`M-01`–`M-08`); PR #139/#140 unique security/evidence salvage (`SECURITY.md`, Phase 11–14 registers) before closing.

## Historical initiative — Explorer keyboard accessibility (16 November)

- #146 merged with owner approval as 00f74a2. Canonical identity and live smoke
  43932961527 PASS; all six post-merge CI jobs in 43932757233 now PASS.
- User asks for the next upgrade. On branch codex/healthcrest-explorer-accessibility,
  preserve approved design and scanner; fix lesson step focus loss and associate
  slider guidance with stable accessible names. No persistence/privacy changes.
- [Scoped accessibility review](../explorer-v2/accessibility/REVIEW.md) records
  acceptance, local checks and remaining manual evidence. Local candidate only;
  new push/deployment/merge is not authorised by the prior #146 merge approval.

## Previous initiative — Explorer loading follow-up (16 November)

- #145 merged with explicit owner approval as 6771f48; canonical serves that SHA,
  and live commit-bound smoke 43891385536 passed. Scanner source/assets unchanged.
- Post-merge CI 43891071015 passed functional/browser checks but failed only the
  mobile Explorer lab LCP (2581.936ms against unchanged 2500ms budget).
- New `codex/healthcrest-explorer-loading` starts at that exact main. User asks
  to proceed with next upgrades; prioritise this observed regression before new
  features. Server-resolved guide links reduce client data; onboarding hydration
  now paints the unchanged introduction before hydration, promoting its native
  modal/focus when ready. Default dialogs retain prior behavior. No scanner,
  clinical, persistence or measurement changes.
- [Loading review record](../explorer-v2/loading/REVIEW.md). Verification underway;
  local build/lint/types, 330 units, 26 public cases, 11 shared-dialog/legacy cases,
  24 identity/release checks and eight unchanged performance profiles PASS. Mobile
  Explorer lab LCP is 915ms after first-paint improvement. Final CI/preview recorded
  in the follow-up PR; no new merge/deployment authorised. Earlier records historical.

## Previous initiative — approved Explorer V2 integration (16 November)

- Approved source: `59a8d4f584f6356ff9df23447b0b6bb2240edc0d`, including
  restored unchanged scanner. Main fetched at db93754. New branch:
  `codex/healthcrest-explorer-v2-integration`. User authorises integration/PR and
  release preparation; production merge/deployment remain unapproved.
- `/engine` uses approved V2 by default; original/scan/systems links remain for
  compatibility and recovery. Existing pillar/idea and Planner/guide context is
  preserved. No scanner, storage, measurement or clinical-library gate changes.
- [Integration baseline, evidence and release decision](../explorer-v2/integration/RELEASE.md).
  Local integration PASS: build/lint/types, 330 units, 109 safeguards, 329 app
  cases (three compatibility URL corrections retested), 24 public V2 cases,
  ten post-split legacy/scanner/graphics cases and 24 commit-bound release checks.
  All eight unchanged performance budgets pass after splitting legacy loading.
  Final exact-head CI/preview are recorded in PR #145; production remains BLOCKED
  by carried-forward launch restrictions and explicit-target approval. Earlier
  prototype records below remain historical.

## Previous initiative — Habit Explorer V2 prototype (16 November)

- Latest: restored **Open Body Scanner** by lazily reusing the unchanged original
  component/assets. V2 settings/lesson stay in memory; original scanner controls
  use their own state and return restores focus/scroll. No production edits.
- Build/lint/types, 15 V2 cases and four original scanner cases PASS. Hashes match
  merged baseline; four actual static screenshot comparisons pass with only
  negligible native-control edge differences. No scanner source/style edits.
- [Restoration evidence and exact file list](../explorer-v2/SCANNER-RESTORATION.md).
  Existing preview approval applies; no production merge/deployment authorised.

- #143 evidence library merged with owner approval at db93754; no deployment implied.
- Dedicated `codex/healthcrest-explorer-v2-prototype` starts at that merge. User
  authorises isolated prototype/review preparation; production integration,
  merge and production deployment require new explicit approval. Owner has now
  approved a separate preview deployment (16 November).
- Three concepts evaluated; selected labelled 2D with optional existing Lite 3D.
  `/prototype/explorer-v2` permits local review and the exact approved branch in
  Vercel Preview; production stays blocked. Original Explorer, Body Scan, Planner,
  reviewed clinical content and data boundaries unchanged.
- Supplied screenshot reviewed; prototype UI rebuilt with compact habit cards,
  radial input visual and contextual lesson workspace. Review path remains
  `/prototype/explorer-v2`; screenshot route `/engine` remains the original.
- Build/lint, 330 units and 12 targeted Chromium cases PASS, including approved
  preview positive, production negative and draft-library isolation. Axe at four
  widths; forced WebGL failure, keyboard dialog and reduced motion checked.
  Manual assistive technology / real users / other browsers NOT VERIFIED.
- [Review package, screenshots, tradeoffs and migration proposal](../explorer-v2/REVIEW.md).
  [Preview deployment record](../explorer-v2/DEPLOYMENT.md). No production integration
  or merge performed. Keep #139/#140 work separate.

## Previous initiative — evidence library (16 November, historical pre-merge record)

- User authorises research, development branch and reviewable draft PR; no production
  deployment, unreviewed clinical publication, CMS write or gate bypass.
- Upstream main verified/fetched at a08e1ca (#142); branch
  codex/healthcrest-evidence-library. Preserve newer reviewed Body scan and leave
  open #139/#140 work separate. The 12 November baseline below is historical.
- Four draft lessons, four learning levels, claim register, regional/audience
  pathways, SVG diagrams, quizzes and generated video source/caption packages.
- New routes require explicit local-only editorial flag; hosted contexts fail
  closed. Existing reviewed guidance, Planner data controls, visual rules, privacy
  and response policy remain intact. New independent clinical review is pending.
- Research, concise progress ledger and actual verification are maintained once in
  [the education review record](../education/RESEARCH-AND-RELEASE.md).
- 326 unit tests, types/lint/build, 109 safeguard tests and dependency audit passed.
  201 browser cases/five axe page scans and 23 local release checks passed with
  system Chromium; eight public lab performance profiles passed. Pinned browser
  download blocked. Candidate is for independent review, not publication.

## Historical context — 12 November 2026

## Repository and released baseline
- Root: `/workspace/Healthcrest-app`; branch: `codex/healthcrest-browser-policy`.
- Branch starts at deployed main `021341d6be51bcd6d49b7f44ab676cede64bceb2` (#137).
- Previous local handoff branch `codex/healthcrest-release-readiness` is preserved;
  its six documentation-only updates were brought forward into this candidate.
- Educational Next.js/React/Sanity site, 2D/3D Explorer and manual browser planner.
- #137 had explicit owner merge/deployment approval. Its merged/reviewed source
  tree matches; canonical workflow 43244366643 and all six main CI jobs in
  43244145077 PASS. Optional app measurement remains inactive in served markup.
- Full launch acceptance remains open; #137 approval does not authorise this patch.

## Current objective and risk
- Implement a narrow containment policy after observed absence of live CSP/framing
  headers. HIGH response-policy boundary; no production change performed.
- Invariant: foreign framing and foreign form/base targets blocked, embedded objects
  blocked; self framing, planner editing and ordinary scripts/styles/forms work.
- Changes: next.config.ts adds CSP base-uri self, object-src none, frame-ancestors
  self, form-action self and legacy X-Frame-Options SAMEORIGIN.
- Six new browser-policy cases join the existing Chromium CI suite. No dependencies,
  lockfile, data schema, processor, CMS content or production settings changed.
- Intentional behavior change: third-party sites cannot embed Healthcrest pages.
  Same-origin framing stays supported. Broad script/style/nonce CSP remains separate.

## Local verification
- Build PASS, lint PASS, TypeScript --noEmit --incremental false PASS.
- Six enforcement/header/positive-frame cases PASS using system Chromium.
- 54 affected cases PASS: guided start, print plan/guide, calendar, next-week,
  consent/withdrawal/privacy and planner hydration. Production-enabled local test
  profile used; actual production flag/settings were not changed.
- Initial fixture failures retained: a route-fulfilled attacker page hit Local
  Network Access first. A real second loopback server isolates CSP without
  disabling browser security; same-origin test also targets the visible heading.
- Local release smoke PASS: 23 checks, 13 pages, 22 valid typed assets and no
  failed/invalid assets or optional measurement requests. No local commit identity
  was supplied; no compiled-identity assertion claimed for this smoke.
- Pinned-browser/full CI not run for this new candidate yet; no remote preview
  or production claim for this branch.

## Approval and completion boundary
- Current user authorised autonomous local engineering and asked for the next
  actionable step. Push/PR and production require their explicit scope approval.
- Candidate must pass required hosted checks and report review before merge.
- No push, merge or deployment for this new branch. Keep deployed 021341d stable.
- Reuse existing passing evidence for unaffected logic; do not repeat full local
  suites without a relevant change/failure. Do not raise performance/test gates.

## Remaining launch requirements
- L01 supported security assessment blocked by unavailable preflight/resources.
  This focused containment patch does not replace it or establish XSS prevention.
- Owner confirms Hobby eligibility and independent credential checks; underlying
  evidence not supplied here. Existing-office public wording remains pending;
  no private address was collected or published.
- GoDaddy Business Basics and Analytics/Speed Insights ON are owner-reported;
  Production app flag absent/no queued changes confirmed for #137. Exact retention,
  deletion/rights/provider processing evidence remains pending; no activation scope.
- Private CMS restore/off-device recovery and actual production rollback rehearsal
  remain pending. Source-recovery preview passed scoped owner journeys only.
- iPhone/Safari pending; remaining devices broadly reported done without versions
  or individual additional outcomes. Candidate manual save explicitly untested.
- G1–G4/S1–S3 renewed on 12 November, next due 19 November; S4–S8/C1 due 13 November.
- Reviewed prior candidate: 319 Chromium + 34 compatibility, zero retries/failures/
  skips; 24 release checks and eight raw performance profiles PASS. Mobile 2D TBT
  was 194/200 ms. These are prior-source results, not this patch's hosted results.

## Evidence and next work
- Current scratch: `/workspace/work/healthcrest-final-batch/browser-policy-*`.
- [Decisions](DECISIONS.md), [lessons](LESSONS.md),
  [release provenance](../launch/RELEASE-EVIDENCE.md),
  [launch gates](../launch/LAUNCH-CHECKLIST.md),
  [owner facts](../launch/OWNER-LAUNCH-ACTIONS.md),
  [operations](../launch/OPERATIONS-RUNBOOK.md).
- Local implementation, targeted verification and diff review complete. Freeze the
  commit, then seek one combined remote verification/preparation-release approval;
  act on production only after required hosted checks/report review pass.
