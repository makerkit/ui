import { execFileSync } from 'node:child_process';
// Resolve only public SDK exports against the existing built Stack workspace.
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const paths = {},
  urls = new Map();

for (const name of [
  'forms/packages/forms',
  'forms/packages/postgres',
  'notifications',
  'stack-kit',
]) {
  const dir = resolve(process.env.STACK_ROOT ?? '../stack', 'libraries', name);
  const pkg = JSON.parse(readFileSync(dir + '/package.json', 'utf8'));

  for (const [key, target] of Object.entries(pkg.exports)) {
    if (!target.types) continue;
    const spec = pkg.name + key.slice(1);
    paths[spec] = [resolve(dir, target.types)];
    urls.set(spec, pathToFileURL(resolve(dir, target.default)).href);
  }
}

paths['@kit/notification-center/model'] = [
  resolve('components/notification-center/src/model.ts'),
];

urls.set(
  '@kit/notification-center/model',
  pathToFileURL(paths['@kit/notification-center/model'][0]).href,
);
// Compile the shipped recipes as standalone consumers against the same SDK types.
const recipes = Array.from(
  readFileSync('components/notification-center/README.md', 'utf8').matchAll(
    /^```(tsx?)\n([\s\S]*?)^```/gm,
  ),
);

const generated = [];

const config = resolve(
  'examples/notification-center/.stack-' + process.pid + '.json',
);

try {
  for (const [index, [, ext, source]] of recipes.entries()) {
    const file = resolve(
      'examples/notification-center/recipe-' +
        process.pid +
        '-' +
        index +
        '.' +
        ext,
    );

    writeFileSync(file, source, { flag: 'wx' });
    generated.push(file);
  }

  writeFileSync(
    config,
    JSON.stringify({
      extends: '../../tsconfig.json',
      compilerOptions: {
        paths: {
          ...JSON.parse(readFileSync('tsconfig.host.json', 'utf8'))
            .compilerOptions.paths,
          '@kit/notification-center': [
            resolve('components/notification-center/src/index.ts'),
          ],
          ...paths,
        },
        module: 'esnext',
        moduleResolution: 'bundler',
        types: ['node', 'react', 'react-dom'],
        allowImportingTsExtensions: true,
        noEmit: true,
        lib: ['ESNext', 'dom', 'dom.iterable'],
      },
      include: ['*.mts', '*.ts', '*.tsx'],
    }),
  );

  execFileSync('node_modules/.bin/tsc', ['-p', config], { stdio: 'inherit' });
} finally {
  for (const file of generated) unlinkSync(file);
  unlinkSync(config);
}

registerHooks({
  resolve(spec, context, next) {
    if (
      context.parentURL?.includes('/examples/notification-center/') &&
      urls.has(spec)
    )
      return { shortCircuit: true, url: urls.get(spec) };

    return next(spec, context);
  },
});

await import('../examples/notification-center/stack.mts');
