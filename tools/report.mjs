import assert from 'node:assert/strict';
import fs from 'node:fs';

import { components, selected } from './component.mjs';
import { write } from './shared.mjs';
// Without a list of package IDs, including in pnpm ready, cover the workspace.
const check = process.argv.includes('--check');
const ids = process.argv.slice(2).filter((id) => id !== '--check');
// Keep the distribution notice out of the middle of the API listing.
const notice = '/*!\n' + fs.readFileSync('LICENSE', 'utf8').trim() + '\n*/';

const entries = ids.length ? ids.flatMap((id) => selected(id)) : components;

for (const { id, reports } of entries) {
  const dir = 'dist/components/' + id + '/src/';

  const declarations = reports
    .map((file) =>
      fs
        .readFileSync(dir + file + '.d.ts', 'utf8')
        .replace(notice, '')
        .split('export declare function available')[0]
        .trim(),
    )
    .join('\n\n');

  const report =
    '# @kit/' +
    id +
    '\n\nGenerated with pnpm api-report.\n\n```ts\n' +
    declarations +
    '\n```\n';

  const target = 'docs/api/' + id + '.md';

  if (check)
    assert.equal(
      fs.readFileSync(target, 'utf8'),
      report,
      'Refresh the public report for ' + id,
    );
  else write(target, report);
}
