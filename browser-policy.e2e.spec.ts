import { readFile } from 'node:fs/promises';
import { test, expect, type Page } from '@playwright/test';
import { createServer } from 'node:http';
import { extractCspNonce } from './lib/security/csp';

const policy = "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'";
const permissionsPolicy = 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()';
const hstsPolicy = 'max-age=31536000; includeSubDomains';
type PolicyViolationRecord = {
  disposition: string;
  effectiveDirective: string;
  violatedDirective: string;
  blockedURI: string;
  sourceFile: string;
  sample: string;
};
type PolicyWindow = Window & {
  policyViolations?: string[];
  cspReportOnlyViolations?: PolicyViolationRecord[];
};

async function observePolicy(page: Page) {
  await page.evaluate(() => {
    (window as PolicyWindow).policyViolations = [];
    document.addEventListener('securitypolicyviolation', event => {
      (window as PolicyWindow).policyViolations?.push(event.effectiveDirective);
    });
  });
}
async function expectViolation(page: Page, directive: string) {
  await expect.poll(() => page.evaluate(() => (window as PolicyWindow).policyViolations ?? [])).toContain(directive);
}

async function installCspViolationRecorder(page: Page) {
  const consoleViolations: string[] = [];
  page.on('console', message => {
    const text = message.text();
    if (/Content Security Policy|Report-Only/i.test(text)) {
      consoleViolations.push(text);
    }
  });
  await page.addInitScript(() => {
    const win = window as PolicyWindow;
    win.cspReportOnlyViolations = [];
    document.addEventListener('securitypolicyviolation', event => {
      win.cspReportOnlyViolations?.push({
        disposition: event.disposition,
        effectiveDirective: event.effectiveDirective,
        violatedDirective: event.violatedDirective,
        blockedURI: event.blockedURI,
        sourceFile: event.sourceFile,
        sample: event.sample,
      });
    });
  });
  return {
    consoleViolations,
    readDomViolations: () => page.evaluate(() => (window as PolicyWindow).cspReportOnlyViolations ?? []),
  };
}

test('containment headers cover pages, API and icon without replacing existing headers', async ({ request }) => {
  for (const path of ['/', '/privacy', '/next-step', '/api/presets?narrative=1', '/favicon.ico']) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-security-policy']).toBe(policy);
    expect(response.headers()['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers()['permissions-policy']).toBe(permissionsPolicy);
    expect(response.headers()['strict-transport-security']).toBe(hstsPolicy);
    expect(response.headers()['referrer-policy']).toBe('no-referrer');
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
    if (path === '/favicon.ico') expect(response.headers()['content-type']).toContain('image/png');
  }
});

test('a different-origin page cannot frame the planner', async ({ page, baseURL }) => {
  if (!baseURL) throw new Error('Missing test origin');
  const app = new URL(baseURL);
  const target = app.origin + '/next-step?pillar=sleep';
  const blocked: string[] = [];
  page.on('console', message => {
    if (/frame-ancestors|X-Frame-Options/i.test(message.text())) blocked.push(message.text());
  });
  // Use a real loopback origin on a different port. A route-fulfilled parent can
  // be classified as public address space and hit Local Network Access first.
  const attacker = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html' });
    response.end(`<iframe title="Planner" src="${target}"></iframe>`);
  });
  await new Promise<void>((resolve, reject) => {
    attacker.once('error', reject);
    attacker.listen(0, '127.0.0.1', resolve);
  });
  try {
    const address = attacker.address();
    if (!address || typeof address === 'string') throw new Error('Missing fixture port');
    expect((await page.request.get(target)).status()).toBe(200);
    await page.goto(`http://127.0.0.1:${address.port}/`);
    await expect.poll(() => blocked.length).toBeGreaterThan(0);
    await expect(page.frameLocator('iframe').locator('main')).toHaveCount(0);
  } finally {
    await new Promise<void>((resolve, reject) => {
      attacker.close(error => error ? reject(error) : resolve());
      attacker.closeAllConnections();
    });
  }
});

test('same-origin framing keeps the planner interactive without saving automatically', async ({ page, baseURL }) => {
  if (!baseURL) throw new Error('Missing test origin');
  await page.route(baseURL + '/framing-fixture', route => route.fulfill({
    contentType: 'text/html', body: '<iframe title="Planner" src="/next-step?pillar=sleep"></iframe>',
  }));
  await page.goto(baseURL + '/framing-fixture');
  const planner = page.frameLocator('iframe');
  await expect(planner.getByRole('heading', { level: 1, name: /^One habit\./ })).toBeVisible();
  await planner.getByLabel('One manageable action', { exact: true }).fill('SYNTHETIC-FRAME-ACTION');
  await expect(planner.getByLabel('One manageable action', { exact: true })).toHaveValue('SYNTHETIC-FRAME-ACTION');
  expect(await page.evaluate(() => localStorage.getItem('healthcrest.habit-draft.v1'))).toBeNull();
});

