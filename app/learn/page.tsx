import { parseJourneyTopic, parseJourneyConstraint, journeyExplorerHref, journeyPlannerHref } from '@/lib/education/startJourney';
import Link from 'next/link';
import { pageMetadata } from '@/lib/siteMetadata';
import { SiteHeader, SiteFooter } from '@/components/SiteChrome';
import { LearningLibrary } from '@/components/LearningLibrary';
import { APPROVED_INTERACTIVE_TOOLS, approvedInteractiveToolsEnabled } from '@/lib/education/tools/publication';
import '../landing.css';
import './learn.css';
import { EditorialLearningLink } from '@/components/EditorialLearningLink';

export const metadata = pageMetadata(
  "Learn the basics | Healthcrest",
  "Explore everyday health habits, UK and international references, evidence labels and plain-language explanations of terms used in the Healthcrest Habit Explorer.",
  '/learn',
);

export default async function LearnPage({ searchParams }: {
  searchParams: Promise<{ pillar?: string | string[]; idea?: string | string[] }>;
}) {
  const params = await searchParams;
  const topic = parseJourneyTopic(params.pillar);
  const constraint = parseJourneyConstraint(params.idea);
  const toolsPublished = approvedInteractiveToolsEnabled();
  return (
    <div className="hc-landing">
      <a className="hc-skip-link" href="#main-content">Skip to content</a>
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="hc-section hc-learn-main">
        <span className="hc-eyebrow">OPTIMISING HEALTH</span>
        <h1>Learn the basics.<br /><em>Find your next step.</em></h1>
        <p className="hc-learn-intro">Explore everyday habits, read the guidance behind them and make sense of words used in the Habit Explorer. Each of the four habit topics includes a practical guide with sources, ideas to adapt and routes to support. Start with a topic or an unfamiliar term.</p>
        <p><Link href="/start" prefetch={false} className="hc-text-link">Not sure where to begin? Find a starting point</Link>{toolsPublished && <> · <Link href="/learn/tools" prefetch={false} className="hc-text-link">Try the four interactive learning tools</Link></>}.</p>
        <aside className="hc-model-note" aria-label="Age scope of reference ranges">
          <p><strong>Age scope:</strong> Reference ranges in these guides follow UK CMO and NHS guidance for adults (ages 19–64 and 65+, including 7–9 hours of sleep). Children and young people have different needs: for ages 5–18, UK CMO guidance describes an average of at least 60 minutes of moderate-to-vigorous movement per day plus muscle and bone strengthening, and typical sleep ranges are 9–12 hours for ages 6–12 and 8–10 hours for ages 13–18.</p>
        </aside>
        {topic && constraint && <aside className="hc-model-note" aria-label="Your guided starting point">
          <p>Your {topic.label.toLowerCase()} journey continues here. <Link href={journeyExplorerHref(topic.key, constraint)} prefetch={false} className="hc-text-link">Open the labelled diagram</Link> or <Link href={journeyPlannerHref(topic.key, constraint)} prefetch={false} className="hc-text-link">adapt your starter idea</Link>.</p>
        </aside>}
        <LearningLibrary journeyConstraint={constraint} />
        {toolsPublished && (
          <section aria-labelledby="learn-tools-heading" className="hc-learn-tools-section">
            <span className="hc-eyebrow">INTERACTIVE LEARNING TOOLS</span>
            <h2 id="learn-tools-heading">Explore four practical tools in page memory</h2>
            <p>Each tool stays strictly in browser memory — nothing is saved or sent to a server. Adult educational references apply unless stated otherwise.</p>
            <ul className="hc-learn-tools-grid">
              {APPROVED_INTERACTIVE_TOOLS.map(tool => (
                <li key={tool.id}>
                  <Link href={tool.href} prefetch={false} className="hc-learn-tool-card">
                    <strong>{tool.title}</strong>
                    <span>{tool.summary}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p><Link href="/learn/tools" prefetch={false} className="hc-text-link">Open all interactive learning tools</Link></p>
          </section>
        )}
        <EditorialLearningLink />
      </main>
      <SiteFooter />
    </div>
  );
}
