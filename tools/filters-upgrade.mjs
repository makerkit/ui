import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';

import { install, installPair } from './install.mjs';
import { root, json, write, run, predecessorManifest } from './shared.mjs';
const file = 'r/next-supabase/v4/filters.json';
const stage = root + '/artifacts/filters-a';
const item = json('artifacts/' + file);

for (const part of item.files) {
  if (part.target.endsWith('/dates.ts')) {
    assert(part.content.includes('span(-6, 0)'));
    part.content = part.content.replace('span(-6, 0)', 'span(-7, 0)');
  }

  if (part.target.endsWith('/package.json'))
    part.content = predecessorManifest(part.content);
}

write(stage + '/' + file, item);
write(stage + '/catalog.json', json('artifacts/catalog.json'));

const hash = createHash('sha256')
  .update(fs.readFileSync(stage + '/' + file))
  .digest('hex');

write(stage + '/hashes.json', { [file]: hash });
const folder = 'filter-upgrade-' + Date.now();
const { cwd } = installPair('next-supabase', folder);
const read = (path) => fs.readFileSync(cwd + '/' + path, 'utf8');
const files = [];

for (const plugin of ['kanban', 'data-table']) {
  const path = 'packages/' + plugin + '/src/index.ts';
  write(cwd + '/' + path, read(path) + '\n// Local ' + plugin + ' extension\n');

  for (const { target } of json(
    'artifacts/r/next-supabase/v4/' + plugin + '.json',
  ).files)
    files.push(
      target,
      'node_modules/.cache/makerkit/bases/' + plugin + '/' + target,
    );
}

const before = files.map(read);
const { env } = install('next-supabase', folder, stage, 'filters', cwd);
assert.deepEqual(files.map(read), before);

run(
  cwd,
  'node',
  [
    '--import',
    root + '/tools/stage.mjs',
    root + '/tools/filters-decisions.mjs',
  ],
  {
    ...env,
    RELEASE_B: root + '/artifacts',
  },
);

run(cwd + '/apps/web', 'pnpm', ['typecheck']);
assert.deepEqual(files.map(read), before);

write('artifacts/filters-upgrade.json', {
  folder,
  releaseA: hash,
  releaseB: json('artifacts/hashes.json')[file],
});

console.log('Filters upgrade verified');
