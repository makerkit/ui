import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { component, components, isPublished } from './component.mjs';
import { kitItem } from './kit-source.mjs';
import pins from './pins.json' with { type: 'json' };
import { json, source } from './shared.mjs';

// Static inspection only. No kit installs, host mounts or builds.
const license = readFileSync('LICENSE', 'utf8').trim();
const hashes = json('artifacts/hashes.json');
const { plugins } = json('artifacts/catalog.json');
const published = components.filter(isPublished);

assert.deepEqual(
  Object.keys(plugins),
  published.map(({ id }) => id),
);

const targets = Object.keys(component.kits);
assert.equal(targets.length, 8);
assert.ok(!targets.includes('react-router-supabase'));
let checked = 0;

for (const variant of targets) {
  const [repo, revision] =
    pins[variant === 'internal-tools' ? 'void-internal-tools' : variant];

  const git = (...args) =>
    execFileSync('git', args, { cwd: resolve(source, repo), encoding: 'utf8' });

  const read = (path) => git('show', revision + ':' + path);
  const major = parseInt(JSON.parse(read('package.json')).version);
  assert.deepEqual(component.kits[variant], [major], variant);
  const web = JSON.parse(read('apps/web/package.json'));

  const files = new Set(
    git('ls-tree', '-r', '--name-only', revision, 'packages').split('\n'),
  );

  const ui = JSON.parse(read('packages/ui/package.json'));
  const catalog = read('pnpm-workspace.yaml');

  assert.equal(web.name, 'web');
  assert.equal(ui.name, '@kit/ui');
  assert.ok(catalog.includes('packages/*'));

  const css = variant.startsWith('tanstack-')
    ? 'src/styles.css'
    : 'styles/globals.css';

  assert.ok(read('apps/web/' + css).includes('packages/*/src/'), variant);

  for (const entry of published) {
    const id = entry.id;
    assert.deepEqual(Object.keys(plugins[id].variants), targets, id);
    const file = 'r/' + variant + '/v' + major + '/' + id + '.json';
    const bytes = readFileSync('artifacts/' + file);

    assert.equal(
      createHash('sha256').update(bytes).digest('hex'),
      hashes[file],
      file,
    );

    const item = JSON.parse(bytes);
    const policy = item.meta.workspacePackage;
    assert.deepEqual(policy.kits, component.kits);

    assert.deepEqual(
      item,
      await kitItem(
        variant,
        json('artifacts/r/next-supabase/v4/' + id + '.json'),
      ),
      file,
    );

    const target = entry.destination + '/package.json';
    assert.ok(!files.has(target), file);
    const pkg = JSON.parse(item.files.find((f) => f.target === target).content);

    const entryPoint = item.files.find(
      (f) => f.target === entry.destination + '/src/index.ts',
    );

    assert.equal(pkg.license, 'MIT');
    assert.ok(entryPoint?.content.includes(license), file);

    for (const key of Object.keys(pkg.peerDependencies)) {
      assert.ok(
        web.dependencies?.[key] || web.devDependencies?.[key],
        file + ' ' + key,
      );
    }

    for (const [key, version] of Object.entries({
      ...pkg.dependencies,
      ...pkg.devDependencies,
    })) {
      if (version === 'catalog:')
        assert.ok(
          [key, "'" + key + "'", '"' + key + '"'].some((name) =>
            catalog.includes('\n  ' + name + ': '),
          ),
          file + ' ' + key,
        );

      if (version === 'workspace:*' && key !== '@kit/ui')
        assert.ok(
          item.registryDependencies.includes(key.slice(5)),
          file + ' ' + key,
        );
    }

    for (const key of policy.uiExports) {
      const path = ui.exports['./' + key];

      assert.ok(
        path && files.has('packages/ui/' + path.slice(2)),
        file + ' ' + key,
      );
    }

    for (const part of item.files.filter((f) => f.target.includes('/src/'))) {
      for (const [, key] of part.content.matchAll(/@kit\/ui\/([\w-]+)/g)) {
        assert.ok(policy.uiExports.includes(key), file + ' ' + key);
      }
    }

    checked++;
  }

  console.log(variant, 'v' + major, published.length, 'packages checked');
}

assert.equal(checked, Object.keys(hashes).length);
console.log(checked, 'registry items verified');
