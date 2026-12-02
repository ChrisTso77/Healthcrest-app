import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@sanity/client';
import { REVIEWED_NARRATIVE } from '@/lib/presets/reviewedContent';
import {
  MAX_PRESETS,
  normalizePillar,
  normalizeSanityPresets,
} from '@/lib/presets/normalize';

/**
 * NEXT.JS APP ROUTER API ROUTE (v3)
 * Path: app/api/presets/route.ts or app/api/presets/[slug]/route.ts
 * 
 * Fetches scenario parameters and storyboards from Sanity CMS and applies repository-reviewed educational content
 * and formats them for consumption by PillarsStateMachine.tsx, HealthEngineHUD.tsx, and page.tsx
 */

const SANITY_PROJECT_ID_PATTERN = /^[a-z0-9-]+$/;
const SANITY_DATASET_PATTERN = /^[a-z0-9_-]{1,64}$/;
const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;
const MAX_ID_LENGTH = 128;

const PUBLIC_CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
} as const;

const PRESETS_FETCH_OPTIONS = {
  next: {
    revalidate: 300,
    tags: ['presets'],
  },
};

const STORYBOARD_FETCH_OPTIONS = {
  next: {
    revalidate: 300,
    tags: ['storyboard-scenes'],
  },
};

const VISUAL_PROP_BOUNDS = {
  emissiveIntensity: { min: 0, max: 5 },
  wobbleSpeed: { min: 0, max: 10 },
  wobbleFactor: { min: 0, max: 2 },
  particleDensity: { min: 0, max: 1000 },
} as const;

type SanityClient = ReturnType<typeof createClient>;

let cachedSanityClient: SanityClient | null = null;
let cachedSanityClientKey: string | null = null;

function getSanityClient(): SanityClient | null {
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
  const rawDataset = process.env.NEXT_PUBLIC_SANITY_DATASET;
  const dataset =
    rawDataset === undefined || rawDataset === '' ? 'production' : rawDataset;

  if (
    typeof projectId !== 'string' ||
    projectId.length > 64 ||
    !SANITY_PROJECT_ID_PATTERN.test(projectId) ||
    !SANITY_DATASET_PATTERN.test(dataset)
  ) {
    return null;
  }

  const key = `${projectId}:${dataset}:${process.env.NODE_ENV ?? ''}`;
  if (cachedSanityClient && cachedSanityClientKey === key) {
    return cachedSanityClient;
  }

  cachedSanityClient = createClient({
    projectId,
    dataset,
    apiVersion: '2024-01-01',
    useCdn: process.env.NODE_ENV === 'production',
  });
  cachedSanityClientKey = key;
  return cachedSanityClient;
}

// GROQ Query to fetch all scenario presets with linked pillar & evidence details
const ALL_PRESETS_QUERY = `
  *[_type == "scenarioPreset"] | order(title asc) {
    _id,
    title,
    "slug": slug.current,
    healthStatus,
    evidenceLevel,
    parameters {
      aerobicMins,
      strengthDays,
      sleepDuration,
      wholeFoodRatio,
      stressLevel,
      alcoholUnits
    },
    visualProps {
      coreColor,
      emissiveIntensity,
      wobbleSpeed,
      wobbleFactor,
      particleDensity
    },
    narrativeOverlay {
      headline,
      body,
      outcomes
    },
    cameraShot,
    "pillar": pillar->{
      _id,
      title,
      "slug": slug.current,
      accentColor
    }
  }
`;

// GROQ Query to fetch storyboard scenes (e.g. Scene 5 Systems Engine)
const STORYBOARD_SCENES_QUERY = `
  *[_type == "storyboardScene"] | order(sceneNumber asc) {
    _id,
    sceneNumber,
    title,
    visualMetaphor,
    "associatedPillar": associatedPillar->{
      _id,
      title,
      "slug": slug.current
    },
    "presets": presets[]->{
      _id,
      title,
      "slug": slug.current,
      healthStatus,
      evidenceLevel,
      parameters,
      visualProps,
      narrativeOverlay
    }
  }
`;

type StoryboardScene = {
  sceneNumber?: number;
  [key: string]: unknown;
};

function publicJson(body: unknown) {
  return NextResponse.json(body, { headers: PUBLIC_CACHE_HEADERS });
}

function boundedNonEmptyString(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string' || value.length > maxLength) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function reviewedVisualProps(raw: unknown): Record<string, string | number> | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const props = raw as Record<string, unknown>;
  const result: Record<string, string | number> = {};
  if (typeof props.coreColor === 'string' && /^#[0-9a-f]{6}$/i.test(props.coreColor)) {
    result.coreColor = props.coreColor;
  }
  for (const [key, bounds] of Object.entries(VISUAL_PROP_BOUNDS)) {
    const value = props[key];
    if (
      typeof value === 'number' &&
      Number.isFinite(value) &&
      value >= bounds.min &&
      value <= bounds.max
    ) {
      result[key] = value;
    }
  }
  return result;
}

const SANITY_FETCH_TIMEOUT_MS = 8_000;

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Sanity fetch timed out')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

