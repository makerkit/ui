// The calendar example targets an unreleased Booking contract. When the
// sibling checkout is on an older branch, use the public declaration report
// for static checks only. The integration runner always resolves the live SDK.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { root, write } from './shared.mjs';

const stack = resolve(root, '../stack');
const sdk = 'libraries/booking/packages/booking';
const output = resolve(root, 'dist/calendar-types');
const revision = '346d0a824fc599f103d4cb24d87ff1fda9e6f34f';
const index = resolve(stack, sdk, 'dist/index.d.mts');
if (!existsSync(index)) process.exit(0);
const live = readFileSync(index, 'utf8');
const current = live.includes('ExternalBusyOptions');

if (!current) {
  console.warn(
    'Calendar static checks use Stack Booking declarations at ' + revision,
  );
}

for (const entry of ['index', 'memory', 'adapter']) {
  const target = resolve(output, entry + '.d.mts');

  if (current) {
    write(target, `export * from '../../../stack/${sdk}/dist/${entry}.mjs';\n`);

    continue;
  }

  const report = execFileSync(
    'git',
    ['show', revision + ':' + sdk + '/api/' + entry + '.api.md'],
    {
      cwd: stack,
      encoding: 'utf8',
    },
  );

  const [exports, chunk] = report
    .split('```ts\n')[1]
    .split('\n```')[0]
    .split('// chunk: "./adapter-[hash].d.mts"');

  if (!exports || !chunk) throw Error('Unexpected Booking declaration report');
  write(target, exports.replaceAll('adapter-[hash].mjs', 'shared.mjs'));
  if (entry === 'index') write(resolve(output, 'shared.d.mts'), chunk);
}
