'use client';

import { useState } from 'react';
import {
  EATWELL_FUNCTIONS,
  FAMILIAR_MEALS,
  exploreFamiliarMeal,
} from '@/lib/education/tools/foodGroups';

export function FamiliarMealExplorer() {
  const [selectedMealId, setSelectedMealId] = useState<string>(FAMILIAR_MEALS[0].id);
  const [selectedAdditions, setSelectedAdditions] = useState<string[]>([]);
  const [resetNotice, setResetNotice] = useState('');

  const result = exploreFamiliarMeal(selectedMealId, selectedAdditions);

  function handleSelectMeal(nextMealId: string) {
    setSelectedMealId(nextMealId);
    setSelectedAdditions([]);
    setResetNotice('');
  }

  function handleToggleAddition(additionId: string) {
    setSelectedAdditions((prev) =>
      prev.includes(additionId)
        ? prev.filter((item) => item !== additionId)
        : [...prev, additionId],
    );
    setResetNotice('');
  }

  function handleReset() {
    setSelectedMealId(FAMILIAR_MEALS[0].id);
    setSelectedAdditions([]);
    setResetNotice('Meal explorer reset to starting meal.');
  }

  return (
    <section
      id="meal-explorer"
      aria-labelledby="meal-heading"
      className="hc-tool-card"
    >
      <div className="hc-tool-header">
        <span className="hc-tool-badge">Tool 4 · Food</span>
        <h2 id="meal-heading">Familiar-Meal Food Group Explorer</h2>
        <p className="hc-tool-lead">
          Start with culturally varied, budget-friendly everyday meals — using store-cupboard and
          freezer staples — and see qualitatively how they map to NHS Eatwell food-group functions,
          plus optional additions if you want to build on them.
        </p>
      </div>

      <div className="hc-tool-reassurance" role="note">
        <p>
          <strong>Strictly additive and unscored.</strong> There are no calories, gram counters,
          diet scores, whole-food percentage targets, or &ldquo;good/bad&rdquo; food labels here.
          NHS Eatwell guidance looks at variety across a whole day or week, not perfection on a
          single plate (note: Eatwell proportions apply to ages 2 and over, not children under 2).
        </p>
      </div>

      <fieldset className="hc-tool-fieldset">
        <legend>1. Pick a familiar everyday meal</legend>
        <div className="hc-chip-grid" role="group" aria-label="Familiar everyday meals">
          {FAMILIAR_MEALS.map((meal) => (
            <button
              key={meal.id}
              type="button"
              className="hc-choice-button"
              aria-pressed={selectedMealId === meal.id}
              onClick={() => handleSelectMeal(meal.id)}
            >
              <span className="hc-choice-title">{meal.name}</span>
              <span className="hc-choice-hint">{meal.everydayContext}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="hc-tool-reset-row">
        <button type="button" className="hc-secondary-button" onClick={handleReset}>
          Reset tool
        </button>
        {resetNotice && (
          <p className="hc-tool-reset-status" role="status">
            {resetNotice}
          </p>
        )}
      </div>

      <div className="hc-meal-detail" aria-live="polite">
        <div className="hc-meal-base">
          <h3>{result.meal.name}</h3>
          <p className="hc-meal-ingredients">
            <strong>Everyday ingredients:</strong> {result.meal.ingredientsSummary}
          </p>
          <p>{result.meal.baseNote}</p>
        </div>

        <fieldset className="hc-tool-fieldset">
          <legend>2. Optional practical additions (pick any that suit your kitchen)</legend>
          <div className="hc-additions-list">
            {result.meal.optionalAdditions.map((addition) => {
              const checked = selectedAdditions.includes(addition.id);
              const inputId = `meal-add-${addition.id}`;
              return (
                <label key={addition.id} htmlFor={inputId} className="hc-addition-option">
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleAddition(addition.id)}
                  />
                  <span>
                    <strong>{addition.label}</strong>
                    <span className="hc-addition-tip">{addition.practicalTip}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {selectedAdditions.length > 0 && (
            <button
              type="button"
              className="hc-secondary-button"
              onClick={() => setSelectedAdditions([])}
            >
              Clear optional additions
            </button>
          )}
        </fieldset>

        <div className="hc-eatwell-panel">
          <h3>Qualitative NHS Eatwell food-group functions</h3>
          <ul className="hc-eatwell-list">
            {EATWELL_FUNCTIONS.map((group) => {
              const inBase = result.baseGroupSet.has(group.id);
              const inAdded = result.addedGroupSet.has(group.id);
              const statusLabel = inBase
                ? 'In base meal'
                : inAdded
                  ? 'Added by your optional pick'
                  : 'Can appear in another meal today';
              const statusClass = inBase
                ? 'hc-group-status hc-group-base'
                : inAdded
                  ? 'hc-group-status hc-group-added'
                  : 'hc-group-status hc-group-other';

              return (
                <li key={group.id} className="hc-eatwell-item">
                  <div className="hc-eatwell-item-head">
                    <strong>{group.label}</strong>
                    <span className={statusClass}>{statusLabel}</span>
                  </div>
                  <p>{group.roleSummary}</p>
                </li>
              );
            })}
          </ul>
          <p className="hc-across-day-note">{result.acrossTheDayNote}</p>
        </div>
      </div>

      <aside className="hc-tool-disclaimer" aria-label="Dietary flexibility and registered dietitian note">
        <p>
          <strong>Adapt freely to allergies, culture, cooking facilities, and budget.</strong> Every
          household eats differently. If you have food allergies, intolerances, or follow a medical
          or therapeutic diet, keep following your clinical advice and speak with a{' '}
          <strong>registered dietitian</strong> before making dietary changes.
        </p>
      </aside>

      <noscript>
        <div className="hc-noscript-fallback">
          <h3>NHS Eatwell food-group overview (no JavaScript needed)</h3>
          <p>Interactive meal selection needs JavaScript. Five qualitative food functions:</p>
          <ul>
            {EATWELL_FUNCTIONS.map((group) => (
              <li key={group.id}>
                <strong>{group.label}:</strong> {group.roleSummary} ({group.ukEverydayExamples})
              </li>
            ))}
          </ul>
        </div>
      </noscript>
    </section>
  );
}
