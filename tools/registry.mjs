import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';

import { isPublished, selected } from './component.mjs';
import { kitItem } from './kit-source.mjs';
import { standaloneItem } from './shadcn.mjs';
import { json, write } from './shared.mjs';
import { workspaceItem } from './workspace-item.mjs';
const hashes = {};
const plugins = {};
const idFilter = process.argv[2];
const standalone = idFilter === '--shadcn';

const registryDir =
  process.argv[3] === '--site' ? 'site/public/r' : 'artifacts/shadcn';

const items = [];
const candidates = selected(standalone ? undefined : idFilter);
const fixture = !standalone && idFilter && process.argv[3] === '--fixture';
const entries = fixture ? candidates : candidates.filter(isPublished);
assert.ok(entries.length, 'Component is not enabled for publication');

const individual = idFilter ? 'artifacts/individual/' + idFilter : 'artifacts';
const output = fixture ? 'hosts/registry-fixtures/' + idFilter : individual;

const staged = new Map();

for (const component of entries) {
  const { title, description } = component;
  const item = workspaceItem(component, standalone);
  const result = standalone ? standaloneItem(item) : item;

  if (standalone) {
    const { name, type, dependencies, registryDependencies } = result;

    items.push({
      name,
      type,
      title,
      description,
      meta: result.meta,
      dependencies,
      registryDependencies,
    });
  }

  staged.set(component, result);
}

// Validate every item before touching the previous catalog. A bad import or
// missing file in a later package must not leave earlier hashes out of sync.
for (const [component, result] of staged) {
  const { id, title, description, kits } = component;

  if (standalone) {
    write(registryDir + '/' + id + '.json', result);
    continue;
  }

  const variants = {};

  for (const [variant, majors] of Object.entries(kits)) {
    const content =
      JSON.stringify(await kitItem(variant, result), null, 2) + '\n';

    const hash = createHash('sha256').update(content).digest('hex');
    variants[variant] = { path: component.destination, envVars: [] };

    for (const major of majors) {
      const file = `r/${variant}/v${major}/${id}.json`;
      write(output + '/' + file, content);
      hashes[file] = hash;
    }
  }

  plugins[id] = { name: title, id, description, variants };
}

// Retire previously generated files even if a build was stopped before it
// wrote its index. Only touch known destinations for disabled components.
for (const entry of candidates.filter((item) => !staged.has(item))) {
  if (standalone) {
    fs.rmSync(registryDir + '/' + entry.id + '.json', { force: true });
    continue;
  }

  for (const [variant, majors] of Object.entries(entry.kits)) {
    for (const major of majors)
      fs.rmSync(`${output}/r/${variant}/v${major}/${entry.id}.json`, {
        force: true,
      });
  }
}

if (standalone) {
  const index = registryDir + '/registry.json';

  // Only retire generated items from the previous index, never unrelated files.
  if (fs.existsSync(index)) {
    const current = new Set(items.map(({ name }) => name));

    for (const { name } of json(index).items) {
      if (/^[a-z][a-z-]*$/.test(name) && !current.has(name))
        fs.rmSync(registryDir + '/' + name + '.json', { force: true });
    }
  }

  write(index, {
    $schema: 'https://ui.shadcn.com/schema/registry.json',
    name: '@makerkit',
    homepage: 'https://ui.makerkit.dev',
    items,
  });

  console.log('Built ' + items.length + ' shadcn items in ' + registryDir);
} else {
  write(output + '/catalog.json', { plugins });
  write(output + '/hashes.json', hashes);
  console.log(hashes);
}
