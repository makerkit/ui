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
  pluginId: 'entity-picker',
  githubUsername: 'local-pilot',
};

const check = async () => {
  const result = await checkPluginUpdate(request);
  assert.equal(result.success, true);
  return result.files;
};

const read = (file) => fs.readFileSync(file, 'utf8');
const model = 'packages/entity-picker/src/model.ts';
const local = 'packages/entity-picker/src/display.tsx';
const manifest = 'packages/entity-picker/package.json';
const removed = 'packages/entity-picker/README.md';
const app = 'apps/web/components/customer-entity-picker.tsx';
const cache = 'node_modules/.cache/makerkit/bases/entity-picker';

assert.match(
  (await addPlugin({ ...request, skipGitCheck: true })).reason,
  /already installed/,
);

assert.ok((await check()).every((f) => f.status === 'unchanged'));
const old = read(model);
const policy = '// Preserve customer search policy\n';

const customized = `"use client"
import {AssigneePicker,EntityDisplay,entityOption,type SearchRequest} from "@kit/entity-picker"
const members=[{id:"employee-7",label:"Lea"}]
export function CustomerOwner({assign}:{assign:(id:string|null)=>void}){
return <AssigneePicker {...entityOption} label="Account lead" scopeKey="team-a" value="employee-7" initialItems={members}
 loadOptions={async ({search}:SearchRequest)=>({options:members.filter(item=>item.label.startsWith(search))})}
 missingLabel={()=>"Previous colleague"} renderOption={item=><EntityDisplay label={item.label} icon="L"/>} onChange={assign}/>
}`;

write(app, customized);
write(local, read(local).replace('>Locked<', '>Protected<'));
assert.match(read(local), /Protected/);
const presentation = read(local);
write(model, policy + old);
fs.renameSync(removed, removed + '.bak');

const start = async (revision) =>
  (await import(resolve(model) + '?' + revision)).normalize('  Lea  Cole ');

assert.equal(await start('a'), 'Lea  Cole');
const definition = ['employee-7'];
write('saved.json', definition);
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
assert.equal(await start('b'), 'Lea Cole');
assert.equal(read(local), presentation);
assert.equal(read(app), customized);
assert.equal(fs.existsSync(removed), false);

assert.deepEqual(json('saved.json'), definition);
assert.equal(status(await check(), model), 'unchanged');
