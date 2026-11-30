import { CAMERA_SHOTS } from '@/lib/camera/cameraShots';

import type {
  CanonicalScenarioPreset,
  EvidenceLevel,
  HealthStatus,
  PillarType,
} from './types';

import { applyContentReview } from './reviewedContent';

export const MAX_PRESETS = 50;

export const PRESET_PARAMETER_BOUNDS = {
  aerobicMins: { min: 0, max: 1000 },
  strengthDays: { min: 0, max: 7 },
  sleepDuration: { min: 0, max: 24 },
  wholeFoodRatio: { min: 0, max: 100 },
  stressLevel: { min: 0, max: 10 },
  alcoholUnits: { min: 0, max: 100 },
} as const;

const MAX_ID_LENGTH = 128;
const MAX_TITLE_LENGTH = 200;
const MAX_HEADLINE_LENGTH = 300;
const MAX_OUTCOMES = 20;
const MAX_OUTCOME_LENGTH = 500;
const MAX_ENUM_LENGTH = 64;
const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;

const VALID_CAMERA_SHOTS = new Set(CAMERA_SHOTS.map((shot) => shot.id));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function boundedNonEmptyString(
  value: unknown,
  maxLength: number
): value is string {
  return (
    typeof value === 'string' &&
    value.length <= maxLength &&
    value.trim().length > 0
  );
}

function isValidSlug(value: unknown): value is string {
  return typeof value === 'string' && SLUG_PATTERN.test(value);
}

function isValidCameraShot(value: unknown): value is string | undefined | null {
  if (value === undefined || value === null) return true;
  return typeof value === 'string' && VALID_CAMERA_SHOTS.has(value);
}

function isEvidenceLevel(value: unknown): value is EvidenceLevel {
  return value === 'Guideline-level' ||
    value === 'High-quality review' ||
    value === 'Emerging' ||
    value === 'Emerging / Review' ||
    value === 'Experimental' || value === 'Unreviewed';
}

export function normalizePillar(value: unknown): PillarType | null {
  const key =
    typeof value === 'string' && value.length <= MAX_ENUM_LENGTH
      ? value.trim().toLowerCase()
      : undefined;

  switch (key) {
    case 'fitness':
      return 'Fitness';
    case 'nutrition':
      return 'Nutrition';
    case 'sleep':
      return 'Sleep';
    case 'stress':
      return 'Stress';
    case 'systems':
    case 'system':
      return 'Systems';
    default:
      return null;
  }
}

function normalizeStatus(value: unknown): HealthStatus | null {
  const key =
    typeof value === 'string' && value.length <= MAX_ENUM_LENGTH
      ? value.trim().toLowerCase()
      : undefined;

  if (key === 'optimal') return 'optimal';
  if (key === 'warning') return 'warning';
  if (key === 'critical') return 'critical';

  return null;
}

function boundedNumber(
  value: unknown,
  bounds: { readonly min: number; readonly max: number }
): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= bounds.min &&
    value <= bounds.max
  );
}

export function normalizeSanityPreset(
  raw: unknown
): CanonicalScenarioPreset | null {
  if (!isRecord(raw) || !isRecord(raw.pillar)) return null;

  const pillar = normalizePillar(
    raw.pillar?.title ?? raw.pillar?.slug
  );

  const status = normalizeStatus(raw.healthStatus);
  const p = raw.parameters;
  const narrative = raw.narrativeOverlay;

  if (
    !boundedNonEmptyString(raw._id, MAX_ID_LENGTH) ||
    !isValidSlug(raw.slug) ||
    !boundedNonEmptyString(raw.title, MAX_TITLE_LENGTH) ||
    !pillar ||
    !status ||
    !isEvidenceLevel(raw.evidenceLevel) ||
    !isRecord(narrative) ||
    !boundedNonEmptyString(narrative.headline, MAX_HEADLINE_LENGTH) ||
    !Array.isArray(narrative.outcomes) ||
    narrative.outcomes.length > MAX_OUTCOMES ||
    !narrative.outcomes.every(
      (outcome): outcome is string =>
        typeof outcome === 'string' && outcome.length <= MAX_OUTCOME_LENGTH
    ) ||
    !isValidCameraShot(raw.cameraShot) ||
    !isRecord(p) ||
    !boundedNumber(p.aerobicMins, PRESET_PARAMETER_BOUNDS.aerobicMins) ||
    !boundedNumber(p.strengthDays, PRESET_PARAMETER_BOUNDS.strengthDays) ||
    !boundedNumber(p.sleepDuration, PRESET_PARAMETER_BOUNDS.sleepDuration) ||
    !boundedNumber(p.wholeFoodRatio, PRESET_PARAMETER_BOUNDS.wholeFoodRatio) ||
    !boundedNumber(p.stressLevel, PRESET_PARAMETER_BOUNDS.stressLevel) ||
    !boundedNumber(p.alcoholUnits, PRESET_PARAMETER_BOUNDS.alcoholUnits)
  ) {
    return null;
  }

  return applyContentReview({
    id: raw._id,
    slug: raw.slug,
    title: raw.title,
    pillar,
    status,
    evidenceLevel: raw.evidenceLevel,
    parameters: {
      aerobicMins: p.aerobicMins,
      strengthDays: p.strengthDays,
      sleepDuration: p.sleepDuration,
      wholeFoodRatio: p.wholeFoodRatio,
      stressLevel: p.stressLevel,
      alcoholUnits: p.alcoholUnits,
    },
    headline: narrative.headline,
    outcomes: narrative.outcomes,
    cameraShot: typeof raw.cameraShot === 'string' ? raw.cameraShot : undefined,
  });
}

export function normalizeSanityPresets(
  input: unknown
): CanonicalScenarioPreset[] {
  if (!Array.isArray(input)) return [];

  return input
    .slice(0, MAX_PRESETS)
    .map(normalizeSanityPreset)
    .filter(
      (preset): preset is CanonicalScenarioPreset =>
        preset !== null
    );
}
