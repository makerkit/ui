import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolve } from 'node:path';

import {
  applyPluginUpdate,
  checkPluginUpdate,
} from '../hosts/cli/dist/pilot.mjs';
import { write } from './shared.mjs';
const request = {
  projectPath: process.cwd(),
  pluginId: 'properties',
  githubUsername: 'local-pilot',
};

const file = 'packages/properties/src/money-input/model.ts';
const label = 'packages/properties/src/control.tsx';
const manifest = 'packages/properties/package.json';
const removed = 'packages/properties/README.md';
const cache = 'node_modules/.cache/makerkit/bases/properties';
const read = (path) => fs.readFileSync(path, 'utf8');

const check = async () => {
  const result = await checkPluginUpdate(request);
  assert(result.success);
  return new Map(result.files.map((f) => [f.path, f]));
};

const source = read(file);
const local = source + '\nexport const invoiceCurrency = "EUR"\n';
write(file, local);

const other = read(label).replace(
  'data-no-drag=""',
  'data-no-drag="" data-customer="accounts"',
);

assert.notEqual(other, read(label));
write(label, other);
fs.renameSync(removed, removed + '.bak');
const load = (version) => import(resolve(file) + '?' + version);
assert.equal((await load('a')).toMinorUnits('19.99', 'USD'), null);
process.env.STAGE = process.env.RELEASE_B;
const files = await check();
assert.equal(files.get(file).status, 'conflict');
assert.equal(files.get(removed).status, 'deleted_locally');
assert.equal(files.get(label).status, 'unchanged');
assert.equal(files.get(manifest).status, 'updated');
fs.renameSync(cache, cache + '.bak');

try {
  const missing = await check();
  assert.equal(missing.get(file).status, 'no_base');
  assert.equal(missing.get(removed).status, 'added');
} finally {
  fs.renameSync(cache + '.bak', cache);
}

const conflict = files.get(file);
assert.equal(conflict.base, source);
assert.equal(conflict.local, local);

assert.equal(
  conflict.remote,
  source.replace('fraction.length >= digits', 'fraction.length > digits'),
);

assert.equal(read(file), local);
assert.equal(read(manifest), read(cache + '/' + manifest));

const result = await applyPluginUpdate({
  ...request,
  files: [
    {
      path: file,
      action: 'write',
      content: conflict.remote + local.slice(source.length),
    },
    { path: manifest, action: 'write', content: files.get(manifest).remote },
  ],
});

assert(result.success);
assert.deepEqual(result.written.sort(), [file, manifest].sort());
const updated = await load('b');
assert.equal(updated.toMinorUnits('19.99', 'USD'), 1999);
assert.equal(updated.invoiceCurrency, 'EUR');
assert.equal(read(label), other);
assert(!fs.existsSync(removed));
assert.equal((await check()).get(file).status, 'unchanged');
