import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { components, isPublished } from '../../tools/component.mjs';

// Check what the adapter will actually serve. A successful source build
// alone cannot catch missing static files or a stale disabled component.
const root = join(process.argv[2], 'r');
const published = components.filter(isPublished);
const expected = new Set(['registry.json']);
const index = JSON.parse(readFileSync(join(root, 'registry.json'), 'utf8'));

assert.deepEqual(
  index.items.map(({ name }) => name),
  published.map(({ id }) => id),
);

for (const { id, kits } of published) {
  expected.add(id + '.json');

  for (const [variant, majors] of Object.entries(kits)) {
    for (const major of majors) {
      const path = `kits/${variant}/v${major}/${id}.json`;
      expected.add(path);
      const item = JSON.parse(readFileSync(join(root, path), 'utf8'));
      assert.equal(item.name, id, path);
      assert.deepEqual(item.meta.workspacePackage.kits, kits, path);

      assert.ok(
        item.files.some(
          ({ target }) => target === `packages/${id}/package.json`,
        ),
        path,
      );
    }
  }
}

const actual = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => !entry.isDirectory())
  .map((entry) => join(entry.parentPath, entry.name));

assert.deepEqual(
  new Set(actual),
  new Set([...expected].map((file) => join(root, file))),
);

for (const file of expected) {
  assert.ok(
    readFileSync(join(root, file)).equals(readFileSync(join('public/r', file))),
    file,
  );
}

console.log(
  'Verified',
  published.length,
  'standalone items and',
  expected.size - published.length - 1,
  'kit items.',
);
