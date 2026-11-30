import { describe, expect, test } from 'vitest';

import { CAMERA_SHOTS } from '@/lib/camera/cameraShots';
import { FALLBACK_PRESETS } from './fallback';
import {
  MAX_PRESETS,
  normalizeSanityPreset,
  normalizeSanityPresets,
} from './normalize';

const preset = FALLBACK_PRESETS[0];
const rawPreset = {
  _id: preset.id,
  slug: preset.slug,
  title: preset.title,
  healthStatus: preset.status,
  evidenceLevel: preset.evidenceLevel,
  parameters: preset.parameters,
  narrativeOverlay: {
    headline: preset.headline,
    outcomes: preset.outcomes,
  },
  pillar: { title: preset.pillar },
  cameraShot: preset.cameraShot,
};

describe('Sanity preset normalization', () => {
  test('preserves a valid preset and its clinical parameters', () => {
    expect(normalizeSanityPreset(rawPreset)).toEqual(preset);
  });

  test('accepts every fallback preset and every known camera shot', () => {
    for (const fallback of FALLBACK_PRESETS) {
      expect(
        normalizeSanityPreset({
          _id: fallback.id,
          slug: fallback.slug,
          title: fallback.title,
          healthStatus: fallback.status,
          evidenceLevel: fallback.evidenceLevel,
          parameters: fallback.parameters,
          narrativeOverlay: {
            headline: fallback.headline,
            outcomes: fallback.outcomes,
          },
          pillar: { title: fallback.pillar },
          cameraShot: fallback.cameraShot,
        })
      ).toEqual(fallback);
    }

    for (const shot of CAMERA_SHOTS) {
      expect(
        normalizeSanityPreset({ ...rawPreset, cameraShot: shot.id })
      ).toMatchObject({ cameraShot: shot.id });
    }
  });

  test('accepts exact minimum and maximum domain bounds for numeric parameters', () => {
    const minParams = {
      aerobicMins: 0,
      strengthDays: 0,
      sleepDuration: 0,
      wholeFoodRatio: 0,
      stressLevel: 0,
      alcoholUnits: 0,
    };
    const maxParams = {
      aerobicMins: 1000,
      strengthDays: 7,
      sleepDuration: 24,
      wholeFoodRatio: 100,
      stressLevel: 10,
      alcoholUnits: 100,
    };

    expect(
      normalizeSanityPreset({ ...rawPreset, parameters: minParams })
    ).toMatchObject({ parameters: minParams });
    expect(
      normalizeSanityPreset({ ...rawPreset, parameters: maxParams })
    ).toMatchObject({ parameters: maxParams });
  });

  test('normalizes status and pillar aliases from a reference slug', () => {
    expect(normalizeSanityPreset({
      ...rawPreset,
      healthStatus: ' WARNING ',
      pillar: { slug: ' system ' },
    })).toMatchObject({ status: 'warning', pillar: 'Systems' });
  });

  test.each([undefined, null])('allows an absent optional camera shot: %s', (cameraShot) => {
    expect(normalizeSanityPreset({ ...rawPreset, cameraShot }))
      .toEqual({ ...preset, cameraShot: undefined });
  });

  test.each([
    null,
    undefined,
    false,
    42,
    'preset',
    [],
    {},
    { ...rawPreset, _id: 42 },
    { ...rawPreset, _id: 'a'.repeat(129) },
    { ...rawPreset, slug: ' ' },
    { ...rawPreset, slug: 'Invalid_Slug' },
    { ...rawPreset, slug: '../traversal' },
    { ...rawPreset, slug: 'a'.repeat(81) },
    { ...rawPreset, title: {} },
    { ...rawPreset, title: 'a'.repeat(201) },
    { ...rawPreset, healthStatus: 42 },
    { ...rawPreset, healthStatus: 'unknown' },
    { ...rawPreset, pillar: null },
    { ...rawPreset, pillar: { title: 42 } },
    { ...rawPreset, pillar: { title: 'unknown' } },
    { ...rawPreset, evidenceLevel: 'unsupported' },
    { ...rawPreset, parameters: null },
    { ...rawPreset, parameters: { ...preset.parameters, sleepDuration: '8' } },
    { ...rawPreset, parameters: { ...preset.parameters, aerobicMins: NaN } },
    { ...rawPreset, parameters: { ...preset.parameters, alcoholUnits: Infinity } },
    { ...rawPreset, parameters: { ...preset.parameters, aerobicMins: -1 } },
    { ...rawPreset, parameters: { ...preset.parameters, aerobicMins: 1001 } },
    { ...rawPreset, parameters: { ...preset.parameters, strengthDays: -1 } },
    { ...rawPreset, parameters: { ...preset.parameters, strengthDays: 8 } },
    { ...rawPreset, parameters: { ...preset.parameters, sleepDuration: -0.5 } },
    { ...rawPreset, parameters: { ...preset.parameters, sleepDuration: 24.5 } },
    { ...rawPreset, parameters: { ...preset.parameters, wholeFoodRatio: -1 } },
    { ...rawPreset, parameters: { ...preset.parameters, wholeFoodRatio: 101 } },
    { ...rawPreset, parameters: { ...preset.parameters, stressLevel: -1 } },
    { ...rawPreset, parameters: { ...preset.parameters, stressLevel: 11 } },
    { ...rawPreset, parameters: { ...preset.parameters, alcoholUnits: -1 } },
    { ...rawPreset, parameters: { ...preset.parameters, alcoholUnits: 101 } },
    { ...rawPreset, narrativeOverlay: null },
    { ...rawPreset, narrativeOverlay: { headline: {}, outcomes: [] } },
    { ...rawPreset, narrativeOverlay: { headline: 'a'.repeat(301), outcomes: [] } },
    { ...rawPreset, narrativeOverlay: { headline: 'Headline', outcomes: [{}] } },
    { ...rawPreset, narrativeOverlay: { headline: 'Headline', outcomes: Array(21).fill('ok') } },
    { ...rawPreset, narrativeOverlay: { headline: 'Headline', outcomes: ['a'.repeat(501)] } },
    { ...rawPreset, cameraShot: {} },
    { ...rawPreset, cameraShot: '' },
    { ...rawPreset, cameraShot: 'shot-99-unknown' },
  ])('rejects malformed or out-of-bounds input without throwing (%#)', (input) => {
    expect(normalizeSanityPresets([input])).toEqual([]);
  });

  test('keeps valid entries when other documents are malformed', () => {
    const snapshot = structuredClone(rawPreset);
    expect(normalizeSanityPresets([
      null,
      rawPreset,
      { ...rawPreset, pillar: { title: 42 } },
    ])).toEqual([preset]);
    expect(rawPreset).toEqual(snapshot);
  });

  test('caps oversized preset arrays to MAX_PRESETS', () => {
    const many = Array.from({ length: MAX_PRESETS + 15 }, (_, index) => ({
      ...rawPreset,
      _id: `preset-${index}`,
    }));
    const result = normalizeSanityPresets(many);
    expect(result).toHaveLength(MAX_PRESETS);
    expect(result[0].id).toBe('preset-0');
    expect(result[MAX_PRESETS - 1].id).toBe(`preset-${MAX_PRESETS - 1}`);
  });

  test.each([null, undefined, {}, 'presets'])('ignores a non-array response: %s', (input) => {
    expect(normalizeSanityPresets(input)).toEqual([]);
  });
});
