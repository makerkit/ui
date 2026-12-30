import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';

import { paths } from '../examples/calendar/runtime.mjs';
import { json, root } from './shared.mjs';

const optional = json('examples/calendar/tsconfig.json').compilerOptions.paths;

for (const [key, values] of Object.entries(optional)) {
  if (!key.startsWith('@makerkit/') || paths[key]) continue;
  paths[key] = values.map((file) => root + '/examples/calendar/' + file);
}

const config = root + '/examples/calendar/.check-' + process.pid + '.json';

try {
  const host = json('tsconfig.host.json');

  const imports = Object.fromEntries(
    Object.entries(host.compilerOptions.paths).map(([key, [file]]) => [
      key,
      [file.startsWith('.') ? root + '/' + file : file],
    ]),
  );

  writeFileSync(
    config,
    JSON.stringify({
      extends: '../../tsconfig.json',
      compilerOptions: {
        paths: { ...imports, ...paths },
        allowImportingTsExtensions: true,
      },
      include: ['*.mts'],
    }),
  );

  execFileSync('node_modules/.bin/tsc', ['-p', config], { stdio: 'inherit' });
} finally {
  unlinkSync(config);
}

await import('../examples/calendar/check.mts');
