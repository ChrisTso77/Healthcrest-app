# Dependency upgrade checkpoint

Checked 29 October 2026 against production source `eb921b994e291df027ded8024f45eaedaa068e3f`. Runtime dependency and lint/compiler compatibility probes ran independently in isolated workspaces; the selected set was then installed and tested together.

| Package | Previous locked version | Selected version |
| --- | --- | --- |
| React / React DOM | 19.3.0 | 19.3.1 |
| @react-three/drei | 10.7.8 | 10.7.9 |
| @react-three/fiber | 9.8.0 | 9.8.2 |
| @playwright/test, playwright, playwright-core | 1.63.0 | 1.64.1 |

Fiber also updates its `its-fine` dependency from 2.0.0 to 2.1.1. The lockfile includes npm's optional-dependency metadata normalisation. There are no peer overrides, forced installs, rule removals, application changes or workflow changes. Next 16.4.3, Three 0.186.1, the Vercel SDKs, Vitest, Tailwind and PostCSS already matched their registry stable versions at this check. Sanity/lucide minor upgrades remain separate candidates.

Normal strict resolution and a clean `npm ci --strict-peer-deps` passed for the combined set; the production dependency audit reported zero vulnerabilities. Lint/types, 302 unit tests, 35 performance-budget, 35 structured-data and 29 release-identity cases passed. Production build and all 24 local release checks passed, including 22 typed assets. Local browser checks use installed system Chromium; Sanity DNS failures used existing fallback data. Hosted CI must validate the final PR revision with Playwright's matching browser builds, including Chromium/WebGL, Firefox/WebKit, preview measurement-off, release smoke and performance budgets. Results at a source checkout do not establish deployment or real-device behaviour.

## Separate migrations

ESLint 10.13.0 still fails strict resolution: latest eslint-plugin-react 7.37.5, eslint-plugin-jsx-a11y 6.10.2 and eslint-plugin-import 2.32.0 exclude v10. L14 remains open; ESLint 9 remains unsupported. Do not bypass peers or reduce rules.

TypeScript 7.0.2 fails strict resolution because typescript-eslint 8.72.1 requires TypeScript `>=4.8.4 <6.1.0`. TypeScript 6.0.3 passed isolated strict resolution and a compiler check on the existing source/configuration, but needs a deliberate migration review with lint, build and hosted evidence. It is not included in this batch.

Registry versions and peer ranges are dated observations. Reassess before a future migration. Merging this batch requires approval; it does not enable measurement or complete security, provider, editorial, recovery or device launch requirements.

## TypeScript 6 migration — 30 October 2026

Following approved #127 (`efb96aff21741cb9243930d088c50457e559a6ac`), the separate compiler migration selects TypeScript 6.0.3 from 5.9.3. Use `~6.0.3` to keep future normal resolution within the reviewed 6.0 line and typescript-eslint's current `<6.1.0` peer range. The exact compiler is retained in the lockfile. TypeScript 7 remains outside that range.

Independent isolated review and integrated strict resolution support this candidate. The existing `strict`, target/module/lib/path settings, Next plugin, lint rules and application source remain unchanged. No deprecation suppression, peer override or weakening of checking is needed. This updates the development compiler, not the React/Next runtime packages.

The integrated source passed lint, type checking, 302 unit tests, 35 structured-data cases, 35 performance-budget cases and 29 release-identity cases. The clean-install production build and all 24 commit-bound local browser smoke checks passed (22 typed assets). Existing hosted browser/measurement/performance jobs still need to pass at the final PR revision. A successful compiler invocation alone does not establish runtime or deployment compatibility. Microsoft’s official TypeScript 6 release notes were reviewed through their GitHub source after the documentation hostname was blocked. Changed defaults for global types, rootDir and side-effect import checks were considered; the existing Next references/configuration and application passed without compatibility flags. Local smoke used system Chromium and existing CMS fallback after Sanity DNS failures; it does not establish live CMS availability.

Sanity and lucide upgrades were reviewed independently as separate runtime candidates and are not included in this compiler change. ESLint 10's incompatible plugin peers remain unresolved. Merge/deployment still requires approval for this PR.

## Runtime SDK and icons — 30 October 2026

After approved #128 (`a5c6f016d65dff0ae0565f84732a59334247e057`), the separate runtime batch selects `@sanity/client ~8.14.1` (from 8.7.0) and `lucide-react ~1.65.0` (from 1.48.0). Exact versions are locked. Sanity also updates get-it 9.5.7→9.6.2, eventsource 5.1.2→5.1.4 and eventsource-parser 4.1.1→4.1.3. Node >=22.12 remains the SDK requirement, already present in 8.7.0 and met by CI's current Node22.

Parallel review checked Sanity's plain GROQ/explicit-generic fetch compatibility, Next cache options and unchanged static configuration against the application's usages. No CMS imports, writes or configuration changes are authorised by this dependency update. The SDK's changed request plumbing requires real transport coverage in addition to the API unit tests that mock createClient.

