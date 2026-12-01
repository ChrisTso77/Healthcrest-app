import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: process.env.HEALTHCREST_TEST_MEASUREMENT_OFF === '1'
    ? /telemetry-disabled\.e2e\.spec\.ts/
    : /(?:all-routes-accessibility|body-scan|browser-policy|planner-hydration|health-engine|landing|next-step|habit-week|habit-calendar|week-summary|draft-overview|plan-evidence|next-week|setting-comparison|learn|learning-search|learning-guides|guide-starter|movement-options|international-sources|return-plan|print-plan|print-guide|plan-backup|backup-review|release-readiness|start|telemetry)\.e2e\.spec\.ts/,
  timeout: 30_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI
    ? [['html', { open: 'never' }], ['list']]
    : 'list',

  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  webServer: {
    command: 'npm run start',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },

  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: process.env.HEALTHCREST_CHROMIUM_PATH
          ? { executablePath: process.env.HEALTHCREST_CHROMIUM_PATH }
          : {},
      },
    },
  ],
});
