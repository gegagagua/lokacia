import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test';
import { ADMIN_URL, CRM_URL, WEB_URL } from './lib/env';

const CI = !!process.env.CI;
/** The earlier commercial-space portal, CRM and admin are tested only when they are switched on. */
const LEGACY = process.env.LEGACY_PORTAL === 'true';

/** E2E_CHANNEL=chrome uses the installed Chrome instead of the Playwright download. */
const CHROME = { baseURL: WEB_URL, ...(process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL } : {}) };

const legacyProjects: PlaywrightTestConfig['projects'] & object = [
  { name: 'setup', testDir: './setup', testMatch: /.*\.setup\.ts/ },
  {
    name: 'web-chromium',
    dependencies: ['setup'],
    testDir: './tests/legacy',
    testIgnore: [/crm\.spec\.ts/, /admin\.spec\.ts/],
    grepInvert: /@mobile/,
    use: { ...devices['Desktop Chrome'], baseURL: WEB_URL },
  },
  {
    name: 'web-mobile',
    dependencies: ['setup'],
    grep: /@mobile/,
    testDir: './tests/legacy',
    testIgnore: [/crm\.spec\.ts/, /admin\.spec\.ts/],
    use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 }, baseURL: WEB_URL },
  },
  { name: 'crm', testDir: './tests/legacy', dependencies: ['setup'], testMatch: /crm\.spec\.ts/, use: { ...devices['Desktop Chrome'], baseURL: CRM_URL } },
  { name: 'admin', testDir: './tests/legacy', dependencies: ['setup'], testMatch: /admin\.spec\.ts/, use: { ...devices['Desktop Chrome'], baseURL: ADMIN_URL } },
];

/**
 * lokacia.ge end-to-end suite. Servers run externally by default (`pnpm dev`);
 * set E2E_START_SERVERS=1 to let Playwright start the production builds.
 */
export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: WEB_URL,
    locale: 'ka-GE',
    timezoneId: 'Asia/Tbilisi',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    navigationTimeout: 45_000,
  },
  projects: [
    { name: 'booking-desktop', testDir: './tests/booking', grepInvert: /@mobile/, use: { ...devices['Desktop Chrome'], ...CHROME } },
    { name: 'booking-mobile', testDir: './tests/booking', grep: /@mobile/, use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 }, ...CHROME } },
    ...(LEGACY ? legacyProjects : []),
  ],
  webServer: process.env.E2E_START_SERVERS
    ? [
        { command: 'pnpm --filter @lokacia/api start', url: `${process.env.API_URL ?? 'http://localhost:4000'}/v1/health`, reuseExistingServer: true, timeout: 120_000, cwd: '..' },
        { command: 'pnpm --filter @lokacia/web start', url: WEB_URL, reuseExistingServer: true, timeout: 120_000, cwd: '..' },
        ...(LEGACY ? [{ command: 'pnpm --filter @lokacia/crm start', url: CRM_URL, reuseExistingServer: true, timeout: 120_000, cwd: '..' },
        { command: 'pnpm --filter @lokacia/admin start', url: ADMIN_URL, reuseExistingServer: true, timeout: 120_000, cwd: '..' }] : []),
      ]
    : undefined,
});