All 27 named Lucide imports remain exported. Rendered comparison found 26 unchanged icons; Brain's upper-lobe geometry changes slightly. The before/after icon was inspected at the actual 16px/17px stroke2 and 28px stroke1.4 sizes on representative light/dark surfaces. ViewBox, currentColor, aria-hidden semantics, recognisability and stroke clearance remain intact. This isolated icon comparison supports, but does not replace, hosted full-application/browser evidence.

The integrated strict install, clean npm ci, lint/types, original 302 unit tests, production build and all 24 local release checks passed (22 typed assets); production dependency audit reported zero vulnerabilities. Local release smoke used system Chromium and existing fallback data after Sanity DNS failures. Hosted checks at the final PR revision and approved deployment's live smoke remain required. Keep every existing workflow and release assertion, including nosniff, MIME types, default-off measurement and commit identity. Merge requires a new approval; earlier approvals stop at #128.

The added Sanity contract tests use the real SDK/get-it pipeline with an injected final HTTP-response fixture (resolveFetch), not a mock createClient. Three cases cover encoded query parameters plus forwarded Next cache options/reviewed normalization, HTTP500 error mapping with retries disabled, and cancellation reaching the in-flight transport. These assert cache-option forwarding, not execution of Next's cache. A separate token-free, read-only SDK query through the inherited proxy returned eight public scenario presets; it does not verify every document/provider setting or write operation. The existing fallback-normalization contract remains unchanged.

## Renderer revision and CI type alignment — 30 October 2026

Following approved #130 (`814c015f3d807540b9c1c0cfe3b7284009defaee`), the next reviewed candidates are Three 0.186.1→0.187.0 and Node declarations 26.6.2→22.20.5. Select bounded `~0.187.0`/`~22.20.5` ranges with exact lock entries. Node22 declarations align with both explicit CI/smoke Node22 configurations; the production provider runtime remains unverified. The inspected server APIs do not require Node26 types. This alignment also changes undici-types8.9.0→6.21.0.

Independent strict resolver/type checks accepted the Node22 candidate without source/configuration changes. Existing Fiber9.8.2 and Drei10.7.9 peer ranges accept r187. Review found no application use of removed CubeUV/PMREM or changed render-target viewport APIs. Drei's Wobble shader insertion point remains in the new standard shader. r187's WeakRef/FinalizationRegistry dependency needs supported-browser/device evidence; current @types/three remains0.186.0, so compiler success alone cannot establish renderer compatibility. Preserve full hosted 3D/lite/camera/motion/error and performance checks. No application behaviour, renderer features or existing budgets are disabled to accommodate an upgrade.

The real-device 400% browser zoom retest for #130 remains pending. Effective CSS viewport automation does not complete it. These dependency changes do not close accessibility/provider/security/recovery gates; merging requires separate approval.

Accessibility follow-up,30 October2026: the owner confirmed the requested zoom check was performed manually and everything worked. The manual400% Explorer zoom check is now recorded as an owner-reported pass in LAUNCH-CHECKLIST.md. Earlier pending statements above describe the evidence available at those checkpoints; restoration to100%, exact Windows version and broader device/AT coverage remain unconfirmed. This test confirmation does not approve merging the renderer dependency PR.

## Transitive runtime patches — 30 October 2026

After approved #131 (`df0780cc1dd3e6be55c45207cfbbafe1dfa6eedc`), all direct production dependencies match their current stable registry versions. Node22 declarations remain intentionally aligned to CI; ESLint10 and TypeScript7 remain peer-blocked. A full audit including development packages reported zero vulnerabilities. This is maintenance, not a claimed vulnerability fix.

Select four compatible runtime patches: @babel/runtime7.29.7→7.29.10, draco3d1.5.7→1.5.9, hls.js1.7.3→1.7.4 and zustand5.0.15→5.0.16. A scoped strict npm lock update generated the complete entries, which were retained in the original lock without its incidental unrelated optional-WASI metadata additions. Root declarations, nested tunnel-rat/zustand4.5.7, gainmap and the rest of the lock remain unchanged. No forced peers, overrides or application/workflow changes.

Validate with a clean strict install, lint/types/unit/build/release checks and Explorer browser/state/camera continuity. HLS/Draco are inherited loader dependencies; these scene checks do not claim live streaming or compressed-model workflows that the application does not currently exercise. Full hosted CI at the final head remains required. Merge approval applies only to the identified PR; previous approval stops at #131.

## Compatible lint, transform and browser-target maintenance — 30 October 2026

After approved #132 (`e898edabfab0a8e5c79a11b36e6da34c4c55b1e7`), parallel isolated reviews selected 24 cohesive lock entries while preserving root declarations/configuration. Eleven typescript-eslint/@typescript-eslint modules move8.70.1→8.72.1; their plugin-local ignore moves7.0.10→7.0.14. Six Babel7 patch entries (generator, helper-string-parser, helpers, parser, traverse, types) and six browser-data patch entries (baseline-browser-mapping, browserslist, caniuse-lite, electron-to-chromium, node-releases, update-browserslist-db) are refreshed within installed ranges. Entries come from normal scoped strict npm resolution, excluding unrelated optional-WASI metadata additions.

