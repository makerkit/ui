import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

import { chromium } from '@playwright/test';

import { compilePreviewRoute } from './browser.mjs';
import { selected } from './component.mjs';
import { mount, serve, generateStart, database } from './host.mjs';
import { install } from './install.mjs';
import { json, write, run } from './shared.mjs';
const name = process.argv[2] ?? 'next-supabase';
const folder = name + '-filters-only-' + Date.now();
const { cwd } = install(name, folder, undefined, 'filters');

for (const other of ['kanban', 'data-table'])
  assert(!fs.existsSync(cwd + '/packages/' + other));

mount(cwd, name, selected('filters', name));
const web = cwd + '/apps/web';
generateStart(cwd, name);

if (name.startsWith('void'))
  run(web, 'pnpm', [
    'exec',
    'tsc',
    '--noEmit',
    '--lib',
    'ESNext,DOM,DOM.Iterable',
  ]);
else run(web, 'pnpm', ['typecheck']);

const port = Number(process.argv[3] ?? process.env.FILTERS_PORT ?? 4597);

async function exercise(route, verify) {
  const db = await database(cwd, name, port);
  const stop = serve(cwd, name, port);
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const url = 'http://localhost:' + port + route;

    for (let n = 0; n < 180; n++) {
      try {
        if (name.startsWith('next')) await compilePreviewRoute(url);
        const response = await page.goto(url);
        assert.equal(response?.status(), 200);
        break;
      } catch (error) {
        if (
          (!String(error).includes('ERR_CONNECTION_REFUSED') &&
            error.cause?.code !== 'ECONNREFUSED') ||
          n === 179
        )
          throw error;

        await delay(500);
      }
    }

    await verify(page);
    assert.deepEqual(errors, []);
  } finally {
    stop();
    db();
    await browser.close();
  }
}

await exercise('/filters', async (page) => {
  await page.waitForSelector('[data-filters-ready=true]');
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await page.getByRole('button', { name: 'City', exact: true }).click();
  await page.getByRole('button', { name: 'London', exact: true }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByText('2 companies', { exact: true }).waitFor();
  assert.equal(await page.getByText('Fjord Labs').count(), 0);
});

const variant = name === 'void-internal-tools' ? 'internal-tools' : name;

const file =
  'r/' +
  variant +
  '/v' +
  parseInt(json(cwd + '/package.json').version) +
  '/filters.json';

const info = {
  folder,
  name,
  revision: json('tools/pins.json')[name][1],
  hash: json('artifacts/hashes.json')[file],
};

if (name === 'next-supabase') {
  const before = fs.readFileSync(
    cwd + '/packages/filters/src/query.ts',
    'utf8',
  );

  install(name, folder, undefined, 'data-table', cwd);

  assert.equal(
    fs.readFileSync(cwd + '/packages/filters/src/query.ts', 'utf8'),
    before,
  );

  assert(!fs.existsSync(cwd + '/packages/kanban'));
  mount(cwd, name, selected('data-table', name));

  write(
    web + '/components/combined.tsx',
    `"use client";
import {FilterBuilder,useFilters,defineFilters,compileFilters} from "@kit/filters";
import {DataTable} from "@kit/data-table";
const fields=defineFilters<{id:string}>([{id:"id",label:"Code",type:"text"}]);
export function Example(){
const filters=useFilters({fields});
return <DataTable data={[{id:"one"},{id:"two"}].filter(compileFilters(fields,filters.query,{now:new Date("2027-01-01")}))} columns={[{accessorKey:"id"}]} getRowId={r=>r.id} toolbar={<FilterBuilder filters={filters}/>}/>
}`,
  );

  write(
    web + '/app/[locale]/combined/page.tsx',
    "export {Example as default} from '../../../components/combined'\n",
  );

  run(web, 'pnpm', ['typecheck']);

  await exercise('/combined', async (page) => {
    await page.getByRole('cell', { name: 'two', exact: true }).waitFor();

    const click = (name) =>
      page.getByRole('button', { name, exact: true }).click();

    await click('Filter');
    await click('Code');

    await page
      .getByRole('dialog')
      .getByLabel('Value', { exact: true })
      .fill('one');

    await click('Apply');

    await page
      .getByRole('cell', { name: 'two', exact: true })
      .waitFor({ state: 'detached' });

    await page.getByRole('cell', { name: 'one', exact: true }).waitFor();
  });
}

write('artifacts/' + name + '-filters-only.json', info);
console.log('Standalone verified', name);
