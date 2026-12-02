'use client';

import { useState } from 'react';
import {
  SLEEP_PRESETS,
  buildSleepTimeline,
  formatHour24,
  wrapHour,
  type SleepPresetId,
} from '@/lib/education/tools/sleepTimeline';

export function ShiftSleepTimeline() {
  const [presetId, setPresetId] = useState<SleepPresetId>('standard-night');
  const [sleepStartHour, setSleepStartHour] = useState<number>(SLEEP_PRESETS[0].defaultStartHour);
  const [resetNotice, setResetNotice] = useState('');

  const timeline = buildSleepTimeline(presetId, sleepStartHour);

  function handlePresetSelect(nextId: SleepPresetId) {
    const found = SLEEP_PRESETS.find((item) => item.id === nextId) ?? SLEEP_PRESETS[0];
    setPresetId(found.id);
    setSleepStartHour(found.defaultStartHour);
    setResetNotice('');
  }

  function stepStartHour(delta: number) {
    setSleepStartHour((prev) => wrapHour(prev + delta));
    setResetNotice('');
  }

  function handleReset() {
    setPresetId(SLEEP_PRESETS[0].id);
    setSleepStartHour(SLEEP_PRESETS[0].defaultStartHour);
    setResetNotice('Sleep timeline reset to standard overnight example.');
  }

  return (
    <section
      id="sleep-timeline"
      aria-labelledby="sleep-heading"
      className="hc-tool-card"
    >
      <div className="hc-tool-header">
        <span className="hc-tool-badge">Tool 3 · Sleep</span>
        <h2 id="sleep-heading">Shift-Friendly Sleep Timeline</h2>
        <p className="hc-tool-lead">
          Map illustrative routine cues around whenever your main rest window actually happens —
          whether overnight, after a night shift, before an early start, or around caring duties.
        </p>
      </div>

      <div className="hc-tool-disclaimer" role="note" aria-label="Sleep timeline scope and limits">
        <p>
          <strong>Adult routine-planning illustration only (not for under-18s).</strong> Children
          aged 6–12 generally need 9–12 hours of sleep and teenagers aged 13–18 generally need 8–10
          hours per NHS guidance. This tool organises everyday wind-down and household cues relative
          to your chosen rest window. It is <strong>not</strong> a circadian phase-shift calculator,
          bright-light therapy schedule, melatonin or supplement timing tool, or CBT-I
          sleep-restriction window.
        </p>
      </div>

      <fieldset className="hc-tool-fieldset">
        <legend>1. Choose a schedule preset</legend>
        <div className="hc-chip-grid" role="group" aria-label="Sleep schedule presets">
          {SLEEP_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="hc-choice-button"
              aria-pressed={presetId === preset.id}
              onClick={() => handlePresetSelect(preset.id)}
            >
              <span className="hc-choice-title">{preset.label}</span>
              <span className="hc-choice-hint">
                Default start {formatHour24(preset.defaultStartHour)}
              </span>
            </button>
          ))}
        </div>
        <p className="hc-preset-context">{timeline.preset.contextNote}</p>
      </fieldset>

      <div className="hc-tool-reset-row">
        <button type="button" className="hc-secondary-button" onClick={handleReset}>
          Reset tool
        </button>
        <p className="hc-tool-reset-status" role="status">
          {resetNotice}
        </p>
      </div>

      <div className="hc-slider-control">
        <div className="hc-slider-label-row">
          <label htmlFor="sleep-start-hour-range">2. Adjust planned main sleep-window start</label>
          <span className="hc-slider-value">
            Starts {formatHour24(timeline.sleepStartHour)} (illustrative band{' '}
            {timeline.sleepWindowLabel})
          </span>
        </div>
        <div className="hc-range-row">
          <button
            type="button"
            className="hc-step-button"
            aria-label="Move planned sleep start 1 hour earlier"
            onClick={() => stepStartHour(-1)}
          >
            −1h
          </button>
          <input
            id="sleep-start-hour-range"
            type="range"
            min={0}
            max={23}
            step={1}
            value={timeline.sleepStartHour}
            aria-label="Planned main sleep window start hour"
            aria-valuetext={`${formatHour24(timeline.sleepStartHour)}`}
            onChange={(event) => {
              setSleepStartHour(wrapHour(Number(event.target.value)));
              setResetNotice('');
            }}
          />
          <button
            type="button"
            className="hc-step-button"
            aria-label="Move planned sleep start 1 hour later"
            onClick={() => stepStartHour(1)}
          >
            +1h
          </button>
        </div>
      </div>

      <div className="hc-timeline-visual" aria-label="Illustrative 24-hour relative routine strip">
        <div className="hc-timeline-legend">
          <span>
            <i className="hc-swatch hc-swatch-caffeine" aria-hidden="true" /> Caffeine reflection
          </span>
          <span>
            <i className="hc-swatch hc-swatch-winddown" aria-hidden="true" /> Wind-down &amp; space
            check
          </span>
          <span>
            <i className="hc-swatch hc-swatch-sleep" aria-hidden="true" /> Planned main sleep
            opportunity
          </span>
        </div>
        <div className="hc-timeline-track" role="img" aria-label={`24-hour routine strip with illustrative main sleep window from ${timeline.sleepWindowLabel}`}>
          {timeline.caffeineSegments.map((seg, index) => (
            <div
              key={`caffeine-${index}`}
              className="hc-timeline-bar hc-timeline-bar-caffeine"
              style={{ left: `${seg.leftPercent}%`, width: `${seg.widthPercent}%` }}
            />
          ))}
          {timeline.windDownSegments.map((seg, index) => (
            <div
              key={`winddown-${index}`}
              className="hc-timeline-bar hc-timeline-bar-winddown"
              style={{ left: `${seg.leftPercent}%`, width: `${seg.widthPercent}%` }}
            />
          ))}
          {timeline.sleepSegments.map((seg, index) => (
            <div
              key={`sleep-${index}`}
              className="hc-timeline-bar hc-timeline-bar-sleep"
              style={{ left: `${seg.leftPercent}%`, width: `${seg.widthPercent}%` }}
            />
          ))}
        </div>
        <div className="hc-timeline-hours" aria-hidden="true">
          <span>00:00</span>
          <span>06:00</span>
          <span>12:00</span>
          <span>18:00</span>
          <span>24:00</span>
        </div>
      </div>

      <div className="hc-sleep-anchors" aria-live="polite">
        <h3>Illustrative relative anchors around {formatHour24(timeline.sleepStartHour)}</h3>
        <ol className="hc-anchor-list">
          {timeline.anchors.map((anchor) => (
            <li key={anchor.id} className="hc-anchor-item">
              <div className="hc-anchor-heading">
                <strong>{anchor.label}</strong>
                <span className="hc-anchor-time">{anchor.timeRangeLabel}</span>
              </div>
              <p>{anchor.guidance}</p>
            </li>
          ))}
        </ol>
      </div>

      <aside className="hc-safety-callout" aria-label="Driving safety and GP sleep support">
        <h3>Driving safety &amp; when to speak to a GP</h3>
        <p>
          <strong>Do not drive or operate hazardous machinery when you feel sleepy.</strong> Taking
          breaks, planning safe transport after night shifts, and protecting rest matter for safety.
        </p>
        <p>
          Speak to a GP if persistent insomnia has lasted for weeks or months, if routine changes
          have not helped, if you or a partner notice loud snoring or pauses in breathing during
          sleep, or if severe daytime sleepiness is affecting daily life or safety.
        </p>
      </aside>

      <noscript>
        <div className="hc-noscript-fallback">
          <h3>Sample shift-friendly sleep anchors (no JavaScript needed)</h3>
          <p>Adjusting the start hour requires JavaScript. Example preset windows:</p>
          <table className="hc-ref-table">
            <thead>
              <tr>
                <th scope="col">Preset</th>
                <th scope="col">Illustrative main sleep</th>
                <th scope="col">Wind-down cue</th>
              </tr>
            </thead>
            <tbody>
              {SLEEP_PRESETS.map((preset) => {
                const sample = buildSleepTimeline(preset.id, preset.defaultStartHour);
                const windDown = sample.anchors.find((a) => a.id === 'wind-down-cue');
                return (
                  <tr key={preset.id}>
                    <th scope="row">{preset.label}</th>
                    <td>{sample.sleepWindowLabel}</td>
                    <td>{windDown?.timeRangeLabel}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </noscript>
    </section>
  );
}
