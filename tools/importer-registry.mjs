import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

import { importer } from './component.mjs';
import { kitSource } from './kit-source.mjs';
import { json } from './shared.mjs';

const host = 'hosts/next-supabase';
const web = createRequire(resolve(host, 'apps/web/package.json'));

const component = createRequire(
  resolve(host, 'packages/importer/package.json'),
);

const files = [
  'package.json',
  'README.md',
  ...importer.files.map((f) => 'src/' + f),
];

const used = new Set();
const manifest = json('components/importer/package.json');
assert.deepEqual(manifest.dependencies, { '@kit/ui': 'workspace:*' });

assert.deepEqual(manifest.exports, {
  '.': './src/index.ts',
  './model': './src/model.ts',
});

assert.deepEqual(json(host + '/packages/importer/package.json'), manifest);

assert.equal(
  json(host + '/apps/web/package.json').dependencies['@kit/importer'],
  'workspace:*',
);

for (const entry of ['@kit/importer', '@kit/importer/model'])
  assert.ok(web.resolve(entry));

for (const peer of ['react', 'react-dom'])
  assert.equal(web.resolve(peer), component.resolve(peer));

for (const name of importer.reports)
  assert.ok(
    readFileSync(
      'dist/components/importer/src/' + name + '.d.ts',
      'utf8',
    ).trim(),
  );

for (const [kit, versions] of Object.entries(importer.kits)) {
  for (const version of versions) {
    const item = json('artifacts/r/' + kit + '/v' + version + '/importer.json');
    assert.equal(item.name, 'importer');
    assert.deepEqual(item.meta.workspacePackage.uiExports, importer.uiExports);
    assert.equal(item.files.length, files.length);

    for (const file of files) {
      const target = 'packages/importer/' + file;
      const source = readFileSync('components/importer/' + file, 'utf8');

      assert.equal(
        item.files.find((f) => f.target === target && f.path === target)
          ?.content,
        kitSource(kit, target, source),
      );

      if (!file.startsWith('src/')) continue;
      assert.doesNotMatch(source, /(@makerkit\/|previews\/|@kit\/(?!ui\/))/);

      for (const match of source.matchAll(/from ['"]@kit\/ui\/([\w-]+)['"]/g))
        used.add(match[1]);
    }
  }
}

assert.deepEqual(used, new Set(importer.uiExports));
for (const name of used) assert.ok(component.resolve('@kit/ui/' + name));

console.log(
  'Verified',
  files.length,
  'files per variant,',
  used.size,
  'host exports, declarations, workspace wiring and React identity.',
);
