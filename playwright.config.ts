import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [
    ['list'],
    ['html', { open: 'never' }]
  ],
  projects: [
    {
      name: 'api',
      testMatch: '**/*.api.spec.ts'
    },
    {
      name: 'ui',
      testMatch: '**/*.ui.spec.ts',
      use: {
        browserName: 'chromium',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        video: 'retain-on-failure',
        launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined }
      }
    }
  ],
  use: {
    baseURL: 'http://127.0.0.1',
    actionTimeout: 5_000,
    navigationTimeout: 10_000
  },
  timeout: 15_000
});
