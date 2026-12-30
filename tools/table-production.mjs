import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

// Run after the Next Supabase consumer build. Use the same synthetic environment.
import { chromium } from '@playwright/test';

import { json } from './shared.mjs';
import { measureTable } from './table-performance.mjs';
const folder = process.argv[2] ?? json('artifacts/next-supabase.json').folder;

if (!/^next-supabase-\d+$/.test(folder))
  throw Error('Expected a matrix checkout');

const port = 4594;
const url = 'http://localhost:' + port;

const server = spawn(
  'pnpm',
  ['exec', 'next', 'start', '-H', 'localhost', '-p', String(port)],
  {
    cwd: 'hosts/' + folder + '/apps/web',
    stdio: 'inherit',
    detached: true,
    env: {
      ...process.env,
      NEXT_TELEMETRY_DISABLED: '1',
      NEXT_PUBLIC_SITE_URL: 'https://preview.invalid',
      NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
      NEXT_PUBLIC_SUPABASE_PUBLIC_KEY:
        'sb_publishable_00000000000000000000000000000000000',
      BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
      DATABASE_URL: 'postgresql://localhost:5432/synthetic',
    },
  },
);

try {
  const browser = await chromium.launch();

  try {
    for (let attempt = 0; attempt < 60; attempt++) {
      if (server.exitCode !== null) throw Error('Production server stopped');

      try {
        const response = await fetch(url + '/data-table');
        if (response.ok) break;
      } catch {}

      await delay(500);
    }

    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.goto(url + '/data-table');
    await page.waitForSelector('[data-table-ready=true]');
    await page.evaluate(() => document.fonts.ready);

    for (const theme of ['light', 'dark']) {
      if (theme === 'dark') await page.getByLabel('Toggle dark mode').click();

      for (const [device, width, height] of [
        ['desktop', 1440, 940],
        ['mobile', 390, 844],
      ]) {
        await page.setViewportSize({ width, height });

        for (const example of ['Deals', 'Transactions', 'Customers']) {
          await page
            .getByRole('button', { name: example, exact: true })
            .click();

          await page.waitForSelector(
            width < 680 ? 'table.block' : 'table.table-fixed',
          );

          await page.screenshot({
            path:
              'artifacts/screens/' +
              example +
              '-' +
              device +
              '-' +
              theme +
              '.png',
            animations: 'disabled',
          });
        }
      }
    }

    await page.close();
    await measureTable(browser, url, 'artifacts/table-production.json');
  } finally {
    await browser.close();
  }
} finally {
  if (server.exitCode === null && server.pid !== undefined)
    process.kill(-server.pid, 'SIGTERM');
}
