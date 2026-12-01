import { describe, expect, it } from 'vitest';
import {
  MOVEMENT_ADAPTATIONS,
  MOVEMENT_PRESETS,
  MOVEMENT_REFERENCE_ROWS,
  sanitizeMovementMixInput,
  translateMovementMix,
} from './movementMix';

describe('movementMix', () => {
  it('translates moderate and vigorous minutes using the 1:2 general adult equivalent', () => {
    const summary = translateMovementMix({
      ageBand: '19-64',
      moderateMinutes: 90,
      vigorousMinutes: 30,
      alreadyActive: true,
      strengthDays: 2,
      balanceFlexibilityDays: 0,
      sedentaryBreaks: true,
    });
    expect(summary.moderateEquivalentMinutes).toBe(150);
    expect(summary.aerobicBand).toBe('within-adult-reference');
    expect(summary.meetsStrengthReference).toBe(true);
    expect(summary.balanceFlexibilitySummary).toBeNull();
  });

  it('recognises building-up and zero-minute entries without punitive language or scores', () => {
    const zero = translateMovementMix({
      ageBand: '19-64',
      moderateMinutes: 0,
      vigorousMinutes: 0,
      alreadyActive: false,
      strengthDays: 0,
      balanceFlexibilityDays: 0,
      sedentaryBreaks: false,
    });
    expect(zero.aerobicBand).toBe('none-entered');
    expect(zero.aerobicSummary).toContain('some activity is better than none');

    const partial = translateMovementMix({
      ageBand: '19-64',
      moderateMinutes: 45,
      vigorousMinutes: 10,
      alreadyActive: false,
      strengthDays: 1,
      balanceFlexibilityDays: 0,
      sedentaryBreaks: true,
    });
    expect(partial.moderateEquivalentMinutes).toBe(65);
    expect(partial.aerobicBand).toBe('building-up');
    expect(partial.meetsStrengthReference).toBe(false);
  });

  it('includes explicit 65+ vigorous already-active caveat and balance/flexibility summary', () => {
    const caution = translateMovementMix({
      ageBand: '65-plus',
      moderateMinutes: 60,
      vigorousMinutes: 20,
      alreadyActive: false,
      strengthDays: 2,
      balanceFlexibilityDays: 1,
      sedentaryBreaks: true,
    });
    expect(caution.vigorousGuidanceNote).toContain('only if you are already active');
    expect(caution.vigorousGuidanceNote).toContain('GP');
    expect(caution.balanceFlexibilitySummary).toContain('balance and flexibility');
    expect(caution.balanceFlexibilitySummary).toContain('at least 2 days');

    const metBalance = translateMovementMix({
      ageBand: '65-plus',
      moderateMinutes: 150,
      vigorousMinutes: 0,
      alreadyActive: false,
      strengthDays: 2,
      balanceFlexibilityDays: 3,
      sedentaryBreaks: true,
    });
    expect(metBalance.balanceFlexibilitySummary).toContain('aligns with NHS 65+ guidance');
  });

  it('clamps invalid or out-of-range numeric inputs safely', () => {
    const sanitized = sanitizeMovementMixInput({
      ageBand: '19-64',
      moderateMinutes: Number.NaN,
      vigorousMinutes: 999,
      alreadyActive: false,
      strengthDays: -4,
      balanceFlexibilityDays: 12,
      sedentaryBreaks: false,
    });
    expect(sanitized.moderateMinutes).toBe(0);
    expect(sanitized.vigorousMinutes).toBe(150);
    expect(sanitized.strengthDays).toBe(0);
    expect(sanitized.balanceFlexibilityDays).toBe(7);
  });

  it('exposes seated/wheeling/low-impact adaptations, presets, and no-JS reference rows without calories or METs', () => {
    expect(MOVEMENT_ADAPTATIONS.map((item) => item.id)).toEqual([
      'seated',
      'wheeling',
      'low-impact',
    ]);
    expect(MOVEMENT_PRESETS.length).toBeGreaterThanOrEqual(3);
    expect(MOVEMENT_REFERENCE_ROWS).toHaveLength(3);

    const combinedText = JSON.stringify({
      MOVEMENT_ADAPTATIONS,
      MOVEMENT_PRESETS,
      MOVEMENT_REFERENCE_ROWS,
    }).toLowerCase();
    expect(combinedText).not.toContain('calorie');
    expect(combinedText).not.toContain('kcal');
    expect(combinedText).not.toContain('bmi');
  });
});
