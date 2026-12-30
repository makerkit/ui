import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';

import { selected } from './component.mjs';
import { mount } from './host.mjs';
import { installPair } from './install.mjs';
import { root, json, write, run, predecessorManifest } from './shared.mjs';

const file = 'r/next-supabase/v4/data-table.json';
const stage = root + '/artifacts/table-a';
const predecessor = json('artifacts/' + file);

for (const entry of predecessor.files) {
  if (entry.target.endsWith('/selection.ts')) {
    const rule = 'if (all === (state.mode === "ids"))';
    assert.ok(entry.content.includes(rule));
    entry.content = entry.content.replace(rule, 'if (all)');
  }

  if (entry.target.endsWith('/package.json'))
    entry.content = predecessorManifest(entry.content);
}

write(stage + '/' + file, predecessor);
write(stage + '/catalog.json', json('artifacts/catalog.json'));

const hash = createHash('sha256')
  .update(fs.readFileSync(stage + '/' + file))
  .digest('hex');

write(stage + '/hashes.json', { [file]: hash });

const { cwd, env } = installPair(
  'next-supabase',
  'table-upgrade-' + Date.now(),
  'kanban',
  stage,
);

mount(
  cwd,
  'next-supabase',
  selected(undefined, 'next-supabase').filter(
    (c) => c.id === 'kanban' || c.id === 'data-table',
  ),
);

run(
  cwd,
  'node',
  ['--import', root + '/tools/stage.mjs', root + '/tools/table-decisions.mjs'],
  {
    ...env,
    RELEASE_B: root + '/artifacts',
  },
);

run(cwd + '/apps/web', 'pnpm', ['typecheck']);

write('artifacts/table-upgrade.json', {
  cwd,
  releaseA: hash,
  releaseB: json('artifacts/hashes.json')[file],
});
