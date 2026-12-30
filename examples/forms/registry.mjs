import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

import { isPublished, selected } from '../../tools/component.mjs';

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const individual = process.argv.includes('--individual');
const host = 'hosts/next-supabase/';
const ui = json(host + 'packages/ui/package.json');

for (const id of ['forms', 'form-studio', 'form-review']) {
  const base = individual ? 'artifacts/individual/' + id + '/' : 'artifacts/';

  if (!isPublished({ id })) {
    if (!individual) {
      const file = 'r/next-supabase/v4/' + id + '.json';
      assert(!existsSync(base + file));
      assert(!Object.hasOwn(json(base + 'catalog.json').plugins, id));
      assert(!Object.hasOwn(json(base + 'hashes.json'), file));
    }

    continue;
  }

  const catalog = json(base + 'catalog.json').plugins;
  const hashes = json(base + 'hashes.json');
  const [entry] = selected(id);
  const path = 'r/next-supabase/v4/' + id + '.json';
  const item = json(base + path);

  assert.equal(
    createHash('sha256')
      .update(readFileSync(base + path))
      .digest('hex'),
    hashes[path],
  );

  assert.equal(catalog[id].variants['next-supabase'].path, 'packages/' + id);
  assert.deepEqual(item.registryDependencies, entry.registryDependencies);
  const dir = entry.destination + '/';

  const manifest = JSON.parse(
    item.files.find((f) => f.target === dir + 'package.json').content,
  );

  assert.equal(manifest.name, '@kit/' + id);
  assert(manifest.private);

  assert.deepEqual(
    Object.keys(manifest.dependencies)
      .filter((name) => name.startsWith('@kit/') && name !== '@kit/ui')
      .map((name) => name.slice(5))
      .sort(),
    item.registryDependencies.slice().sort(),
  );

  for (const sdk of ['forms', 'forms-client', 'forms-core'])
    assert.equal(manifest.dependencies['@makerkit/' + sdk], '1.0.0');

  for (const target of Object.values(manifest.exports))
    assert(item.files.some((f) => f.target === dir + target.slice(2)));

  const exports = new Set();

  for (const f of item.files) {
    assert(f.target.startsWith(dir));
    const file = f.target.slice(dir.length);
    if (['package.json', 'README.md'].includes(file)) continue;
    assert.match(file, /^src\/[a-z-]+\.tsx?$/);
    assert.equal(f.content, readFileSync(host + f.target, 'utf8'));

    for (const match of f.content.matchAll(/from ['"]@kit\/ui\/([a-z-]+)['"]/g))
      exports.add(match[1]);

    assert.doesNotMatch(
      f.content,
      /from ['"]@makerkit\/(?:forms-testing|forms-postgres|forms\/http)/,
    );

    if (id === 'forms')
      assert.doesNotMatch(
        f.content,
        /@xyflow|@dnd-kit|@kit\/(?:workflow-builder|metrics|form-studio|form-review)/,
      );
  }

  assert.deepEqual(
    [...exports].sort((a, b) => a.localeCompare(b)),
    item.meta.workspacePackage.uiExports
      .slice()
      .sort((a, b) => a.localeCompare(b)),
  );

  for (const name of exports) assert(ui.exports['./' + name], name);

  console.log(
    id,
    item.files.length,
    'registry files match the host source and public exports',
  );
}
