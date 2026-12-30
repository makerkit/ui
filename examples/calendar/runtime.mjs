import { readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Bind public package exports to the existing SDK builds, only for these examples.
const libraries = resolve(
  process.env.STACK_ROOT ??
    fileURLToPath(new URL('../../../stack', import.meta.url)),
  'libraries',
);
export const paths = {};
const urls = new Map();

for (const folder of [
  'booking/packages/booking',
  'booking/packages/postgres',
  'stack-kit',
]) {
  const base = resolve(libraries, folder);
  const pkg = JSON.parse(readFileSync(resolve(base, 'package.json'), 'utf8'));

  for (const [key, entry] of Object.entries(pkg.exports)) {
    if (!entry.types) continue;
    const name = pkg.name + key.slice(1);
    paths[name] = [resolve(base, entry.types)];
    urls.set(name, pathToFileURL(resolve(base, entry.default)).href);
  }
}
// The explorer outlives local SDK rebuilds. Refresh the example and its public
// Booking entry points together without restarting Next or accumulating hooks.
export function sdkRevision() {
  return [
    import.meta.url.split('?')[1] ?? 'local',
    ...['@makerkit/booking', '@makerkit/booking/memory'].map(
      (name) => statSync(new URL(urls.get(name))).mtimeMs,
    ),
  ].join('-');
}
const prefix = new URL('./', import.meta.url).href;
const bookingDist = new URL('./', urls.get('@makerkit/booking')).href;

registerHooks({
  resolve(spec, context, next) {
    // Private chunks can retain their filename while exports change in a
    // rebuild. Keep the whole local Booking module graph on one revision.
    if (context.parentURL?.startsWith(bookingDist) && spec.startsWith('./')) {
      const revision = new URL(context.parentURL).searchParams.get('sdk');
      const url = new URL(spec, context.parentURL);

      if (revision && url.href.startsWith(bookingDist)) {
        url.searchParams.set('sdk', revision);
        return { shortCircuit: true, url: url.href };
      }
    }

    if (context.parentURL?.startsWith(prefix) && urls.has(spec)) {
      const url = new URL(urls.get(spec));
      const revision = new URL(context.parentURL).searchParams.get('sdk');
      if (revision) url.searchParams.set('sdk', revision);
      return { shortCircuit: true, url: url.href };
    }

    return next(spec, context);
  },
});
