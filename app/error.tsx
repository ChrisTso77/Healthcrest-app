'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import './landing.css';
import './not-found.css';

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Emit a stable operational signal without serializing untrusted error details or user notes.
    console.error('Healthcrest route boundary caught a render error', error.digest ? `(digest: ${error.digest})` : '');
  }, [error.digest]);

  return (
    <div className="hc-landing">
      <a className="hc-skip-link" href="#main-content">
        Skip to content
      </a>
      <main id="main-content" tabIndex={-1} className="hc-section hc-not-found">
        <span className="hc-eyebrow">Healthcrest · Recovery</span>
        <h1>Something went wrong on this page</h1>
        <p>
          This page could not finish loading. Your browser has not uploaded any Habit Planner
          notes, and you can retry this view or return to another Healthcrest page.
        </p>
        <div className="hc-not-found-links" role="group" aria-label="Page recovery options">
          <button type="button" onClick={reset} className="hc-button hc-button-primary">
            Try loading this page again
          </button>
          <Link href="/" prefetch={false} className="hc-text-link">
            Go to the homepage
          </Link>
          <Link href="/learn" prefetch={false} className="hc-text-link">
            Read the practical guides
          </Link>
          <Link href="/engine?view=2d" prefetch={false} className="hc-text-link">
            Open the 2D Habit Explorer
          </Link>
          <Link href="/next-step#return-to-plan" prefetch={false} className="hc-text-link">
            Return to my habit plan
          </Link>
        </div>
        <p>
          If the problem continues, please <Link href="/contact" prefetch={false}>contact Healthcrest</Link>.
        </p>
      </main>
    </div>
  );
}
