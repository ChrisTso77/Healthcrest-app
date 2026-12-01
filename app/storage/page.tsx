import { pageMetadata } from '@/lib/siteMetadata';
import Link from 'next/link';
import { SiteHeader, SiteFooter } from '@/components/SiteChrome';
import '../landing.css';

export const metadata = pageMetadata(
  "Browser storage | Healthcrest",
  "Understand how Healthcrest habit plans stay in page memory, how JSON backups work, and how to recover or remove a legacy browser copy.",
  '/storage',
);

export default function Page() {
  return (
    <div className="hc-landing">
      <a className="hc-skip-link" href="#main-content">Skip to content</a>
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="hc-section hc-info-main">
        <span className="hc-eyebrow">OPTIMISING HEALTH</span>
        <h1>Browser storage</h1>
        <section aria-labelledby="draft-storage-title">
          <h2 id="draft-storage-title">Your habit drafts stay in page memory</h2>
          <p>The next-step planner keeps all four pillar drafts, reflection notes and current seven-day plans—including their dates, daily check-ins and weekly reviews—in <strong>page memory only</strong>. Healthcrest does not write new habit plans to browser storage (local storage or session storage), does not send them to Healthcrest, and does not sync them between devices.</p>
          <p>Reloading, closing the tab, mobile tab suspension or Back/Forward navigation may discard unexported page edits. The planner warns before you leave via site links or close the tab with unexported edits, and exporting a JSON backup first is recommended.</p>
          <p>Each pillar keeps one current week. Clearing a week or preparing another week changes page memory only; download a JSON backup first if you want a separate record.</p>
        </section>
        <section aria-labelledby="backup-storage-title">
          <h2 id="backup-storage-title">Backups and moving between devices</h2>
          <p>Choose <strong>Download all-pillar backup</strong> in the planner to export a JSON file of your current page drafts, notes and current weeks for all four pillars directly from page memory. Exporting never writes to browser storage.</p>
          <p>Later, or on another device, choose that JSON file (up to 120 KB) in the planner, review its per-pillar summary and explicitly confirm <strong>Replace page drafts with backup</strong>. The file is validated locally in the browser and is never uploaded to Healthcrest or written to browser storage.</p>
          <p>A JSON backup contains your notes and is <strong>not encrypted by Healthcrest</strong>. Manage it as a personal file, including any copies you make when transferring it. Removing a legacy browser copy does not remove a backup, downloaded text file or PDF. Plans do not sync automatically.</p>
          <p><Link href="/next-step#plan-backup-controls" prefetch={false} className="hc-text-link">Open the plan backup controls</Link>.</p>
        </section>
        <section aria-labelledby="legacy-storage-title">
          <h2 id="legacy-storage-title">Legacy browser copies</h2>
          <p>Earlier versions of Healthcrest allowed saving drafts in this browser under a scoped local storage key. Healthcrest no longer writes to that key and never deletes an existing legacy copy automatically.</p>
          <p>Restoring a legacy copy is manual and read-only. Choosing <strong>Restore legacy saved copy</strong> or <strong>Restore legacy browser copy</strong> asks before replacing unexported drafts, notes and check-ins for all four habits. Choose <strong>Keep my edits</strong> to cancel without reading browser storage. Once restored into page memory, you can export it as a JSON backup.</p>
          <p>Removing a legacy copy uses a separate two-step confirmation: choose <strong>Remove legacy browser copy</strong>, then confirm with <strong>Remove legacy copy</strong>, to delete only the legacy browser copy while keeping your current page edits. Choose <strong>Keep legacy copy</strong> to cancel. Other people using this browser profile may be able to read a legacy copy until you remove it or clear site data.</p>
          <p><Link href="/next-step#saved-draft-controls" prefetch={false} className="hc-text-link">Open the legacy copy restore and remove controls</Link>.</p>
        </section>
        <section aria-labelledby="calendar-storage-title">
          <h2 id="calendar-storage-title">Calendar check-in files</h2>
          <p>A current seven-day plan can download seven generic calendar reminders after you choose a time. The file contains dates, the chosen time, a Habit check-in title and a public return link. It leaves out your pillar, action and notes. Downloading does not activate alerts or write your plan to browser storage.</p>
          <p>If you import the file, your calendar provider may store or sync the entries. Changes or removal in Healthcrest do not update entries already imported. Review dates, time zone and alerts in your calendar, and manage old or duplicate entries there.</p>
        </section>
        <section aria-labelledby="storage-scope-title">
          <h2 id="storage-scope-title">What this explanation covers</h2>
          <p>This page describes planner page memory, JSON backups and legacy browser storage. For optional measurement preference storage, see <Link href="/privacy" prefetch={false} className="hc-text-link">Privacy choices</Link>. It is not a complete privacy notice covering hosting or email handling. For questions about your information, <Link href="/contact" prefetch={false} className="hc-text-link">contact Chris</Link>.</p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
