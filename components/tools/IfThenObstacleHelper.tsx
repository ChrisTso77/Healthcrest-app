'use client';

import { useState } from 'react';
import type { HabitPillar } from '@/lib/education/habitDraft';
import { UrgentSupport } from '@/components/UrgentSupport';
import {
  BARRIER_OPTIONS,
  FALLBACK_OPTIONS,
  IF_THEN_MAX_LENGTH,
  TOOL_PILLARS,
  buildIfThenSentence,
  getSuggestedBarrierClause,
  getSuggestedFallbackClause,
  type BarrierId,
  type FallbackKind,
} from '@/lib/education/tools/ifThenPlans';

export function IfThenObstacleHelper() {
  const [pillar, setPillar] = useState<HabitPillar>('Fitness');
  const [barrierId, setBarrierId] = useState<BarrierId>('time-schedule');
  const [fallbackKind, setFallbackKind] = useState<FallbackKind>('smaller-version');
  const [customBarrier, setCustomBarrier] = useState<string | null>(null);
  const [customFallback, setCustomFallback] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<string>('');

  const activeBarrierText = customBarrier ?? getSuggestedBarrierClause(pillar, barrierId);
  const activeFallbackText = customFallback ?? getSuggestedFallbackClause(pillar, fallbackKind);

  const result = buildIfThenSentence({
    barrierClause: activeBarrierText,
    fallbackClause: activeFallbackText,
    maxLength: IF_THEN_MAX_LENGTH,
  });

  const selectedPillar = TOOL_PILLARS.find((item) => item.id === pillar) ?? TOOL_PILLARS[0];

  function handleSelectPillar(nextPillar: HabitPillar) {
    setPillar(nextPillar);
    setCustomBarrier(null);
    setCustomFallback(null);
    setCopyStatus('');
  }

  function handleSelectBarrier(nextBarrier: BarrierId) {
    setBarrierId(nextBarrier);
    setCustomBarrier(null);
    setCopyStatus('');
  }

  function handleSelectFallback(nextFallback: FallbackKind) {
    setFallbackKind(nextFallback);
    setCustomFallback(null);
    setCopyStatus('');
  }

  function handleResetCustom() {
    setCustomBarrier(null);
    setCustomFallback(null);
    setCopyStatus('');
  }

  async function handleCopy() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(result.sentence);
        setCopyStatus('Copied to clipboard. You can paste it into the Habit Planner support field.');
      } else {
        setCopyStatus('Clipboard copying is unavailable in this browser — select and copy the sentence above.');
      }
    } catch {
      setCopyStatus('Could not access clipboard automatically — select and copy the sentence above.');
    }
  }

  return (
    <section
      id="if-then-helper"
      aria-labelledby="ifthen-heading"
      className="hc-tool-card"
    >
      <div className="hc-tool-header">
        <span className="hc-tool-badge">Tool 1 · All four pillars</span>
        <h2 id="ifthen-heading">Planner If–Then Obstacle Support</h2>
        <p className="hc-tool-lead">
          Pair a realistic everyday barrier with a smaller, restful, or practical fallback. The
          resulting sentence stays within {IF_THEN_MAX_LENGTH} characters so it fits directly into
          the existing Habit Planner support field.
        </p>
      </div>

      <div className="hc-tool-reassurance" role="note">
        <p>
          <strong>Rest and adaptation are part of a realistic plan.</strong> Scaling down or taking
          a break on a demanding day is not a failure. There are no streaks, points, or scores here,
          and nothing you choose is saved or sent anywhere.
        </p>
      </div>

      <fieldset className="hc-tool-fieldset">
        <legend>1. Choose a habit area</legend>
        <div className="hc-chip-grid" role="group" aria-label="Habit area">
          {TOOL_PILLARS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="hc-choice-button"
              aria-pressed={pillar === item.id}
              onClick={() => handleSelectPillar(item.id)}
            >
              <span className="hc-choice-title">{item.label}</span>
              <span className="hc-choice-hint">{item.shortDescription}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="hc-tool-fieldset">
        <legend>2. Pick an everyday barrier</legend>
        <div className="hc-chip-grid" role="group" aria-label="Everyday barrier">
          {BARRIER_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className="hc-choice-button"
              aria-pressed={barrierId === option.id}
              onClick={() => handleSelectBarrier(option.id)}
            >
              <span className="hc-choice-title">{option.label}</span>
              <span className="hc-choice-hint">{option.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="hc-tool-fieldset">
        <legend>3. Choose an adaptable fallback</legend>
        <div className="hc-chip-grid hc-chip-grid-3" role="group" aria-label="Adaptable fallback">
          {FALLBACK_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className="hc-choice-button"
              aria-pressed={fallbackKind === option.id}
              onClick={() => handleSelectFallback(option.id)}
            >
              <span className="hc-choice-title">{option.label}</span>
              <span className="hc-choice-hint">{option.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="hc-ifthen-custom">
        <h3>Optional: adjust the wording in your own words</h3>
        <div className="hc-ifthen-inputs">
          <div className="hc-field">
            <label htmlFor="ifthen-barrier-input">If (barrier)</label>
            <input
              id="ifthen-barrier-input"
              type="text"
              value={activeBarrierText}
              maxLength={120}
              onChange={(event) => {
                setCustomBarrier(event.target.value);
                setCopyStatus('');
              }}
            />
          </div>
          <div className="hc-field">
            <label htmlFor="ifthen-fallback-input">Then (fallback)</label>
            <input
              id="ifthen-fallback-input"
              type="text"
              value={activeFallbackText}
              maxLength={120}
              onChange={(event) => {
                setCustomFallback(event.target.value);
                setCopyStatus('');
              }}
            />
          </div>
        </div>
        {(customBarrier !== null || customFallback !== null) && (
          <button
            type="button"
            className="hc-secondary-button"
            onClick={handleResetCustom}
          >
            Reset to suggested wording
          </button>
        )}
      </div>

      <div className="hc-ifthen-preview" aria-live="polite">
        <p className="hc-preview-kicker">
          Preview sentence ({selectedPillar.label})
        </p>
        <output htmlFor="ifthen-barrier-input ifthen-fallback-input" className="hc-ifthen-sentence">
          {result.sentence}
        </output>
        <p className="hc-char-count">
          {result.length} / {result.maxLength} characters
          {result.withinHabitSupportLimit
            ? ' — fits the Habit Planner support field.'
            : ' — shortened to stay within the 180-character Planner support limit.'}
        </p>
        <div className="hc-tool-actions">
          <button type="button" className="hc-primary-button" onClick={handleCopy}>
            Copy If–Then sentence
          </button>
          <a
            href={`/next-step?pillar=${selectedPillar.id === 'Fitness' ? 'fitness' : selectedPillar.id === 'Nutrition' ? 'nutrition' : selectedPillar.id === 'Sleep' ? 'sleep' : 'stress'}`}
            className="hc-secondary-button"
          >
            Open {selectedPillar.label} in Habit Planner
          </a>
        </div>
        {copyStatus && (
          <p role="status" className="hc-status-note">
            {copyStatus}
          </p>
        )}
      </div>

      {selectedPillar.showUrgentSupport && <UrgentSupport headingLevel={3} />}

      <noscript>
        <div className="hc-noscript-fallback">
          <h3>Sample If–Then obstacle plans (no JavaScript needed)</h3>
          <p>Interactive customisation needs JavaScript. Examples across the four areas:</p>
          <ul>
            <li>
              <strong>Movement:</strong> If my day fills up and I miss my planned movement slot,
              then I will do 3 minutes of gentle seated or standing stretches instead.
            </li>
            <li>
              <strong>Food:</strong> If I feel too drained to prepare food from scratch, then I will
              make a simple staple like toast with beans or oats with frozen fruit.
            </li>
            <li>
              <strong>Sleep:</strong> If shifts or caring duties move my usual rest window, then I
              will protect whatever rest I can get and ask household members for quiet.
            </li>
            <li>
              <strong>Stress &amp; support:</strong> If pressure builds up and everything feels too
              much, then I will step back, message someone I trust, or use NHS support routes.
            </li>
          </ul>
          <UrgentSupport headingLevel={3} />
        </div>
      </noscript>
    </section>
  );
}
