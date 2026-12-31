import { defineConfig, devices } from '@playwright/test';

const desktopChrome = {
  ...devices['Desktop Chrome'],
  viewport: { width: 1280, height: 720 },
  permissions: ['clipboard-read', 'clipboard-write'],
};
const REVIEW_SPECS = '**/e2e/review/**';
const reviewCaptures =
  process.env['REVIEW_DIR'] === undefined
    ? []
    : [{ name: 'review', testMatch: `${REVIEW_SPECS}/*.spec.ts`, use: desktopChrome }];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? 'http://localhost:4200',
    trace: 'retain-on-failure',
    reducedMotion: 'reduce',
  },
  projects: [{ name: 'chromium', testIgnore: REVIEW_SPECS, use: desktopChrome }, ...reviewCaptures],
});
