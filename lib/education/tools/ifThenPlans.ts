import type { HabitPillar } from '@/lib/education/habitDraft';

export const IF_THEN_MAX_LENGTH = 180;

export type ToolPillarInfo = {
  id: HabitPillar;
  label: string;
  shortDescription: string;
  showUrgentSupport: boolean;
};

export const TOOL_PILLARS: readonly ToolPillarInfo[] = [
  {
    id: 'Fitness',
    label: 'Movement',
    shortDescription: 'Everyday activity, strength, or gentle seated options.',
    showUrgentSupport: false,
  },
  {
    id: 'Nutrition',
    label: 'Food',
    shortDescription: 'Familiar meals, store-cupboard staples, and practical eating routines.',
    showUrgentSupport: false,
  },
  {
    id: 'Sleep',
    label: 'Sleep',
    shortDescription: 'Wind-down cues, restful surroundings, and protecting rest.',
    showUrgentSupport: false,
  },
  {
    id: 'Stress',
    label: 'Stress & support',
    shortDescription: 'Manageable pauses, practical boundaries, and reaching out.',
    showUrgentSupport: true,
  },
] as const;

export type BarrierId =
  | 'time-schedule'
  | 'low-energy'
  | 'shift-caring'
  | 'stress-overwhelm'
  | 'access-weather';

export type BarrierOption = {
  id: BarrierId;
  label: string;
  hint: string;
  clauses: Readonly<Record<HabitPillar, string>>;
};

export const BARRIER_OPTIONS: readonly BarrierOption[] = [
  {
    id: 'time-schedule',
    label: 'Time or schedule squeeze',
    hint: 'Plans run late or a gap disappears.',
    clauses: {
      Fitness: 'my day fills up and I miss my planned movement slot',
      Nutrition: 'I am short on time to cook a full meal',
      Sleep: 'evening tasks run late and squeeze my wind-down time',
      Stress: 'back-to-back demands leave me with no break',
    },
  },
  {
    id: 'low-energy',
    label: 'Low energy or fatigue',
    hint: 'Feeling drained, sore, or running on empty.',
    clauses: {
      Fitness: 'I feel too tired or stiff for my usual activity',
      Nutrition: 'I feel too drained to prepare food from scratch',
      Sleep: 'I feel overtired and tempted to scroll past bedtime',
      Stress: 'my energy is low and small problems feel heavy',
    },
  },
  {
    id: 'shift-caring',
    label: 'Shift work or caring disruption',
    hint: 'Irregular hours, night shifts, or someone needing you.',
    clauses: {
      Fitness: 'a shift change or caring task interrupts my routine',
      Nutrition: 'irregular shifts or caring duties disrupt my mealtimes',
      Sleep: 'shifts or caring duties move my usual rest window',
      Stress: 'caring or shift pressure leaves little room for myself',
    },
  },
  {
    id: 'stress-overwhelm',
    label: 'Stress or feeling overwhelmed',
    hint: 'Head full, tense, or not knowing where to start.',
    clauses: {
      Fitness: 'I feel overwhelmed and cannot face a full session',
      Nutrition: 'stress makes deciding what to eat feel too much',
      Sleep: 'worries keep my mind racing when I try to wind down',
      Stress: 'pressure builds up and everything feels too much',
    },
  },
  {
    id: 'access-weather',
    label: 'Access, space or weather',
    hint: 'Rain, dark evenings, limited space, or missing ingredients.',
    clauses: {
      Fitness: 'wet weather, dark streets or limited space block my plan',
      Nutrition: 'a fresh ingredient is unavailable or unaffordable',
      Sleep: 'noise, light or a shared space makes resting harder',
      Stress: 'I cannot step outside or find a quiet room',
    },
  },
] as const;

export type FallbackKind = 'smaller-version' | 'rest-support' | 'environment-cue';

export type FallbackOption = {
  id: FallbackKind;
  label: string;
  hint: string;
  clauses: Readonly<Record<HabitPillar, string>>;
};