async function fetchNormalizedPresets(client: SanityClient) {
  const rawPresets = await withTimeout(
    client.fetch<unknown[]>(
      ALL_PRESETS_QUERY,
      {},
      PRESETS_FETCH_OPTIONS
    ),
    SANITY_FETCH_TIMEOUT_MS
  );
  return normalizeSanityPresets(rawPresets);
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get('slug');
    const scene = searchParams.get('scene');
    const narrativeParam = searchParams.get('narrative');
    const narrative =
      narrativeParam === '1' ||
      narrativeParam === 'true' ||
      searchParams.get('type') === 'narrative';

    // If query requests global narrative content
    if (narrative) {
      return publicJson({ success: true, data: REVIEWED_NARRATIVE });
    }

    // If query requests a specific scene (e.g. ?scene=5)
    if (scene !== null) {
      const sceneNum = Number(scene);
      if (!/^[1-9]\d*$/.test(scene) || !Number.isSafeInteger(sceneNum)) {
        return NextResponse.json({ error: 'Scene must be a positive integer' }, { status: 400 });
      }

      const sanityClient = getSanityClient();
      if (!sanityClient) {
        return NextResponse.json(
          { error: 'Scenario presets service is unavailable' },
          { status: 503 }
        );
      }

      const rawScenes = await withTimeout(
        sanityClient.fetch<StoryboardScene[]>(
          STORYBOARD_SCENES_QUERY,
          {},
          STORYBOARD_FETCH_OPTIONS
        ),
        SANITY_FETCH_TIMEOUT_MS
      );
      const scenes = Array.isArray(rawScenes) ? rawScenes : [];
      const targetScene = scenes.find(
        (s) => typeof s === 'object' && s !== null && s.sceneNumber === sceneNum
      );

      if (!targetScene) {
        return NextResponse.json(
          { error: 'Storyboard scene not found' },
          { status: 404 }
        );
      }

      const sceneId = boundedNonEmptyString(targetScene._id, MAX_ID_LENGTH);
      if (!sceneId) {
        return NextResponse.json(
          { error: 'Storyboard scene not found' },
          { status: 404 }
        );
      }

      const rawPillar =
        typeof targetScene.associatedPillar === 'object' &&
        targetScene.associatedPillar !== null &&
        !Array.isArray(targetScene.associatedPillar)
          ? (targetScene.associatedPillar as Record<string, unknown>)
          : {};
      const pillarTitle = normalizePillar(rawPillar.title ?? rawPillar.slug);
      const pillarId = boundedNonEmptyString(rawPillar._id, MAX_ID_LENGTH);
      const rawScenePresets: unknown[] = Array.isArray(targetScene.presets)
        ? targetScene.presets.slice(0, MAX_PRESETS)
        : [];
      const reviewed = normalizeSanityPresets(
        rawScenePresets.map((preset) =>
          typeof preset === 'object' && preset !== null && !Array.isArray(preset)
            ? { ...preset, pillar: targetScene.associatedPillar }
            : preset
        )
      );

      return publicJson({
        success: true,
        data: {
          _id: sceneId,
          sceneNumber: targetScene.sceneNumber,
          associatedPillar:
            pillarTitle && pillarId
              ? { _id: pillarId, title: pillarTitle, slug: pillarTitle.toLowerCase() }
              : null,
          title: 'Illustrative storyboard',
          visualMetaphor: 'Selected example settings, not a measurement or prediction of health.',
          presets: reviewed.map((preset) => {
            const original = rawScenePresets.find(
              (raw) =>
                typeof raw === 'object' &&
                raw !== null &&
                '_id' in raw &&
                raw._id === preset.id
            );
            const visualProps =
              typeof original === 'object' &&
              original !== null &&
              'visualProps' in original
                ? reviewedVisualProps(original.visualProps)
                : undefined;
            return {
              ...preset,
              // Preserve the storyboard API aliases used by earlier consumers.
              _id: preset.id,
              healthStatus: preset.status,
              visualProps,
              narrativeOverlay: {
                headline: preset.headline,
                body: preset.education?.limitations,
                outcomes: preset.outcomes,
              },
            };
          }),
        },
      });
    }

    // If query requests a specific preset by slug
    if (slug !== null) {
      if (!SLUG_PATTERN.test(slug)) {
        return NextResponse.json(
          { error: 'Invalid preset slug' },
          { status: 400 }
        );
      }

      const sanityClient = getSanityClient();
      if (!sanityClient) {
        return NextResponse.json(
          { error: 'Scenario presets service is unavailable' },
          { status: 503 }
        );
      }

      const presets = await fetchNormalizedPresets(sanityClient);
      const preset = presets.find((p) => p.slug === slug);

      if (!preset) {
        return NextResponse.json(
          { error: 'Scenario preset not found' },
          { status: 404 }
        );
      }

      return publicJson({ success: true, data: preset });
    }

    // Default: Fetch all scenario presets
    const sanityClient = getSanityClient();
    if (!sanityClient) {
      return NextResponse.json(
        { error: 'Scenario presets service is unavailable' },
        { status: 503 }
      );
    }

    const presets = await fetchNormalizedPresets(sanityClient);

    return publicJson({
      success: true,
      count: presets.length,
      data: presets,
    });
  } catch {
    // Provider exceptions can contain request details or CMS content. Keep a
    // stable operational signal without serializing the untrusted exception.
    console.error('Failed to fetch scenario presets from Sanity');
    return NextResponse.json(
      { error: 'Internal Server Error fetching scenario presets' },
      { status: 500 }
    );
  }
}
