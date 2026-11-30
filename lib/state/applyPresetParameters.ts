import { PRESET_PARAMETER_BOUNDS } from '@/lib/presets/normalize';
import type { CanonicalScenarioPreset } from '@/lib/presets/types';
import type { PillarParameters } from '@/state/PillarsStateTypes';

function clampParameter(
  value: number,
  fallback: number,
  bounds: { readonly min: number; readonly max: number }
): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(bounds.max, Math.max(bounds.min, value));
}

export function applyPresetParameters(
  current: PillarParameters,
  preset: CanonicalScenarioPreset
): PillarParameters {
  return {
    ...current,
    aerobicVolume: clampParameter(
      preset.parameters.aerobicMins,
      current.aerobicVolume,
      PRESET_PARAMETER_BOUNDS.aerobicMins
    ),
    resistanceDays: clampParameter(
      preset.parameters.strengthDays,
      current.resistanceDays,
      PRESET_PARAMETER_BOUNDS.strengthDays
    ),
    sleepDuration: clampParameter(
      preset.parameters.sleepDuration,
      current.sleepDuration,
      PRESET_PARAMETER_BOUNDS.sleepDuration
    ),
    wholeFoodRatio: clampParameter(
      preset.parameters.wholeFoodRatio,
      current.wholeFoodRatio,
      PRESET_PARAMETER_BOUNDS.wholeFoodRatio
    ),
    perceivedStress: clampParameter(
      preset.parameters.stressLevel,
      current.perceivedStress,
      PRESET_PARAMETER_BOUNDS.stressLevel
    ),
    alcoholUnits: clampParameter(
      preset.parameters.alcoholUnits,
      current.alcoholUnits,
      PRESET_PARAMETER_BOUNDS.alcoholUnits
    ),
  };
}
