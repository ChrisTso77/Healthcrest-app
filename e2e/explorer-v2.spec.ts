import { test, expect } from "@playwright/test";
import { checkEngineDarkStageFocus } from "./focus-appearance";
const publicExperience = process.env.HEALTHCREST_EXPLORER_PUBLIC === "1";
const route = publicExperience ? "/engine" : "/prototype/explorer-v2";
test("onboarding start, skip, return and reopen without durable storage", async ({
  page,
}) => {
  await page.goto(route);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect
    .poll(() =>
      page.getByRole("dialog").evaluate((node) => node.matches(":modal")),
    )
    .toBe(true);
  await page
    .getByRole("button", { name: "Skip introduction", exact: true })
    .click();
  await expect(page).toHaveURL(/#explore$/);
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // Moving to the skip-link fragment must not restart returning-user onboarding.
  await page.getByRole("link", { name: "Skip to lesson", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "3 Experiment", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Introduction", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Introduction", exact: true }),
  ).toBeFocused();
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => /explorer|habit/i.test(k)),
    ),
  ).toEqual([]);
});
test("all habits and five steps, bounded sliders and preserved choices", async ({
  page,
}) => {
  await page.goto(route + "#explore");
  for (const [name, label, key] of [
    ["Movement", "Weekly aerobic activity", "aerobicVolume"],
    ["Food", "Food variety setting", "wholeFoodRatio"],
    ["Sleep", "Sleep duration", "sleepDuration"],
    ["Stress and social support", "Perceived stress", "perceivedStress"],
  ]) {
    await page
      .getByRole("navigation", { name: "Choose a habit" })
      .getByRole("button", { name: new RegExp(name) })
      .click();
    for (const step of [
      "Understand",
      "Explore",
      "Experiment",
      "Apply",
      "Learn more",
    ]) {
      await page
        .getByRole("navigation", { name: "Lesson steps" })
        .getByRole("button", { name: new RegExp(step) })
        .click();
      await expect(
        page.getByRole("heading", { name: step, exact: true }),
      ).toBeVisible();
    }
    await page.getByRole("button", { name: "3 Experiment" }).click();
    const slider = page.locator("#lesson-" + key);
    await slider.focus();
    await page.keyboard.press("End");
    await expect(slider).toHaveAttribute(
      "aria-valuetext",
      new RegExp((await slider.getAttribute("max"))!),
    );
    await page.getByRole("button", { name: "Example A", exact: false }).click();
    await page.getByRole("button", { name: "Settings & scenarios" }).click();
    await expect(
      page.getByRole("dialog").getByLabel(new RegExp(label)),
    ).toHaveValue(await slider.inputValue());
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: "Settings & scenarios" }),
    ).toBeFocused();
  }
  await page.getByRole("button", { name: "4 Apply" }).click();
  await page.getByRole("combobox").selectOption("Talk with someone you trust");
});
test("drawer focus trap, scenarios, resets and closing keeps changes", async ({
  page,
}) => {
  await page.goto(route + "#explore");
  await page.getByRole("button", { name: "Settings & scenarios" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Example B" }).click();
  await dialog
    .getByText("Advanced · other inputs and full scenarios", { exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Reset all example values" })
    .focus();
  await page.keyboard.press("Tab");
  await expect(
    dialog.getByRole("button", { name: "Close settings" }),
  ).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    dialog.getByRole("button", { name: "Reset all example values" }),
  ).toBeFocused();
  await dialog.getByRole("button", { name: /Guideline-level/ }).click();
  await expect(dialog.getByRole("status")).toContainText(
    "All example inputs replaced",
  );
  await dialog
    .getByRole("button", { name: "Reset all example values" })
    .click();
  await expect(dialog.getByRole("status")).toContainText("reset");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "3 Experiment" }).click();
  await expect(page.locator("#lesson-aerobicVolume")).toHaveValue("180");
});
for (const width of [320, 390, 768, 1440])
  test(`reflow and axe at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(route + "#explore");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const violations = await page.evaluate(async () => {
      const axe = (
        window as unknown as {
          axe: {
            run: (
              node: Element,
              options: unknown,
            ) => Promise<{ violations: { id: string }[] }>;
          };
        }
      ).axe;
      return (
        await axe.run(document.querySelector(".ev2")!, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
          },
        })
      ).violations.map((x) => x.id);
    });
    expect(violations).toEqual([]);
    await page.getByRole("button", { name: "Settings & scenarios" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const dialogViolations = await page.evaluate(async () =>
      (
        await (
          window as unknown as {
            axe: {
              run: (node: Element) => Promise<{ violations: { id: string }[] }>;
            };
          }
        ).axe.run(document.querySelector("dialog")!)
      ).violations.map((x) => x.id),
    );
    expect(dialogViolations).toEqual([]);
    await page.keyboard.press("Escape");
    // 1280 CSS pixels at 400% is equivalent to a 320px layout viewport.
    if (width === 1440) {
      await page.setViewportSize({ width: 320, height: 256 });
      await page
        .getByRole("button", { name: "Introduction", exact: true })
        .click();
      await expect(
        page
          .getByRole("dialog")
          .getByRole("button", { name: "Start exploring" }),
      ).toBeVisible();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Start exploring" })
        .click();
    }
  });
test("WebGL unavailable retains accessible comparison and reduced-motion operation", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      if (/webgl/.test(type)) return null;
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await page.goto(route + "#explore");
  expect(await page.locator("canvas").count()).toBe(0);
  await page.getByRole("button", { name: "Explore optional 3D" }).click();
  await expect(
    page.getByText("3D is unavailable.", { exact: false }),
  ).toBeVisible({ timeout: 30000 });
  await expect(
    page.getByRole("img", { name: /Weekly aerobic activity/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "3 Experiment" }).click();
  await page.locator("#lesson-aerobicVolume").focus();
  await page.keyboard.press("End");
  await expect(page.locator("#lesson-aerobicVolume")).toHaveValue("400");
});
test("production and unflagged routes are inaccessible; local route is noindex", async ({
  page,
  request,
}) => {
  test.skip(
    publicExperience,
    "Public-route production contract is checked by the integration suite.",
  );
  for (const port of [3211, 3212])
    expect(
      (await request.get(`http://127.0.0.1:${port}${route}`)).status(),
    ).toBe(404);
  await page.goto(route + "#explore");
  await expect(page.locator("meta[name=robots]")).toHaveAttribute(
    "content",
    /noindex/,
  );
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).not.toContain(route);
});
test("supported optional 3D pauses, honours reduced motion and can be removed", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(route + "#explore");
  await page.getByRole("button", { name: "Explore optional 3D" }).click();
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible({ timeout: 30000 });
  await expect(page.locator("[data-motion-paused=true]")).toHaveAttribute(
    "data-reduced-motion",
    "true",
  );
  await page.getByRole("button", { name: "Play illustration motion" }).click();
  await expect(page.locator("[data-motion-paused=false]")).toHaveAttribute(
    "data-reduced-motion",
    "true",
  );
  await page.getByRole("button", { name: "Hide optional 3D" }).click();
  await expect(canvas).toHaveCount(0);
  await page.setViewportSize({ width: 844, height: 390 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("contextual lesson actions advance the journey and update the new input illustration", async ({
  page,
}) => {
  await page.goto(route + "#explore");
  await page
    .getByRole("button", { name: "Explore the illustration", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Explore", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Try an example", exact: true })
    .click();
  await page.getByRole("button", { name: "Example B", exact: false }).click();
  await expect(
    page.getByRole("img", {
      name: /Weekly aerobic activity: opening 180, current 300/,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Find a practical idea", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Apply", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Go a little deeper", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Learn more", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Lesson steps" })
    .getByRole("button", { name: "1 Understand" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Understand", exact: true }),
  ).toBeVisible();
});

test("approved hosted preview opens the redesigned UI while draft clinical content stays blocked", async ({
  page,
  request,
}) => {
  test.skip(
    publicExperience,
    "Prototype-only hosted gate; public integration has its own production profile.",
  );
  const preview = "http://127.0.0.1:3213";
  const response = await page.goto(preview + route);
  expect(response?.status()).toBe(200);
  await page
    .getByRole("button", { name: "Start exploring", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Small habits. A bigger picture.",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator("meta[name=robots]")).toHaveAttribute(
    "content",
    /noindex/,
  );
  await page.getByRole("button", { name: "3 Experiment" }).click();
  await page.getByRole("button", { name: "Example B", exact: false }).click();
  await expect(page.getByRole("img", { name: /current 300/ })).toBeVisible();
  await page.getByRole("button", { name: "Settings & scenarios" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  expect((await request.get(preview + "/learn/library")).status()).toBe(404);
  expect((await request.get(preview + "/engine")).status()).toBe(200);
});

test("original scanner controls and assets work while V2 settings and focus survive both return paths", async ({
  page,
}) => {
  await page.goto(route + "#explore");
  await page.getByRole("button", { name: "3 Experiment" }).click();
  await page.getByRole("button", { name: "Example B", exact: false }).click();
  await page
    .getByRole("button", { name: "Open Body Scanner", exact: true })
    .click();
  const scan = page.getByRole("region", { name: "Habit body scan" });
  await expect(scan).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Back to Habit Explorer", exact: false }),
  ).toBeFocused();
  for (const [habit, setting, value] of [
    ["Fitness", "Moderate activity per week", "600"],
    ["Nutrition", "Fruit and vegetable portions per day", "8"],
    ["Sleep", "Typical sleep per night", "11"],
    ["Stress", "Time for calming practice each day", "30"],
  ]) {
    await scan.getByLabel("Habit", { exact: true }).selectOption(habit);
    const slider = scan.getByRole("slider", { name: new RegExp(setting) });
    await slider.fill(value);
    await expect(slider).toHaveValue(value);
    await scan
      .getByRole("slider", { name: /Move scanner manually/ })
      .fill("49");
    await expect(
      scan.getByRole("slider", { name: /Move scanner manually/ }),
    ).toHaveAttribute("aria-valuetext", "Abdomen");
  }
  for (const model of ["female", "male"]) {
    await scan.getByLabel("Body illustration").selectOption(model);
    const image = scan.getByAltText(
      new RegExp("Illustrative " + model + " anatomy"),
    );
    await expect(image).toBeVisible();
    await expect
      .poll(() =>
        image.evaluate(
          (node: HTMLImageElement) => node.complete && node.naturalWidth > 0,
        ),
      )
      .toBe(true);
    expect(await image.getAttribute("src")).toContain(
      "body-scan-" + model + ".webp",
    );
  }
  await scan.getByRole("button", { name: "Start scan", exact: true }).click();
  await scan.getByRole("button", { name: "Pause scan", exact: true }).click();
  await scan
    .getByRole("button", { name: "Original view", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Open Body Scanner", exact: true }),
  ).toBeFocused();
  await expect(
    page.getByRole("heading", { name: "Experiment", exact: true }),
  ).toBeVisible();
  await expect(page.locator("#lesson-aerobicVolume")).toHaveValue("300");
  await page
    .getByRole("button", { name: "Open Body Scanner", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Back to Habit Explorer", exact: false })
    .click();
  await expect(page.locator("#lesson-aerobicVolume")).toHaveValue("300");
});

test("restored scanner matches the original scanner content", async ({
  page,
}, testInfo) => {
  const { default: sharp } = await import("sharp");
  const comparisons: {
    width: number;
    model: string;
    maxChannelDifference: number;
    differentPixels: number;
  }[] = [];
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [
    [1440, 2000],
    [390, 2200],
  ]) {
    await page.setViewportSize({ width, height });
    for (const model of ["female", "male"]) {
      await page.goto("/engine?view=scan");
      const original = page.getByRole("region", { name: "Habit body scan" });
      await original.getByLabel("Body illustration").selectOption(model);
      await expect
        .poll(() =>
          original
            .locator("img")
            .evaluate(
              (node: HTMLImageElement, expectedModel: string) =>
                (node.currentSrc || node.src).includes(
                  `body-scan-${expectedModel}`,
                ) &&
                node.complete &&
                node.naturalWidth > 0,
              model,
            ),
        )
        .toBe(true);
      await original.locator("img").evaluate(async (node: HTMLImageElement) => {
        if (typeof node.decode === "function") await node.decode();
      });
      await page.mouse.move(0, 0);
      const before = await original.locator(":scope > div").screenshot({
        animations: "disabled",
        path: testInfo.outputPath(`original-${width}-${model}.png`),
      });
      await page.goto(route + "#explore");
      await page
        .getByRole("button", { name: "Open Body Scanner", exact: true })
        .click();
      const restored = page.getByRole("region", { name: "Habit body scan" });
      await restored.getByLabel("Body illustration").selectOption(model);
      await expect
        .poll(() =>
          restored
            .locator("img")
            .evaluate(
              (node: HTMLImageElement, expectedModel: string) =>
                (node.currentSrc || node.src).includes(
                  `body-scan-${expectedModel}`,
                ) &&
                node.complete &&
                node.naturalWidth > 0,
              model,
            ),
        )
        .toBe(true);
      await restored.locator("img").evaluate(async (node: HTMLImageElement) => {
        if (typeof node.decode === "function") await node.decode();
      });
      await page.mouse.move(0, 0);
      const after = await restored.locator(":scope > div").screenshot({
        animations: "disabled",
        path: testInfo.outputPath(`restored-${width}-${model}.png`),
      });
      const a = await sharp(before)
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const b = await sharp(after)
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      expect(b.info).toEqual(a.info);
      let maxChannelDifference = 0,
        differentPixels = 0;
      for (let i = 0; i < a.data.length; i += 3) {
        const difference = Math.max(
          ...[0, 1, 2].map((channel) =>
            Math.abs(a.data[i + channel] - b.data[i + channel]),
          ),
        );
        maxChannelDifference = Math.max(maxChannelDifference, difference);
        if (difference > 0) differentPixels++;
      }
      // Chromium occasionally composites a handful of native select corners
      // one colour level differently. Permit only that imperceptible noise;
      // any geometry, text, image, colour or layout change still fails.
      expect(maxChannelDifference).toBeLessThanOrEqual(2);
      expect(differentPixels).toBeLessThanOrEqual(64);
      comparisons.push({ width, model, maxChannelDifference, differentPixels });
    }
  }
  const { writeFile } = await import("node:fs/promises");
  await writeFile(
    testInfo.outputPath("visual-comparison.json"),
    JSON.stringify(comparisons, null, 2),
  );
});

test("scanner remains usable at narrow width and cleans up narration when returning", async ({
  page,
}) => {
  await page.addInitScript(() => {
    class Utterance {
      lang = "";
      rate = 1;
      constructor(public text: string) {}
    }
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      value: Utterance,
    });
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        cancel() {
          document.documentElement.dataset.scanCancelled = String(
            Number(document.documentElement.dataset.scanCancelled ?? 0) + 1,
          );
        },
        speak() {},
      },
    });
  });
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto(route + "#explore");
  await page
    .getByRole("button", { name: "Open Body Scanner", exact: true })
    .click();
  const scan = page.getByRole("region", { name: "Habit body scan" });
  await expect(scan).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await scan.getByRole("button", { name: "Voice off", exact: true }).click();
  await scan.getByRole("button", { name: "Start scan", exact: true }).click();
  const cancelled = await page
    .locator("html")
    .getAttribute("data-scan-cancelled");
  await page
    .getByRole("button", { name: "Back to Habit Explorer", exact: false })
    .click();
  await expect(scan).toHaveCount(0);
  await expect
    .poll(async () =>
      Number(await page.locator("html").getAttribute("data-scan-cancelled")),
    )
    .toBeGreaterThan(Number(cancelled));
  await expect(
    page.getByRole("button", { name: "Open Body Scanner", exact: true }),
  ).toBeFocused();
});

for (const width of [390, 1440])
 test(`keyboard lesson navigation retains focus and describes sliders at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(route + "#explore");
  const next = page.getByRole("button", { name: "Next →", exact: true });
  const previous = page.getByRole("button", { name: "← Previous", exact: true });
  for (const name of ["Explore", "Experiment", "Apply", "Learn more"]) {
    await next.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name, exact: true })).toBeFocused();
  }
  await expect(next).toBeDisabled();
  await previous.focus();
  await page.keyboard.press("Enter");
  const deeper = page.getByRole("button", { name: "Go a little deeper", exact: true });
  await deeper.focus();
  await page.keyboard.press("Enter");
  await expect(deeper).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Learn more", exact: true })).toBeFocused();
  for (const name of ["Apply", "Experiment", "Explore", "Understand"]) {
    await previous.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name, exact: true })).toBeFocused();
  }
  await expect(previous).toBeDisabled();
  const experiment = page.getByRole("button", { name: "3 Experiment", exact: true });
  await experiment.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Experiment", exact: true })).toBeFocused();
  const slider = page.getByRole("slider", { name: "Weekly aerobic activity", exact: true });
  await expect(slider).toHaveAccessibleDescription("0–400 minutes/week. Scenario input, not a personal recommendation.");
  await slider.focus();
  const before = Number(await slider.inputValue());
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue(String(before + 10));
  await expect(slider).toHaveAccessibleName("Weekly aerobic activity");
  await page.getByRole("button", { name: "Settings & scenarios", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("slider", { name: "Weekly aerobic activity", exact: true }))
    .toHaveAccessibleDescription("0–400 minutes/week. Scenario input, not a personal recommendation.");
  await page.getByText("Advanced · other inputs and full scenarios", { exact: true }).click();
  await expect(page.getByRole("slider", { name: "Food variety setting", exact: true }))
    .toHaveAccessibleDescription("0–100 %. Illustrative setting, not a validated diet target.");
  await page.getByRole("button", { name: "Close settings", exact: true }).click();
  await expect(page.getByRole("button", { name: "Settings & scenarios", exact: true })).toBeFocused();
});

test("keyboard-only Tab reaches and opens Advanced summary in Settings drawer without duplicate status regions", async ({
  page,
}) => {
  await page.goto(route + "#explore");
  await expect(page.locator(".ev2-copy")).not.toHaveAttribute("aria-live");
  const trigger = page.getByRole("button", {
    name: "Settings & scenarios",
    exact: true,
  });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(page.locator('[role="status"]')).toHaveCount(1);

  const summary = dialog.locator("summary", {
    hasText: "Advanced · other inputs and full scenarios",
  });
  let reachedSummary = false;
  for (let i = 0; i < 12; i += 1) {
    if (
      await summary.evaluate((node) => node === document.activeElement)
    ) {
      reachedSummary = true;
      break;
    }
    await page.keyboard.press("Tab");
  }
  expect(reachedSummary).toBe(true);
  await expect(summary).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(summary.locator("..")).toHaveAttribute("open", "");
  await expect(
    dialog.getByRole("button", { name: "Reset all example values", exact: true }),
  ).toBeVisible();
});

test("dismissing initial onboarding moves focus off document.body and habit selection focuses updated heading", async ({
  page,
}) => {
  for (const buttonName of ["Start exploring", "Skip introduction"]) {
    await page.goto(route);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect
      .poll(() => dialog.evaluate((node) => node.matches(":modal")))
      .toBe(true);
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await dialog.getByRole("button", { name: buttonName, exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator("#ev2-title")).toBeFocused();
    expect(
      await page.evaluate(() => document.activeElement !== document.body),
    ).toBe(true);
  }

  await page
    .getByRole("navigation", { name: "Choose a habit" })
    .getByRole("button", { name: /^Sleep/ })
    .click();
  await expect(page.locator("#ev2-title")).toHaveText("Sleep");
  await expect(page.locator("#ev2-title")).toBeFocused();
});

test("dark-stage focus appearance meets high contrast on optional 3D control", async ({
  page,
}) => {
  await checkEngineDarkStageFocus(page, route);
});

test("reduced-motion optional 3D control stays honest and explains why motion stays paused", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(route + "#explore");
  await page.getByRole("button", { name: "Explore optional 3D", exact: true }).click();
  await expect(page.locator("canvas")).toBeVisible({ timeout: 30000 });
  const playButton = page.getByRole("button", {
    name: "Play illustration motion",
    exact: true,
  });
  await expect(playButton).toHaveAttribute("aria-pressed", "false");
  await playButton.click();
  const pausedByDevice = page.getByRole("button", {
    name: "Motion paused by reduced-motion setting",
    exact: true,
  });
  await expect(pausedByDevice).toBeVisible();
  await expect(pausedByDevice).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByRole("button", { name: "Pause illustration motion", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("[data-motion-paused=false]")).toHaveAttribute(
    "data-reduced-motion",
    "true",
  );
});

test("Stress view immediately exposes urgent mental health support on Step 1 and hides it on other pillars", async ({
  page,
}) => {
  async function expectUrgentSupportVisible() {
    const urgent = page.getByRole("complementary", {
      name: "Urgent mental health support",
      exact: true,
    });
    await expect(urgent).toBeVisible();
    await expect(
      urgent.getByRole("heading", {
        level: 3,
        name: "Need support now?",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      urgent.getByRole("link", { name: "use NHS 111 online", exact: true }),
    ).toHaveAttribute("href", "https://111.nhs.uk/");
    await expect(
      urgent.getByRole("link", { name: "111", exact: true }),
    ).toHaveAttribute("href", "tel:111");
    await expect(
      urgent.getByRole("link", { name: "Samaritans", exact: true }),
    ).toHaveAttribute(
      "href",
      "https://www.samaritans.org/how-we-can-help/contact-samaritan/",
    );
    await expect(
      urgent.getByRole("link", { name: "116 123", exact: true }),
    ).toHaveAttribute("href", "tel:116123");
    await expect(
      urgent.getByRole("link", { name: "999", exact: true }),
    ).toHaveAttribute("href", "tel:999");
    await expect(
      urgent.getByRole("link", {
        name: "NHS urgent-help guidance",
        exact: true,
      }),
    ).toHaveAttribute(
      "href",
      "https://www.nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/",
    );
  }

  // Direct link to Stress opens immediately on Step 1 with UrgentSupport visible.
  await page.goto("/engine?pillar=stress#explore");
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: "Stress and social support",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 3, name: "Understand", exact: true }),
  ).toBeVisible();
  await expectUrgentSupportVisible();

  // Switching to Movement, Food, or Sleep hides the urgent-support landmark cleanly.
  const habitNav = page.getByRole("navigation", { name: "Choose a habit" });
  const urgentLandmark = page.getByRole("complementary", {
    name: "Urgent mental health support",
    exact: true,
  });
  for (const habitName of ["Movement", "Food", "Sleep"]) {
    await habitNav
      .getByRole("button", { name: new RegExp("^" + habitName) })
      .click();
    await expect(urgentLandmark).toHaveCount(0);
  }

  // Switching back to Stress in Explorer V2 restores UrgentSupport on Step 1.
  await page.goto(route + "#explore");
  await expect(urgentLandmark).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "Choose a habit" })
    .getByRole("button", { name: /^Stress and social support/ })
    .click();
  await expect(
    page.getByRole("heading", { level: 3, name: "Understand", exact: true }),
  ).toBeVisible();
  await expectUrgentSupportVisible();
});

for (const width of [320, 1440]) {
  test(`Stress view with urgent support passes axe WCAG 2.2 AA, reflow, and keyboard Step 1-5 focus at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/engine?pillar=stress#explore");
    const urgent = page.getByRole("complementary", {
      name: "Urgent mental health support",
      exact: true,
    });
    await expect(urgent).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);

    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const violations = await page.evaluate(async () => {
      const axe = (
        window as unknown as {
          axe: {
            run: (
              node: Element,
              options: unknown,
            ) => Promise<{ violations: { id: string }[] }>;
          };
        }
      ).axe;
      return (
        await axe.run(document.querySelector(".ev2")!, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
          },
        })
      ).violations.map((x) => x.id);
    });
    expect(violations).toEqual([]);

    // Keyboard navigation Step 1 -> 5 retains focus flow and keeps urgent support visible.
    const next = page.getByRole("button", { name: "Next →", exact: true });
    for (const name of ["Explore", "Experiment", "Apply", "Learn more"]) {
      await next.focus();
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("heading", { name, exact: true }),
      ).toBeFocused();
      await expect(urgent).toBeVisible();
    }
    await expect(next).toBeDisabled();
  });
}

