import { defineConfig } from '@playwright/test';

// Playwright's bundled browsers are not downloaded on the dev machine; use installed Chrome.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3200',
    channel: process.env.CI ? undefined : 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build && npx next start -p 3200',
    url: 'http://localhost:3200/admin/login',
    reuseExistingServer: !process.env.CI,
    timeout: 300000,
  },
});
