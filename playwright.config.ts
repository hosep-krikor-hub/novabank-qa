import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

const bddDir = defineBddConfig({
  features: 'docs/features/**/*.feature',
  steps: 'tests/bdd/steps.ts'
});
const chromium = {
  ...devices['Desktop Chrome'],
  trace: 'retain-on-failure' as const,
  screenshot: 'only-on-failure' as const,
  launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined }
};

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  workers: process.env.CI ? 2 : undefined,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['junit', { outputFile: 'test-results/junit.xml' }]
  ],
  projects: [
    { name: 'api', testMatch: '**/*.api.spec.ts' },
    { name: 'db', testMatch: '**/*.db.spec.ts' },
    { name: 'ui', testMatch: '**/*.ui.spec.ts', use: chromium },
    { name: 'bdd', testDir: bddDir, use: chromium }
  ],
  use: {
    actionTimeout: 5_000,
    navigationTimeout: 10_000
  },
  timeout: 20_000
});
