import { describe, expect, it } from 'vitest';
import { editorialPreviewEnabled } from '@/lib/education/library/visibility';
import {
  APPROVED_INTERACTIVE_TOOLS,
  approvedInteractiveToolsEnabled,
  toolForPillar,
} from './publication';

describe('approved interactive tools publication configuration', () => {
  it('registers strictly the four owner-approved tools and excludes the deferred Cross-Pillar Connection Map', () => {
    expect(APPROVED_INTERACTIVE_TOOLS.map((tool) => tool.id)).toEqual([
      'if-then-helper',
      'movement-translator',
      'sleep-timeline',
      'meal-explorer',
    ]);
    const serialized = JSON.stringify(APPROVED_INTERACTIVE_TOOLS);
    expect(serialized).not.toMatch(/cross-pillar/i);
  });

  it('publishes approved tools in production without enabling HEALTHCREST_EDITORIAL_PREVIEW', () => {
    const prodEnv = { VERCEL_ENV: 'production', VERCEL: '1' };
    expect(approvedInteractiveToolsEnabled(prodEnv)).toBe(true);
    expect(editorialPreviewEnabled(prodEnv)).toBe(false);
    expect(editorialPreviewEnabled({ ...prodEnv, HEALTHCREST_EDITORIAL_PREVIEW: '1' })).toBe(false);
  });

  it('supports fail-closed kill switch via HEALTHCREST_DISABLE_APPROVED_TOOLS=1', () => {
    expect(approvedInteractiveToolsEnabled({ HEALTHCREST_DISABLE_APPROVED_TOOLS: '1' })).toBe(false);
    expect(approvedInteractiveToolsEnabled({ HEALTHCREST_DISABLE_APPROVED_TOOLS: '0' })).toBe(true);
  });

  it('maps each public pillar to its contextual approved interactive tool', () => {
    expect(toolForPillar('Fitness').id).toBe('movement-translator');
    expect(toolForPillar('Nutrition').id).toBe('meal-explorer');
    expect(toolForPillar('Sleep').id).toBe('sleep-timeline');
    expect(toolForPillar('Stress').id).toBe('if-then-helper');
  });
});
