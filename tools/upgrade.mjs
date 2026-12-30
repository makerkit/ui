import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';

import { selected } from './component.mjs';
import { mount } from './host.mjs';
import { install } from './install.mjs';
import { root, run, write, json } from './shared.mjs';

const file = 'r/next-supabase/v4/kanban.json';
const stage = root + '/artifacts/release-a';
const candidate = json('artifacts/' + file);
const guard = ' || change.move.afterId !== pending.afterId';

for (const entry of candidate.files) {
  if (entry.target.endsWith('/model.ts')) {
    assert.ok(entry.content.includes(guard));
    entry.content = entry.content.replace(guard, '');
  }

  if (entry.target.endsWith('/package.json')) {
    const manifest = JSON.parse(entry.content);
    manifest.version = '0.0.9';
    entry.content = JSON.stringify(manifest, null, 2) + '\n';
  }
}

write(stage + '/' + file, candidate);
write(stage + '/catalog.json', json('artifacts/catalog.json'));

const hash = createHash('sha256')
  .update(fs.readFileSync(stage + '/' + file))
  .digest('hex');

write(stage + '/hashes.json', { [file]: hash });
const { cwd, env } = install('next-supabase', 'upgrade-' + Date.now(), stage);
mount(cwd, 'next-supabase', selected('kanban', 'next-supabase'));

run(
  cwd,
  'node',
  ['--import', root + '/tools/stage.mjs', root + '/tools/decisions.mjs'],
  {
    ...env,
    RELEASE_B: root + '/artifacts',
  },
);

run(cwd + '/apps/web', 'pnpm', ['typecheck']);

write('artifacts/upgrade.json', {
  cwd,
  releaseA: hash,
  releaseB: json('artifacts/hashes.json')[file],
});
