import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';

const projectRequire = createRequire(process.cwd() + '/package.json');
const axePath = projectRequire.resolve('axe-core/axe.min.js');

test('production context rejects /learn/tools with 404 even when preview flag is set', async ({
  request,
}) => {
  const response = await request.get('http://127.0.0.1:3101/learn/tools');
  expect(response.status()).toBe(404);
  const body = await response.text();
  expect(body).not.toContain('Interactive learning tools preview');
  expect(body).not.toContain('Planner If–Then Obstacle Support');
  expect(body).not.toContain('Weekly Movement Mix Translator');
  expect(body).not.toContain('Shift-Friendly Sleep Timeline');
  expect(body).not.toContain('Familiar-Meal Food Group Explorer');
});

test('/learn/tools preview returns 200 with noindex/nofollow/nocache and stays out of sitemap', async ({
  page,
  request,
}) => {
  const response = await page.goto('/learn/tools');
  expect(response?.status()).toBe(200);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    /noindex.*nofollow|nofollow.*noindex/,
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /nocache/);
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain('/learn/tools');

  // Verify explicitly excluded Cross-Pillar Connection Map is absent
  await expect(page.getByText(/Cross-Pillar Connection Map/i)).toHaveCount(0);
});

test('all four interactive prototypes work strictly in page memory with zero storage writes or network transmission', async ({
  page,
}) => {
  const externalRequests: string[] = [];
  const apiRequests: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith('http://127.0.0.1:3100')) {
      externalRequests.push(url);
    }
    if (url.includes('/api/')) {
      apiRequests.push(url);
    }
  });

  await page.addInitScript(() => {
    const mutations: string[] = [];
    Object.defineProperty(window, '__toolStorageMutations', { value: mutations });
    for (const name of ['setItem', 'removeItem', 'clear'] as const) {
      const original = Storage.prototype[name];
      Storage.prototype[name] = function (...args: string[]) {
        mutations.push(name);
        return Reflect.apply(original, this, args);
      };
    }
  });

  await page.goto('/learn/tools');

  // 1. If-Then Obstacle Helper
  const ifThen = page.locator('#if-then-helper');
  await expect(ifThen.getByRole('heading', { level: 2 })).toHaveText(
    'Planner If–Then Obstacle Support',
  );
  await ifThen.getByRole('button', { name: /Stress & support/i }).click();
  await expect(ifThen.getByRole('complementary', { name: 'Urgent mental health support' })).toBeVisible();
  await expect(ifThen).toContainText('116 123');
  await ifThen.getByRole('button', { name: /Shift work or caring disruption/i }).click();
  await ifThen.getByRole('button', { name: /Rest or ask for support/i }).click();
  const sentenceText = (await ifThen.locator('output').textContent()) ?? '';
  expect(sentenceText.startsWith('If ')).toBe(true);
  expect(sentenceText.length).toBeLessThanOrEqual(180);

  // 2. Weekly Movement Mix Translator
  const movement = page.locator('#movement-translator');
  await movement.getByRole('button', { name: /Adults aged 65 and over/i }).click();
  await expect(movement).toContainText('only if you are already active');
  await movement.getByRole('button', { name: 'Increase moderate aerobic minutes by 10' }).click();
  await expect(movement).toContainText('160 moderate-equivalent minutes');
  await expect(movement).toContainText('Balance & flexibility days per week (65+)');
  await expect(movement).toContainText('not for under-18s');

  // 3. Shift-Friendly Sleep Timeline
  const sleep = page.locator('#sleep-timeline');
  await sleep.getByRole('button', { name: /Post-night-shift day sleep/i }).click();
  await expect(sleep).toContainText('09:00 – 17:00');
  await sleep.getByRole('button', { name: 'Move planned sleep start 1 hour later' }).click();
  await expect(sleep).toContainText('10:00 – 18:00');
  await expect(sleep).toContainText('Do not drive or operate hazardous machinery when you feel sleepy.');
  await expect(sleep).toContainText('loud snoring');

  // 4. Familiar-Meal Food Group Explorer
  const meal = page.locator('#meal-explorer');
  await meal.getByRole('button', { name: /Porridge with frozen berries/i }).click();
  await meal.getByLabel(/Sprinkle of peanut butter/i).check();
  await expect(meal.locator('.hc-group-added').first()).toHaveText('Added by your optional pick');
  await expect(meal).toContainText('registered dietitian');
  await meal.getByRole('button', { name: 'Clear optional additions' }).click();
  await expect(meal.locator('.hc-group-added')).toHaveCount(0);

  // Confirm zero persistence and zero transmission
  const mutations = await page.evaluate(
    () => (window as unknown as { __toolStorageMutations: string[] }).__toolStorageMutations,
  );
  expect(mutations).toEqual([]);
  expect(await page.evaluate(() => document.cookie)).toBe('');
  expect(externalRequests).toEqual([]);
  expect(apiRequests).toEqual([]);

  // Confirm reload resets ephemeral state cleanly
  await page.reload();
  await expect(page.locator('#sleep-timeline')).toContainText('23:00 – 07:00');
});

