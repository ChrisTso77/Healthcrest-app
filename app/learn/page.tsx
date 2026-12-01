import { parseJourneyTopic, parseJourneyConstraint, journeyExplorerHref, journeyPlannerHref } from '@/lib/education/startJourney';
import Link from 'next/link';
import { pageMetadata } from '@/lib/siteMetadata';
import { SiteHeader, SiteFooter } from '@/components/SiteChrome';
import { LearningLibrary } from '@/components/LearningLibrary';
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
  return (
    <div className="hc-landing">
      <a className="hc-skip-link" href="#main-content">Skip to content</a>
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="hc-section hc-learn-main">
        <span className="hc-eyebrow">OPTIMISING HEALTH</span>
        <h1>Learn the basics.<br /><em>Find your next step.</em></h1>
        <p className="hc-learn-intro">Explore everyday habits, read the guidance behind them and make sense of words used in the Habit Explorer. Each of the four habit topics includes a practical guide with sources, ideas to adapt and routes to support. Start with a topic or an unfamiliar term.</p>
        <p><Link href="/start" prefetch={false} className="hc-text-link">Not sure where to begin? Find a starting point</Link>.</p>
        <aside className="hc-model-note" aria-label="Age scope of reference ranges">
          <p><strong>Age scope:</strong> Reference ranges in these guides follow UK CMO and NHS guidance for adults (ages 19–64 and 65+, including 7–9 hours of sleep). Children and young people have different needs: for ages 5–18, UK CMO guidance describes an average of at least 60 minutes of moderate-to-vigorous movement per day plus muscle and bone strengthening, and typical sleep ranges are 9–12 hours for ages 6–12 and 8–10 hours for ages 13–18.</p>
        </aside>
        {topic && constraint && <aside className="hc-model-note" aria-label="Your guided starting point">
          <p>Your {topic.label.toLowerCase()} journey continues here. <Link href={journeyExplorerHref(topic.key, constraint)} prefetch={false} className="hc-text-link">Open the labelled diagram</Link> or <Link href={journeyPlannerHref(topic.key, constraint)} prefetch={false} className="hc-text-link">adapt your starter idea</Link>.</p>
        </aside>}
        <LearningLibrary journeyConstraint={constraint} />
        <EditorialLearningLink />
      </main>
      <SiteFooter />
    </div>
  );
}
