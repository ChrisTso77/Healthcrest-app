import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { fetchMock, createClientMock } = vi.hoisted(() => {
  const fetchMock = vi.fn();
  const createClientMock = vi.fn(() => ({ fetch: fetchMock }));
  return { fetchMock, createClientMock };
});

vi.mock('@sanity/client', () => ({ createClient: createClientMock }));

import { GET } from '../../app/api/presets/route';
import seed from '../../pillars-seed-data-v3.json';

const CREATE_CLIENT_CALLS_AT_IMPORT = createClientMock.mock.calls.length;
const EXPECTED_CACHE_CONTROL = 'public, s-maxage=300, stale-while-revalidate=600';

const originalProjectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
const originalDataset = process.env.NEXT_PUBLIC_SANITY_DATASET;

beforeEach(() => {
  fetchMock.mockReset();
  createClientMock.mockClear();
  process.env.NEXT_PUBLIC_SANITY_PROJECT_ID = 'test-project';
  process.env.NEXT_PUBLIC_SANITY_DATASET = 'production';
});

afterEach(() => {
  if (originalProjectId === undefined) {
    delete process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
  } else {
    process.env.NEXT_PUBLIC_SANITY_PROJECT_ID = originalProjectId;
  }
  if (originalDataset === undefined) {
    delete process.env.NEXT_PUBLIC_SANITY_DATASET;
  } else {
    process.env.NEXT_PUBLIC_SANITY_DATASET = originalDataset;
  }
  vi.restoreAllMocks();
});

