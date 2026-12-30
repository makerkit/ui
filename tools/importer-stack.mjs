import { execFileSync } from 'node:child_process';
// Resolve only public SDK exports against the existing built Stack workspace.
import { readFileSync, existsSync, writeFileSync, unlinkSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const paths = {},
  urls = new Map();

for (const name of [
  'imports',
  'data-exports',
  'stack-kit',
  'notifications',
  'files',
  'limits',
]) {
  const base = resolve(process.env.STACK_ROOT ?? '../stack', 'libraries', name);

  const dir = existsSync(base + '/packages/' + name + '/package.json')
    ? base + '/packages/' + name
    : base;

  const pkg = JSON.parse(readFileSync(dir + '/package.json', 'utf8'));

  for (const [key, target] of Object.entries(pkg.exports)) {
    if (!target.types) continue;
    const spec = pkg.name + key.slice(1);
    paths[spec] = [resolve(dir, target.types)];
    urls.set(spec, pathToFileURL(resolve(dir, target.default)).href);
  }
}

paths['@kit/importer/model'] = [resolve('components/importer/src/model.ts')];
const config = resolve('examples/importer/.stack-' + process.pid + '.json');

try {
  writeFileSync(
    config,
    JSON.stringify({
      extends: '../../tsconfig.base.json',
      compilerOptions: {
        paths,
        module: 'esnext',
        moduleResolution: 'bundler',
        types: ['node'],
        allowImportingTsExtensions: true,
        noEmit: true,
        lib: ['ESNext', 'dom', 'dom.iterable'],
      },
      include: ['*.mts'],
    }),
  );

  execFileSync('node_modules/.bin/tsc', ['-p', config], { stdio: 'inherit' });
} finally {
  unlinkSync(config);
}

registerHooks({
  resolve(spec, context, next) {
    if (context.parentURL?.includes('/examples/importer/') && urls.has(spec))
      return { shortCircuit: true, url: urls.get(spec) };

    return next(spec, context);
  },
});

await import('../examples/importer/stack.mts');
