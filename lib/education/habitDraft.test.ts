import { describe, expect, test } from 'vitest';
import { createHabitWeek, type HabitWeek } from './habitWeek';
import { parseSavedHabitDraft } from './habitDraft';

const valid = () => ({
  version: 3, selected: 'Sleep',
  drafts: Object.fromEntries(['Fitness', 'Nutrition', 'Sleep', 'Stress'].map(pillar =>
    [pillar, { action: 'Read quietly — ゆっくり', cue: '', support: 'Ask a friend', reflection: '', week: null as HabitWeek | null }])),
});

describe('saved habit draft validation', () => {
  test('preserves Unicode and incomplete drafts without trimming user text', () => {
    const data = valid();
    data.drafts.Sleep.action = '  ';
    expect(parseSavedHabitDraft(JSON.stringify(data))).toEqual(data);
  });
  test('rejects missing, malformed and oversized storage', () => {
    for (const raw of [null, '', '{bad', 'x'.repeat(20001), 'null', '[]']) {
      expect(parseSavedHabitDraft(raw)).toBeNull();
    }
  });
  test('rejects unknown versions and unexpected pillar names', () => {
    for (const change of [{ version: 999 }, { selected: '__proto__' }, { selected: 'Systems' }]) {
      expect(parseSavedHabitDraft(JSON.stringify({ ...valid(), ...change }))).toBeNull();
    }
  });
  test('rejects incomplete collections', () => {
    const data = valid();
    delete data.drafts.Nutrition;
    expect(parseSavedHabitDraft(JSON.stringify(data))).toBeNull();
  });
  test('rejects wrong types and fields exceeding the editor limits', () => {
    for (const change of [{ action: 42 }, { action: 'a'.repeat(301) }, { cue: null },
      { cue: 'b'.repeat(181) }, { support: [] }, { support: 'c'.repeat(181) }]) {
      const data = valid();
      data.drafts.Sleep = { ...data.drafts.Sleep, ...change } as typeof data.drafts.Sleep;
      expect(parseSavedHabitDraft(JSON.stringify(data))).toBeNull();
    }
  });
  test('copies only supported fields from stored objects', () => {
    const data = valid();
    const parsed = parseSavedHabitDraft(JSON.stringify({ ...data, unexpected: true }));
    expect(parsed).toEqual(data);
    expect(parsed!.drafts).not.toBe(data.drafts);
  });
});


describe('reflection storage compatibility', () => {
  test('migrates earlier drafts without losing their original fields', () => {
    const data = valid();
    const legacy = { ...data, version: 1,
      drafts: Object.fromEntries(Object.entries(data.drafts).map(([pillar, draft]) =>
        [pillar, { action: draft.action, cue: draft.cue, support: draft.support }])) };
    expect(parseSavedHabitDraft(JSON.stringify(legacy))).toEqual(data);
  });
  test('rejects missing, wrongly typed or oversized reflection notes in the new format', () => {
    for (const reflection of [undefined, null, 42, 'x'.repeat(501)]) {
      const data = valid();
      const raw = JSON.stringify({ ...data, drafts: { ...data.drafts, Sleep: { ...data.drafts.Sleep, reflection } } });
      expect(parseSavedHabitDraft(raw)).toBeNull();
    }
  });
  test('accepts maximum editor lengths with escaped text but caps oversized payloads', () => {
    const data = valid();
    for (const draft of Object.values(data.drafts)) {
      draft.action = '"'.repeat(300);
      draft.cue = '"'.repeat(180);
      draft.support = '"'.repeat(180);
      draft.reflection = '"'.repeat(500);
    }
    expect(parseSavedHabitDraft(JSON.stringify(data))).toEqual(data);
    expect(parseSavedHabitDraft(JSON.stringify({ ...valid(), extra: 'x'.repeat(120000) }))).toBeNull();
  });
});

