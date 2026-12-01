import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { FamiliarMealExplorer } from '@/components/tools/FamiliarMealExplorer';
import { IfThenObstacleHelper } from '@/components/tools/IfThenObstacleHelper';
import { MovementMixTranslator } from '@/components/tools/MovementMixTranslator';
import { ShiftSleepTimeline } from '@/components/tools/ShiftSleepTimeline';
import { editorialPreviewEnabled } from '@/lib/education/library/visibility';
import '../../landing.css';
import '../learn.css';
import './tools.css';

export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  if (!editorialPreviewEnabled()) {
    return {
      title: 'Page not found | Healthcrest',
      robots: { index: false, follow: false },
    };
  }
  return {
    title: 'Interactive learning tools preview | Healthcrest',
    description:
      'Unpublished editorial preview of four interactive educational prototypes pending independent clinical review.',
    alternates: { canonical: null },
    robots: { index: false, follow: false, nocache: true },
  };
}

export default function InteractiveToolsPreviewPage() {
  if (!editorialPreviewEnabled()) {
    notFound();
  }

  return (
    <div className="hc-landing hc-tools-page">
      <a className="hc-skip-link" href="#main-content">
        Skip to content
      </a>
      <SiteHeader />

      <main id="main-content" tabIndex={-1} className="hc-section hc-tools-main">
        <span className="hc-eyebrow">UNPUBLISHED EDITORIAL PREVIEW</span>
        <h1>
          Interactive learning tools.
          <br />
          <em>Four calm prototypes for review.</em>
        </h1>
        <p className="hc-tools-intro">
          Explore four educational prototypes designed for adult everyday habit planning. Every
          interaction stays strictly in page memory — nothing is saved to browser storage or sent to
          a server.
        </p>

        <aside className="hc-model-note hc-tools-preview-banner" aria-label="Unpublished preview status">
          <span className="hc-note-mark" aria-hidden="true">
            i
          </span>
          <div>
            <p>
              <strong>Unpublished editorial preview — pending independent clinical review.</strong>{' '}
              These interactive tools are drafts for review, not approved public guidance, medical
              calculators, or personalised advice. Reloading the page resets all selections.
            </p>
            <p className="hc-tools-banner-links">
              <Link href="/learn" prefetch={false} className="hc-text-link">
                Return to public learning guides
              </Link>{' '}
              ·{' '}
              <Link href="/next-step" prefetch={false} className="hc-text-link">
                Open the Habit Planner
              </Link>
            </p>
          </div>
        </aside>

        <nav aria-label="Jump to an interactive prototype" className="hc-tools-toc">
          <a href="#if-then-helper">1. Planner If–Then Obstacle Support</a>
          <a href="#movement-translator">2. Weekly Movement Mix Translator</a>
          <a href="#sleep-timeline">3. Shift-Friendly Sleep Timeline</a>
          <a href="#meal-explorer">4. Familiar-Meal Food Group Explorer</a>
        </nav>

        <div className="hc-tools-stack">
          <IfThenObstacleHelper />
          <MovementMixTranslator />
          <ShiftSleepTimeline />
          <FamiliarMealExplorer />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
