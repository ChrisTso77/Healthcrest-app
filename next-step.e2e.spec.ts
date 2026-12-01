import { test, expect } from '@playwright/test';

test('landing preview opens a matching plan and preserves drafts when switching pillars', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('group', { name: 'Preview pillars' }).getByRole('button', { name: 'Sleep', exact: true }).click();
  await page.getByRole('link', { name: 'Make a manageable next step', exact: true }).click();
  await expect(page).toHaveURL(/\/next-step\?pillar=sleep$/);
  await expect(page).toHaveTitle('My next step | Healthcrest');
  const pillars = page.getByRole('group', { name: 'Choose a habit pillar' });
  await expect(pillars.getByRole('button', { name: /^Sleep/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('complementary', { name: 'Why this habit matters' })).toContainText('Sleep duration, routines and how you feel during the day all matter.');
  const action = page.getByLabel('One manageable action', { exact: true });
  const cue = page.getByLabel('When will I try it?', { exact: false });
  await action.fill('Read quietly before bed.');
  await cue.fill('After putting my phone away.');
  await pillars.getByRole('button', { name: 'Food', exact: true }).click();
  await expect(action).toHaveValue(/Add vegetables/);
  await action.fill('Add beans to my usual lunch.');
  await pillars.getByRole('button', { name: 'Sleep', exact: true }).click();
  await expect(action).toHaveValue('Read quietly before bed.');
  await expect(cue).toHaveValue('After putting my phone away.');
  await pillars.getByRole('button', { name: 'Food', exact: true }).click();
  await expect(action).toHaveValue('Add beans to my usual lunch.');
  await expect(page.getByRole('link', { name: /NHS: the Eatwell Guide/ })).toHaveAttribute('href', 'https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/the-eatwell-guide/');
});

test('download contains the chosen habit, routine, support and relevant source', async ({ page }) => {
  await page.goto('/next-step?pillar=nutrition');
  const action = page.getByLabel('One manageable action', { exact: true });
  const button = page.getByRole('button', { name: 'Download my next step', exact: true });
  await action.fill('   ');
  await expect(button).toBeDisabled();
  await action.fill('Add beans & vegetables to my lunch — keep it simple.');
  await page.getByLabel('When will I try it?', { exact: false }).fill('When I prepare lunch on Tuesday.');
  await page.getByLabel('What could make it easier?', { exact: false }).fill('Keep a tin of beans in the cupboard.');
  const downloading = page.waitForEvent('download');
  await button.click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('healthcrest-next-step.txt');
  const stream = await download.createReadStream();
  if (!stream) throw new Error('Download stream unavailable');
  const parts: Buffer[] = [];
  for await (const part of stream) parts.push(Buffer.from(part));
  const text = Buffer.concat(parts).toString('utf-8');
  expect(text).toContain('Pillar: Food');
  expect(text).toContain('Add beans & vegetables to my lunch — keep it simple.');
  expect(text).toContain('When I prepare lunch on Tuesday.');
  expect(text).toContain('Keep a tin of beans in the cupboard.');
  expect(text).toContain('https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/the-eatwell-guide/');
  expect(text).toContain('not a prescription generated from Habit Explorer settings');
  await expect(page.getByRole('status')).toContainText('Plan download started.');
  await action.fill('Try a smaller version.');
  await expect(page.getByRole('status')).toBeEmpty();
});

for (const width of [320, 390, 768, 1440]) {
  test('plan is usable with keyboard at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/next-step?pillar=stress');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content', exact: true })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();
    const action = page.getByLabel('One manageable action', { exact: true });
    await action.focus();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('When will I try it?', { exact: false })).toBeFocused();
    await expect(page.getByRole('heading', { name: 'My stress & support next step', exact: true })).toBeVisible();
    const button = page.getByRole('button', { name: 'Download my next step', exact: true });
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    for (const field of await page.locator('input, textarea').all()) {
      const box = await field.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    }
  });
}

