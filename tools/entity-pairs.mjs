import assert from 'node:assert/strict';
import fs from 'node:fs';

import { install } from './install.mjs';
import { run, json, write } from './shared.mjs';
const hosts = [];

for (const other of ['kanban', 'data-table', 'filters']) {
  const folder = 'entity-with-' + other + '-' + Date.now();
  const { cwd } = install('next-supabase', folder, undefined, other);
  const file = cwd + '/packages/' + other + '/src/index.ts';
  const edited = fs.readFileSync(file, 'utf8') + '\n// Customer extension\n';
  write(file, edited);
  install('next-supabase', folder, undefined, 'entity-picker', cwd);
  assert.equal(fs.readFileSync(file, 'utf8'), edited);

  write(
    cwd + '/apps/web/components/pair.tsx',
    `"use client"
 import {EntityPicker,entityOption} from "@kit/entity-picker"
 import * as plugin from "@kit/${other}"
 export function Pair(){return <EntityPicker {...entityOption} label={Object.keys(plugin)[0]??"Record"} options={[]} onChange={()=>{}}/>}`,
  );

  run(cwd + '/apps/web', 'pnpm', ['typecheck']);
  hosts.push({ folder, other });
}

write('artifacts/entity-pairs.json', {
  hosts,
  hash: json('artifacts/hashes.json')['r/next-supabase/v4/entity-picker.json'],
});
