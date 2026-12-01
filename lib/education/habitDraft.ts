import { isSafePlannerText, parseHabitWeek, type HabitWeek } from './habitWeek';
import type { PillarType } from '@/lib/presets/types';

export type HabitPillar = Exclude<PillarType, 'Systems'>;
export type HabitDraft = { action: string; cue: string; support: string; reflection: string; week: HabitWeek | null };
export type HabitDrafts = Record<HabitPillar, HabitDraft>;
export type SavedHabitDraft = { version: 3; selected: HabitPillar; drafts: HabitDrafts };
// Keep the legacy storage key for read-only recovery and explicit removal; Healthcrest no longer writes to it.
export const HABIT_DRAFT_KEY = 'healthcrest.habit-draft.v1';
const pillars = ['Fitness', 'Nutrition', 'Sleep', 'Stress'] as const;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isPillar = (value: unknown): value is HabitPillar => pillars.some(pillar => pillar === value);

// Backups and legacy browser storage are untrusted and may contain older, incomplete or edited data.
export function parseSavedHabitDraft(raw: string | null): SavedHabitDraft | null {
  if (!raw || raw.length > 120000) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || (value.version !== 1 && value.version !== 2 && value.version !== 3) || !isPillar(value.selected) || !isRecord(value.drafts)) return null;
    const drafts = {} as HabitDrafts;
    for (const pillar of pillars) {
      const draft = value.drafts[pillar];
      if (!isRecord(draft) || !isSafePlannerText(draft.action, 300) ||
          !isSafePlannerText(draft.cue, 180) ||
          !isSafePlannerText(draft.support, 180)) return null;
      if (value.version >= 2 && !isSafePlannerText(draft.reflection, 500)) return null;
      const week = value.version === 3 && draft.week !== null ? parseHabitWeek(draft.week) : null;
      if (value.version === 3 && draft.week !== null && !week) return null;
      drafts[pillar] = { action: draft.action, cue: draft.cue, support: draft.support,
        reflection: value.version >= 2 ? draft.reflection as string : '', week };
    }
    return { version: 3, selected: value.selected, drafts };
  } catch {
    return null;
  }
}
