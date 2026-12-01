export type SleepPresetId =
  | 'standard-night'
  | 'post-night-shift'
  | 'early-morning'
  | 'variable-caring';

export type SleepPreset = {
  id: SleepPresetId;
  label: string;
  defaultStartHour: number;
  contextNote: string;
};

export type SleepAnchorId =
  | 'caffeine-reflection'
  | 'household-boundary'
  | 'environment-check'
  | 'wind-down-cue'
  | 'sleep-opportunity';

export type SleepAnchor = {
  id: SleepAnchorId;
  label: string;
  startHour: number;
  endHour: number | null;
  timeRangeLabel: string;
  guidance: string;
};

export type TimelineSegment = {
  leftPercent: number;
  widthPercent: number;
};

export type SleepTimelineResult = {
  preset: SleepPreset;
  sleepStartHour: number;
  illustrativeSleepEndHour: number;
  sleepWindowLabel: string;
  sleepSegments: readonly TimelineSegment[];
  windDownSegments: readonly TimelineSegment[];
  caffeineSegments: readonly TimelineSegment[];
  anchors: readonly SleepAnchor[];
};

export const ILLUSTRATIVE_SLEEP_HOURS = 8;

export const SLEEP_PRESETS: readonly SleepPreset[] = [
  {
    id: 'standard-night',
    label: 'Standard night sleep',
    defaultStartHour: 23,
    contextNote:
      'Typical daytime work or study routine. General NHS guidance notes adults commonly need around 7–9 hours, with wide individual variation.',
  },
  {
    id: 'post-night-shift',
    label: 'Post-night-shift day sleep',
    defaultStartHour: 9,
    contextNote:
      'Resting during daylight hours after a night shift. HSE guidance highlights protecting a quiet, dark sleep space and agreeing boundaries with people at home.',
  },
  {
    id: 'early-morning',
    label: 'Early morning start',
    defaultStartHour: 21,
    contextNote:
      'Starting wind-down earlier than evening household norms so an early alarm leaves enough room for rest.',
  },
  {
    id: 'variable-caring',
    label: 'Variable caring routine',
    defaultStartHour: 22,
    contextNote:
      'When caring responsibilities or family schedules interrupt nights, focus on one repeatable cue around whatever rest window is realistically available.',
  },
] as const;

export function wrapHour(hour: number): number {
  if (!Number.isFinite(hour)) return 0;
  const rounded = Math.round(hour);
  return ((rounded % 24) + 24) % 24;
}

export function formatHour24(hour: number): string {
  const normalized = wrapHour(hour);
  return `${String(normalized).padStart(2, '0')}:00`;
}

export function buildTimelineSegments(startHour: number, durationHours: number): readonly TimelineSegment[] {
  const start = wrapHour(startHour);
  const clampedDuration = Math.min(24, Math.max(0, durationHours));
  if (clampedDuration === 0) return [];

  if (start + clampedDuration <= 24) {
    return [
      {
        leftPercent: Number(((start / 24) * 100).toFixed(2)),
        widthPercent: Number(((clampedDuration / 24) * 100).toFixed(2)),
      },
    ];
  }

  const firstPart = 24 - start;
  const secondPart = clampedDuration - firstPart;
  return [
    {
      leftPercent: Number(((start / 24) * 100).toFixed(2)),
      widthPercent: Number(((firstPart / 24) * 100).toFixed(2)),
    },
    {
      leftPercent: 0,
      widthPercent: Number(((secondPart / 24) * 100).toFixed(2)),
    },
  ];
}

export function buildSleepTimeline(
  presetId: SleepPresetId,
  sleepStartHourInput: number,
): SleepTimelineResult {
  const preset = SLEEP_PRESETS.find((item) => item.id === presetId) ?? SLEEP_PRESETS[0];
  const sleepStartHour = wrapHour(sleepStartHourInput);
  const illustrativeSleepEndHour = wrapHour(sleepStartHour + ILLUSTRATIVE_SLEEP_HOURS);
  const caffeineStart = wrapHour(sleepStartHour - 6);
  const boundaryStart = wrapHour(sleepStartHour - 2);
  const windDownStart = wrapHour(sleepStartHour - 1);

  const anchors: readonly SleepAnchor[] = [
    {
      id: 'caffeine-reflection',
      label: 'General caffeine-reflection window',
      startHour: caffeineStart,
      endHour: sleepStartHour,
      timeRangeLabel: `${formatHour24(caffeineStart)} – ${formatHour24(sleepStartHour)}`,
      guidance:
        'A general reminder to notice whether caffeine in the hours before your planned rest makes settling harder. Individual sensitivity varies — this is not a personalised pharmacological cutoff.',
    },
    {
      id: 'household-boundary',
      label: 'Household interruption boundary',
      startHour: boundaryStart,
      endHour: illustrativeSleepEndHour,
      timeRangeLabel: `${formatHour24(boundaryStart)} – ${formatHour24(illustrativeSleepEndHour)}`,
      guidance:
        'Let people you live with know your rest window, silence non-essential phone alerts, or leave a simple reminder on the bedroom door where practical.',
    },
    {
      id: 'environment-check',
      label: 'Dark, quiet & comfortable space check',
      startHour: windDownStart,
      endHour: null,
      timeRangeLabel: `Around ${formatHour24(windDownStart)}`,
      guidance:
        'Check curtains, blinds or an eye mask (especially for daytime post-shift rest), reduce avoidable noise, and aim for a comfortable room temperature.',
    },
    {
      id: 'wind-down-cue',
      label: 'Familiar wind-down cue',
      startHour: windDownStart,
      endHour: sleepStartHour,
      timeRangeLabel: `${formatHour24(windDownStart)} – ${formatHour24(sleepStartHour)}`,
      guidance:
        'Choose one quiet, repeatable step before rest — such as dim lighting, a warm wash, or reading — anchored to your actual sleep time rather than the clock on the wall.',
    },
    {
      id: 'sleep-opportunity',
      label: 'Planned main sleep opportunity (illustrative 8 h band)',
      startHour: sleepStartHour,
      endHour: illustrativeSleepEndHour,
      timeRangeLabel: `${formatHour24(sleepStartHour)} – ${formatHour24(illustrativeSleepEndHour)}`,
      guidance:
        'Shown as an illustrative 8-hour band inside the general 7–9 hour adult reference range. Shift work and caring schedules often vary; focus on protecting rest rather than chasing perfection.',
    },
  ];

  return {
    preset,
    sleepStartHour,
    illustrativeSleepEndHour,
    sleepWindowLabel: `${formatHour24(sleepStartHour)} – ${formatHour24(illustrativeSleepEndHour)}`,
    sleepSegments: buildTimelineSegments(sleepStartHour, ILLUSTRATIVE_SLEEP_HOURS),
    windDownSegments: buildTimelineSegments(windDownStart, 1),
    caffeineSegments: buildTimelineSegments(caffeineStart, 6),
    anchors,
  };
}