describe('reviewed content API paths', () => {
  const source = seed.scenarioPresets[0];
  const old = {
    ...source,
    slug: source.slug.current,
    title: 'Legacy clinical claim',
    pillar: { title: 'Systems' },
    narrativeOverlay: {
      headline: 'Oxytocin Shield Active',
      outcomes: ['Guaranteed recovery'],
    },
  };

  test('does not initialize Sanity client at module import time', () => {
    expect(CREATE_CLIENT_CALLS_AT_IMPORT).toBe(0);
  });

  test('list and slug requests replace legacy CMS wording, cache consistently, and set Cache-Control', async () => {
    fetchMock.mockResolvedValue([old]);
    for (const suffix of ['', '?slug=integrated-harmony']) {
      fetchMock.mockClear();
      const response = await GET(new NextRequest('https://example.test/api/presets' + suffix));
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe(EXPECTED_CACHE_CONTROL);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][1]).toEqual({});
      expect(fetchMock.mock.calls[0][2]).toEqual({
        next: { revalidate: 300, tags: ['presets'] },
      });
      const body = await response.json();
      const item = Array.isArray(body.data) ? body.data[0] : body.data;
      expect(item.title).toBe('Connected habits example');
      expect(JSON.stringify(body)).not.toMatch(/Oxytocin Shield|Guaranteed recovery|Legacy clinical claim/);
    }
  });

  test('scene responses curate nested presets, bound visualProps, validate IDs, and withhold unreviewed storyboard text', async () => {
    fetchMock.mockResolvedValue([
      {
        _id: 'scene-five',
        sceneNumber: 5,
        title: 'Guaranteed recovery',
        visualMetaphor: 'Tissue damage',
        associatedPillar: { _id: 'pillar-systems', title: 'Systems', slug: 'systems' },
        presets: [
          {
            ...old,
            visualProps: {
              coreColor: '#abcdef',
              emissiveIntensity: 2.5,
              wobbleSpeed: 4,
              wobbleFactor: 1.5,
              particleDensity: 40,
              claim: 'Guaranteed recovery',
            },
          },
        ],
      },
    ]);
    const response = await GET(new NextRequest('https://example.test/api/presets?scene=5'));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe(EXPECTED_CACHE_CONTROL);
    const body = await response.json();
    expect(body.data.presets[0].title).toBe('Connected habits example');
    expect(body.data.presets[0]).toMatchObject({
      _id: old._id,
      healthStatus: old.healthStatus,
      visualProps: {
        coreColor: '#abcdef',
        emissiveIntensity: 2.5,
        wobbleSpeed: 4,
        wobbleFactor: 1.5,
        particleDensity: 40,
      },
    });
    expect(body.data.presets[0].narrativeOverlay.headline).toBe(body.data.presets[0].headline);
    expect(body.data.associatedPillar).toEqual({
      _id: 'pillar-systems',
      title: 'Systems',
      slug: 'systems',
    });
    expect(JSON.stringify(body)).not.toMatch(/Guaranteed recovery|Tissue damage|Oxytocin Shield/);
  });

  test('strips out-of-range visualProps and drops invalid associatedPillar IDs in scene responses', async () => {
    fetchMock.mockResolvedValue([
      {
        _id: 'scene-six',
        sceneNumber: 6,
        associatedPillar: { _id: 'a'.repeat(129), title: 'Systems', slug: 'systems' },
        presets: [
          {
            ...old,
            visualProps: {
              coreColor: 'not-a-color',
              emissiveIntensity: 5.1,
              wobbleSpeed: -0.1,
              wobbleFactor: 2.1,
              particleDensity: 1001,
            },
          },
        ],
      },
    ]);
    const response = await GET(new NextRequest('https://example.test/api/presets?scene=6'));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.associatedPillar).toBeNull();
    expect(body.data.presets[0].visualProps).toEqual({});
  });

  test('rejects storyboard scenes with missing or oversized _id using a static 404', async () => {
    fetchMock.mockResolvedValue([
      {
        _id: ' ',
        sceneNumber: 7,
        associatedPillar: { _id: 'pillar-systems', title: 'Systems', slug: 'systems' },
        presets: [old],
      },
    ]);
    const response = await GET(new NextRequest('https://example.test/api/presets?scene=7'));
    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBeNull();
    expect(await response.json()).toEqual({ error: 'Storyboard scene not found' });
  });

  test('returns static non-reflective 404 for unknown scene numbers', async () => {
    fetchMock.mockResolvedValue([]);
    const response = await GET(new NextRequest('https://example.test/api/presets?scene=99'));
    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBeNull();
    const body = await response.json();
    expect(body).toEqual({ error: 'Storyboard scene not found' });
    expect(JSON.stringify(body)).not.toContain('99');
  });

  test.each(['5junk', '5.1', '0', '-1', 'Infinity', '9007199254740992', ' 5', '05', ''])(
    'rejects invalid scene %s before contacting the CMS',
    async (scene) => {
      const response = await GET(
        new NextRequest('https://example.test/api/presets?scene=' + encodeURIComponent(scene))
      );
      expect(response.status).toBe(400);
      expect(response.headers.get('cache-control')).toBeNull();
      expect(await response.json()).toEqual({ error: 'Scene must be a positive integer' });
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  test.each([
    '',
    'UPPERCASE',
    'bad_underscore',
    '../etc/passwd',
    '<script>alert(1)</script>',
    'a'.repeat(81),
    'space in slug',
  ])('rejects invalid slug %s with static non-reflective 400 and zero CMS fetches', async (slug) => {
    const response = await GET(
      new NextRequest('https://example.test/api/presets?slug=' + encodeURIComponent(slug))
    );
    expect(response.status).toBe(400);
    expect(response.headers.get('cache-control')).toBeNull();
    const body = await response.json();
    expect(body).toEqual({ error: 'Invalid preset slug' });
    if (slug.length > 0) {
      expect(JSON.stringify(body)).not.toContain(slug);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('uses cached fetch and static non-reflective 404 for valid unknown slug', async () => {
    fetchMock.mockResolvedValue([old]);
    const unknownSlug = 'missing-preset-example';
    const response = await GET(
      new NextRequest(`https://example.test/api/presets?slug=${unknownSlug}`)
    );
    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]).toEqual({});
    expect(fetchMock.mock.calls[0][2]).toEqual({
      next: { revalidate: 300, tags: ['presets'] },
    });
    const body = await response.json();
    expect(body).toEqual({ error: 'Scenario preset not found' });
    expect(JSON.stringify(body)).not.toContain(unknownSlug);
  });

  test.each([
    ['unset projectId', undefined, 'production'],
    ['empty projectId', '', ''],
    ['placeholder projectId', 'your_project_id', 'production'],
    ['uppercase projectId', 'BadProject', 'production'],
    ['slash in projectId', 'proj/evil', 'production'],
    ['oversized projectId', 'a'.repeat(65), 'production'],
    ['invalid dataset characters', 'valid-project', 'prod/evil'],
    ['uppercase dataset', 'valid-project', 'PRODUCTION'],
    ['oversized dataset', 'valid-project', 'a'.repeat(65)],
  ])(
    'fails closed with HTTP 503 and zero outbound fetches when Sanity config is invalid (%s)',
    async (_label, projectId, dataset) => {
      if (projectId === undefined) {
        delete process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
      } else {
        process.env.NEXT_PUBLIC_SANITY_PROJECT_ID = projectId;
      }
      process.env.NEXT_PUBLIC_SANITY_DATASET = dataset;

      for (const suffix of ['', '?slug=integrated-harmony', '?scene=5']) {
        const response = await GET(
          new NextRequest('https://example.test/api/presets' + suffix)
        );
        expect(response.status).toBe(503);
        expect(response.headers.get('cache-control')).toBeNull();
        expect(await response.json()).toEqual({
          error: 'Scenario presets service is unavailable',
        });
      }
      expect(createClientMock).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  test('CMS failure preserves a generic response and logs no provider details', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock.mockRejectedValue(new Error('synthetic-private-provider-detail'));
    const response = await GET(new NextRequest('https://example.test/api/presets'));
    expect(response.status).toBe(500);
    expect(response.headers.get('cache-control')).toBeNull();
    expect(await response.json()).toEqual({ error: 'Internal Server Error fetching scenario presets' });
    expect(log).toHaveBeenCalledExactlyOnceWith('Failed to fetch scenario presets from Sanity');
  });

  test.each(['?type=narrative', '?narrative=1', '?narrative=true'])(
    'narrative request %s uses reviewed wording without contacting CMS and sets Cache-Control',
    async (suffix) => {
      delete process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
      const response = await GET(new NextRequest('https://example.test/api/presets' + suffix));
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe(EXPECTED_CACHE_CONTROL);
      const body = await response.json();
      expect(body.data.clinicalAlignment).toContain('does not diagnose');
      expect(fetchMock).not.toHaveBeenCalled();
      expect(createClientMock).not.toHaveBeenCalled();
    }
  );

  test.each(['?narrative=false', '?narrative=0', '?narrative='])(
    'does not treat %s as a narrative request',
    async (suffix) => {
      fetchMock.mockResolvedValue([old]);
      const response = await GET(new NextRequest('https://example.test/api/presets' + suffix));
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.count).toBe(1);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  );

  test('bounds hung Sanity CMS fetches with an 8-second timeout and generic 500 fallback signal', async () => {
    vi.useFakeTimers();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      fetchMock.mockReturnValue(new Promise(() => {}));
      const pending = GET(new NextRequest('https://example.test/api/presets'));
      await vi.advanceTimersByTimeAsync(8_000);
      const response = await pending;
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ error: 'Internal Server Error fetching scenario presets' });
      expect(log).toHaveBeenCalledExactlyOnceWith('Failed to fetch scenario presets from Sanity');
    } finally {
      vi.useRealTimers();
    }
  });
});
