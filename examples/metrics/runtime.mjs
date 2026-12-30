import { readFileSync, existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
export const paths = {},
  urls = new Map();
for (const name of [
  'usage-metering',
  'entitlements',
  'booking/packages/postgres',
  'change-history',
  'data-exports',
  'stack-kit',
  'notifications',
  'limits',
]) {
  const base = resolve(
    process.env.STACK_ROOT ?? resolve(import.meta.dirname, '../../../stack'),
    'libraries',
    name,
  );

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

registerHooks({
  resolve(spec, context, next) {
    if (context.parentURL?.includes('/examples/metrics/') && urls.has(spec))
      return { shortCircuit: true, url: urls.get(spec) };

    return next(spec, context);
  },
});
export async function handle(request) {
  const { demo } = await import('./live.mts');
  return demo(request);
}
