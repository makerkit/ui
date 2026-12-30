import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';

import { paths, stackRoot } from '../examples/workflow-builder/runtime.mjs';
import { json } from './shared.mjs';

// This fixture imports the adjacent Stack service while the UI consumes
// published packages. Catch patch drift before running the integration.
for (const dir of ['forms', 'core', 'client']) {
  const { name, version } = json(
    stackRoot + '/libraries/forms/packages/' + dir + '/package.json',
  );

  for (const id of ['forms', 'form-studio', 'form-review']) {
    const manifest = json('components/' + id + '/package.json');

    assert.equal(
      manifest.dependencies[name],
      version,
      id + ' must use ' + name + '@' + version,
    );
  }
}

const recipes = [
  ...readFileSync('components/workflow-builder/README.md', 'utf8').matchAll(
    /`{3}tsx\n([\s\S]*?)`{3}/g,
  ),
];

if (recipes.length < 2) throw Error('Missing workflow recipes');
const written = [];
const config = '.workflow-' + process.pid + '.json';

writeFileSync(
  config,
  JSON.stringify({
    extends: './tsconfig.json',
    compilerOptions: {
      paths,
      allowImportingTsExtensions: true,
      lib: ['ESNext', 'dom', 'dom.iterable'],
    },
    include: [
      'examples/workflow-builder/*.mts',
      'workflow-recipe-' + process.pid + '-*.tsx',
    ],
  }),
  { flag: 'wx' },
);

try {
  recipes.forEach((match, i) => {
    const file = 'workflow-recipe-' + process.pid + '-' + i + '.tsx';
    writeFileSync(file, match[1], { flag: 'wx' });
    written.push(file);
  });

  execFileSync('node_modules/.bin/tsc', ['-p', config], { stdio: 'inherit' });
} finally {
  unlinkSync(config);
  for (const file of written) unlinkSync(file);
}

await import('../examples/workflow-builder/stack.mts');
await import('../examples/workflow-builder/check.mts');
