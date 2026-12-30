import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

import { build } from 'vite-plus';

import { metrics } from './component.mjs';
import { kitSource } from './kit-source.mjs';
import pins from './pins.json' with { type: 'json' };
import { json, root } from './shared.mjs';
const artifacts = process.argv.includes('--individual')
  ? 'artifacts/individual/metrics'
  : 'artifacts';

const catalog = json(artifacts + '/catalog.json');

assert.deepEqual(
  Object.keys(catalog.plugins.metrics.variants),
  Object.keys(metrics.kits),
);

const host = resolve('hosts/next-supabase');
const local = (dir) => createRequire(resolve(host, dir, 'package.json'));

const ui = local('packages/ui'),
  kit = local('packages/metrics'),
  web = local('apps/web');

for (const id of ['react', 'react-dom', 'recharts']) {
  const file = kit.resolve(id);
  assert.equal(file, web.resolve(id));

  if (id === 'recharts') assert.equal(file, ui.resolve(id));
  else {
    assert.equal(file, createRequire(ui.resolve('recharts')).resolve(id));

    assert.equal(
      kit(id + '/package.json').version,
      ui(id + '/package.json').version,
    );

    if (file !== ui.resolve(id))
      console.warn(
        'Direct UI source resolves ' +
          id +
          ' via outer authoring workspace. Web, Metrics and Recharts share the host file.',
      );
  }

  console.log(id, kit(id + '/package.json').version);
}

const pkg = json('components/metrics/package.json');
assert.deepEqual(pkg, kit('./package.json'));
assert.deepEqual(Object.keys(pkg.dependencies).sort(), ['@kit/ui', 'recharts']);
assert.equal(pkg.dependencies.recharts, 'catalog:');

for (const id of Object.keys(pkg.exports))
  assert.equal(
    web.resolve(pkg.name + id.slice(1)),
    resolve(host, 'packages/metrics', pkg.exports[id]),
  );

for (const id of metrics.uiExports)
  assert.equal(kit.resolve('@kit/ui/' + id), web.resolve('@kit/ui/' + id));

for (const [target, versions] of Object.entries(metrics.kits)) {
  for (const v of versions) {
    const item = json(artifacts + '/r/' + target + '/v' + v + '/metrics.json');
    assert.deepEqual(item.meta.workspacePackage.uiExports, metrics.uiExports);

    assert.deepEqual(
      item.files.map((f) => f.target),
      [
        'README.md',
        'package.json',
        ...metrics.files.map((f) => 'src/' + f),
      ].map((n) => 'packages/metrics/' + n),
    );

    const imports = new Set();

    for (const file of item.files) {
      assert.equal(
        file.content,
        kitSource(
          target,
          file.target,
          readFileSync(file.target.replace('packages/', 'components/'), 'utf8'),
        ),
      );

      if (file.target.includes('/src/')) {
        for (const match of file.content.matchAll(/from ['"]([^'"]+)['"]/g)) {
          const id = match[1];

          if (id.startsWith('@kit/ui/')) imports.add(id.slice(8));
          else
            assert.ok(
              id.startsWith('./') || id === 'react' || id === 'recharts',
            );
        }
      }
    }

    assert.deepEqual(imports, new Set(metrics.uiExports));
  }

  const [source] =
    pins[target === 'internal-tools' ? 'void-internal-tools' : target];

  const dir = resolve('..', source);
  if (!existsSync(dir + '/packages/ui/package.json')) continue;
  const manifest = json(dir + '/packages/ui/package.json');

  const missing = metrics.uiExports.filter(
    (id) => !manifest.exports['./' + id],
  );

  console.log(
    target,
    readFileSync(dir + '/pnpm-workspace.yaml', 'utf8').match(
      /recharts: ([^\n]+)/,
    )?.[1],
    { missing },
  );
}

for (const [file, symbols] of [
  ['model', '*'],
  ['index', '{MetricCard}'],
  ['charts', '*'],
  ['dashboard', '*'],
  ['reports', '{ReportBuilder}'],
  ['reports', '{ReportViewer}'],
]) {
  const result = await build({
    configFile: false,
    logLevel: 'error',
    resolve: {
      alias: { recharts: resolve(host, 'packages/ui/node_modules/recharts') },
    },
    plugins: [
      {
        name: 'metrics-graph',
        resolveId(id) {
          if (id === 'virtual:metrics') return '\0entry';
        },
        load(id) {
          if (id === '\0entry')
            return (
              'export ' +
              symbols +
              ' from "' +
              root +
              '/components/metrics/src/' +
              file +
              '.ts"'
            );
        },
      },
    ],
    build: {
      write: false,
      minify: true,
      target: 'es2023',
      rolldownOptions: {
        input: 'virtual:metrics',
        external: [/^react(-dom)?(\/|$)/, /^@kit\/ui\//],
        output: { format: 'es' },
        preserveEntrySignatures: 'strict',
      },
    },
  });

  const chunks = result.output.filter((c) => c.type === 'chunk');
  const graph = chunks.flatMap((c) => Object.keys(c.modules));
  const recharts = graph.filter((id) => id.includes('/recharts/')).length;
  assert.equal(recharts > 0, file === 'charts');
  if (file === 'model') assert(!chunks.some((c) => c.imports.length));

  console.log(file, symbols, {
    recharts,
    bytes: chunks.reduce((n, c) => n + Buffer.byteLength(c.code), 0),
    gzip: chunks.reduce((n, c) => n + gzipSync(c.code).length, 0),
  });
}