test('a foreign base URL cannot redirect relative links', async ({ page, baseURL }) => {
  await page.goto('/start');
  await observePolicy(page);
  const before = await page.evaluate(() => document.baseURI);
  await page.evaluate(() => {
    const base = document.createElement('base');
    base.href = 'https://example.invalid/';
    document.head.prepend(base);
  });
  await expectViolation(page, 'base-uri');
  expect(await page.evaluate(() => document.baseURI)).toBe(before);
  expect(new URL(before).origin).toBe(new URL(baseURL!).origin);
});

test('embedded objects are blocked while ordinary images and page content work', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.locator('.hc-brand img').first().evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  await observePolicy(page);
  await page.evaluate(() => {
    const object = document.createElement('object');
    object.type = 'image/png';
    object.data = '/icon';
    document.body.append(object);
  });
  await expectViolation(page, 'object-src');
});

test('cross-origin form submission is blocked without leaving the current page', async ({ page, baseURL }) => {
  await page.goto('/start');
  await observePolicy(page);
  const before = page.url();
  const other = new URL(baseURL!);
  other.hostname = other.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
  const attempted: string[] = [];
  page.on('request', request => { if (request.url().includes('/should-not-submit')) attempted.push(request.url()); });
  await page.evaluate(action => {
    const form = document.createElement('form');
    form.action = action;
    form.method = 'get';
    document.body.append(form);
    form.requestSubmit();
  }, other.origin + '/should-not-submit');
  await expectViolation(page, 'form-action');
  expect(page.url()).toBe(before);
  expect(attempted).toEqual([]);
});

test('CSP Report-Only emits unique per-request nonces on HTML pages while preserving enforced containment CSP', async ({ request }) => {
  for (const path of ['/', '/about', '/engine', '/next-step', '/privacy', '/learn/balanced-meals']) {
    const first = await request.get(path);
    const second = await request.get(path);
    expect(first.status()).toBe(200);
    expect(second.status()).toBe(200);

    // Enforced containment CSP from next.config.ts stays intact.
    expect(first.headers()['content-security-policy']).toBe(policy);
    expect(second.headers()['content-security-policy']).toBe(policy);

    const firstReportOnly = first.headers()['content-security-policy-report-only'];
    const secondReportOnly = second.headers()['content-security-policy-report-only'];
    expect(firstReportOnly).toBeTruthy();
    expect(secondReportOnly).toBeTruthy();

    const firstNonce = extractCspNonce(firstReportOnly);
    const secondNonce = extractCspNonce(secondReportOnly);
    expect(firstNonce).toBeTruthy();
    expect(secondNonce).toBeTruthy();
    expect(firstNonce).not.toBe(secondNonce);

    expect(firstReportOnly).toContain(`script-src 'self' 'nonce-${firstNonce}' 'strict-dynamic'`);
    expect(firstReportOnly).not.toMatch(/script-src[^;]*(?:unsafe-inline|unsafe-eval)/);
    expect(firstReportOnly).toContain("style-src-elem 'self'");
    expect(firstReportOnly).toContain("object-src 'none'");
    expect(firstReportOnly).toContain("frame-src 'none'");

    const html = await first.text();
    expect(html).not.toMatch(/<style\b/i);
    expect(html).toContain('<noscript><link rel="stylesheet" href="/no-script.css"');
    const executableScripts = [...html.matchAll(/<script\b([^>]*)>/g)]
      .map(match => match[1])
      .filter(attrs => !/type="application\/ld\+json"/i.test(attrs));
    expect(executableScripts.length).toBeGreaterThan(0);
    for (const attrs of executableScripts) {
      expect(attrs).toContain(`nonce="${firstNonce}"`);
    }
  }

  for (const excluded of ['/api/presets?narrative=1', '/favicon.ico', '/no-script.css']) {
    const response = await request.get(excluded);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-security-policy']).toBe(policy);
    expect(response.headers()['content-security-policy-report-only']).toBeUndefined();
  }
});

