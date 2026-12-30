import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';

import { paths } from '../examples/metrics/runtime.mjs';
const config = resolve('examples/metrics/.stack-' + process.pid + '.json');

try {
  writeFileSync(
    config,
    JSON.stringify({
      extends: '../../tsconfig.base.json',
      compilerOptions: {
        paths,
        module: 'esnext',
        moduleResolution: 'bundler',
        types: ['node'],
        allowImportingTsExtensions: true,
        noEmit: true,
        lib: ['ESNext', 'dom', 'dom.iterable'],
      },
      include: ['*.mts'],
    }),
  );

  execFileSync('node_modules/.bin/tsc', ['-p', config], { stdio: 'inherit' });
} finally {
  unlinkSync(config);
}

await import('../examples/metrics/stack.mts');
