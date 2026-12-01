export type AdultAgeBand = '19-64' | '65-plus';

export type MovementMixInput = {
  ageBand: AdultAgeBand;
  moderateMinutes: number;
  vigorousMinutes: number;
  alreadyActive: boolean;
  strengthDays: number;
  balanceFlexibilityDays: number;
  sedentaryBreaks: boolean;
};

export type AerobicReferenceBand = 'none-entered' | 'building-up' | 'within-adult-reference';

export type MovementAdaptation = {
  id: string;
  title: string;
  detail: string;
};

export type MovementPreset = {
  id: string;
  label: string;
  description: string;
  input: MovementMixInput;
};

export type MovementMixSummary = {
  ageBand: AdultAgeBand;
  moderateMinutes: number;
  vigorousMinutes: number;
  moderateEquivalentMinutes: number;
  strengthDays: number;
  balanceFlexibilityDays: number;
  sedentaryBreaks: boolean;
  aerobicBand: AerobicReferenceBand;
  aerobicSummary: string;
  vigorousGuidanceNote: string;
  strengthSummary: string;
  meetsStrengthReference: boolean;
  balanceFlexibilitySummary: string | null;
  sedentarySummary: string;
};

export const MOVEMENT_BOUNDS = {
  moderateMin: 0,
  moderateMax: 300,
  vigorousMin: 0,
  vigorousMax: 150,
  daysMin: 0,
  daysMax: 7,
  weeklyModerateReference: 150,
  weeklyStrengthDaysReference: 2,
} as const;

export const MOVEMENT_ADAPTATIONS: readonly MovementAdaptation[] = [
  {
    id: 'seated',
    title: 'Seated options',
    detail:
      'Gentle chair-based upper-body, ankle, and marching movements using a solid, stable chair without wheels.',
  },
  {
    id: 'wheeling',
    title: 'Wheeling & inclusive movement',
    detail:
      'WHO guidance explicitly includes wheeling, adaptive sport, and everyday movement for adults with chronic conditions or disabilities.',
  },
  {
    id: 'low-impact',
    title: 'Low-impact everyday activity',
    detail:
      'Short walks, water movement, gardening, carrying shopping, or breaking activity into 5–10 minute bouts across the day.',
  },
] as const;

export const MOVEMENT_PRESETS: readonly MovementPreset[] = [
  {
    id: 'starting-gently',
    label: 'Starting gently (19–64)',
    description: 'Short bouts of everyday moderate movement plus one strength day.',
    input: {
      ageBand: '19-64',
      moderateMinutes: 60,
      vigorousMinutes: 0,
      alreadyActive: false,
      strengthDays: 1,
      balanceFlexibilityDays: 0,
      sedentaryBreaks: true,
    },
  },
  {
    id: 'mixed-week',
    label: 'Mixed moderate & vigorous (19–64)',
    description: '90 moderate mins + 30 vigorous mins (1:2 general adult equivalent) + 2 strength days.',
    input: {
      ageBand: '19-64',
      moderateMinutes: 90,
      vigorousMinutes: 30,
      alreadyActive: true,
      strengthDays: 2,
      balanceFlexibilityDays: 0,
      sedentaryBreaks: true,
    },
  },
  {
    id: 'older-adult-steady',
    label: '65+ everyday, strength & balance',
    description: 'Moderate daily movement with strength, balance and flexibility on 2 days.',
    input: {
      ageBand: '65-plus',
      moderateMinutes: 150,
      vigorousMinutes: 0,
      alreadyActive: false,
      strengthDays: 2,
      balanceFlexibilityDays: 2,
      sedentaryBreaks: true,
    },
  },
] as const;

export const MOVEMENT_REFERENCE_ROWS: readonly {
  category: string;
  adults19To64: string;
  adults65Plus: string;
}[] = [
  {
    category: 'Aerobic activity (weekly)',
    adults19To64:
      'At least 150 minutes of moderate activity, or 75 minutes of vigorous activity, or a combination (1 minute vigorous ≈ 2 minutes moderate).',
    adults65Plus:
      'At least 150 minutes of moderate activity, or 75 minutes of vigorous activity if already active, or a combination, plus daily light activity.',
  },
  {
    category: 'Strength, balance & flexibility',
    adults19To64: 'Muscle-strengthening activities on at least 2 days a week.',
    adults65Plus:
      'Activities that improve strength, balance and flexibility on at least 2 days a week.',
  },
  {
    category: 'Long periods of sitting',
    adults19To64: 'Reduce time spent sitting or lying down and break up long periods with movement.',
    adults65Plus:
      'Break up long periods of not moving with light activity whenever possible.',
  },
] as const;

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function sanitizeMovementMixInput(input: MovementMixInput): MovementMixInput {
  return {
    ageBand: input.ageBand === '65-plus' ? '65-plus' : '19-64',
    moderateMinutes: clampNumber(
      input.moderateMinutes,
      MOVEMENT_BOUNDS.moderateMin,
      MOVEMENT_BOUNDS.moderateMax,
    ),
    vigorousMinutes: clampNumber(
      input.vigorousMinutes,
      MOVEMENT_BOUNDS.vigorousMin,
      MOVEMENT_BOUNDS.vigorousMax,
    ),
    alreadyActive: Boolean(input.alreadyActive),
    strengthDays: clampNumber(input.strengthDays, MOVEMENT_BOUNDS.daysMin, MOVEMENT_BOUNDS.daysMax),
    balanceFlexibilityDays: clampNumber(
      input.balanceFlexibilityDays,
      MOVEMENT_BOUNDS.daysMin,
      MOVEMENT_BOUNDS.daysMax,
    ),
    sedentaryBreaks: Boolean(input.sedentaryBreaks),
  };
}

