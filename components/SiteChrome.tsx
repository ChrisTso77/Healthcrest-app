import { MeasurementNotice } from '@/components/MeasurementChoices';
import { PlannerSafeLink } from '@/components/PlannerNavigationGuard';
import { approvedInteractiveToolsEnabled } from '@/lib/education/tools/publication';
import Image from 'next/image';
import logo from '@/public/media/healthcrest-logo.png';

export function SiteBrand({ footer = false }: { footer?: boolean }) {
  return (
    <PlannerSafeLink href="/" aria-label="Healthcrest home" className="hc-brand">
      <Image src={logo} alt="Healthcrest" loading={footer ? 'lazy' : 'eager'} sizes={footer ? '(max-width: 700px) 280px, 220px' : '(max-width: 700px) 200px, 220px'} />
    </PlannerSafeLink>
  );
}

export function SiteHeader() {
  return (
    <header className="hc-header">
      <SiteBrand />
      <nav className="hc-navigation" aria-label="Main navigation">
        <PlannerSafeLink href="/learn" prefetch={false}>Learn</PlannerSafeLink>
        <PlannerSafeLink href="/engine" prefetch={false}>Habit Explorer</PlannerSafeLink>
        <PlannerSafeLink href="/about" prefetch={false}>About</PlannerSafeLink>
        <PlannerSafeLink href="/contact" prefetch={false}>Contact</PlannerSafeLink>
      </nav>
      <MeasurementNotice />
    </header>
  );
}

export function SiteFooter() {
  const toolsPublished = approvedInteractiveToolsEnabled();
  return (
    <footer className="hc-footer">
      <SiteBrand footer />
      <div className="hc-footer-links">
        <p>OPTIMISING HEALTH</p>
        <nav aria-label="Footer navigation">
          <PlannerSafeLink href="/start" prefetch={false}>Start here</PlannerSafeLink>
          {toolsPublished && <PlannerSafeLink href="/learn/tools" prefetch={false}>Interactive tools</PlannerSafeLink>}
          <PlannerSafeLink href="/about" prefetch={false}>About &amp; sources</PlannerSafeLink>
          <PlannerSafeLink href="/contact" prefetch={false}>Contact</PlannerSafeLink>
          <PlannerSafeLink href="/storage" prefetch={false}>Browser storage</PlannerSafeLink>
          <PlannerSafeLink href="/privacy" prefetch={false}>Privacy choices</PlannerSafeLink>
        </nav>
      </div>
      <p className="hc-footer-note">Educational information for adults. Adapt ideas to your health, ability and circumstances, alongside appropriate clinical advice.</p>
    </footer>
  );
}
