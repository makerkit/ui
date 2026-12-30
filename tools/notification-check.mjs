import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

import { selected } from './component.mjs';
import { kitSource } from './kit-source.mjs';
import { json } from './shared.mjs';

const [entry] = selected('notification-center');
const { source, destination, packageName, id, files, kits, uiExports } = entry;
// The CLI workspace-package schema accepts flat UI export names only.
for (const key of uiExports) assert.match(key, /^[a-z0-9-]+$/);
const host = 'hosts/next-supabase/';
const app = host + 'apps/web/package.json';
const web = createRequire(resolve(app));
const pkg = createRequire(resolve(host + destination + '/package.json'));
const read = (file) => readFileSync(file, 'utf8');
const manifest = json(source + '/package.json');

assert.deepEqual(manifest.dependencies, {
  '@kit/ui': 'workspace:*',
  'lucide-react': 'catalog:',
});

assert.deepEqual(json(host + destination + '/package.json'), manifest);
assert.equal(json(app).dependencies[packageName], 'workspace:*');

for (const peer of ['react', 'react-dom'])
  assert.equal(pkg.resolve(peer), web.resolve(peer));

for (const [key, path] of Object.entries(manifest.exports))
  assert.equal(
    web.resolve(packageName + key.slice(1)),
    resolve(host + destination, path),
  );

const imports = new Set();

for (const file of files) {
  const content = read(source + '/src/' + file);
  assert.equal(read(host + destination + '/src/' + file), content);

  for (const [, specifier] of content.matchAll(/from ['"]([^'"]+)['"]/g)) {
    if (specifier.startsWith('./')) continue;

    if (specifier.startsWith('@kit/ui/')) imports.add(specifier.slice(8));
    else assert.ok(['react', 'lucide-react'].includes(specifier));

    assert.ok(pkg.resolve(specifier));
  }
}

assert.deepEqual(imports, new Set(uiExports));

for (const name of entry.reports)
  assert.ok(read('dist/' + source + '/src/' + name + '.d.ts').trim());

const root = process.argv.includes('--individual')
  ? 'artifacts/individual/' + id + '/'
  : 'artifacts/';

const catalog = json(root + 'catalog.json').plugins[id];
const hashes = json(root + 'hashes.json');

const included = [
  'package.json',
  'README.md',
  ...files.map((name) => 'src/' + name),
];

for (const [kit, versions] of Object.entries(kits)) {
  assert.equal(catalog.variants[kit].path, destination);

  for (const version of versions) {
    const path = 'r/' + kit + '/v' + version + '/' + id + '.json';
    const item = json(root + path);

    assert.equal(
      createHash('sha256')
        .update(read(root + path))
        .digest('hex'),
      hashes[path],
    );

    assert.deepEqual(item.meta.workspacePackage, {
      kits,
      uiExports,
      optimizeDeps: {},
    });

    assert.equal(item.files.length, included.length);

    for (const file of included) {
      const target = destination + '/' + file;

      assert.equal(
        item.files.find((f) => f.path === target && f.target === target)
          ?.content,
        kitSource(kit, target, read(source + '/' + file)),
      );
    }
  }
}

console.log(
  'Verified registry contents and hashes, catalog, exports, host wiring, declarations and React identity.',
);
