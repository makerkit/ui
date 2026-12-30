import { readFileSync } from 'node:fs';
// Node 24, test and local dev only. Resolve public SDK imports without building its checkout.
import { registerHooks } from 'node:module';
const pglite = import.meta.resolve('@electric-sql/pglite');

const paths = JSON.parse(
  readFileSync(new URL('./tsconfig.json', import.meta.url), 'utf8'),
).compilerOptions.paths;

registerHooks({
  resolve(name, context, next) {
    if (
      !context.parentURL?.startsWith(
        new URL('../../../stack/libraries/', import.meta.url).href,
      ) &&
      !context.parentURL?.startsWith(new URL('./', import.meta.url).href)
    )
      return next(name, context);

    if (name === '@electric-sql/pglite')
      return { url: pglite, shortCircuit: true };

    if (name === '@noble/hashes/sha2.js' || name === '@noble/hashes/utils.js')
      return next(name, { ...context, parentURL: import.meta.url });

    if (name.startsWith('@makerkit/')) {
      for (const [pattern, [path]] of Object.entries(paths)) {
        const [start, end] = pattern.split('*');
        const value = name.slice(start.length, end ? -end.length : undefined);

        if (
          name === pattern ||
          (end !== undefined &&
            name.startsWith(start) &&
            name.endsWith(end) &&
            /^[a-z-]+$/.test(value))
        )
          return {
            url: new URL(path.replace('*', value), import.meta.url).href,
            shortCircuit: true,
          };
      }
    }

    return next(name, context);
  },
});