test('engine guide links to its pillar plan and plan links back to that engine view', async ({ page }) => {
  await page.goto('/engine?pillar=sleep');
  await page.getByRole('button', {name:'Skip introduction',exact:true}).click();
  await page.getByRole('button', {name:'4 Apply',exact:true}).click();
  await page.getByRole('link', {name:'Make a manageable next step',exact:true}).click();
  await expect(page).toHaveURL(/\/next-step\?pillar=sleep$/);
  await page.getByRole('link', { name: 'Explore sleep in the Habit Explorer', exact: true }).click();
  await expect(page).toHaveURL(/\/engine\?pillar=sleep$/);
  await page.getByRole('button', {name:'Skip introduction',exact:true}).click();
  await expect(page.getByRole('navigation', { name: 'Choose a habit' })
    .getByRole('button', { name: /^Sleep/ })).toHaveAttribute('aria-pressed', 'true');
});

test('unknown plan pillar is safe and server guidance remains available without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/next-step?pillar=__proto__');
  await expect(page.getByRole('heading', { name: 'My movement next step', exact: true })).toBeVisible();
  await expect(page.getByText(/Enable JavaScript to switch pillars and download a plan/)).toBeVisible();
  await expect(page.getByRole('link', { name: /NHS: adult physical activity guidance/ })).toHaveAttribute('href', /www.nhs.uk\/live-well\/exercise/);
  await context.close();
});


test('zero localStorage or sessionStorage writes occur across editing, restoring legacy, importing and exporting', async ({ page }) => {
  const legacyDrafts = Object.fromEntries(['Fitness', 'Nutrition', 'Sleep', 'Stress'].map(pillar => [
    pillar, { action: 'Legacy ' + pillar + ' action.', cue: 'After brushing my teeth.', support: '', reflection: 'Legacy reflection.', week: null },
  ]));
  const legacyRaw = JSON.stringify({ version: 3, selected: 'Sleep', drafts: legacyDrafts });
  await page.addInitScript(raw => {
    localStorage.setItem('healthcrest.habit-draft.v1', raw);
    const writes: Array<{ storage: string; key: string }> = [];
    (window as Window & { storageWrites?: Array<{ storage: string; key: string }> }).storageWrites = writes;
    const origSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      writes.push({ storage: this === sessionStorage ? 'session' : 'local', key });
      return origSet.call(this, key, value);
    };
  }, legacyRaw);
  await page.goto('/next-step?pillar=nutrition');
  const action = page.getByLabel('One manageable action', { exact: true });
  // Loading the page never silently overwrites its initial pillar with legacy stored data.
  await expect(action).toHaveValue(/Add vegetables/);
  await expect(page.getByRole('button', { name: 'Save on this device', exact: true })).toHaveCount(0);

  // Restore legacy copy (read-only).
  await page.getByRole('button', { name: 'Restore legacy browser copy', exact: true }).click();
  await expect(action).toHaveValue('Legacy Sleep action.');
  await expect(page.getByLabel('When will I try it?', { exact: false })).toHaveValue('After brushing my teeth.');
  await expect(page.getByRole('group', { name: 'Choose a habit pillar' }).getByRole('button', { name: /^Sleep/ })).toHaveAttribute('aria-pressed', 'true');

  // Edit in page memory, then cancel and confirm restore on unsaved edits.
  await action.fill('An unsaved page edit.');
  await page.getByRole('button', { name: 'Restore legacy browser copy', exact: true }).click();
  await page.getByRole('button', { name: 'Replace edits and restore', exact: true }).click();
  await expect(action).toHaveValue('Legacy Sleep action.');

  // Export JSON backup and re-import it.
  await action.fill('Updated page-memory sleep action.');
  const waitingBackup = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all-pillar backup', exact: true }).click();
  const backupFile = await waitingBackup;
  expect(backupFile.suggestedFilename()).toBe('healthcrest-plan-backup.json');
  const stream = await backupFile.createReadStream();
  if (!stream) throw new Error('Backup stream unavailable');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const backupJson = Buffer.concat(chunks).toString('utf8');
  expect(JSON.parse(backupJson).drafts.Sleep.action).toBe('Updated page-memory sleep action.');

  await page.getByLabel('Choose a Healthcrest backup', { exact: true }).setInputFiles({
    name: 'roundtrip.json', mimeType: 'application/json', buffer: Buffer.from(backupJson),
  });
  await page.getByRole('button', { name: 'Replace page drafts with backup', exact: true }).click();
  await expect(action).toHaveValue('Updated page-memory sleep action.');

  // Export plain-text next step.
  const waitingTxt = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download my next step', exact: true }).click();
  expect((await waitingTxt).suggestedFilename()).toBe('healthcrest-next-step.txt');

  // Legacy browser copy remained completely untouched and ZERO storage writes occurred.
  expect(await page.evaluate(() => localStorage.getItem('healthcrest.habit-draft.v1'))).toBe(legacyRaw);
  expect(await page.evaluate(() => (window as Window & { storageWrites?: Array<{ storage: string; key: string }> }).storageWrites)).toEqual([]);
});

