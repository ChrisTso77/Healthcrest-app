import { describe, expect, it } from 'vitest';
import {
  ILLUSTRATIVE_SLEEP_HOURS,
  SLEEP_PRESETS,
  buildSleepTimeline,
  buildTimelineSegments,
  formatHour24,
  wrapHour,
} from './sleepTimeline';

describe('sleepTimeline', () => {
  it('wraps and formats 24-hour clock times cleanly across midnight', () => {
    expect(wrapHour(23)).toBe(23);
    expect(wrapHour(24)).toBe(0);
    expect(wrapHour(-1)).toBe(23);
    expect(wrapHour(-6)).toBe(18);
    expect(wrapHour(Number.NaN)).toBe(0);
    expect(formatHour24(0)).toBe('00:00');
    expect(formatHour24(9)).toBe('09:00');
    expect(formatHour24(23)).toBe('23:00');
  });

  it('splits segments cleanly when a sleep window crosses midnight', () => {
    const overnight = buildTimelineSegments(23, ILLUSTRATIVE_SLEEP_HOURS);
    expect(overnight).toHaveLength(2);
    expect(overnight[0].leftPercent).toBeGreaterThan(90);
    expect(overnight[1].leftPercent).toBe(0);
    const totalWidth = overnight.reduce((sum, seg) => sum + seg.widthPercent, 0);
    expect(totalWidth).toBeCloseTo((8 / 24) * 100, 1);

    const daytime = buildTimelineSegments(9, ILLUSTRATIVE_SLEEP_HOURS);
    expect(daytime).toHaveLength(1);
    expect(daytime[0].leftPercent).toBeCloseTo(37.5, 1);
  });

  it('builds relative routine anchors for all four required presets', () => {
    expect(SLEEP_PRESETS.map((preset) => preset.id)).toEqual([
      'standard-night',
      'post-night-shift',
      'early-morning',
      'variable-caring',
    ]);

    const nightShift = buildSleepTimeline('post-night-shift', 9);
    expect(nightShift.sleepWindowLabel).toBe('09:00 – 17:00');
    expect(nightShift.anchors.find((a) => a.id === 'caffeine-reflection')?.timeRangeLabel).toBe(
      '03:00 – 09:00',
    );
    expect(nightShift.anchors.find((a) => a.id === 'wind-down-cue')?.timeRangeLabel).toBe(
      '08:00 – 09:00',
    );
    expect(nightShift.anchors.find((a) => a.id === 'household-boundary')?.timeRangeLabel).toBe(
      '07:00 – 17:00',
    );

    const standard = buildSleepTimeline('standard-night', 23);
    expect(standard.sleepWindowLabel).toBe('23:00 – 07:00');
    expect(standard.anchors.find((a) => a.id === 'wind-down-cue')?.timeRangeLabel).toBe(
      '22:00 – 23:00',
    );
  });

  it('never prescribes melatonin, bright-light therapy, circadian phase shifts, or CBT-I sleep restriction', () => {
    const allCopy = SLEEP_PRESETS.map((preset) =>
      JSON.stringify(buildSleepTimeline(preset.id, preset.defaultStartHour)),
    )
      .join(' ')
      .toLowerCase();

    expect(allCopy).not.toContain('melatonin');
    expect(allCopy).not.toContain('bright light therapy');
    expect(allCopy).not.toContain('phase shift');
    expect(allCopy).not.toContain('sleep restriction');
    expect(allCopy).not.toContain('cbt-i');
  });
});
