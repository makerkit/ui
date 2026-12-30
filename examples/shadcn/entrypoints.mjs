// Generate a Vite smoke test from the public package exports. Redirect stdout
// to a temporary consumer's src/entrypoints.ts and import it from main.tsx.
import { components } from '../../tools/component.mjs';
import { json } from '../../tools/shared.mjs';

const paths = components.flatMap(({ id, source }) =>
  Object.keys(json(source + '/package.json').exports).map(
    (key) => '@/components/' + id + key.slice(1),
  ),
);

console.log('const modules = [');

for (const path of paths)
  console.log('  import(' + JSON.stringify(path) + '),');

console.log(`];
Promise.all(modules).then((entries) => {
  document.documentElement.dataset.entrypoints = String(entries.length);
});`);