test('strict Report-Only CSP produces zero violations across interactive routes, Three.js/WebGL, Body Scanner and planner export', async ({ page }) => {
  const recorder = await installCspViolationRecorder(page);

  // Home + Hummingbird hero + client-side App Router navigation
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.locator('.hc-brand img').first().evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await page.getByRole('link', { name: /Find my starting point/ }).click();
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: 'Learn', exact: true }).click();
  await expect(page).toHaveURL(/\/learn$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: 'About', exact: true }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await recorder.readDomViolations()).toEqual([]);

  // Explorer V2 + optional 3D WebGL + Body Scanner
  await page.goto('/engine#explore');
  await expect(page.getByRole('heading', { level: 2, name: 'Movement' })).toBeVisible();
  await page.getByRole('button', { name: 'Explore optional 3D', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Hide optional 3D', exact: true })).toBeVisible();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Open Body Scanner', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Habit body scan' })).toBeVisible();
  await page.getByLabel('Body illustration').selectOption('male');
  await expect(page.getByAltText(/Illustrative male anatomy/)).toBeVisible();
  await page.getByRole('button', { name: /Back to Habit Explorer/ }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Movement' })).toBeVisible();
  expect(await recorder.readDomViolations()).toEqual([]);

  // Original Three.js/WebGL Explorer + /api/presets
  const presetsResponse = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/presets' && [200, 503].includes(response.status()),
  );
  await page.goto('/engine?view=original');
  await expect(page.getByRole('heading', { level: 1, name: 'HABIT EXPLORER', exact: true })).toBeVisible();
  await presetsResponse;
  await expect(page.locator('canvas').first()).toBeVisible();
  const sleepSlider = page.getByRole('slider', { name: 'Sleep Duration', exact: true });
  await sleepSlider.fill('7.5');
  expect(await recorder.readDomViolations()).toEqual([]);

  // Learning library + guide
  await page.goto('/learn');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/learn/balanced-meals');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print this guide', exact: true })).toBeVisible();
  expect(await recorder.readDomViolations()).toEqual([]);

  // Habit planner + export
  await page.goto('/next-step');
  await expect(page.getByRole('heading', { level: 1, name: /^One habit\./ })).toBeVisible();
  await page.getByLabel('One manageable action', { exact: true }).fill('SYNTHETIC-CSP-CHECK-ACTION');
  await page.getByRole('button', { name: /Download my next step/ }).click();
  await expect(page.getByText(/Plan download started/)).toBeVisible();
  expect(await recorder.readDomViolations()).toEqual([]);
  expect(recorder.consoleViolations).toEqual([]);
});

test('strict Report-Only CSP produces zero violations on /privacy including consented measurement transport', async ({ page }) => {
  const recorder = await installCspViolationRecorder(page);
  const fixture = await readFile('e2e/fixtures/measurement-transport.js', 'utf8');
  const scripts: string[] = [];
  const sent: Array<{ path: string; body: Record<string, unknown> }> = [];
  await page.route('**/_vercel/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/script.js')) {
      scripts.push(path);
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: fixture.replace('__KIND__', path.includes('speed-insights') ? 'performance' : 'analytics'),
      });
    }
    if (route.request().method() === 'POST') {
      sent.push({ path, body: route.request().postDataJSON() as Record<string, unknown> });
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    }
    return route.fulfill({ status: 404, body: '' });
  });

  await page.goto('/privacy');
  await expect(page.getByRole('heading', { level: 2, name: 'Your measurement choices', exact: true })).toBeVisible();

  const analyticsBox = page.getByRole('checkbox', { name: /^Allow usage statistics/ });
  const performanceBox = page.getByRole('checkbox', { name: /^Allow performance measurement/ });
  if (await analyticsBox.isEnabled()) {
    await analyticsBox.check();
    await performanceBox.check();
    await page.getByRole('button', { name: 'Save my choices', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('usage statistics allowed; performance measurement allowed');
    await page.goto('/learn');
    await expect.poll(() => sent.length).toBeGreaterThan(1);
    expect(scripts).toContain('/_vercel/insights/script.js');
    expect(scripts).toContain('/_vercel/speed-insights/script.js');
  }

  expect(await recorder.readDomViolations()).toEqual([]);
  expect(recorder.consoleViolations).toEqual([]);
});

test('no-JS mode loads external /no-script.css without inline style violations and hides JS-only controls', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  const consoleViolations: string[] = [];
  const noScriptCssStatuses: number[] = [];
  page.on('console', message => {
    const text = message.text();
    if (/Content Security Policy|Report-Only/i.test(text)) {
      consoleViolations.push(text);
    }
  });
  page.on('response', response => {
    if (new URL(response.url()).pathname === '/no-script.css') {
      noScriptCssStatuses.push(response.status());
    }
  });

  try {
    await page.goto('/next-step');
    await expect(page.locator('.hc-plan-return-actions')).toBeHidden();
    await expect(page.locator('style')).toHaveCount(0);

    await page.goto('/privacy');
    await expect(page.locator('.hc-privacy-choices form')).toBeHidden();
    await expect(page.locator('style')).toHaveCount(0);

    await page.goto('/engine');
    await expect(page.locator('.ev2-intro-dialog')).toBeHidden();
    await expect(page.locator('style')).toHaveCount(0);

    await page.goto('/learn/balanced-meals');
    await expect(page.locator('.hc-guide-print-controls')).toBeHidden();
    await expect(page.locator('style')).toHaveCount(0);

    expect(noScriptCssStatuses).toContain(200);
    expect(noScriptCssStatuses.every(status => status === 200 || status === 304)).toBe(true);
    expect(consoleViolations).toEqual([]);
  } finally {
    await context.close();
  }
});

