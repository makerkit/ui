import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

import { chromium } from '@playwright/test';

import { selected } from './component.mjs';
import { mount, serve } from './host.mjs';
import { install } from './install.mjs';
import { json, run, write } from './shared.mjs';
const host = 'next-supabase';

const { cwd } = install(
  host,
  'table-only-' + Date.now(),
  undefined,
  'data-table',
);

assert.ok(!fs.existsSync(cwd + '/packages/kanban'));
mount(cwd, host, selected('data-table', host));
run(cwd + '/apps/web', 'pnpm', ['typecheck']);
const port = 4589;
const browser = await chromium.launch();
const stop = serve(cwd, host, port);

try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const url = 'http://localhost:' + port + '/data-table';

  for (let n = 0; n < 80; n++) {
    try {
      const response = await page.goto(url);
      assert.equal(response?.status(), 200);
      break;
    } catch (error) {
      if (!String(error).includes('ERR_CONNECTION_REFUSED') || n === 79)
        throw error;

      await delay(500);
    }
  }

  await page.getByRole('cell', { name: 'Fjord Labs' }).waitFor();

  assert.equal(
    await page
      .locator('table')
      .evaluate((t) => getComputedStyle(t).tableLayout),
    'fixed',
  );

  assert.deepEqual(errors, []);

  write('artifacts/table-independent.json', {
    cwd,
    revision: json('tools/pins.json')[host][1],
    hash: json('artifacts/hashes.json')['r/next-supabase/v4/data-table.json'],
  });
} finally {
  stop();
  await browser.close();
}
