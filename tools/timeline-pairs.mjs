import assert from 'node:assert/strict';
import fs from 'node:fs';

import { install } from './install.mjs';
import { json, run, write } from './shared.mjs';
const results = [];
const combinations = ['editor', 'entity-picker', 'properties'];

for (const [index, last] of combinations.entries()) {
  const folder = 'timeline-with-' + last + '-' + Date.now();
  const { cwd } = install('next-supabase', folder, undefined, 'timeline');
  const file = cwd + '/packages/timeline/src/index.ts';

  const edited =
    fs.readFileSync(file, 'utf8') + "\nexport const customer = 'Fieldwork';\n";

  write(file, edited);
  const ids = combinations.slice(0, index + 1);
  for (const id of ids) install('next-supabase', folder, undefined, id, cwd);

  for (const id of combinations.slice(index + 1))
    assert(!fs.existsSync(cwd + '/packages/' + id));

  assert.equal(fs.readFileSync(file, 'utf8'), edited);

  write(
    cwd + '/apps/web/components/timeline-pair.tsx',
    `
"use client";
import {customer,Comment,ActivityTimeline} from "@kit/timeline";
import {Composer} from "@kit/editor";
import {RichText} from "@kit/editor/render";
import {fromText} from "@kit/editor/model";
${index > 0 ? 'import {EntityDisplay} from "@kit/entity-picker";' : ''}
${index > 1 ? 'import {PropertyChanges,defineProperties} from "@kit/properties";' : ''}
export function Pair(){
  return <ActivityTimeline composer={<Composer scopeKey="tenant:user:revision:deal" onSubmit={()=>{}}/>}>
    <Comment createdAt={0} ${index > 0 ? 'avatar={<EntityDisplay label={customer} avatarOnly/>}' : ''}>
      <RichText value={fromText(customer)}/>
    </Comment>
    ${index > 1 ? '<PropertyChanges fields={defineProperties<{active:boolean}>()({active:{label:"Live",type:"boolean"}})} before={{active:false}} after={{active:true}}/>' : ''}
  </ActivityTimeline>
}`,
  );

  run(cwd + '/apps/web', 'pnpm', ['typecheck']);
  results.push(ids);
}

write('artifacts/timeline-pairs.json', {
  results,
  hash: json('artifacts/hashes.json')['r/next-supabase/v4/timeline.json'],
});
