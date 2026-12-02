# Operations and recovery preparation

Prepared 29 October 2026. This is an operator worksheet, not evidence of an exercised recovery. Use existing GitHub, Vercel and Sanity capabilities. Owner decisions D01–D04/D07/D09 and approval of each production action remain required. Do not add paid monitoring, processors, telemetry settings or data collection through this runbook.

## Release evidence and stop conditions

Create one record for the combined release. Keep accepted reports in an existing operator-controlled location: current GitHub artifacts expire after 14 days. Never put secrets, private query strings, contact messages, planner notes or backup contents in public records.

Pause the affected release/deployment if the reviewed head/base changes, a required check fails, deployed identity differs from the approved source, canonical smoke fails, or no authorised operator can recover production. Unresolved owner decisions block launch acceptance and any change that depends on them; they do not prohibit a separately approved safe preparation release. An unavailable check stays pending; a green preview/build does not complete launch acceptance.

| Record field | Required evidence |
| --- | --- |
| Owner, date and approval | Named responsible person; actual approval link and its production scope |
| Source | PR, immutable head, base/main and reviewed tree |
| Integrated checks | Exact-head run, all five jobs, inspected release/browser/compatibility/measurement/performance reports and coverage limits |
| Deployments | Preview URL; after approval, merge SHA, production deployment ID/URL and deployed source/tree comparison |
| Canonical check | Live smoke run/report, origin, time, expected/observed deployed revision and actual conclusion |
| Recovery point | Specific retained deployment/source, confirmed promotion access and settings differences, without secret values |
| Follow-up | Observation cadence/owner, rollback triggers, outstanding issues and next review |

