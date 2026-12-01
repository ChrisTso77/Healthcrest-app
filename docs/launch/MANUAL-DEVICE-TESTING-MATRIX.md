# Manual Physical-Device & Assistive Technology Testing Matrix (HC-401)

> **Scope & Honesty Boundary:** Automated Chromium, Firefox, Linux WebKit, and `axe-core` WCAG 2.2 AA suites provide regression coverage only. **Browser emulation on Linux NEVER certifies physical mobile/tablet hardware, native Safari/iOS/Android file pickers, touch ergonomics, or real screen-reader behaviour.** Rows without dated, version-bound manual evidence remain **`NOT VERIFIED — MANUAL PHYSICAL DEVICE REQUIRED`**. Target standard: **WCAG 2.2 AA** (no conformance claim is made until all required rows are completed and blocking defects are retested).

## 1. Platform & Assistive Technology Test Matrix

Record **Date**, **Verified Live Commit SHA** (`x-healthcrest-commit`), **Exact Device / OS / Browser / AT Version**, **Tester**, **Outcome (`PASS` / `FAIL` / `BLOCKED`)**, and **Defect / Retest PR** for every row before marking it complete.

| Row ID | Target Platform & AT | Routes Covered | Required Manual Tasks | Current Status (as of 1 Dec 2026) |
| --- | --- | --- | --- | --- |
| **M-01** | **iPhone (physical) + iOS Safari + VoiceOver** | `/`, `/start`, `/learn`, `/learn/stress-and-support`, `/engine`, `/next-step`, `/privacy` | Swipe navigation order, rotor headings/landmarks, Explorer V2 onboarding dialog focus/dismissal, Body Scanner open/close, Planner in-memory editing + JSON download/import via iOS Files picker, dirty-edit navigation warning, UrgentSupport `tel:` link behaviour, portrait & landscape reflow. | **NOT VERIFIED — MANUAL PHYSICAL DEVICE REQUIRED** *(Owner previously confirmed iPhone/Safari pending on 12 Nov 2026)* |
| **M-02** | **Android (physical) + Chrome + TalkBack** | `/`, `/start`, `/learn`, `/learn/balanced-meals`, `/engine`, `/next-step`, `/storage` | Explore-by-touch & swipe focus order, slider adjustment announcements (`aria-valuetext`), Explorer V2 Step 1–5 focus & Stress `UrgentSupport`, Planner JSON download/import via Android file picker, legacy read-only recovery & separate removal confirmation, soft-keyboard viewport reflow without obscured inputs. | **NOT VERIFIED — MANUAL PHYSICAL DEVICE REQUIRED** *(Prior 12 Nov broad owner report lacked device/OS/Chrome/TalkBack versions and individual task outcomes)* |
| **M-03** | **Windows (physical) + Chrome/Edge + NVDA** | `/learn`, `/learn/[slug]` (all 4 guides), `/start`, `/privacy`, `/storage`, `/contact`, `/about`, `/engine` (V2 + Stress), `/next-step` (Model 2) | Full-route check extending 2 Nov NVDA 2026.3 scoped walkthrough: live-region status & error announcements (`role="status"`, `aria-live="polite"`), Planner dirty-edit navigation modal & `beforeunload`, JSON import preview comparison `<details>`, legacy recovery & removal dialogs, Explore V2 Stress `UrgentSupport`. | **PARTIAL** *(2 Nov 2026 NVDA 2026.3 walkthrough covered Home/Explorer/Planner basics only; Model 2 Planner, Explorer V2 Stress, Learn guides, Privacy/Storage/Contact/About remain **NOT VERIFIED**)* |
| **M-04** | **Windows Forced Colours / High Contrast (`forced-colors: active`)** | `/`, `/learn`, `/engine` (V2 light/dark + Body Scanner), `/next-step` (controls, selects, modals), `/privacy` | Verify active/selected pillar states, `>= 3px` keyboard focus outlines, form inputs/checkboxes/buttons, modal borders, and colour-independent indicators remain legible in Windows Contrast Themes (Aquatic & Desert). | **NOT VERIFIED — MANUAL PHYSICAL DEVICE REQUIRED** *(Automated Chromium `forced-colors` checks exist as supporting evidence only)* |
| **M-05** | **macOS (physical) + Safari + VoiceOver** | `/`, `/engine`, `/next-step`, `/learn/sleep-routines`, `/privacy` | Native macOS Safari keyboard Tab order (with Full Keyboard Access / Safari Tab-to-links), `<dialog>` modal focus trapping and Escape focus restoration, WebGL / Lite 3D / 2D fallback toggle, Print / Save as PDF layout (`HabitPlanPrint`, `GuidePrintControl`), JSON export/import round-trip. | **NOT VERIFIED — MANUAL PHYSICAL DEVICE REQUIRED** |
| **M-06** | **Tablet Landscape (physical iPad / Android tablet, ~1024×768)** | All 13 public routes | Touch target ergonomics (`>= 44×44 CSS px`), no hover-only tooltips/help, Explorer V2 2D + Step 1–5 + Body Scanner usability in landscape & portrait, Planner multi-column grid and calendar scrolling, zero horizontal page overflow. | **NOT VERIFIED — MANUAL PHYSICAL DEVICE REQUIRED** *(Automated `1024×768` Playwright check is supporting evidence only)* |
| **M-07** | **Browser Zoom (200% text resize & 400% page zoom) — Desktop** | All 13 public routes | Verify real browser 200% text-only zoom (Firefox/Safari) and 400% page zoom (Chrome/Edge) across all 13 routes without clipped text, overlapping controls, or trapped focus; return to 100% zoom cleanly. | **PARTIAL** *(30 Oct 2026 owner manual 400% Chrome check covered legacy Explorer only; all other 12 routes + Explorer V2 + Model 2 Planner remain **NOT VERIFIED**)* |
| **M-08** | **Reduced Motion, Static Fallback & Error States (Real Devices)** | `/`, `/engine` (2D, Lite 3D, Body Scanner), `/next-step` | Enable OS "Reduce Motion" on iOS/Android/Windows/macOS: confirm homepage hummingbird stays paused with honest Play/Pause control, Explorer V2/Body Scanner respect reduced motion, offline/blocked-storage/corrupt-JSON error messages are announced and preserve user edits. | **NOT VERIFIED — MANUAL PHYSICAL DEVICE REQUIRED** *(Automated reduced-motion checks are supporting evidence only)* |

