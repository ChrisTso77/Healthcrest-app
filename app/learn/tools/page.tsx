import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { FamiliarMealExplorer } from '@/components/tools/FamiliarMealExplorer';
import { IfThenObstacleHelper } from '@/components/tools/IfThenObstacleHelper';
import { MovementMixTranslator } from '@/components/tools/MovementMixTranslator';
import { ShiftSleepTimeline } from '@/components/tools/ShiftSleepTimeline';
import {
  APPROVED_INTERACTIVE_TOOLS,
  approvedInteractiveToolsEnabled,
} from '@/lib/education/tools/publication';
import { pageMetadata } from '@/lib/siteMetadata';
import '../../landing.css';
import '../learn.css';
import './tools.css';

export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  if (!approvedInteractiveToolsEnabled()) {
    return {
      title: 'Page not found | Healthcrest',
      robots: { index: false, follow: false },
    };
  }
  return pageMetadata(
    'Interactive learning tools | Healthcrest',
    'Explore four evidence-informed, page-memory-only interactive educational tools for everyday movement, food, sleep and habit obstacle planning.',
    '/learn/tools',
  );
}

export default function InteractiveToolsPage() {
  if (!approvedInteractiveToolsEnabled()) {
    notFound();
  }

  return (
    <div className="hc-landing hc-tools-page">
      <a className="hc-skip-link" href="#main-content">
        Skip to content
      </a>
      <SiteHeader />

      <main id="main-content" tabIndex={-1} className="hc-section hc-tools-main">
        <span className="hc-eyebrow">OPTIMISING HEALTH · INTERACTIVE LEARNING TOOLS</span>
        <h1>
          Interactive learning tools.
          <br />
          <em>Practical ways to explore everyday habits.</em>
        </h1>
        <p className="hc-tools-intro">
          Explore four calm, evidence-informed educational tools designed for adult everyday habit
          planning. Every interaction stays strictly in page memory — nothing is saved to browser
          storage, tracked, or sent to a server.
        </p>

        <aside
          className="hc-model-note hc-tools-preview-banner"
          aria-label="Educational scope, age boundaries and privacy"
        >
          <span className="hc-note-mark" aria-hidden="true">
            i
          </span>
          <div>
            <p>
              <strong>Educational tools only — not medical advice, calculators, or diagnoses.</strong>{' '}
              Movement and sleep references below are for adults (ages 19–64 and 65+ for UK CMO
              movement; adults for sleep). Children and young people aged 5–18 have different UK CMO
              movement and NHS sleep needs. Reloading the page resets all selections.
            </p>
            <p className="hc-tools-banner-links">
              <Link href="/learn" prefetch={false} className="hc-text-link">
                Return to Learning Hub
              </Link>{' '}
              ·{' '}
              <Link href="/next-step" prefetch={false} className="hc-text-link">
                Open the Habit Planner
              </Link>{' '}
              ·{' '}
              <Link href="/engine" prefetch={false} className="hc-text-link">
                Open the Habit Explorer
              </Link>
            </p>
          </div>
        </aside>

        <nav aria-label="Jump to an interactive learning tool" className="hc-tools-toc">
          {APPROVED_INTERACTIVE_TOOLS.map((tool, index) => (
            <a key={tool.id} href={`#${tool.id}`}>
              {index + 1}. {tool.title}
            </a>
          ))}
        </nav>

        <div className="hc-tools-stack">
          <IfThenObstacleHelper />
          <MovementMixTranslator />
          <ShiftSleepTimeline />
          <FamiliarMealExplorer />
        </div>

        <section
          id="tools-evidence"
          aria-labelledby="tools-evidence-heading"
          className="hc-tool-card hc-tools-evidence"
        >
          <div className="hc-tool-header">
            <span className="hc-tool-badge">Evidence &amp; official references</span>
            <h2 id="tools-evidence-heading">Sources and scope behind these tools</h2>
            <p className="hc-tool-lead">
              These tools illustrate general UK and international public-health guidance. They do
              not calculate personal risk, prescribe treatment, or replace clinical care.
            </p>
          </div>
          <ul className="hc-tools-source-list">
            <li>
              <strong>Movement (adults 19–64 &amp; 65+; young people 5–18 distinguished):</strong>{' '}
              <a
                href="https://www.gov.uk/government/publications/physical-activity-guidelines-uk-chief-medical-officers-report/uk-chief-medical-officers-physical-activity-guidelines"
                target="_blank"
                rel="noopener noreferrer"
              >
                UK Chief Medical Officers&rsquo; physical activity guidelines (GOV.UK)
              </a>{' '}
              and{' '}
              <a
                href="https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-children-and-young-people/"
                target="_blank"
                rel="noopener noreferrer"
              >
                NHS physical activity guidelines for children and young people (ages 5–18)
              </a>
              .
            </li>
            <li>
              <strong>Food &amp; everyday meals:</strong>{' '}
              <a
                href="https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/the-eatwell-guide/"
                target="_blank"
                rel="noopener noreferrer"
              >
                NHS: The Eatwell Guide
              </a>{' '}
              (general population aged 2+; adapt for allergies, medical diets, culture and budget).
            </li>
            <li>
              <strong>Sleep routines &amp; shift work:</strong>{' '}
              <a
                href="https://www.nhs.uk/conditions/insomnia/"
                target="_blank"
                rel="noopener noreferrer"
              >
                NHS: Insomnia and sleep support
              </a>{' '}
              and{' '}
              <a
                href="https://www.hse.gov.uk/humanfactors/topics/shift-workers.htm"
                target="_blank"
                rel="noopener noreferrer"
              >
                HSE: Managing shift work and fatigue
              </a>
              .
            </li>
            <li>
              <strong>Stress &amp; urgent support:</strong>{' '}
              <a
                href="https://www.nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/"
                target="_blank"
                rel="noopener noreferrer"
              >
                NHS: Where to get urgent help for mental health
              </a>{' '}
              plus UK four-nation, under-19 and accessible support pathways shown in Tool 1.
            </li>
          </ul>
          <p className="hc-tools-banner-links">
            <Link href="/learn" prefetch={false} className="hc-text-link">
              Read all four practical pillar guides
            </Link>{' '}
            ·{' '}
            <Link href="/privacy" prefetch={false} className="hc-text-link">
              Privacy &amp; zero-tracking choices
            </Link>
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
