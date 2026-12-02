'use client';

import { useEffect } from 'react';
import './globals.css';
import './landing.css';
import './not-found.css';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Healthcrest global boundary caught a fatal error', error.digest ? `(digest: ${error.digest})` : '');
  }, [error.digest]);

  return (
    <html lang="en">
      <body>
        <div className="hc-landing">
          <main id="main-content" tabIndex={-1} className="hc-section hc-not-found">
            <span className="hc-eyebrow">Healthcrest · Recovery</span>
            <h1>We could not display Healthcrest right now</h1>
            <p>
              An unexpected error interrupted this view. You can try again or reload the homepage.
              No Habit Planner notes are uploaded automatically.
            </p>
            <div className="hc-not-found-links" role="group" aria-label="Application recovery options">
              <button type="button" onClick={reset} className="hc-button hc-button-primary">
                Try again
              </button>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- root boundary must work even if Next router context fails */}
              <a href="/" className="hc-text-link">
                Reload homepage
              </a>
            </div>
          </main>
        </div>
      </body>
    </html>
  );
}
