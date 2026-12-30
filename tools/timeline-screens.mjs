import fs from 'node:fs';

import { chromium } from '@playwright/test';

import { write } from './shared.mjs';
const browser = await chromium.launch();
const origin = process.env.BOARD_URL ?? 'http://localhost:3100';
const kit = process.env.KIT ?? 'next-supabase';

const dir =
  kit === 'next-supabase' ? 'docs/timeline' : 'artifacts/timeline-' + kit;

fs.mkdirSync(dir, { recursive: true });

try {
  const page = await browser.newPage({
    viewport: { width: 980, height: 1040 },
    reducedMotion: 'reduce',
  });

  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  for (const [view, text] of [
    ['deal', 'Fjord Labs renewal'],
    ['issue', 'MK-142'],
    ['support', 'Ticket 318'],
    ['dashboard', 'Team activity'],
    ['legacy', 'Internal Tools'],
    ['lab', 'Delivery playground'],
  ]) {
    await page.goto(origin + '/timeline?view=' + view);

    await page.addStyleTag({
      content: 'nextjs-portal { display: none !important }',
    });

    await page
      .getByRole('heading', { name: new RegExp(text) })
      .first()
      .waitFor();

    if (view !== 'dashboard')
      await page.locator('[contenteditable=true]').first().waitFor();

    if (view === 'deal')
      await page.getByRole('button', { name: /View property changes/ }).click();

    if (view === 'issue') {
      await page.setViewportSize({ width: 390, height: 900 });
      await page.evaluate(() => document.documentElement.classList.add('dark'));
      await page.getByRole('button', { name: '320px' }).click();
    }

    if (view === 'lab') await page.getByText('Delivery simulation').click();
    await page.evaluate(() => document.fonts.ready);

    await page
      .locator('main')
      .last()
      .screenshot({ path: dir + '/' + view + '.png', animations: 'disabled' });

    if (view === 'issue')
      await page.setViewportSize({ width: 980, height: 1040 });
  }

  const start = Date.now();
  await page.getByRole('button', { name: '500 events' }).click();
  await page.locator('[data-activity]').nth(499).waitFor({ state: 'attached' });
  const mounted = Date.now() - start;
  const insert = Date.now();
  await page.getByRole('button', { name: 'Insert live' }).click();
  await page.getByText(/added live update 1/).waitFor();
  const metrics = { kit, mounted, insert: Date.now() - insert, errors };
  console.log(metrics);
  write('artifacts/timeline-performance-' + kit + '.json', metrics);
  if (errors.length) throw Error(errors.join('\n'));
} finally {
  await browser.close();
}
