import { test, expect, type Page } from '@playwright/test';
import { createRequire } from 'node:module';

const projectRequire = createRequire(process.cwd() + '/package.json');
const axePath = projectRequire.resolve('axe-core/axe.min.js');

export const ALL_PUBLIC_ROUTES = [
  '/',
  '/start',
  '/learn',
  '/learn/tools',
  '/learn/movement-and-strength',
  '/learn/balanced-meals',
  '/learn/sleep-routines',
  '/learn/stress-and-support',
  '/engine',
  '/next-step',
  '/about',
  '/contact',
  '/storage',
  '/privacy',
] as const;

type AxeViolation = {
  id: string;
  impact: string | null;
  help: string;
  nodes: { target: string[] }[];
};

async function openPublicRoute(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
  expect(response?.status(), `HTTP 200 on ${path}`).toBe(200);
  if (path === '/engine') {
    const startExploring = page.getByRole('button', { name: 'Start exploring', exact: true });
    if (await startExploring.isVisible().catch(() => false)) {
      await startExploring.click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
  }
}

async function runWcag22Axe(page: Page): Promise<AxeViolation[]> {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: {
          run: (
            context: Document,
            options: object,
          ) => Promise<{ violations: AxeViolation[] }>;
        };
      }
    ).axe;
    const results = await axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'],
      },
    });
    return results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.map((n) => ({ target: n.target })),
    }));
  });
}

test('all 13 public routes pass WCAG 2.2 AA axe-core, landmarks, skip-link focus and reflow at 320px narrow mobile (normal motion)', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  for (const path of ALL_PUBLIC_ROUTES) {
    await openPublicRoute(page, path);

    // Exactly one h1 and one main landmark present
    await expect(page.getByRole('heading', { level: 1 }), `single h1 on ${path}`).toHaveCount(1);
    await expect(page.locator('main'), `single main landmark on ${path}`).toHaveCount(1);

    // Skip link keyboard navigation moves focus to main/lesson target
    if (path === '/engine') {
      const skipLink = page.getByRole('link', { name: 'Skip to lesson', exact: true });
      await expect(skipLink, `skip link on ${path}`).toHaveCount(1);
      await skipLink.focus();
      await expect(skipLink).toBeFocused();
      await page.keyboard.press('Enter');
      const targetHref = await skipLink.getAttribute('href');
      expect(targetHref).toMatch(/^#/);
      await expect(page.locator(targetHref!), `skip link moves focus on ${path}`).toBeFocused();
    } else {
      await expect(page.locator('main#main-content'), `main#main-content on ${path}`).toHaveCount(1);
      const skipLink = page.getByRole('link', { name: 'Skip to content', exact: true });
      await expect(skipLink, `skip link on ${path}`).toHaveCount(1);
      await skipLink.focus();
      await expect(skipLink).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('#main-content'), `skip link moves focus on ${path}`).toBeFocused();
    }

    // No horizontal overflow at 320px
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `320px horizontal overflow on ${path}`).toBeLessThanOrEqual(2);

    // WCAG 2.2 AA automated axe audit
    const violations = await runWcag22Axe(page);
    expect(violations, `WCAG 2.2 AA axe violations at 320px on ${path}`).toEqual([]);
  }
});

test('all 13 public routes pass WCAG 2.2 AA axe-core and reflow at 1024x768 tablet landscape (reduced motion)', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.emulateMedia({ reducedMotion: 'reduce' });

  for (const path of ALL_PUBLIC_ROUTES) {
    await openPublicRoute(page, path);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `1024x768 horizontal overflow on ${path}`).toBeLessThanOrEqual(2);

    const violations = await runWcag22Axe(page);
    expect(violations, `WCAG 2.2 AA axe violations at 1024x768 reduced-motion on ${path}`).toEqual(
      [],
    );
  }
});

test('all 13 public routes preserve reflow without page-level horizontal overflow under 200% root text scaling', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });

  for (const path of ALL_PUBLIC_ROUTES) {
    await openPublicRoute(page, path);

    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    // Allow layout to settle after root text scale change
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `200% text scaling horizontal overflow on ${path}`).toBeLessThanOrEqual(2);
    await expect(page.getByRole('heading', { level: 1 }), `visible h1 at 200% on ${path}`).toBeVisible();
  }
});