export const FALLBACK_OPTIONS: readonly FallbackOption[] = [
  {
    id: 'smaller-version',
    label: 'Smaller version',
    hint: 'Scale right down so the habit stays realistic.',
    clauses: {
      Fitness: 'I will do 3 minutes of gentle seated or standing stretches instead',
      Nutrition: 'I will make a simple staple like toast with beans or oats with frozen fruit',
      Sleep: 'I will take 5 quiet minutes with dim lighting before getting into bed',
      Stress: 'I will pause for 3 slow, comfortable breaths and pick just one small task',
    },
  },
  {
    id: 'rest-support',
    label: 'Rest or ask for support',
    hint: 'Normalise pausing, recovering, or sharing the load.',
    clauses: {
      Fitness: 'I will rest today without guilt and try a gentle option another day',
      Nutrition: 'I will eat whatever is easiest today or ask someone to help share a meal',
      Sleep: 'I will protect whatever rest I can get and ask household members for quiet',
      Stress: 'I will step back, message someone I trust, or use NHS support routes',
    },
  },
  {
    id: 'environment-cue',
    label: 'Environment or reminder cue',
    hint: 'Adjust your surroundings so the next step is easier.',
    clauses: {
      Fitness: 'I will keep comfortable shoes or a sturdy chair ready after making tea',
      Nutrition: 'I will keep tinned beans and frozen veg ready for an easy next meal',
      Sleep: 'I will put my phone to charge away from bed and prepare curtains early',
      Stress: 'I will silence non-urgent alerts for 15 minutes and jot one next step on paper',
    },
  },
] as const;

export type IfThenSentenceResult = {
  sentence: string;
  length: number;
  maxLength: number;
  remaining: number;
  withinHabitSupportLimit: boolean;
};

export function normalizeIfThenFragment(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function stripLeadingPrefix(fragment: string, pattern: RegExp): string {
  return fragment.replace(pattern, '').trim();
}

function stripTrailingPunctuation(fragment: string): string {
  return fragment.replace(/[.,;!?]+$/g, '').trim();
}

export function getSuggestedBarrierClause(pillar: HabitPillar, barrierId: BarrierId): string {
  const barrier = BARRIER_OPTIONS.find((item) => item.id === barrierId) ?? BARRIER_OPTIONS[0];
  return barrier.clauses[pillar];
}

export function getSuggestedFallbackClause(pillar: HabitPillar, fallbackKind: FallbackKind): string {
  const fallback = FALLBACK_OPTIONS.find((item) => item.id === fallbackKind) ?? FALLBACK_OPTIONS[0];
  return fallback.clauses[pillar];
}

export function clampToHabitSupportLimit(text: string, maxLength = IF_THEN_MAX_LENGTH): string {
  const cleaned = normalizeIfThenFragment(text);
  if (cleaned.length <= maxLength) return cleaned;
  if (maxLength <= 1) return cleaned.slice(0, Math.max(0, maxLength));
  const slice = cleaned.slice(0, maxLength - 1).trimEnd();
  return `${slice.replace(/[.,;:\s]+$/g, '')}…`;
}

export function buildIfThenSentence(input: {
  barrierClause: string;
  fallbackClause: string;
  maxLength?: number;
}): IfThenSentenceResult {
  const maxLength = input.maxLength ?? IF_THEN_MAX_LENGTH;
  const rawBarrier = stripTrailingPunctuation(
    stripLeadingPrefix(normalizeIfThenFragment(input.barrierClause), /^if\s+/i),
  );
  const rawFallback = stripTrailingPunctuation(
    stripLeadingPrefix(normalizeIfThenFragment(input.fallbackClause), /^then\s+/i),
  );

  const barrier = rawBarrier || 'a difficult day disrupts my plan';
  const fallback = rawFallback || 'I will choose a smaller step or rest without guilt';
  const candidate = `If ${barrier}, then ${fallback}.`;
  const withinHabitSupportLimit = candidate.length <= maxLength;
  const sentence = withinHabitSupportLimit
    ? candidate
    : clampToHabitSupportLimit(candidate, maxLength);

  return {
    sentence,
    length: sentence.length,
    maxLength,
    remaining: maxLength - candidate.length,
    withinHabitSupportLimit,
  };
}

export function buildPresetIfThenPlan(
  pillar: HabitPillar,
  barrierId: BarrierId,
  fallbackKind: FallbackKind,
): IfThenSentenceResult {
  return buildIfThenSentence({
    barrierClause: getSuggestedBarrierClause(pillar, barrierId),
    fallbackClause: getSuggestedFallbackClause(pillar, fallbackKind),
  });
}
