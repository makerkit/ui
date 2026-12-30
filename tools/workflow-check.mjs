import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

import { workflowBuilder as entry } from './component.mjs';
import { kitSource } from './kit-source.mjs';
import pins from './pins.json' with { type: 'json' };
import { json } from './shared.mjs';
const host = resolve('hosts/next-supabase');
const source = 'components/' + entry.id;
const dest = 'packages/' + entry.id;
const manifest = json(source + '/package.json');
const web = createRequire(resolve(host, 'apps/web/package.json'));
const pkg = createRequire(resolve(host, dest, 'package.json'));
const read = (file) => readFileSync(file, 'utf8');
assert.deepEqual(manifest, json(resolve(host, dest, 'package.json')));
assert.equal(manifest.private, true);
assert.equal(manifest.name, '@kit/workflow-builder');

assert.deepEqual(manifest.dependencies, {
  '@kit/ui': 'workspace:*',
  'lucide-react': 'catalog:',
  '@xyflow/react': '13.1.0',
});

assert.equal(
  pkg('@xyflow/react/package.json').version,
  manifest.dependencies['@xyflow/react'],
);

assert.ok(read(pkg.resolve('@xyflow/react/style.css')).includes('.react-flow'));

for (const id of ['react', 'react-dom']) {
  assert.equal(web.resolve(id), pkg.resolve(id));

  assert.equal(
    web.resolve(id),
    createRequire(pkg.resolve('@xyflow/react')).resolve(id),
  );
}

for (const [key, path] of Object.entries(manifest.exports))
  assert.equal(
    web.resolve(manifest.name + key.slice(1)),
    resolve(host, dest, path),
  );

const used = new Set();

for (const name of entry.files) {
  const content = read(source + '/src/' + name);
  assert.equal(content, read(resolve(host, dest, 'src', name)));

  for (const [, specifier] of content.matchAll(
    /(?:from|import) ['"]([a-zA-Z0-9@._/-]+)['"]/g,
  )) {
    if (specifier.startsWith('.')) continue;

    if (specifier.startsWith('@kit/ui/')) used.add(specifier.slice(8));
    else
      assert.ok(
        [
          'react',
          'lucide-react',
          '@xyflow/react',
          '@xyflow/react/style.css',
        ].includes(specifier),
        specifier,
      );

    assert.ok(pkg.resolve(specifier));
  }
}

assert.deepEqual(used, new Set(entry.uiExports));

for (const name of entry.reports)
  assert.ok(read('dist/' + source + '/src/' + name + '.d.ts').trim());

const catalog = json('artifacts/catalog.json').plugins[entry.id],
  hashes = json('artifacts/hashes.json');

for (const [kit, versions] of Object.entries(entry.kits)) {
  const [repo] = pins[kit === 'internal-tools' ? 'void-internal-tools' : kit];
  const ui = '../' + repo + '/packages/ui/package.json';

  if (existsSync(ui))
    console.log(
      kit,
      'static public UI gaps',
      entry.uiExports.filter((key) => !json(ui).exports['./' + key]),
    );

  assert.equal(catalog.variants[kit].path, dest);

  for (const version of versions) {
    const file = 'r/' + kit + '/v' + version + '/' + entry.id + '.json';
    const content = read('artifacts/' + file);

    assert.equal(
      createHash('sha256').update(content).digest('hex'),
      hashes[file],
    );

    const item = JSON.parse(content);

    assert.deepEqual(item.meta.workspacePackage, {
      kits: entry.kits,
      uiExports: entry.uiExports,
      optimizeDeps: entry.optimizeDeps,
    });

    const files = [
      'README.md',
      'package.json',
      ...entry.files.map((n) => 'src/' + n),
    ];

    assert.equal(item.files.length, files.length);

    for (const path of files) {
      const target = dest + '/' + path;

      assert.equal(
        item.files.find((f) => f.target === target && f.path === target)
          ?.content,
        kitSource(kit, target, read(source + '/' + path)),
      );
    }
  }
}

console.log(
  'Workflow registry, declarations, source parity, dependency and host identity checks passed',
);
