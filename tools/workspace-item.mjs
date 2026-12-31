import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolve } from 'node:path';

import { selected } from './component.mjs';
import {
  embedMoneyImports,
  verifyRegistryImports,
} from './registry-imports.mjs';
import { json, root } from './shared.mjs';

// Both distribution formats include the entry point, even when the installer
// copies only TypeScript. Keep the notice with the code in either layout.
// Source paths start at this repository: the installer may run inside a kit.
const license = fs.readFileSync(resolve(root, 'LICENSE'), 'utf8').trim();

export function workspaceItem(component, standalone = false) {
  const { id, title, description, kits, uiExports, optimizeDeps } = component;
  const dir = resolve(root, component.source) + '/';
  const pkg = json(dir + 'package.json');

  assert.ok(
    pkg.private &&
      pkg.name === '@kit/' + id &&
      pkg.dependencies['@kit/ui'] === 'workspace:*',
  );

  assert.equal(pkg.type, 'module');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.peerDependencies.react, '^19');
  assert.equal(pkg.peerDependencies['react-dom'], '^19');
  if (component.runtime) assert.ok(pkg.dependencies[component.runtime]);

  assert.deepEqual(Object.keys(pkg.exports), [
    '.',
    ...(component.subpaths ?? []).map((key) => './' + key),
  ]);

  if (component.files)
    assert.deepEqual(
      fs.readdirSync(dir + 'src').sort(),
      component.files,
      'Review the shipped source list',
    );

  if (id === 'inbox')
    assert.equal(pkg.dependencies['@kit/editor'], 'workspace:*');

  if (id === 'editor') {
    for (const [name, version] of Object.entries(pkg.dependencies))
      if (name === 'lexical' || name.startsWith('@lexical/'))
        assert.equal(version, '0.54.0', name);
  }

  const names = [
    'README.md',
    'package.json',
    ...fs
      .readdirSync(dir + 'src')
      .sort()
      .map((name) => 'src/' + name),
  ];

  for (const path of Object.values(pkg.exports))
    assert.ok(names.includes(path.slice(2)));

  const files = names.map((name) => {
    if (id !== 'workflow-builder' || name !== 'src/styles.d.ts')
      assert.match(name, /^(README\.md|package\.json|src\/[a-z-]+\.tsx?)$/);

    const content = fs.readFileSync(dir + name, 'utf8');
    assert.ok(content.trim() && !fs.lstatSync(dir + name).isSymbolicLink());

    if (name === 'src/index.ts')
      assert.ok(content.includes(license), dir + name);

    const target = component.destination + '/' + name;
    return { path: target, target, type: 'registry:file', content };
  });
  // A registry item can only own files inside its package. Ship the same source
  // under Properties so a standalone install never writes into another package.
  if (!standalone && id === 'properties') {
    const [money] = selected('money-input');

    const manifest = files.find((file) =>
      file.target.endsWith('/package.json'),
    );

    const local = JSON.parse(manifest.content);
    assert.equal(local.dependencies[money.packageName], 'workspace:*');
    delete local.dependencies[money.packageName];
    manifest.content = JSON.stringify(local, null, 2) + '\n';

    for (const file of files.filter((f) => f.target.includes('/src/'))) {
      file.content = embedMoneyImports(file);
    }

    for (const name of money.files) {
      const target = component.destination + '/src/money-input/' + name;
      const source = resolve(root, money.source, 'src', name);
      assert(!fs.lstatSync(source).isSymbolicLink());

      files.push({
        path: target,
        target,
        type: 'registry:file',
        content: fs.readFileSync(source, 'utf8'),
      });
    }
  }

  const item = {
    $schema: 'https://ui.shadcn.com/schema/registry-item.json',
    name: id,
    title,
    description,
    meta: { workspacePackage: { kits, uiExports, optimizeDeps } },
    type: 'registry:block',
    registryDependencies:
      standalone && id === 'properties'
        ? ['money-input']
        : (component.registryDependencies ?? []),
    files,
    codemodVersion: '0.1.0',
  };

  verifyRegistryImports(item);

  return item;
}