describe('seven-day storage compatibility', () => {
  test('migrates version 2 reflection notes without inventing a week', () => {
    const data = valid();
    data.drafts.Sleep.reflection = 'This earlier note matters.';
    const legacy = { ...data, version: 2, drafts: Object.fromEntries(Object.entries(data.drafts).map(([pillar, draft]) =>
      [pillar, { action: draft.action, cue: draft.cue, support: draft.support, reflection: draft.reflection }])) };
    expect(parseSavedHabitDraft(JSON.stringify(legacy))).toEqual(data);
  });
  test('requires a null or valid week in version 3', () => {
    for (const week of [undefined, {}, [], 'bad', { startDate: '2026-02-30' }]) {
      const data = valid();
      const raw = JSON.stringify({ ...data, drafts: { ...data.drafts, Sleep: { ...data.drafts.Sleep, week } } });
      expect(parseSavedHabitDraft(raw)).toBeNull();
    }
  });
  test('accepts maximum escaped text across all four weeks and returns independent copies', () => {
    const data = valid();
    for (const draft of Object.values(data.drafts)) {
      draft.action = '\\'.repeat(300);
      draft.cue = '\\'.repeat(180);
      draft.support = '\\'.repeat(180);
      draft.reflection = '\\'.repeat(500);
      const week = createHabitWeek('2026-10-28', draft);
      week.days.forEach(day => { day.choice = 'adapted'; day.note = '\\'.repeat(180); });
      week.review = '\\'.repeat(500);
      week.nextAction = '\\'.repeat(300);
      draft.week = week;
    }
    const raw = JSON.stringify(data);
    expect(raw.length).toBeLessThan(120000);
    const parsed = parseSavedHabitDraft(raw);
    expect(parsed).toEqual(data);
    parsed!.drafts.Sleep.week!.days[0].note = 'Changed copy';
    expect(data.drafts.Sleep.week!.days[0].note).not.toBe('Changed copy');
  });
});

describe('unsafe control and BiDi character rejection (SEC-04)', () => {
  const unsafeSamples = [
    ['NUL', 'Walk\u0000daily'],
    ['C0 control', 'Walk\u0007daily'],
    ['ESC control', 'Walk\u001bdaily'],
    ['DEL control', 'Walk\u007fdaily'],
    ['C1 control', 'Walk\u0085daily'],
    ['BiDi RLO override', 'Walk \u202edaily'],
    ['BiDi LRE embedding', 'Walk \u202adaily'],
    ['BiDi isolate', 'Walk \u2066daily\u2069'],
    ['BiDi mark', 'Walk \u200fdaily'],
    ['Arabic letter mark', 'Walk \u061cdaily'],
  ] as const;

  test.each(unsafeSamples)('rejects %s in draft fields across v1-v3 payloads', (_label, bad) => {
    for (const field of ['action', 'cue', 'support', 'reflection'] as const) {
      const data = valid();
      data.drafts.Sleep[field] = bad;
      expect(parseSavedHabitDraft(JSON.stringify(data))).toBeNull();
    }
    const v1 = {
      version: 1, selected: 'Sleep',
      drafts: Object.fromEntries(['Fitness', 'Nutrition', 'Sleep', 'Stress'].map(pillar =>
        [pillar, { action: pillar === 'Sleep' ? bad : 'Valid', cue: '', support: '' }])),
    };
    expect(parseSavedHabitDraft(JSON.stringify(v1))).toBeNull();
  });

  test.each(unsafeSamples)('rejects %s in week fields and daily notes', (_label, bad) => {
    for (const mutate of [
      (w: HabitWeek) => { w.action = bad; },
      (w: HabitWeek) => { w.cue = bad; },
      (w: HabitWeek) => { w.support = bad; },
      (w: HabitWeek) => { w.review = bad; },
      (w: HabitWeek) => { w.nextAction = bad; },
      (w: HabitWeek) => { w.days[3].note = bad; },
    ]) {
      const data = valid();
      const week = createHabitWeek('2026-10-28', data.drafts.Sleep);
      mutate(week);
      data.drafts.Sleep.week = week;
      expect(parseSavedHabitDraft(JSON.stringify(data))).toBeNull();
    }
  });

  test('allows tabs, newlines, carriage returns and normal Unicode across v1-v3 backups', () => {
    const data = valid();
    data.drafts.Sleep.action = 'Line 1\nLine 2\r\n\tIndented — ゆっくり';
    data.drafts.Sleep.reflection = 'First thought\nSecond thought — café';
    const week = createHabitWeek('2026-10-28', data.drafts.Sleep);
    week.days[0] = { choice: 'adapted', note: 'Short walk\nFelt calmer' };
    week.review = 'Helpful\tpattern\nKeep going.';
    data.drafts.Sleep.week = week;
    expect(parseSavedHabitDraft(JSON.stringify(data))).toEqual(data);
  });
});