Latest release: owner-approved [PR #134](https://github.com/ChrisTso77/Healthcrest-app/pull/134), merged as `be24c69c9ef78d0646dae4133df899d0eded4589`; reviewed head `a8d465339c49eeeeebf7f1acf73201df2eb81fcf` and merged commit share tree `221b19f068eef7ec977ade49eaca8088723b79bd`. All five PR jobs passed in [41056351489](https://github.com/ChrisTso77/Healthcrest-app/actions/runs/41056351489). Vercel production succeeded, and [canonical run 41061693500](https://github.com/ChrisTso77/Healthcrest-app/actions/runs/41061693500) passed all 24 checks with matching identity. See RELEASE-EVIDENCE.md for retained historical failures/results and coverage limits. No monitoring cadence, exercised provider promotion, CMS recovery or launch acceptance is established.

Candidate for a paper recovery worksheet: approved #133 source `a0ad203925e0d489324d3f33b6c090df93829050` had passing canonical run [41054914570](https://github.com/ChrisTso77/Healthcrest-app/actions/runs/41054914570). It contains the release marker. The owner subsequently confirmed they can view this deployment and its rollback controls. Settings equivalence and successful promotion remain unverified; it is a candidate recovery point, not an exercised recovery. Do not roll back or restore a dataset to validate this worksheet; first record operator/access, target deployment and acceptable recovery-time/data-loss limits.

Owner update, 30 October 2026: the current Vercel plan is Hobby and the owner will operate recovery in Vercel and Sanity. Operator designation is recorded. The later owner evidence and accepted targets below supersede the initial access/target gaps; successful recovery remains pending. Do not infer access from this designation.

## Agreed recovery targets — 30 October 2026

The owner accepted these operating targets for current non-commercial educational use. They are objectives, not measured recovery results or a provider guarantee.

| Area | Agreed target |
| --- | --- |
| Website service recovery | Within 4 elapsed hours of detecting an incident |
| CMS content recovery | Within 1 working day of detecting an incident |
| Maximum CMS data loss | No more than 24 hours of edits |
| Backup schedule | Private daily Sanity dataset export, plus an export before bulk edits/imports |
| Backup retention | Retain exports for 30 days in operator-controlled private storage |

The owner confirms visibility of deployment `a0ad203` and its rollback controls, and manual Sanity export availability through `sanity dataset export`. No export, restore or rollback was executed by this documentation update. Seeing controls establishes availability, not a successful recovery or permission test.

### Implementing and verifying the backup policy

The owner selected a private folder on their Windows computer. Use [WINDOWS-CMS-BACKUP.md](WINDOWS-CMS-BACKUP.md) for setup and the owner-reported results below. A working export does not establish a successful restore. Local-only storage also needs consideration of device/disk loss; no external storage service is selected here.

1. Identify the exact project/dataset and an existing private storage location with restricted access. Keep credentials, datasets and export contents out of Git/public Actions artifacts. Confirm whether exports include the required assets and whether restoring references needs additional steps.
2. Configure and verify a daily export with completion monitoring. Occasional manual exports do not meet the 24-hour data-loss objective. Export before bulk edits/imports; failure or a latest successful backup older than 24 hours requires operator investigation. Do not delete older backups until a newer successful copy is verified; retain successful copies for 30 days.
3. Record the last successful export time, dataset identity, archive integrity/readability, asset coverage and private evidence location without publishing content or credentials. Initial exports and scheduling are owner-reported below; continuous monitoring and asset/restore completeness remain unverified.
4. Prepare a restore rehearsal into a separately authorised non-production dataset. Verify document/asset completeness and app behaviour, record actual timings and compare them with the targets. Do not overwrite production or create paid resources for this rehearsal without a concrete approved scope.
5. Keep a known-good Vercel deployment available and compare relevant settings before relying on rollback. Production rollback/restore still requires approval of the specific action and target. Define operator working hours/time zone for the CMS working-day target before measuring adherence; the website target uses elapsed hours from detection.

Visitor browser-local plans are outside these website/CMS backups. Recovery targets do not authorise collecting them. L09/D07 remain partial until a working backup schedule, retained recovery evidence and a successful agreed rehearsal exist.

### Owner-operated backup evidence — recorded 2 November 2026

These are supplied terminal/task results, not independent access to the owner's Windows computer. No archive, log contents or credentials were collected.

| Check | Owner-reported outcome |
| --- | --- |
| Operator environment | PowerShell 7.6.9, Node 26.13.0, npm 11.20.0, Git 2.56.0.windows.4, bsdtar 3.8.9; standalone Sanity CLI 8.27.0 authenticated successfully |
| Private destination | Folder created outside the checkout; owner confirmed their account and a trusted administrator account appear in its permissions. Full ACL/encryption audit and off-device copy are not established. |
| Runner identity | Downloaded pinned revision `c8969d4536b02dc74d8bf2db9449267c63816a70`; expected SHA-256 verification reported successful. |
| First export and integrity | `archive-checked`, `restoreTested:false`; subsequent check returned `fresh`, ageHours 0, olderThan30Days 0 |
| Task action correction | Initial 0x80070002 traced to truncated executable `C:\Program`; action corrected with New-ScheduledTaskAction/Set-ScheduledTask. Elevated editing was needed; this does not justify elevated backup execution. |
| Task execution | Supplied manual-run record: 2 November 2026 19:35:54 on the owner's Windows clock, state Ready/result 0; subsequent checksum/freshness check passed. Owner later explicitly confirmed a successful automatic 18:00 run. That automatic run's exact calendar date/time-zone setting was not supplied. |
| Daily trigger | 18:00 in the computer's local time. Owner must keep the computer on, connected and appropriately logged in; missed starts and freshness still require monitoring. |
| Local structural validation | Owner reported matching checksum, readable metadata/archive and 13 parseable documents with unique IDs; 4 archive entries. Counts do not establish asset completeness or a successful import. |
| Restore constraint | Owner reports private test datasets are unavailable on their plan. No public test dataset, paid upgrade, production import or restore was performed. Private restore rehearsal stays pending; local validation is supporting evidence only. |

Continue daily result/freshness checks and manual 30-day retention review. No automatic expiry, alert delivery, durable off-device backup, successful Vercel rollback or measured CMS recovery target is established. D07/L09 remain partial.

## Rehearsal before requesting launch approval

1. **Assign ownership/access.** Record who can inspect GitHub reports, inspect/promote Vercel deployments, inspect Sanity backup/restore options and handle enquiries. Verify access without copying tokens. Use the owner-accepted targets below; verify actual access and whether the backup schedule can meet them.
2. **Identify a recovery point.** Select a specific retained Vercel deployment and immutable source. Confirm actual promotion availability and domain behaviour under the current plan. Compare relevant provider settings; source rollback need not restore changed settings. Stop if no usable recovery point/access is available.
3. **Exercise preview journeys.** With synthetic data, follow Home → Learn → guide → Explorer → planner; save, edit, cancel restore/removal, export and re-import a synthetic backup. Verify edits/unrelated storage survive. Complete the agreed actual-device/AT matrix and record defects. Linux browser engines do not establish actual iOS/Safari or manual screen-reader coverage.
4. **Review failure evidence.** Inspect automated CMS-failure/fallback, storage-blocked and no-JavaScript cases. Do not disable production to simulate an outage. Repository fallback examples support availability; they are not a live-dataset backup.
5. **Prepare recovery without executing it.** Identify provider controls, target, verification and responsible operator. Follow the CMS preparation below. Paper/preview rehearsal proves preparation only; a real production promotion, dataset restore or setting change needs explicit approval of that action/target.
6. **Submit one release decision.** Present the integrated PR, final checks/artifacts, owner decisions, limitations and recovery point together. Approval must identify the concrete merge and resulting production deployment. This is not launch/marketing approval.

## After an approved merge

1. Record actual merge SHA; verify its tree matches the reviewed source. Inspect the Vercel production deployment tied to that SHA. Stop if it fails or points elsewhere.
2. Run **GitHub Actions → Production release smoke check → Run workflow** on intended main. Supply the required `expected_commit` as the complete 40-character merged main SHA, matching the selected workflow revision; wait for that exact Vercel deployment to succeed first. Retain the report with expected/observed release identity, origin, run URL and time. A missing/mismatched identity or failed canonical check leaves live acceptance pending; a localhost/preview report is not a substitute.
3. On https://www.healthcrest.uk, check the affected learning/Explorer/planner/error journeys with fresh synthetic data. Leave optional measurement off unless its separate checks and activation approval are complete. If activation is proposed, inspect actual settings/payloads under [measurement-rollout.md](../measurement-rollout.md).
4. Record the operator-agreed observation window/cadence and route/deployment/CMS failures or correction enquiries. Accept launch only against the outstanding gates; never enter an approval/completion date before it occurs.

## Incident triage and rollback

1. Record time, affected routes, expected/deployed revision and symptoms without visitor notes/private query values. Reproduce with synthetic data; do not require a visitor's health notes for diagnosis.
2. Classify delivery, CMS outage, functional regression, content/safety, security/privacy or optional measurement. Inspect existing logs/reports. Suspected security incidents need appropriate operator escalation and supported assessment; this runbook authorises no live penetration/load testing.
3. Pause release/wider promotion for failed canonical identity/checks, broken core journeys, suspected unexpected planner transmission or potentially harmful content. Chris handles content corrections under [EDITORIAL-REVIEW.md](EDITORIAL-REVIEW.md); urgent concerns must not wait for the weekly review.
4. Propose a specific corrective PR or known-good deployment, including settings/data differences. Obtain explicit approval for production rollback/promotion; record operator, target, time and actual result. A source revert is a separately reviewed PR.
5. After an approved rollback, verify recovered deployment/source and retest the affected synthetic journey. A recovery point that predates the release marker (including #122) cannot pass the new identity-bound smoke. Record that limitation and provider/source/manual verification separately; never invent a passing identity report or disable the assertion. For a marker-bearing recovery point that differs from current main, the main-only workflow deliberately rejects the old expected SHA: use the documented read-only shell check with that target SHA and record the separate harness revision. If recovery fails, stop repeated changes and escalate to the named operator. Contacting visitors/providers is not authorised by this worksheet.
6. Record duration, established cause, residual differences/risks, verification links and follow-up. Older open browser tabs may still run older code. Removing a telemetry flag requires redeployment; it does not retroactively remove loaded scripts/reports. Follow the documented measurement stop procedure.

## CMS recovery — provider evidence pending

1. In existing Sanity controls, confirm actual project/dataset, export/backup availability, retention, access and supported restore method. Record non-sensitive capability/outcome only; do not assume a backup feature or paid retention tier exists.
2. Identify a dated recovery point and newer content that would be lost. Confirm content/assets required for restoration. A Git commit or `pillars-seed-data-v3.json` is not proof of a dataset backup.
3. If an authorised non-production dataset is available, rehearse there first and record content/asset/app checks. Do not create paid resources or overwrite production. `import-sanity-seed.ts` and `import-sanity-presets.ts` write data; do not run them as health checks or recovery without a reviewed scope and explicit approval.
4. Before an approved production restore, record target, recovery point, newer-data impact, operator and verification. Any supported current-data safety copy remains within that approval; never publish exports.
5. Verify reviewed scenario identities/content and affected Explorer journeys, then canonical smoke. Source rollback may not reverse CMS changes; record source/dataset recovery separately. L09/D07 remain unresolved until actual access and agreed exercise evidence exist.

Visitor plans remain browser-local and user-managed. Deployment/CMS recovery must preserve `healthcrest.habit-draft.v1` without silent reads/writes/migrations. Server backups cannot recover local notes; downloaded/printed records are separate user-managed copies.

## Monitoring ownership — decisions pending

Use existing deployment/function errors, manual canonical smoke, CMS/fallback reports and contact channels first. Confirm responsible person and actual cadence, including provider quota checks. Never log planner text, backups or preference query values; distinguish dashboard visibility from retention/deletion. Search Console actions need D06 approval. Optional Analytics/Speed Insights are not an uptime/recovery plan.

Use [OWNER-LAUNCH-ACTIONS.md](OWNER-LAUNCH-ACTIONS.md) for the consolidated handoff. This runbook closes preparation gaps only until real access, exercise and live evidence exist.

## Website source-recovery rehearsal — 12 November 2026 (partial)

Owner selected a separate Vercel preview and approved pushing the recovery source
on the dedicated rehearsal branch. No production promotion, rollback or CMS write
was performed. This exercises reconstruction from source, not production rollback.

| Evidence | Actual result |
| --- | --- |
| Recovery source | `6dd8d57e83d39225ef57f4f26be5a253e88fa890`; remote main confirmed at that SHA before rehearsal |
| Dedicated remote branch | `codex/healthcrest-recovery-rehearsal`; initial source push succeeded |
| Trigger | Existing SHA produced no new registered deployment at observation; an empty forward-only commit triggered the preview |
| Trigger commit | `e8e102c72e1a78201f38ff655c72081400b5381c`, parent is the recovery source |
| Source equality | Both trees are exactly `8ea9eb5087db808bf8f6885ee19de0d657a376a5`; no application differences |
| Provider result | GitHub deployment `7738540326`, environment Preview; success recorded 12 November 2026 13:27:07 UTC |
| Preview | https://healthcrest-8gvaxfdrz-tsotsoft.vercel.app |
| Preview automated access / identity | BLOCKED: environment proxy rejects CONNECT to the preview hostname with HTTP 403; served commit header NOT VERIFIED |
| Owner browser check | Owner reports homepage loads and all requested Learn, Explorer and Planner steps pass; scoped record below |
| Canonical observation | Read-only HEAD request returned HTTP 200 and `X-Healthcrest-Commit: 6dd8d57e83d39225ef57f4f26be5a253e88fa890` after the preview deployment |
| Timing | End-to-end recovery time NOT VERIFIED; provider success alone does not establish the four-hour objective |

Next: allow the exact preview hostname in this execution environment, then verify
its expected commit `e8e102c72e1a78201f38ff655c72081400b5381c` and public/synthetic
journeys with the existing smoke harness. Do not disable Vercel access protection
or change production to make the check pass. Existing rehearsal approval persists.
CMS restoration/off-device recovery and actual production rollback remain pending.

Local evidence is under `/workspace/work/healthcrest-recovery/`. An auxiliary local
archive build failed because Turbopack rejected a dependency symlink outside its
source root; it provides no local rebuild PASS and was not substituted for the
provider build. No archive/backup contents or credentials were published.

### Owner browser journey results — 12 November 2026

On the preview URL above, the owner reported that the homepage loads, then replied
“all pass” to these requested checks:
- Learn: open a guide.
- Habit Explorer: change a setting, then open and close Guide.
- Planner: enter synthetic text, save, edit, attempt restore, choose Keep my edits
  and confirm the edit remains.

These are owner-reported functional passes. Browser/OS/version, exact tested text,
served commit header and measured recovery duration were not independently captured.
Synthetic text was requested; no actual notes were supplied or recorded. This
supports the preview source-recovery rehearsal; it does not establish production
rollback, CMS restoration, off-device recovery, full accessibility or launch acceptance.
The remaining step for independent preview validation is network access followed
by commit-bound smoke. No additional production action was authorised by the results.

## Approved interactive tools — unified publication & emergency withdrawal (HC-601)

The four owner-approved interactive learning tools at `/learn/tools` are governed by a single server-side publication check (`approvedInteractiveToolsEnabled()` in `lib/education/tools/publication.ts`), decoupled from `HEALTHCREST_EDITORIAL_PREVIEW`.

- **Authoritative emergency kill switch:** Set `HEALTHCREST_DISABLE_APPROVED_TOOLS=1` in the target Vercel environment (`Production` or `Preview`).
- **Hosting architecture constraint (NOT instantaneous without redeployment):** Vercel does **not** inject changed environment variables into already-running immutable deployments. Although `/learn/tools`, `/sitemap.xml`, `SiteFooter`, `/learn`, `/learn/[slug]`, and `/next-step` all evaluate `approvedInteractiveToolsEnabled()` dynamically at request time, **a Vercel redeployment of the target commit after setting `HEALTHCREST_DISABLE_APPROVED_TOOLS=1` is required** for the change to take effect in production. Do not claim instantaneous withdrawal prior to redeployment completion and post-redeploy verification.
- **Consistent disabled-state behaviour across all surfaces (verified after redeploy):**
  1. `GET /learn/tools` returns `HTTP 404` with `<meta name="robots" content="noindex, nofollow">` and generic not-found title.
  2. `GET /sitemap.xml` returns `HTTP 200` and omits `/learn/tools` (as well as unpublished `/learn/library`).
  3. `SiteFooter`, `/learn`, `/learn/[slug]`, and `/next-step` (`HabitPlanner`) render zero links to `/learn/tools`.
  4. The separate unpublished Evidence Library (`/learn/library`) and Explorer prototype (`/prototype/explorer-v2`) remain strictly `HTTP 404` + `noindex` in both enabled and disabled states.
- **Verification after emergency withdrawal:** Check `curl -sI https://www.healthcrest.uk/learn/tools` (`HTTP 404`), `curl -s https://www.healthcrest.uk/sitemap.xml` (no `/learn/tools`), and confirm zero `/learn/tools` links on `/`, `/learn`, `/learn/movement-and-strength`, and `/next-step`. Re-enabling requires removing/unsetting `HEALTHCREST_DISABLE_APPROVED_TOOLS` and redeploying.

