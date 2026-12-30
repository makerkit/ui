import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

import { formStudioEnabled } from '../../tools/component.mjs';

// Exercise the traced function with the same entry point Vercel invokes.
const output = new URL('../.vercel/output/', import.meta.url);
const fn = new URL('functions/_render.func/', output);
const config = JSON.parse(readFileSync(new URL('.vc-config.json', fn), 'utf8'));
const { default: app } = await import(new URL(config.handler, fn).href);
const origin = 'https://ui.makerkit.dev';

function api(path, body) {
  return app.fetch(
    new Request(origin + '/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
}

const variants = await api('variants');
assert.equal(variants.status, 200);
assert.equal(variants.headers.get('access-control-allow-origin'), '*');
const ids = (await variants.json()).map(({ id }) => id);
assert(ids.includes('forms'));
assert.equal(ids.includes('form-studio'), formStudioEnabled);
assert(existsSync(new URL('static/shadcn-license.txt', output)));

for (const id of ['forms', 'form-studio']) {
  for (const file of ['docs/' + id + '/index.html', 'r/' + id + '.json']) {
    assert.equal(
      existsSync(new URL('static/' + file, output)),
      ids.includes(id),
      file,
    );
  }
}

const filters = new URLSearchParams({
  page: '0',
  size: '1',
  query: JSON.stringify({
    version: 1,
    search: '',
    scope: '',
    where: { match: 'all', rules: [] },
    sort: [],
  }),
});

const customers = await api('filter-demo?' + filters);
assert.equal(customers.status, 200);
assert.equal((await customers.json()).rows.length, 1);
const assignment = await api('assignment-demo?case=' + crypto.randomUUID());
assert.equal(assignment.status, 200);
const booking = await api('calendar-demo', { op: 'init' });
assert.equal(booking.status, 200);
const { token } = await booking.json();
const settings = await api('calendar-demo', { op: 'read-settings', token });
assert.equal(settings.status, 200);
assert.equal(settings.headers.get('cache-control'), 'no-store');
console.log('Vercel catalog, registry and demo APIs passed.');
