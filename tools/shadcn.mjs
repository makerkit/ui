import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { imports } from './registry-imports.mjs';

const catalog = new Map(
  [
    ...readFileSync('pnpm-workspace.yaml', 'utf8').matchAll(
      /^  ([a-z-]+): (\d+\.\d+\.\d+)$/gm,
    ),
  ].map(([, name, version]) => [name, version]),
);

export function standaloneItem(item) {
  const { $schema, name, title, description, type } = item;

  const root = 'packages/' + name + '/';
  const manifest = item.files.find((f) => f.target === root + 'package.json');
  const pkgInfo = JSON.parse(manifest.content);
  const dependencies = [];

  for (const [pkg, spec] of Object.entries(pkgInfo.dependencies)) {
    if (pkg.startsWith('@kit/')) continue;
    const version = spec === 'catalog:' ? catalog.get(pkg) : spec;
    assert.ok(/^\d+\.\d+\.\d+$/.test(version), pkg);
    dependencies.push(pkg + '@' + version);
  }

  const primitives = new Set(
    item.registryDependencies.map((id) => '@makerkit/' + id),
  );

  const files = item.files
    .filter((f) => f.target.startsWith(root + 'src/'))
    .map((file) => {
      const path = name + '/' + file.target.slice(root.length + 4);
      let content = file.content;

      for (const { value, start, end } of imports(file).reverse()) {
        if (!value.startsWith('@kit/')) continue;

        if (value.startsWith('@kit/ui/'))
          primitives.add(value.slice('@kit/ui/'.length));

        content =
          content.slice(0, start + 1) +
          '@/components/' +
          value.slice('@kit/'.length) +
          content.slice(end - 1);
      }

      return {
        type: 'registry:file',
        path,
        target: '@components/' + path,
        content,
      };
    });

  return {
    $schema,
    name,
    title,
    description,
    type,
    meta: { version: pkgInfo.version },
    dependencies,
    registryDependencies: [...primitives].sort((a, b) => a.localeCompare(b)),
    files,
  };
}
