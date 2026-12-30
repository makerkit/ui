import assert from 'node:assert/strict';
import { posix } from 'node:path';

import { parseSync, Visitor } from 'vite-plus';

import { selected } from './component.mjs';

// Source ranges include the quotes. Visit only module specifiers so examples,
// comments and strings in the UI are never changed by the packaging step.
export function imports({ target, content }) {
  const parsed = parseSync(target, content);

  assert.equal(
    parsed.errors.length,
    0,
    target + ': ' + parsed.errors[0]?.message,
  );

  const result = [];

  function collect({ source }) {
    if (!source) return;
    assert.equal(source.type, 'Literal', target + ': use a static import path');
    result.push(source);
  }

  new Visitor({
    ImportDeclaration: collect,
    ImportExpression: collect,
    TSImportType: collect,
    ExportNamedDeclaration: collect,
    ExportAllDeclaration: collect,
  }).visit(parsed.program);

  return result;
}

export function embedMoneyImports(file) {
  let text = file.content;

  for (const { value, start, end } of imports(file).reverse()) {
    if (value === '@kit/money-input' || value === '@kit/money-input/model')
      text =
        text.slice(0, start + 1) + './' + value.slice(5) + text.slice(end - 1);
  }

  return text;
}

export function verifyRegistryImports(item) {
  const files = new Map(item.files.map((f) => [f.target, f]));
  const root = 'packages/' + item.name;
  const manifest = JSON.parse(files.get(root + '/package.json').content);
  const deps = { ...manifest.dependencies, ...manifest.peerDependencies };
  const ui = item.meta.workspacePackage.uiExports;
  const references = new Map();

  for (const file of files.values()) {
    if (!file.target.startsWith(root + '/src/')) continue;
    const local = [];
    references.set(file.target, local);

    for (const { value } of imports(file)) {
      const reason = file.target + ': unresolved ' + value;

      if (value.startsWith('.')) {
        const path = posix.join(posix.dirname(file.target), value);

        const target = ['', '.ts', '.tsx', '/index.ts', '/index.tsx']
          .map((suffix) => path + suffix)
          .find((candidate) => files.has(candidate));

        assert.ok(target, reason);
        local.push(target);
        continue;
      }

      const name = value
        .split('/')
        .slice(0, value.startsWith('@') ? 2 : 1)
        .join('/');

      assert.ok(Object.hasOwn(deps, name), reason);

      if (name === '@kit/ui') assert.ok(ui.includes(value.slice(8)), reason);
      else if (name.startsWith('@kit/')) {
        const id = name.slice(5);
        assert.ok(item.registryDependencies.includes(id), reason);
        const [sibling] = selected(id);

        if (value !== name)
          assert.ok(
            sibling.subpaths?.includes(value.slice(name.length + 1)),
            reason,
          );
      }
    }
  }

  for (const name of item.registryDependencies) {
    selected(name);

    assert.ok(
      manifest.dependencies['@kit/' + name],
      'Missing dependency: ' + name,
    );
  }

  const reachable = new Set();

  for (const path of Object.values(manifest.exports)) {
    const target = posix.join(root, path);
    assert.ok(files.has(target), 'Missing export: ' + target);
    reachable.add(target);
  }

  // A Set iterator also visits newly added entries, including through cycles.
  for (const path of reachable)
    for (const target of references.get(path) ?? []) reachable.add(target);

  if (
    item.name === 'properties' &&
    !item.registryDependencies.includes('money-input')
  ) {
    assert.ok(!manifest.dependencies['@kit/money-input']);

    for (const target of files.keys())
      if (target.startsWith(root + '/src/money-input/'))
        assert.ok(reachable.has(target), 'Unused embedded file: ' + target);
  }
}