export function translateMovementMix(rawInput: MovementMixInput): MovementMixSummary {
  const input = sanitizeMovementMixInput(rawInput);
  const moderateEquivalentMinutes = input.moderateMinutes + input.vigorousMinutes * 2;

  let aerobicBand: AerobicReferenceBand;
  let aerobicSummary: string;
  if (moderateEquivalentMinutes === 0) {
    aerobicBand = 'none-entered';
    aerobicSummary =
      'No aerobic minutes entered yet. WHO and UK CMO guidance both note that some activity is better than none — even light everyday movement helps.';
  } else if (moderateEquivalentMinutes < MOVEMENT_BOUNDS.weeklyModerateReference) {
    aerobicBand = 'building-up';
    aerobicSummary = `${moderateEquivalentMinutes} illustrative moderate-equivalent minutes across the week. Every minute counts; building up gradually within your current ability is encouraged.`;
  } else {
    aerobicBand = 'within-adult-reference';
    aerobicSummary = `${moderateEquivalentMinutes} illustrative moderate-equivalent minutes across the week, which sits alongside the UK CMO / WHO adult reference of at least 150 moderate-equivalent minutes.`;
  }

  let vigorousGuidanceNote: string;
  if (input.ageBand === '65-plus' && input.vigorousMinutes > 0 && !input.alreadyActive) {
    vigorousGuidanceNote =
      'Note for ages 65+: UK CMO and NHS guidance lists 75 minutes of vigorous activity only if you are already active. If you are returning to activity or unsure, start with light or moderate movement and check with a GP.';
  } else if (input.ageBand === '65-plus') {
    vigorousGuidanceNote =
      'For ages 65+, UK CMO / NHS guidance uses a 1:2 moderate-to-vigorous equivalent only if you are already active. Light movement every day also supports health and independence.';
  } else {
    vigorousGuidanceNote =
      'UK CMO and WHO adult guidance illustrates 1 minute of vigorous activity as roughly equivalent to 2 minutes of moderate activity (talk test: moderate = talk but not sing; vigorous = a few words before pausing for breath).';
  }

  const meetsStrengthReference = input.strengthDays >= MOVEMENT_BOUNDS.weeklyStrengthDaysReference;
  const strengthSummary = meetsStrengthReference
    ? `${input.strengthDays} days entered — sits alongside the adult reference of strengthening activities on at least 2 days a week.`
    : `${input.strengthDays} ${input.strengthDays === 1 ? 'day' : 'days'} entered — UK CMO / WHO guidance encourages working towards muscle-strengthening activities on at least 2 days a week as your ability allows.`;

  const balanceFlexibilitySummary =
    input.ageBand === '65-plus'
      ? input.balanceFlexibilityDays >= MOVEMENT_BOUNDS.weeklyStrengthDaysReference
        ? `${input.balanceFlexibilityDays} days of balance and flexibility entered — aligns with NHS 65+ guidance (at least 2 days a week). If falls or balance worry you, ask a GP or physiotherapist for tailored support.`
        : `${input.balanceFlexibilityDays} ${input.balanceFlexibilityDays === 1 ? 'day' : 'days'} of balance and flexibility entered — NHS 65+ guidance recommends balance and flexibility activities on at least 2 days a week alongside strength.`
      : null;

  const sedentarySummary = input.sedentaryBreaks
    ? 'Breaking up long periods of sitting or lying down with light movement is included — a separate recommendation alongside weekly aerobic and strength totals.'
    : 'UK CMO and WHO guidance also recommends breaking up long stretches of sitting or lying down with light movement whenever practical, even if you already do planned activity.';

  return {
    ageBand: input.ageBand,
    moderateMinutes: input.moderateMinutes,
    vigorousMinutes: input.vigorousMinutes,
    moderateEquivalentMinutes,
    strengthDays: input.strengthDays,
    balanceFlexibilityDays: input.balanceFlexibilityDays,
    sedentaryBreaks: input.sedentaryBreaks,
    aerobicBand,
    aerobicSummary,
    vigorousGuidanceNote,
    strengthSummary,
    meetsStrengthReference,
    balanceFlexibilitySummary,
    sedentarySummary,
  };
}
