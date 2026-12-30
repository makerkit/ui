import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolve } from 'node:path';

import {
  addPlugin,
  checkPluginUpdate,
  applyPluginUpdate,
} from '../hosts/cli/dist/pilot.mjs';
import { component } from './component.mjs';
import { write } from './shared.mjs';

const request = {
  projectPath: process.cwd(),
  pluginId: 'kanban',
  githubUsername: 'local-pilot',
};

const add = () => addPlugin({ ...request, skipGitCheck: true });

const check = async () => {
  const result = await checkPluginUpdate(request);
  assert.equal(result.success, true);
  return result;
};

const read = (file) => fs.readFileSync(file, 'utf8');
const dir = 'packages/kanban/';
const model = dir + 'src/model.ts';
const local = dir + 'src/kanban-card.tsx';
const pkg = dir + 'package.json';
const app = 'apps/web/components/kanban-preview/cards.tsx';
const cache = 'node_modules/.cache/makerkit/bases/kanban';

const status = (result, path) =>
  result.files.find((file) => file.path === path)?.status;

assert.equal(
  (await check()).files.every((file) => file.status === 'unchanged'),
  true,
);

assert.match((await add()).reason, /already installed/);
const before = read(model);
fs.renameSync(pkg, pkg + '.bak');
await assert.rejects(add, /partial install/);
const ui = 'packages/ui/package.json';
const original = read(ui);

for (const name of component.uiExports) {
  const broken = JSON.parse(original);
  delete broken.exports['./' + name];
  write(ui, broken);

  try {
    await assert.rejects(add, /Missing required UI export/);
  } finally {
    write(ui, original);
  }
}

assert.equal(read(model), before);
fs.renameSync(pkg + '.bak', pkg);

const gapIsPreserved = async (version) => {
  const { project, plan } = await import(
    resolve(model) + '?version=' + version
  );

  const board = {
    getId: (x) => x,
    onMove: async () => 'accepted',
    columns: [
      { id: 'a', items: ['x'] },
      { id: 'b', items: ['y'] },
    ],
  };

  const move = plan(board, 'x', 'b', 'y', 'request').move;
  board.columns[1].items.unshift('inserted');
  return project(board, move) === board.columns;
};

assert.equal(await gapIsPreserved('A'), false);
write(app, read(app).replace('Call overdue', 'Call procurement today'));
write(local, read(local).replace('shadow-xs', 'shadow-md'));
write(model, '// Customer sorting policy\n' + before);
const removed = dir + 'README.md';
fs.renameSync(removed, removed + '.bak');
process.env.STAGE = process.env.RELEASE_B;
const diff = await check();
assert.equal(status(diff, model), 'conflict');
assert.equal(status(diff, pkg), 'updated');
assert.equal(status(diff, local), 'unchanged');
assert.equal(status(diff, removed), 'deleted_locally');
fs.renameSync(cache, cache + '.bak');
const fresh = await check();
assert.equal(fresh.hasBaseVersions, false);
assert.equal(status(fresh, model), 'no_base');
assert.equal(status(fresh, removed), 'added');
fs.renameSync(cache + '.bak', cache);
// Explicit resolution for this known three-way fixture only. Do not trust arbitrary edits.
const decisions = [];

for (const file of diff.files) {
  if (file.path === model) {
    assert.equal(file.base, before);
    assert.equal(file.local, '// Customer sorting policy\n' + file.base);
    assert.equal(read(model), file.local);

    decisions.push({
      path: model,
      action: 'write',
      content: '// Customer sorting policy\n' + file.remote,
    });
  } else if (file.status === 'updated') {
    assert.equal(read(file.path), read(cache + '/' + file.path));
    decisions.push({ path: file.path, action: 'write', content: file.remote });
  }
}

const applied = await applyPluginUpdate({ ...request, files: decisions });
assert.equal(applied.success, true);
assert.deepEqual(applied.written.sort(), [pkg, model].sort());
assert.equal(fs.existsSync(removed), false);
assert.match(read(model), /Customer sorting policy/);
assert.match(read(app), /Call procurement today/);
assert.match(read(local), /shadow-md/);
assert.equal(await gapIsPreserved('B'), true);
assert.equal(status(await check(), model), 'unchanged');
console.log('Upgrade verified', diff.counts, 'without bases', fresh.counts);