test('keyboard focus ring and responsive reflow pass at 320px and 1440px', async ({ page }) => {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/learn/tools');
    const fitsWithoutHorizontalScroll = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    );
    expect(fitsWithoutHorizontalScroll, `Horizontal overflow at ${width}px`).toBe(true);
  }

  // Check visible focus indicator and minimum 44px touch target
  const firstChoice = page.locator('#if-then-helper .hc-choice-button').first();
  await firstChoice.focus();
  const focusMetrics = await firstChoice.evaluate((el) => {
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return {
      outlineStyle: style.outlineStyle,
      outlineWidth: parseFloat(style.outlineWidth),
      height: rect.height,
    };
  });
  expect(focusMetrics.outlineStyle).not.toBe('none');
  expect(focusMetrics.outlineWidth).toBeGreaterThanOrEqual(3);
  expect(focusMetrics.height).toBeGreaterThanOrEqual(44);
});

test('all four prototypes remain readable with JavaScript disabled and emit <noscript> fallbacks', async ({
  browser,
  request,
}) => {
  // Verify SSR HTML contains all four <noscript> reference fallbacks (including movement reference table)
  const ssrHtml = await (await request.get('http://127.0.0.1:3100/learn/tools')).text();
  expect(ssrHtml).toContain('<noscript>');
  expect(ssrHtml).toContain('Sample If–Then obstacle plans (no JavaScript needed)');
  expect(ssrHtml).toContain('UK CMO / WHO adult weekly movement reference (no JavaScript needed)');
  expect(ssrHtml).toContain('Sample shift-friendly sleep anchors (no JavaScript needed)');
  expect(ssrHtml).toContain('NHS Eatwell food-group overview (no JavaScript needed)');

  // Verify full SSR educational content renders cleanly when JavaScript execution is disabled
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:3100/learn/tools');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 2, name: 'Planner If–Then Obstacle Support' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Weekly Movement Mix Translator' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Shift-Friendly Sleep Timeline' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Familiar-Meal Food Group Explorer' })).toBeVisible();
  await expect(page.locator('#if-then-helper output')).toContainText('If ');
  await expect(page.locator('#movement-translator')).toContainText('150 moderate-equivalent minutes');
  await expect(page.locator('#sleep-timeline')).toContainText(
    'Do not drive or operate hazardous machinery when you feel sleepy.',
  );
  await expect(page.locator('#meal-explorer')).toContainText('registered dietitian');
  await context.close();
});

test('automated WCAG 2.2 AA axe-core checks pass in initial and expanded interactive states', async ({
  page,
}) => {
  await page.goto('/learn/tools');
  await page.addScriptTag({ path: axePath });

  const runAxe = async () =>
    page.evaluate(async () => {
      const axe = (
        window as unknown as {
          axe: {
            run: (
              context: Document,
              options: object,
            ) => Promise<{ violations: { id: string; impact: string; nodes: unknown[] }[] }>;
          };
        }
      ).axe;
      return (
        await axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        })
      ).violations;
    });

  const initialViolations = await runAxe();
  expect(initialViolations, JSON.stringify(initialViolations)).toEqual([]);

  // Expand dynamic Stress urgent support + 65+ movement controls + post-night-shift + additive meal checkbox
  await page.locator('#if-then-helper').getByRole('button', { name: /Stress & support/i }).click();
  await page
    .locator('#movement-translator')
    .getByRole('button', { name: /Adults aged 65 and over/i })
    .click();
  await page
    .locator('#sleep-timeline')
    .getByRole('button', { name: /Post-night-shift day sleep/i })
    .click();
  await page
    .locator('#meal-explorer')
    .getByLabel(/Sprinkle of peanut butter/i)
    .check();

  // Ensure no duplicate IDs anywhere in the DOM
  const ids = await page.locator('[id]').evaluateAll((nodes) => nodes.map((node) => node.id));
  expect(new Set(ids).size).toBe(ids.length);

  const expandedViolations = await runAxe();
  expect(expandedViolations, JSON.stringify(expandedViolations)).toEqual([]);
});
