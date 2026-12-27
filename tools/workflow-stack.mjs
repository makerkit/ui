import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { transformWithOxc } from 'vite-plus';
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const paths = { ...json('tsconfig.host.json').compilerOptions.paths },
  urls = new Map();
for (const name of [
  'forms/packages/forms',
  'forms/packages/postgres',
  'notifications',
  'approvals',
  'stack-kit',
]) {
  const dir = resolve(process.env.STACK_ROOT ?? '../stack', 'libraries', name);
  const pkg = json(dir + '/package.json');
  for (const [key, target] of Object.entries(pkg.exports)) {
    if (!target.types) continue;
    const spec = pkg.name + key.slice(1);
    paths[spec] = [resolve(dir, target.types)];
    urls.set(spec, pathToFileURL(resolve(dir, target.default)).href);
  }
}
for (const id of ['workflow-builder', 'filters']) {
  const key = '@kit/' + id + '/model';
  urls.set(key, pathToFileURL(resolve('components', id, 'src/model.ts')).href);
}
const recipes = [
  ...readFileSync('components/workflow-builder/README.md', 'utf8').matchAll(
    /`{3}tsx\n([\s\S]*?)`{3}/g,
  ),
];
if (recipes.length < 2) throw Error('Missing workflow recipes');
const written = [];
const config = '.workflow-' + process.pid + '.json';
writeFileSync(
  config,
  JSON.stringify({
    extends: './tsconfig.json',
    compilerOptions: {
      paths,
      allowImportingTsExtensions: true,
      lib: ['ESNext', 'dom', 'dom.iterable'],
    },
    include: [
      'examples/workflow-builder/*.mts',
      'workflow-recipe-' + process.pid + '-*.tsx',
    ],
  }),
  { flag: 'wx' },
);
try {
  recipes.forEach((match, i) => {
    const file = 'workflow-recipe-' + process.pid + '-' + i + '.tsx';
    writeFileSync(file, match[1], { flag: 'wx' });
    written.push(file);
  });
  execFileSync('node_modules/.bin/tsc', ['-p', config], { stdio: 'inherit' });
} finally {
  unlinkSync(config);
  for (const file of written) unlinkSync(file);
}
// Node 26 strips types only. Compile the non-erasable parameter property in Filters in memory.
const views = resolve('components/filters/src/views.ts');
const compiled = await transformWithOxc(readFileSync(views, 'utf8'), views);
registerHooks({
  load(url, context, next) {
    if (url === pathToFileURL(views).href)
      return { format: 'module', source: compiled.code, shortCircuit: true };
    return next(url, context);
  },
  resolve(spec, context, next) {
    if (context.parentURL?.startsWith(pathToFileURL(resolve('.')).href + '/')) {
      if (urls.has(spec)) return { shortCircuit: true, url: urls.get(spec) };
      if (
        spec.startsWith('./') &&
        existsSync(new URL(spec + '.ts', context.parentURL))
      )
        return next(spec + '.ts', context);
    }
    return next(spec, context);
  },
});
await import('../examples/workflow-builder/stack.mts');
