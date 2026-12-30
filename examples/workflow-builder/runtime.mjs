import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformWithOxc } from 'vite-plus';
const root = fileURLToPath(new URL('../../', import.meta.url));
export const stackRoot = resolve(root, process.env.STACK_ROOT ?? '../stack');
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
export const paths = {
  ...json(resolve(root, 'tsconfig.host.json')).compilerOptions.paths,
};
const urls = new Map();

for (const name of [
  'forms/packages/forms',
  'forms/packages/postgres',
  'notifications',
  'approvals',
  'stack-kit',
  'workflows/packages/core',
  'workflows/packages/workflows',
  'workflows/packages/testing',
  'workflows/packages/postgres',
]) {
  const dir = resolve(stackRoot, 'libraries', name);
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

  urls.set(
    key,
    pathToFileURL(resolve(root, 'components', id, 'src/model.ts')).href,
  );
}
// Node 26 strips types only. Compile the non-erasable parameter property in Filters in memory.
const views = resolve(root, 'components/filters/src/views.ts');
const compiled = await transformWithOxc(readFileSync(views, 'utf8'), views);

registerHooks({
  load(url, context, next) {
    if (url === pathToFileURL(views).href)
      return { format: 'module', source: compiled.code, shortCircuit: true };

    return next(url, context);
  },
  resolve(spec, context, next) {
    if (context.parentURL?.startsWith(pathToFileURL(root).href)) {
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