test('editing stays in page memory only and never persists across reload', async ({ page }) => {
  await page.goto('/next-step');
  const action = page.getByLabel('One manageable action', { exact: true });
  await action.fill('This draft stays in page memory only.');
  await page.reload();
  await expect(action).not.toHaveValue('This draft stays in page memory only.');
  await page.getByRole('button', { name: 'Restore legacy browser copy', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('No compatible legacy saved copy was found');
  expect(await page.evaluate(() => localStorage.getItem('healthcrest.habit-draft.v1'))).toBeNull();
});

test('removing legacy browser copy requires two-step confirmation and keeps current edits and unrelated storage', async ({ page }) => {
  const legacyDrafts = Object.fromEntries(['Fitness', 'Nutrition', 'Sleep', 'Stress'].map(pillar => [
    pillar, { action: 'Legacy ' + pillar + ' action.', cue: '', support: '', reflection: '', week: null },
  ]));
  await page.goto('/next-step');
  await page.evaluate(raw => {
    localStorage.setItem('unrelated-preference', 'keep');
    localStorage.setItem('healthcrest.habit-draft.v1', raw);
  }, JSON.stringify({ version: 3, selected: 'Fitness', drafts: legacyDrafts }));
  const action = page.getByLabel('One manageable action', { exact: true });
  await action.fill('My current habit.');
  await page.getByRole('button', { name: 'Remove legacy browser copy', exact: true }).click();
  await page.getByRole('button', { name: 'Remove legacy copy', exact: true }).click();
  await expect(action).toHaveValue('My current habit.');
  expect(await page.evaluate(() => localStorage.getItem('unrelated-preference'))).toBe('keep');
  expect(await page.evaluate(() => localStorage.getItem('healthcrest.habit-draft.v1'))).toBeNull();
  await page.getByRole('button', { name: 'Restore legacy browser copy', exact: true }).click();
  await page.getByRole('button', { name: 'Replace edits and restore', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('No compatible legacy saved copy was found');
  await expect(action).toHaveValue('My current habit.');
});

test('damaged legacy saved data never replaces current edits', async ({ page }) => {
  await page.goto('/next-step?pillar=sleep');
  const action = page.getByLabel('One manageable action', { exact: true });
  await action.fill('Keep this current draft.');
  for (const raw of ['{broken', JSON.stringify({ version: 999, selected: 'Sleep', drafts: {} })]) {
    await page.evaluate(value => localStorage.setItem('healthcrest.habit-draft.v1', value), raw);
    await page.getByRole('button', { name: 'Restore legacy browser copy', exact: true }).click();
    await page.getByRole('button', { name: 'Replace edits and restore', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('No compatible legacy saved copy was found');
    await expect(action).toHaveValue('Keep this current draft.');
  }
});

test('blocked browser storage leaves editing, JSON backup and text download available', async ({ page }) => {
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem']) {
      Object.defineProperty(Storage.prototype, method, {
        configurable: true,
        value: () => { throw new DOMException('Storage blocked', 'SecurityError'); },
      });
    }
  });
  await page.goto('/next-step?pillar=sleep');
  const action = page.getByLabel('One manageable action', { exact: true });
  await action.fill('Read quietly before bed.');
  await page.getByRole('button', { name: 'Restore legacy browser copy', exact: true }).click();
  await page.getByRole('button', { name: 'Replace edits and restore', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Legacy browser copies are unavailable');
  await page.getByRole('button', { name: 'Remove legacy browser copy', exact: true }).click();
  await page.getByRole('button', { name: 'Remove legacy copy', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('could not be removed');
  await expect(action).toHaveValue('Read quietly before bed.');
  const waitingBackup = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all-pillar backup', exact: true }).click();
  expect((await waitingBackup).suggestedFilename()).toBe('healthcrest-plan-backup.json');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download my next step', exact: true }).click();
  expect((await downloading).suggestedFilename()).toBe('healthcrest-next-step.txt');
});

test('plain-text download failure handles errors cleanly without losing page edits (SEC-11)', async ({ page }) => {
  await page.goto('/next-step?pillar=sleep');
  const action = page.getByLabel('One manageable action', { exact: true });
  await action.fill('Keep my sleep draft when download fails.');
  await page.evaluate(() => {
    URL.createObjectURL = () => { throw new Error('Blob download blocked'); };
  });
  await page.getByRole('button', { name: 'Download my next step', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Plan download is unavailable');
  await expect(action).toHaveValue('Keep my sleep draft when download fails.');
});

test('reflection notes follow each pillar and appear in the downloaded plan', async ({ page }) => {
  await page.goto('/next-step?pillar=sleep');
  const reflection = page.getByLabel('What did I learn?', { exact: false });
  await expect(reflection).toHaveValue('');
  await reflection.fill('Reading helped — I will try a quieter room.');
  await page.getByRole('group', { name: 'Choose a habit pillar' }).getByRole('button', { name: 'Food', exact: true }).click();
  await expect(reflection).toHaveValue('');
  await reflection.fill('Keeping beans ready made lunch easier.');
  await page.getByRole('group', { name: 'Choose a habit pillar' }).getByRole('button', { name: 'Sleep', exact: true }).click();
  await expect(reflection).toHaveValue('Reading helped — I will try a quieter room.');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download my next step', exact: true }).click();
  const stream = await (await downloading).createReadStream();
  if (!stream) throw new Error('Download stream unavailable');
  const parts: Buffer[] = [];
  for await (const part of stream) parts.push(Buffer.from(part));
  const text = Buffer.concat(parts).toString('utf-8');
  expect(text).toContain('My reflection: Reading helped — I will try a quieter room.');
  expect(text).not.toContain('Keeping beans ready');
});

test('legacy version 1 plans restore read-only and export in version 3 JSON without rewriting storage', async ({ page }) => {
  await page.goto('/next-step');
  const legacyRaw = await page.evaluate(() => {
    const drafts = Object.fromEntries(['Fitness', 'Nutrition', 'Sleep', 'Stress'].map(pillar =>
      [pillar, { action: 'My earlier ' + pillar + ' action.', cue: 'After lunch.', support: 'Keep it manageable.' }]));
    const raw = JSON.stringify({ version: 1, selected: 'Sleep', drafts });
    localStorage.setItem('healthcrest.habit-draft.v1', raw);
    return raw;
  });
  await page.getByRole('button', { name: 'Restore legacy browser copy', exact: true }).click();
  await expect(page.getByLabel('One manageable action', { exact: true })).toHaveValue('My earlier Sleep action.');
  await expect(page.getByLabel('When will I try it?', { exact: false })).toHaveValue('After lunch.');
  await expect(page.getByLabel('What did I learn?', { exact: false })).toHaveValue('');
  expect(await page.evaluate(() => localStorage.getItem('healthcrest.habit-draft.v1'))).toBe(legacyRaw);

  await page.getByLabel('What did I learn?', { exact: false }).fill('A useful first attempt.');
  const waitingBackup = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all-pillar backup', exact: true }).click();
  const stream = await (await waitingBackup).createReadStream();
  if (!stream) throw new Error('Backup stream unavailable');
  const parts: Buffer[] = [];
  for await (const part of stream) parts.push(Buffer.from(part));
  const exported = JSON.parse(Buffer.concat(parts).toString('utf8'));
  expect(exported.version).toBe(3);
  expect(exported.drafts.Sleep.reflection).toBe('A useful first attempt.');
  // Legacy storage was never overwritten or deleted.
  expect(await page.evaluate(() => localStorage.getItem('healthcrest.habit-draft.v1'))).toBe(legacyRaw);
});

test('dirty-edit navigation guard protects unexported edits on internal links and clears after JSON export', async ({ page }) => {
  await page.goto('/next-step?pillar=sleep');
  const action = page.getByLabel('One manageable action', { exact: true });
  await action.fill('Unexported sleep edit to protect.');

  // Clicking an internal header link opens the accessible leave confirmation and cancels navigation.
  const learnLink = page.getByRole('navigation', { name: 'Main navigation', exact: true }).getByRole('link', { name: 'Learn', exact: true });
  await learnLink.click();
  const dialog = page.getByRole('dialog', { name: 'Leave without exporting your plan?', exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Stay on planner', exact: true })).toBeFocused();
  await expect(page).toHaveURL(/\/next-step\?pillar=sleep$/);

  // Staying preserves exact edits and returns focus to the clicked link.
  await dialog.getByRole('button', { name: 'Stay on planner', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(learnLink).toBeFocused();
  await expect(action).toHaveValue('Unexported sleep edit to protect.');

  // Internal link inside HabitPlanner aside is also guarded; Escape cancels safely.
  const explorerLink = page.getByRole('link', { name: 'Explore sleep in the Habit Explorer', exact: true });
  await explorerLink.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(explorerLink).toBeFocused();
  await expect(action).toHaveValue('Unexported sleep edit to protect.');

  // Confirming "Leave without exporting" navigates to the target page.
  await learnLink.click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Leave without exporting', exact: true }).click();
  await expect(page).toHaveURL(/\/learn$/);

  // Exporting a JSON backup clears dirty state so navigation proceeds without a prompt.
  await page.goto('/next-step?pillar=sleep');
  await action.fill('Exported sleep edit.');
  const waitingBackup = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all-pillar backup', exact: true }).click();
  await waitingBackup;
  await page.getByRole('navigation', { name: 'Main navigation', exact: true }).getByRole('link', { name: 'Learn', exact: true }).click();
  await expect(page).toHaveURL(/\/learn$/);
});

test('dirty planner edits attach a beforeunload warning and display mobile lifecycle note', async ({ page }) => {
  await page.goto('/next-step?pillar=sleep');
  await expect(page.locator('#return-to-plan')).toContainText('mobile tab suspension');
  // Clean page does not cancel beforeunload.
  expect(await page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))).toBe(false);
  const action = page.getByLabel('One manageable action', { exact: true });
  await action.click();
  await action.fill('Trigger beforeunload protection.');
  // Dirty page cancels beforeunload and triggers the browser confirmation dialog on reload.
  expect(await page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))).toBe(true);
  const dialogSeen = new Promise<string>(resolve => {
    page.once('dialog', async dialog => {
      const type = dialog.type();
      await dialog.accept();
      resolve(type);
    });
  });
  await page.reload();
  expect(await dialogSeen).toBe('beforeunload');
});
