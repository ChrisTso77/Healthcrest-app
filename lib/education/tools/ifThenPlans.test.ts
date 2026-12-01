import { describe, expect, it } from 'vitest';
import { parseSavedHabitDraft } from '@/lib/education/habitDraft';
import {
  BARRIER_OPTIONS,
  FALLBACK_OPTIONS,
  IF_THEN_MAX_LENGTH,
  TOOL_PILLARS,
  buildIfThenSentence,
  buildPresetIfThenPlan,
  clampToHabitSupportLimit,
} from './ifThenPlans';

describe('ifThenPlans', () => {
  it('covers all four pillars, five everyday barriers, and three fallback types', () => {
    expect(TOOL_PILLARS.map((pillar) => pillar.id)).toEqual([
      'Fitness',
      'Nutrition',
      'Sleep',
      'Stress',
    ]);
    expect(TOOL_PILLARS.find((pillar) => pillar.id === 'Stress')?.showUrgentSupport).toBe(true);
    expect(BARRIER_OPTIONS).toHaveLength(5);
    expect(FALLBACK_OPTIONS).toHaveLength(3);
  });

  it('keeps every curated pillar x barrier x fallback combination within the 180-char HabitDraft.support bound', () => {
    for (const pillar of TOOL_PILLARS) {
      for (const barrier of BARRIER_OPTIONS) {
        for (const fallback of FALLBACK_OPTIONS) {
          const result = buildPresetIfThenPlan(pillar.id, barrier.id, fallback.id);
          expect(result.withinHabitSupportLimit, `${pillar.id}/${barrier.id}/${fallback.id}`).toBe(
            true,
          );
          expect(result.length).toBeLessThanOrEqual(IF_THEN_MAX_LENGTH);
          expect(result.sentence.startsWith('If ')).toBe(true);
          expect(result.sentence.includes(', then ')).toBe(true);
          expect(result.sentence.endsWith('.')).toBe(true);

          // Direct compatibility check with existing HabitDraft.support schema
          const draftPayload = JSON.stringify({
            version: 3,
            selected: pillar.id,
            drafts: {
              Fitness: { action: '', cue: '', support: result.sentence, reflection: '', week: null },
              Nutrition: { action: '', cue: '', support: '', reflection: '', week: null },
              Sleep: { action: '', cue: '', support: '', reflection: '', week: null },
              Stress: { action: '', cue: '', support: '', reflection: '', week: null },
            },
          });
          const parsed = parseSavedHabitDraft(draftPayload);
          expect(parsed?.drafts.Fitness.support).toBe(result.sentence);
        }
      }
    }
  });

  it('normalises duplicate If/then prefixes, extra spaces, and trailing punctuation', () => {
    const result = buildIfThenSentence({
      barrierClause: '  If   my shift runs late...  ',
      fallbackClause: '  then   I will rest without guilt!! ',
    });
    expect(result.sentence).toBe('If my shift runs late, then I will rest without guilt.');
    expect(result.withinHabitSupportLimit).toBe(true);
  });

  it('clamps overly long custom text safely to <= 180 chars and flags over-limit input', () => {
    const longBarrier = 'a'.repeat(120);
    const longFallback = 'b'.repeat(120);
    const result = buildIfThenSentence({
      barrierClause: longBarrier,
      fallbackClause: longFallback,
    });
    expect(result.withinHabitSupportLimit).toBe(false);
    expect(result.remaining).toBeLessThan(0);
    expect(result.length).toBeLessThanOrEqual(IF_THEN_MAX_LENGTH);
    expect(result.sentence.endsWith('…')).toBe(true);
    expect(clampToHabitSupportLimit('x'.repeat(250)).length).toBeLessThanOrEqual(IF_THEN_MAX_LENGTH);
  });

  it('falls back to compassionate default wording when custom fragments are blank', () => {
    const result = buildIfThenSentence({ barrierClause: '   ', fallbackClause: '' });
    expect(result.sentence).toBe(
      'If a difficult day disrupts my plan, then I will choose a smaller step or rest without guilt.',
    );
    expect(result.withinHabitSupportLimit).toBe(true);
  });
});