## 2. Synthetic Test Data Rules for Manual Sessions

- Use **synthetic test text only** (e.g., `SYNTHETIC-MOBILE-CHECK-ACTION`, `SYNTHETIC-NOTE-01`). Never enter real personal health details during QA.
- Confirm before starting that the footer/privacy page shows **optional measurement OFF** and `x-healthcrest-commit` matches the exact deployed commit SHA under test.
- When testing Planner Model 2 on a real device:
  1. Edit a draft action and verify `localStorage` contains **no** newly written `healthcrest.habit-draft.*` key.
  2. Navigate via header link and confirm the **dirty-edit navigation guard modal** appears and allows staying on page without losing text.
  3. Export a JSON backup, reload the page (confirming in-memory reset), re-import the synthetic JSON backup, confirm diff review preview works, then delete the temporary synthetic file from the test device.

## 3. Relationship to Automated `HC-401` Coverage

Automated verification in [`all-routes-accessibility.e2e.spec.ts`](../../all-routes-accessibility.e2e.spec.ts) covers all 13 canonical public routes (`/` through `/privacy` and all 4 `/learn/[slug]` guides) in Chromium for:
- `axe-core` WCAG 2.0 A/AA, WCAG 2.1 AA, and WCAG 2.2 AA rulesets (0 violations permitted)
- Single `<h1>`, `<main id="main-content">`, and working `"Skip to content"` keyboard focus transfer
- Narrow mobile (`320×568`, normal motion) & tablet landscape (`1024×768`, reduced motion) zero horizontal overflow
- `200%` root text-scaling reflow check (`1280×800`)

This automation complements—and **never replaces**—rows `M-01` through `M-08` above.
