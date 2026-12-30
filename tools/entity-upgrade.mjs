import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';

import { install, installPair } from './install.mjs';
import { root, json, write, run, predecessorManifest } from './shared.mjs';
const file = 'r/next-supabase/v4/entity-picker.json';
const stage = root + '/artifacts/entity-picker-a';
const item = json('artifacts/' + file);

for (const part of item.files) {
  if (part.target.endsWith('/model.ts')) {
    assert(part.content.includes('.trim().replace(/\\s+/g, " ")'));

    part.content = part.content.replace(
      '.trim().replace(/\\s+/g, " ")',
      '.trim()',
    );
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
const folder = 'entity-upgrade-' + Date.now();
const { cwd } = installPair('next-supabase', folder);
install('next-supabase', folder, undefined, 'filters', cwd);
const read = (path) => fs.readFileSync(cwd + '/' + path, 'utf8');
const files = [];

for (const plugin of ['kanban', 'data-table', 'filters']) {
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
const { env } = install('next-supabase', folder, stage, 'entity-picker', cwd);
assert.deepEqual(files.map(read), before);

run(
  cwd,
  'node',
  ['--import', root + '/tools/stage.mjs', root + '/tools/entity-decisions.mjs'],
  {
    ...env,
    RELEASE_B: root + '/artifacts',
  },
);

run(cwd + '/apps/web', 'pnpm', ['typecheck']);
assert.deepEqual(files.map(read), before);

write('artifacts/entity-upgrade.json', {
  folder,
  releaseA: hash,
  releaseB: json('artifacts/hashes.json')[file],
});

console.log('Entity upgrade verified');
