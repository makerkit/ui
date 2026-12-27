import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 45000,
  expect: { timeout: 10000 },
  use: {
    actionTimeout: 9000,
    baseURL: process.env.SITE_URL ?? 'http://127.0.0.1:4321',
    reducedMotion: 'reduce',
    permissions: ['clipboard-read', 'clipboard-write'],
  },
});
