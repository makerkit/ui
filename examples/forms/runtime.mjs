import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { stackRoot } from '../workflow-builder/runtime.mjs';
const imports = new Map();

for (const name of [
  'forms/packages/testing',
  'forms/packages/core',
  'forms/packages/client',
  'public-intake',
  'booking/packages/booking',
]) {
  const dir = resolve(stackRoot, 'libraries', name);
  const pkg = JSON.parse(readFileSync(dir + '/package.json', 'utf8'));

  for (const [key, value] of Object.entries(pkg.exports))
    if (value.default)
      imports.set(
        pkg.name + key.slice(1),
        pathToFileURL(resolve(dir, value.default)).href,
      );
}

for (const id of ['forms', 'form-studio'])
  imports.set(
    '@kit/' + id + '/model',
    new URL('../../components/' + id + '/src/model.ts', import.meta.url).href,
  );

registerHooks({
  resolve(specifier, context, next) {
    const url = imports.get(specifier);
    return url ? { url, shortCircuit: true } : next(specifier, context);
  },
});
