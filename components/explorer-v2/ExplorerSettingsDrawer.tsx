"use client";

import type { ReactNode } from "react";
import { ModalDialog } from "@/components/ModalDialog";
import { FALLBACK_PRESETS } from "@/lib/presets/fallback";
import type { CanonicalScenarioPreset } from "@/lib/presets/types";
import type { PillarsAction } from "@/state/PillarsStateTypes";
import { HABITS } from "./model";

export default function ExplorerSettingsDrawer({
  habit,
  beginning,
  notice,
  onClose,
  onChange,
  onResetAll,
  onNotice,
  dispatch,
  renderControl,
}: {
  habit: number;
  beginning: number;
  notice: string;
  onClose: () => void;
  onChange: (index: number, next: number) => void;
  onResetAll: () => void;
  onNotice: (message: string) => void;
  dispatch: (action: PillarsAction) => void;
  renderControl: (index: number, prefix: string) => ReactNode;
}) {
  const h = HABITS[habit];

  function applyScenario(preset: CanonicalScenarioPreset) {
    dispatch({
      type: "APPLY_CANONICAL_PRESET",
      payload: preset,
    });
    dispatch({ type: "SET_SCENE", payload: h.scene });
    onNotice(
      `Loaded full scenario: ${preset.title}. All example inputs replaced.`,
    );
  }

  return (
    <ModalDialog
      labelledBy="ev2-drawer-title"
      onClose={onClose}
      className="ev2-modal ev2-drawer"
    >
      <div className="ev2-dialog-content">
        <button onClick={onClose}>Close settings</button>
        <h2 id="ev2-drawer-title">{h.name} settings</h2>
        <p>
          Illustrative example inputs. Closing this panel keeps your changes in
          page memory.
        </p>
        {renderControl(habit, "drawer-")}
        <h3>Compare this habit only</h3>
        <p>
          Neutral comparisons drawn from existing scenario values; not
          recommended targets. Other settings stay unchanged.
        </p>
        {h.examples.map((n, index) => (
          <button
            key={n}
            onClick={() => {
              onChange(habit, n);
              onNotice(
                `Example ${index === 0 ? "A" : "B"} loaded for this habit only.`,
              );
            }}
          >
            Example {index === 0 ? "A" : "B"} · {n} {h.unit}
          </button>
        ))}
        <button
          onClick={() => {
            onChange(habit, beginning);
            onNotice("This habit reset to its opening value.");
          }}
        >
          Reset this habit
        </button>
        <details>
          <summary>Advanced · other inputs and full scenarios</summary>
          <p>
            These are the original Explorer’s four bounded controls. Changing
            another habit here does not switch the lesson.
          </p>
          {HABITS.map(
            (_, index) => index !== habit && renderControl(index, "advanced-"),
          )}
          <h3>Reviewed built-in scenarios</h3>
          <p>
            Loading a full scenario replaces ALL example inputs. Evidence labels
            apply to general guidance, not predicted outcomes. Experimental
            sleep examples remain research-only.
          </p>
          {FALLBACK_PRESETS.filter((p) => p.pillar === h.pillar).map((p) => (
            <div key={p.id}>
              <button onClick={() => applyScenario(p)}>
                {p.title} · {p.evidenceLevel}
              </button>
              <details>
                <summary>{p.title}: sources and limits</summary>
                <p>{p.education?.limitations}</p>
                <p>
                  Source check: {p.education?.checkedOn ?? "Not recorded"}
                </p>
                {p.education?.sources.map((source) => (
                  <section key={source.url}>
                    <a href={source.url}>{source.title}</a>
                    <p>Population: {source.population}</p>
                    <p>Supports: {source.supports}</p>
                    <p>Limits: {source.limitations}</p>
                  </section>
                ))}
              </details>
            </div>
          ))}
          {habit === 1 && (
            <p>
              No reviewed Food built-in scenario is available; use the neutral
              comparisons above.
            </p>
          )}
          <button onClick={onResetAll}>Reset all example values</button>
        </details>
        <p role="status">{notice}</p>
      </div>
    </ModalDialog>
  );
}
