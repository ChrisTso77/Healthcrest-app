'use client';

import { useState } from 'react';
import {
  MOVEMENT_ADAPTATIONS,
  MOVEMENT_BOUNDS,
  MOVEMENT_PRESETS,
  MOVEMENT_REFERENCE_ROWS,
  translateMovementMix,
  type AdultAgeBand,
  type MovementMixInput,
} from '@/lib/education/tools/movementMix';

const INITIAL_INPUT: MovementMixInput = {
  ageBand: '19-64',
  moderateMinutes: 90,
  vigorousMinutes: 30,
  alreadyActive: false,
  strengthDays: 2,
  balanceFlexibilityDays: 2,
  sedentaryBreaks: true,
};

export function MovementMixTranslator() {
  const [input, setInput] = useState<MovementMixInput>(INITIAL_INPUT);
  const [resetNotice, setResetNotice] = useState('');
  const summary = translateMovementMix(input);

  function updateField<K extends keyof MovementMixInput>(key: K, value: MovementMixInput[K]) {
    setInput((prev) => ({ ...prev, [key]: value }));
    setResetNotice('');
  }

  function stepNumber(
    key: 'moderateMinutes' | 'vigorousMinutes' | 'strengthDays' | 'balanceFlexibilityDays',
    delta: number,
    min: number,
    max: number,
  ) {
    setInput((prev) => ({
      ...prev,
      [key]: Math.min(max, Math.max(min, prev[key] + delta)),
    }));
    setResetNotice('');
  }

  function handleAgeBandChange(ageBand: AdultAgeBand) {
    setInput((prev) => ({
      ...prev,
      ageBand,
    }));
    setResetNotice('');
  }

  function handleReset() {
    setInput(INITIAL_INPUT);
    setResetNotice('Movement mix reset to starting example.');
  }

  return (
    <section
      id="movement-translator"
      aria-labelledby="movement-heading"
      className="hc-tool-card"
    >
      <div className="hc-tool-header">
        <span className="hc-tool-badge">Tool 2 · Movement</span>
        <h2 id="movement-heading">Weekly Movement Mix Translator</h2>
        <p className="hc-tool-lead">
          Explore how illustrative weekly moderate minutes, vigorous minutes, strength days, and
          breaks from sitting sit alongside UK Chief Medical Officers (CMO) and WHO adult guidance.
        </p>
      </div>

      <div className="hc-tool-disclaimer" role="note" aria-label="Movement translator scope and safety">
        <p>
          <strong>Adult UK CMO educational reference only (ages 19–64 and 65+; not for under-18s).</strong>{' '}
          <strong>Age 18 boundary:</strong> under UK Chief Medical Officers&rsquo; guidelines, ages
          5–18 follow the children and young people&rsquo;s guideline (an average of 60 minutes a
          day across the week plus muscle and bone strengthening) rather than this adult 150-minute
          tool, so age 18 is not placed into this UK CMO adult category (note: WHO adult guidelines
          start at age 18; if you are 18, follow UK 5–18 guidance or ask a healthcare professional
          if unsure). This tool is not a fitness score, calorie or METs calculator, or personal risk
          prediction. Speak to a GP or healthcare professional if you have been inactive for a
          while, have a medical condition, worry about falls, or are unsure what activity is safe
          for you.
        </p>
      </div>

      <div className="hc-presets-row" role="group" aria-label="Example movement weeks">
        <span className="hc-presets-label">Try an example week:</span>
        {MOVEMENT_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="hc-secondary-button"
            onClick={() => {
              setInput(preset.input);
              setResetNotice('');
            }}
          >
            {preset.label}
          </button>
        ))}
        <button type="button" className="hc-secondary-button" onClick={handleReset}>
          Reset tool
        </button>
      </div>
      {resetNotice && (
        <p className="hc-tool-reset-status" role="status">
          {resetNotice}
        </p>
      )}

      <fieldset className="hc-tool-fieldset">
        <legend>Adult guidance reference band</legend>
        <div className="hc-chip-grid hc-chip-grid-2" role="group" aria-label="Adult age guidance band">
          <button
            type="button"
            className="hc-choice-button"
            aria-pressed={input.ageBand === '19-64'}
            onClick={() => handleAgeBandChange('19-64')}
          >
            <span className="hc-choice-title">Adults aged 19–64</span>
            <span className="hc-choice-hint">
              Weekly moderate/vigorous mix, muscle strength on ≥2 days, and sitting breaks.
            </span>
          </button>
          <button
            type="button"
            className="hc-choice-button"
            aria-pressed={input.ageBand === '65-plus'}
            onClick={() => handleAgeBandChange('65-plus')}
          >
            <span className="hc-choice-title">Adults aged 65 and over</span>
            <span className="hc-choice-hint">
              Adds daily light activity, balance &amp; flexibility on ≥2 days, and &ldquo;if already
              active&rdquo; caveat for vigorous activity.
            </span>
          </button>
        </div>
      </fieldset>

      <div className="hc-sliders-grid">
        <div className="hc-slider-control">
          <div className="hc-slider-label-row">
            <label htmlFor="movement-moderate-range">Moderate aerobic minutes per week</label>
            <span className="hc-slider-value">{summary.moderateMinutes} mins</span>
          </div>
          <p className="hc-field-hint">
            Talk test: breathing faster and feeling warmer, able to talk comfortably but not sing
            (for example brisk walking, wheeling, or water movement).
          </p>
          <div className="hc-range-row">
            <button
              type="button"
              className="hc-step-button"
              aria-label="Decrease moderate aerobic minutes by 10"
              onClick={() =>
                stepNumber(
                  'moderateMinutes',
                  -10,
                  MOVEMENT_BOUNDS.moderateMin,
                  MOVEMENT_BOUNDS.moderateMax,
                )
              }
            >
              −10
            </button>
            <input
              id="movement-moderate-range"
              type="range"
              min={MOVEMENT_BOUNDS.moderateMin}
              max={MOVEMENT_BOUNDS.moderateMax}
              step={5}
              value={summary.moderateMinutes}
              aria-label="Moderate aerobic minutes per week"
              aria-valuetext={`${summary.moderateMinutes} minutes`}
              onChange={(event) => updateField('moderateMinutes', Number(event.target.value))}
            />
            <button
              type="button"
              className="hc-step-button"
              aria-label="Increase moderate aerobic minutes by 10"
              onClick={() =>
                stepNumber(
                  'moderateMinutes',
                  10,
                  MOVEMENT_BOUNDS.moderateMin,
                  MOVEMENT_BOUNDS.moderateMax,
                )
              }
            >
              +10
            </button>
          </div>
        </div>

        <div className="hc-slider-control">
          <div className="hc-slider-label-row">
            <label htmlFor="movement-vigorous-range">Vigorous aerobic minutes per week</label>
            <span className="hc-slider-value">{summary.vigorousMinutes} mins</span>
          </div>
          <p className="hc-field-hint">
            Talk test: breathing hard and fast, only able to say a few words before pausing for
            breath. Counts as roughly 1:2 alongside moderate minutes in general adult guidance.
          </p>
          <div className="hc-range-row">
            <button
              type="button"
              className="hc-step-button"
              aria-label="Decrease vigorous aerobic minutes by 5"
              onClick={() =>
                stepNumber(
                  'vigorousMinutes',
                  -5,
                  MOVEMENT_BOUNDS.vigorousMin,
                  MOVEMENT_BOUNDS.vigorousMax,
                )
              }
            >
              −5
            </button>
            <input
              id="movement-vigorous-range"
              type="range"
              min={MOVEMENT_BOUNDS.vigorousMin}
              max={MOVEMENT_BOUNDS.vigorousMax}
              step={5}
              value={summary.vigorousMinutes}
              aria-label="Vigorous aerobic minutes per week"
              aria-valuetext={`${summary.vigorousMinutes} minutes`}
              onChange={(event) => updateField('vigorousMinutes', Number(event.target.value))}
            />
            <button
              type="button"
              className="hc-step-button"
              aria-label="Increase vigorous aerobic minutes by 5"
              onClick={() =>
                stepNumber(
                  'vigorousMinutes',
                  5,
                  MOVEMENT_BOUNDS.vigorousMin,
                  MOVEMENT_BOUNDS.vigorousMax,
                )
              }
            >
              +5
            </button>
          </div>

          {input.ageBand === '65-plus' && (
            <label className="hc-checkbox-row" htmlFor="movement-already-active">
              <input
                id="movement-already-active"
                type="checkbox"
                checked={input.alreadyActive}
                onChange={(event) => updateField('alreadyActive', event.target.checked)}
              />
              <span>
                I am already regularly active (NHS/UK CMO 65+ guidance lists vigorous activity only
                if already active).
              </span>
            </label>
          )}
        </div>

        <div className="hc-slider-control">
          <div className="hc-slider-label-row">
            <label htmlFor="movement-strength-range">Muscle-strengthening days per week</label>
            <span className="hc-slider-value">
              {summary.strengthDays} {summary.strengthDays === 1 ? 'day' : 'days'}
            </span>
          </div>
          <p className="hc-field-hint">
            Includes carrying heavy shopping, gardening, resistance bands, sit-to-stand movements,
            or chair-based strengthening.
          </p>
          <div className="hc-range-row">
            <button
              type="button"
              className="hc-step-button"
              aria-label="Decrease muscle-strengthening days by 1"
              onClick={() =>
                stepNumber('strengthDays', -1, MOVEMENT_BOUNDS.daysMin, MOVEMENT_BOUNDS.daysMax)
              }
            >
              −1
            </button>
            <input
              id="movement-strength-range"
              type="range"
              min={MOVEMENT_BOUNDS.daysMin}
              max={MOVEMENT_BOUNDS.daysMax}
              step={1}
              value={summary.strengthDays}
              aria-label="Muscle-strengthening days per week"
              aria-valuetext={`${summary.strengthDays} days`}
              onChange={(event) => updateField('strengthDays', Number(event.target.value))}
            />
            <button
              type="button"
              className="hc-step-button"
              aria-label="Increase muscle-strengthening days by 1"
              onClick={() =>
                stepNumber('strengthDays', 1, MOVEMENT_BOUNDS.daysMin, MOVEMENT_BOUNDS.daysMax)
              }
            >
              +1
            </button>
          </div>
        </div>

        {input.ageBand === '65-plus' && (
          <div className="hc-slider-control">
            <div className="hc-slider-label-row">
              <label htmlFor="movement-balance-range">
                Balance &amp; flexibility days per week (65+)
              </label>
              <span className="hc-slider-value">
                {summary.balanceFlexibilityDays}{' '}
                {summary.balanceFlexibilityDays === 1 ? 'day' : 'days'}
              </span>
            </div>
            <p className="hc-field-hint">
              Such as gentle stretching, bowls, tai chi, dance, or supported balance practice
              alongside strength on at least 2 days a week.
            </p>
            <div className="hc-range-row">
              <button
                type="button"
                className="hc-step-button"
                aria-label="Decrease balance and flexibility days by 1"
                onClick={() =>
                  stepNumber(
                    'balanceFlexibilityDays',
                    -1,
                    MOVEMENT_BOUNDS.daysMin,
                    MOVEMENT_BOUNDS.daysMax,
                  )
                }
              >
                −1
              </button>
              <input
                id="movement-balance-range"
                type="range"
                min={MOVEMENT_BOUNDS.daysMin}
                max={MOVEMENT_BOUNDS.daysMax}
                step={1}
                value={summary.balanceFlexibilityDays}
                aria-label="Balance and flexibility days per week"
                aria-valuetext={`${summary.balanceFlexibilityDays} days`}
                onChange={(event) =>
                  updateField('balanceFlexibilityDays', Number(event.target.value))
                }
              />
              <button
                type="button"
                className="hc-step-button"
                aria-label="Increase balance and flexibility days by 1"
                onClick={() =>
                  stepNumber(
                    'balanceFlexibilityDays',
                    1,
                    MOVEMENT_BOUNDS.daysMin,
                    MOVEMENT_BOUNDS.daysMax,
                  )
                }
              >
                +1
              </button>
            </div>
          </div>
        )}
      </div>

      <label className="hc-checkbox-row hc-sedentary-toggle" htmlFor="movement-sedentary-breaks">
        <input
          id="movement-sedentary-breaks"
          type="checkbox"
          checked={input.sedentaryBreaks}
          onChange={(event) => updateField('sedentaryBreaks', event.target.checked)}
        />
        <span>
          Include light breaks from long periods of sitting or lying down across the day
        </span>
      </label>

      <div className="hc-movement-summary" aria-live="polite">
        <h3>How this illustrative mix sits alongside UK CMO / WHO adult categories</h3>
        <dl className="hc-summary-list">
          <div>
            <dt>Illustrative aerobic total (1:2 general adult equivalent)</dt>
            <dd>
              <strong>
                {summary.moderateEquivalentMinutes} moderate-equivalent minutes
              </strong>{' '}
              ({summary.moderateMinutes} moderate + {summary.vigorousMinutes} vigorous × 2).{' '}
              {summary.aerobicSummary}
            </dd>
          </div>
          <div>
            <dt>Vigorous intensity context</dt>
            <dd>{summary.vigorousGuidanceNote}</dd>
          </div>
          <div>
            <dt>Strength category (aiming for ≥2 days)</dt>
            <dd>{summary.strengthSummary}</dd>
          </div>
          {summary.balanceFlexibilitySummary && (
            <div>
              <dt>65+ balance &amp; flexibility</dt>
              <dd>{summary.balanceFlexibilitySummary}</dd>
            </div>
          )}
          <div>
            <dt>Breaking up sitting time</dt>
            <dd>{summary.sedentarySummary}</dd>
          </div>
        </dl>
      </div>

      <div className="hc-adaptations-block">
        <h3>Seated, wheeling &amp; low-impact adaptations</h3>
        <div className="hc-adaptation-grid">
          {MOVEMENT_ADAPTATIONS.map((item) => (
            <article key={item.id} className="hc-mini-card">
              <h4>{item.title}</h4>
              <p>{item.detail}</p>
            </article>
          ))}
        </div>
      </div>

      <noscript>
        <div className="hc-noscript-fallback">
          <h3>UK CMO / WHO adult weekly movement reference (no JavaScript needed)</h3>
          <p>Interactive sliders require JavaScript. General adult guidance overview:</p>
          <table className="hc-ref-table">
            <thead>
              <tr>
                <th scope="col">Category</th>
                <th scope="col">Adults 19–64</th>
                <th scope="col">Adults 65+</th>
              </tr>
            </thead>
            <tbody>
              {MOVEMENT_REFERENCE_ROWS.map((row) => (
                <tr key={row.category}>
                  <th scope="row">{row.category}</th>
                  <td>{row.adults19To64}</td>
                  <td>{row.adults65Plus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </noscript>
    </section>
  );
}
