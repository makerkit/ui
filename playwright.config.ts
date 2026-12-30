import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests',
  workers: 1,
  outputDir: 'test-results/local',
  timeout: 65000,
  expect: {
    timeout: 10000,
    toHaveScreenshot: { animations: 'disabled', maxDiffPixelRatio: 0.003 },
  },
  snapshotPathTemplate:
    '{testDir}/visual/' + (process.env.KIT ?? 'next-supabase') + '/{arg}{ext}',
  use: {
    baseURL: process.env.BOARD_URL ?? 'http://localhost:3100',
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
});
