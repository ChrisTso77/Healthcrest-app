import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import RouteError from '../../app/error';
import GlobalError from '../../app/global-error';

describe('HC-703 App Router error boundaries', () => {
  it('RouteError renders accessible recovery controls and never leaks internal error messages or stacks', () => {
    const secretError = new Error('SENSITIVE_INTERNAL_EXCEPTION_TOKEN_9941');
    secretError.stack = 'Error: SENSITIVE_INTERNAL_EXCEPTION_TOKEN_9941\n at /srv/secret/file.ts:12';
    const html = renderToStaticMarkup(
      React.createElement(RouteError, { error: secretError, reset: vi.fn() }),
    );

    expect(html).toContain('Something went wrong on this page');
    expect(html).toContain('Try loading this page again');
    expect(html).toContain('Go to the homepage');
    expect(html).toContain('/engine?view=2d');
    expect(html).toContain('/next-step#return-to-plan');
    expect(html).not.toContain('SENSITIVE_INTERNAL_EXCEPTION_TOKEN_9941');
    expect(html).not.toContain('/srv/secret/file.ts');
  });

  it('GlobalError renders a self-contained recovery shell and never leaks internal exception details', () => {
    const secretError = new Error('SENSITIVE_FATAL_TOKEN_8821');
    const html = renderToStaticMarkup(
      React.createElement(GlobalError, { error: secretError, reset: vi.fn() }),
    );

    expect(html).toContain('<html lang="en">');
    expect(html).toContain('We could not display Healthcrest right now');
    expect(html).toContain('Try again');
    expect(html).toContain('Reload homepage');
    expect(html).not.toContain('SENSITIVE_FATAL_TOKEN_8821');
  });
});
