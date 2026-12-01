export type ApprovedToolId =
  | 'if-then-helper'
  | 'movement-translator'
  | 'sleep-timeline'
  | 'meal-explorer';

export type ApprovedToolMeta = {
  readonly id: ApprovedToolId;
  readonly href: `/learn/tools#${ApprovedToolId}`;
  readonly pillar: 'Systems' | 'Fitness' | 'Sleep' | 'Nutrition';
  readonly title: string;
  readonly summary: string;
  readonly approvedOn: '2026-12-01';
};

// Explicit, reviewed publication registry for ONLY the four owner-approved
// interactive tools (Phase 5 Owner Approval Directive, 1 December 2026).
// The Cross-Pillar Connection Map remains deferred and is explicitly excluded.
export const APPROVED_INTERACTIVE_TOOLS: readonly ApprovedToolMeta[] = [
  {
    id: 'if-then-helper',
    href: '/learn/tools#if-then-helper',
    pillar: 'Systems',
    title: 'Planner If–Then Obstacle Support',
    summary:
      'Pair everyday barriers with a smaller, restful or practical fallback that fits the Habit Planner support field.',
    approvedOn: '2026-12-01',
  },
  {
    id: 'movement-translator',
    href: '/learn/tools#movement-translator',
    pillar: 'Fitness',
    title: 'Weekly Movement Mix Translator',
    summary:
      'Explore moderate and vigorous minutes, strength days and sitting breaks alongside UK CMO / WHO adult guidance.',
    approvedOn: '2026-12-01',
  },
  {
    id: 'sleep-timeline',
    href: '/learn/tools#sleep-timeline',
    pillar: 'Sleep',
    title: 'Shift-Friendly Sleep Timeline',
    summary:
      'Map everyday wind-down, household and caffeine-reflection anchors around overnight, shift or caring rest windows.',
    approvedOn: '2026-12-01',
  },
  {
    id: 'meal-explorer',
    href: '/learn/tools#meal-explorer',
    pillar: 'Nutrition',
    title: 'Familiar-Meal Food Group Explorer',
    summary:
      'Explore culturally varied, budget-friendly meals qualitatively alongside NHS Eatwell food-group functions.',
    approvedOn: '2026-12-01',
  },
] as const;

export function toolForPillar(
  pillar: 'Fitness' | 'Nutrition' | 'Sleep' | 'Stress',
): ApprovedToolMeta {
  if (pillar === 'Fitness') return APPROVED_INTERACTIVE_TOOLS[1];
  if (pillar === 'Sleep') return APPROVED_INTERACTIVE_TOOLS[2];
  if (pillar === 'Nutrition') return APPROVED_INTERACTIVE_TOOLS[3];
  return APPROVED_INTERACTIVE_TOOLS[0];
}

// Explicit reviewed production publication configuration for ONLY the four
// approved interactive learning tools. Completely decoupled from
// HEALTHCREST_EDITORIAL_PREVIEW so /learn/library and unpublished drafts remain
// strictly fail-closed in production.
export function approvedInteractiveToolsEnabled(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return env.HEALTHCREST_DISABLE_APPROVED_TOOLS !== '1';
}