Validate the combined lock with a clean strict install, unchanged effective lint rule maps for client/server representatives, lint/types/unit tests, production build and browser/release checks. Babel parsing/transforms and browser-target data can change generated output, so a clean resolver alone is insufficient. Existing hosted compatibility/measurement/performance gates remain required. No overrides, suppressed rules, source or workflow changes are included.

ESLint9's support gap remains open; React/import/accessibility plugin peers still block ESLint10. TypeScript7 remains outside parser peer support. Rolldown1.2.16 is separate because it couples matching native bindings with an @oxc-project/types revision; axe-core4.14 and Babel8 are also outside this selected batch. Prior approvals stop at #132; this PR needs separate approval.

## Coupled test bundler and accessibility-rule dependency — 30 October 2026

After approved #133 (`a0ad203925e0d489324d3f33b6c090df93829050`), review Rolldown1.2.15→1.2.16 with all15 matching platform bindings and its pinned @oxc-project/types0.155.0→0.156.0, plus axe-core4.13.0→4.14.0. These18 complete entries were generated by scoped normal strict npm resolution, with unrelated optional-WASI metadata additions excluded. Vite8.3.5, Vitest5.0.5, root declarations, source and workflows stay unchanged. Rolldown's Node^20.19||>=22.12 range fits current CI22; local validation uses Node24, and other native platforms still require their own evidence.

The Rolldown changes affect transforms/module chunk ordering/resolution and native-worker handling, so install with scripts enabled and exercise the real Vitest/build paths. Every native binding version must match; do not treat this as an independent patch-only binary change. Axe4.14 satisfies JSX-a11y6.10.2's existing range. The plugin imports its autocomplete virtual rule; new axe browser-audit rules do not automatically become enabled ESLint rules or establish WCAG conformance. Compare the effective client/server lint rule maps and run lint/types/unit/build/browser checks.

Keep full final-head hosted release, Chromium/WebGL, Firefox/WebKit, measurement-off and performance gates. A successful local native install does not validate macOS/Windows/other binding binaries. No peer overrides, rule suppression or release-budget changes are included. Merge approval is separate; prior approval stops at #133.

## ESLint 9 EOL assessment and upgrade plan — 30 November 2026

Read-only npm registry check on 30 November 2026 (no changes to `package.json` or `package-lock.json` in this check):

- **Current position**: The repository locks `eslint@^9.39.5` (published 10 July 2026, now on npm's `maintenance` dist-tag). ESLint 10.0.0 shipped 6 February 2026 and `latest` is `10.16.0` (published 27 November 2026). ESLint 9 is past active upstream support; launch item L14 remains open.
- **Risk boundary**: `eslint` is a development-only dependency (`devDependencies`) used in local shells and CI; it is not bundled into or executed by the Next.js production runtime.
- **Verified upstream peer blockers**:
  - `eslint-config-next` (`latest` `16.4.6`, `rc` `16.5.0-rc.0`, and `canary` `16.5.0-canary.75`) declares `peerDependencies.eslint: ">=9.0.0"`, and `@next/eslint-plugin-next`, `typescript-eslint@8.74.0`, and `eslint-plugin-react-hooks@7.1.1` already accept `eslint@^10.0.0`.
  - Three transitive plugins required directly by `eslint-config-next` still exclude ESLint 10 in their latest published releases:
    - `eslint-plugin-react@7.37.5`: `"eslint": "^3 || ^4 || ^5 || ^6 || ^7 || ^8 || ^9.7"`
    - `eslint-plugin-jsx-a11y@6.10.2`: `"eslint": "^3 || ^4 || ^5 || ^6 || ^7 || ^8 || ^9"`
    - `eslint-plugin-import@2.32.0`: `"eslint": "^2 || ^3 || ^4 || ^5 || ^6 || ^7.2.0 || ^8 || ^9"`
- **Compatibility plan**:
  1. Keep strict peer resolution intact; do **not** bypass peers (`--legacy-peer-deps` / `overrides`) or disable React, import, or accessibility lint rules to force ESLint 10 prematurely.
  2. Re-check npm metadata when `eslint-config-next` or its three blocking plugins publish ESLint 10-compatible releases (or when Next.js migrates its preset to ESLint 10-native plugin replacements).
  3. Once strict resolution succeeds cleanly, land ESLint 10 in a dedicated tooling PR verified with:
     - Before/after effective rule-map diffs (`npx eslint --print-config` on representative client, server, API, and script files) confirming zero unintended rule drops;
     - Clean `npm ci --strict-peer-deps`, `npm run lint`, `./node_modules/.bin/tsc --noEmit --incremental false`, `npm run test:unit`, safeguard tests, and full hosted CI;
     - Updating this record and closing L14 only after the merged PR passes hosted CI.
