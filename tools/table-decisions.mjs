import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolve } from 'node:path';

import {
  addPlugin,
  checkPluginUpdate,
  applyPluginUpdate,
} from '../hosts/cli/dist/pilot.mjs';
import { write, json } from './shared.mjs';

const request = {
  projectPath: process.cwd(),
  pluginId: 'data-table',
  githubUsername: 'local-pilot',
};

const check = async () => {
  const result = await checkPluginUpdate(request);
  assert.equal(result.success, true);
  return result.files;
};

const read = (file) => fs.readFileSync(file, 'utf8');
const model = 'packages/data-table/src/selection.ts';
const local = 'packages/data-table/src/cells.tsx';
const manifest = 'packages/data-table/package.json';
const removed = 'packages/data-table/README.md';
const app = 'apps/web/components/data-table-preview/minimal.tsx';
const cache = 'node_modules/.cache/makerkit/bases/data-table';

const board = () =>
  json(process.env.RELEASE_B + '/r/next-supabase/v4/kanban.json').files.map(
    ({ target }) => [
      read(target),
      read('node_modules/.cache/makerkit/bases/kanban/' + target),
    ],
  );

const before = board();

assert.match(
  (await addPlugin({ ...request, skipGitCheck: true })).reason,
  /already installed/,
);

assert.ok((await check()).every((f) => f.status === 'unchanged'));
const old = read(model);
const policy = '// Customer selection policy\n';

const customized = read(app)
  .replace(
    'header: "Customer"',
    'size: 305, header: "Account", cell: c => <strong>{c.row.original.name}</strong>',
  )
  .replace('getRowId=', 'preferences={{key:"custom"}} getRowId=');

assert.match(customized, /size: 305/);
write(app, customized);
write(local, read(local).replace('rounded-full', 'rounded-sm'));
const presentation = read(local);
write(model, policy + old);
fs.renameSync(removed, removed + '.bak');

async function pageExclusion(revision) {
  const { selectionReducer } = await import(resolve(model) + '?' + revision);

  return selectionReducer(
    { mode: 'matching', except: new Set() },
    { type: 'togglePage', pageIds: ['42'] },
  ).except.has('42');
}

assert.equal(await pageExclusion('a'), false);

const { createTableViewStore } = await import(
  resolve('packages/data-table/src/view-store.ts')
);

const saved = new Map();

const storage = {
  getItem: (key) => saved.get(key),
  setItem: (k, v) => saved.set(k, v),
};

const store = () =>
  createTableViewStore({ key: 'custom', defaults: null, storage });

store().set({
  density: 'compact',
  columnOrder: ['name'],
  columnSizing: { name: 244 },
  columnVisibility: {},
  columnPinning: { left: ['name'] },
});

process.env.STAGE = process.env.RELEASE_B;
const files = await check();
const status = (list, path) => list.find((f) => f.path === path)?.status;
assert.equal(status(files, model), 'conflict');
assert.equal(status(files, manifest), 'updated');
assert.equal(status(files, local), 'unchanged');
assert.equal(status(files, removed), 'deleted_locally');
fs.renameSync(cache, cache + '.bak');

try {
  const missing = await check();
  assert.equal(status(missing, model), 'no_base');
  assert.equal(status(missing, removed), 'added');
} finally {
  fs.renameSync(cache + '.bak', cache);
}

const conflict = files.find((f) => f.path === model);
assert.equal(conflict.base, old);
assert.equal(conflict.local, policy + old);
assert.equal(read(manifest), read(cache + '/' + manifest));
// Only resolve this exact known predecessor. Leave unrelated decisions out.
const result = await applyPluginUpdate({
  ...request,
  files: [
    { path: model, action: 'write', content: policy + conflict.remote },
    {
      path: manifest,
      action: 'write',
      content: files.find((f) => f.path === manifest).remote,
    },
  ],
});

assert.equal(result.success, true);
assert.deepEqual(result.written.sort(), [manifest, model].sort());
assert.equal(await pageExclusion('b'), true);
assert.equal(read(local), presentation);
assert.equal(read(app), customized);
assert.equal(fs.existsSync(removed), false);
assert.deepEqual(board(), before);
assert.equal(store().getSnapshot().columnSizing.name, 244);
assert.equal(status(await check(), model), 'unchanged');

console.log(
  'Table upgrade verified, including page exclusions and unchanged Kanban bases',
);
