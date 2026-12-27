import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';

import { selected } from './component.mjs';
import { json, write } from './shared.mjs';
const hashes = {};
const plugins = {};
const idFilter = process.argv[2];
const entries = selected(idFilter);
const output = idFilter ? 'artifacts/individual/' + idFilter : 'artifacts';
for (const component of entries) {
  const { id, title, description, kits, uiExports, optimizeDeps } = component;
  const dir = component.source + '/';
  const pkg = json(dir + 'package.json');
  assert.ok(
    pkg.private &&
      pkg.name === '@kit/' + id &&
      pkg.dependencies['@kit/ui'] === 'workspace:*',
  );
  assert.equal(pkg.type, 'module');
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
    const target = component.destination + '/' + name;
    return { path: target, target, type: 'registry:file', content };
  });
  // A registry item can only own files inside its package. Ship the same source
  // under Properties so a standalone install never writes into another package.
  if (id === 'properties') {
    const [money] = selected('money-input');
    const manifest = files.find((file) =>
      file.target.endsWith('/package.json'),
    );
    const local = JSON.parse(manifest.content);
    assert.equal(local.dependencies[money.packageName], 'workspace:*');
    delete local.dependencies[money.packageName];
    manifest.content = JSON.stringify(local, null, 2) + '\n';
    for (const file of files.filter((f) => f.target.includes('/src/'))) {
      file.content = file.content
        .replaceAll('"@kit/money-input/model"', '"./money-input/model"')
        .replaceAll('"@kit/money-input"', '"./money-input"');
    }
    for (const name of ['index.ts', 'model.ts', 'money-input.tsx']) {
      const target = component.destination + '/src/money-input/' + name;
      const source = money.source + '/src/' + name;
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
    registryDependencies: id === 'inbox' ? ['editor'] : [],
    files,
    codemodVersion: '0.1.0',
  };
  const variants = {};

  for (const [variant, majors] of Object.entries(kits)) {
    variants[variant] = { path: component.destination, envVars: [] };
    for (const major of majors) {
      const file = `r/${variant}/v${major}/${id}.json`;
      write(output + '/' + file, item);
      hashes[file] = createHash('sha256')
        .update(fs.readFileSync(output + '/' + file))
        .digest('hex');
    }
  }
  plugins[id] = { name: title, id, description, variants };
}
write(output + '/catalog.json', { plugins });
write(output + '/hashes.json', hashes);
console.log(hashes);
