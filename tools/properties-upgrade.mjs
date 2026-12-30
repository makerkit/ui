import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';

import { install } from './install.mjs';
import { root, json, write, run, predecessorManifest } from './shared.mjs';
const file = 'r/next-supabase/v4/properties.json';
const stage = root + '/artifacts/properties-a';
const candidate = json('artifacts/' + file);

const money = candidate.files.find((part) =>
  part.target.endsWith('/money-input/model.ts'),
);

assert(money.content.includes('fraction.length > digits'));

money.content = money.content.replace(
  'fraction.length > digits',
  'fraction.length >= digits',
);

const manifest = candidate.files.find((part) =>
  part.target.endsWith('/package.json'),
);

manifest.content = predecessorManifest(manifest.content);
write(stage + '/' + file, candidate);
write(stage + '/catalog.json', json('artifacts/catalog.json'));

const releaseA = createHash('sha256')
  .update(fs.readFileSync(stage + '/' + file))
  .digest('hex');

write(stage + '/hashes.json', { [file]: releaseA });
const folder = 'properties-upgrade-' + Date.now();
const { cwd, env } = install('next-supabase', folder, stage, 'properties');

run(
  cwd,
  'node',
  [
    '--import',
    root + '/tools/stage.mjs',
    root + '/tools/properties-decisions.mjs',
  ],
  { ...env, RELEASE_B: root + '/artifacts' },
);

run(cwd + '/apps/web', 'pnpm', ['typecheck']);

write('artifacts/properties-upgrade.json', {
  folder,
  releaseA,
  releaseB: json('artifacts/hashes.json')[file],
});
