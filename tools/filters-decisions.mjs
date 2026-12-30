import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolve } from 'node:path';

import {
  addPlugin,
  checkPluginUpdate,
  applyPluginUpdate,
} from '../hosts/cli/dist/pilot.mjs';
import { write, json, run } from './shared.mjs';

const request = {
  projectPath: process.cwd(),
  pluginId: 'filters',
  githubUsername: 'local-pilot',
};

const check = async () => {
  const result = await checkPluginUpdate(request);
  assert.equal(result.success, true);
  return result.files;
};

const read = (file) => fs.readFileSync(file, 'utf8');
const model = 'packages/filters/src/dates.ts';
const local = 'packages/filters/src/saved.tsx';
const manifest = 'packages/filters/package.json';
const removed = 'packages/filters/README.md';
const app = 'apps/web/components/customer-filters.tsx';
const cache = 'node_modules/.cache/makerkit/bases/filters';

assert.match(
  (await addPlugin({ ...request, skipGitCheck: true })).reason,
  /already installed/,
);

assert.ok((await check()).every((f) => f.status === 'unchanged'));
const old = read(model);
const policy = '// Billing calendar customizations\n';

const customized = `"use client"
import {defineFilters,FilterBuilder,useFilters,validateDefinition} from "@kit/filters"
const fields=defineFilters<{risk:string}>([{id:"risk",label:"Escalation",type:"text"}])
export const saved=validateDefinition({version:1,includeSearch:false,query:{version:1,scope:"",search:"",sort:[],where:{match:"all",rules:[{field:"risk",operator:"eq",values:["high"]}]}}},fields,String)
export function CustomerFilters(){
 const filters=useFilters({fields,initial:saved.query,decorators:{editor:({change})=><button type="button" onClick={()=>change(["low"])}>Low urgency</button>}})
 return <FilterBuilder filters={filters}/>
}`;

write(app, customized);
write(local, read(local).replace('Manage views', 'Browse segments'));
assert.match(read(local), /Browse segments/);
const presentation = read(local);
write(model, policy + old);
fs.renameSync(removed, removed + '.bak');

const start = async (revision) =>
  (await import(resolve(model) + '?' + revision)).relativeDays('last7Days', {
    now: new Date('2027-01-15T00:00Z'),
  }).start;

assert.equal(await start('a'), '2027-01-08');

const definition = {
  version: 1,
  includeSearch: false,
  query: {
    version: 1,
    scope: '',
    search: '',
    sort: [],
    where: {
      match: 'all',
      rules: [{ field: 'risk', operator: 'eq', values: ['high'] }],
    },
  },
};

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
assert.equal(await start('b'), '2027-01-09');
assert.equal(read(local), presentation);
assert.equal(read(app), customized);
assert.equal(fs.existsSync(removed), false);

assert.deepEqual(json('saved.json'), definition);
assert.equal(status(await check(), model), 'unchanged');

run(process.cwd(), 'pnpm', [
  'exec',
  'tsc',
  '--ignoreConfig',
  '--target',
  'es2023',
  '--module',
  'commonjs',
  '--skipLibCheck',
  '--outDir',
  'view-check',
  'packages/filters/src/views.ts',
]);

write('view-check/package.json', { type: 'commonjs' });

run(process.cwd(), 'node', [
  '--input-type=module',
  '-e',
  `
import assert from "node:assert/strict"
import fs from "node:fs"
const input=JSON.parse(fs.readFileSync("saved.json","utf8"))
const {validateDefinition}=await import("./view-check/views.js")
assert.deepEqual(validateDefinition(input,[{id:"risk",type:"text",label:"Escalation"}],String),input)
assert.throws(()=>validateDefinition(input,[],String))
`,
]);
