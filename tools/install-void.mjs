import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolve } from 'node:path';

import { selected, optimizerEntries } from './component.mjs';
import { kitItem, workspaceFiles } from './kit-source.mjs';
import { json, write } from './shared.mjs';
import planVoid from './void.cjs';
import { workspaceItem } from './workspace-item.mjs';

const [folder, ...ids] = process.argv.slice(2);

assert(
  folder && ids.length,
  'pnpm install:void <disposable-kit> <id... | --all>',
);

const cwd = fs.realpathSync(folder);
const kit = json(resolve(cwd, 'package.json'));

const variant = {
  'void-cloudflare-saas-kit': 'void-cloudflare',
  'void-internal-tools-kit': 'internal-tools',
}[kit.name];

assert(variant, 'Expected a Void Cloudflare or internal tools kit');

assert(
  !fs.lstatSync(resolve(cwd, 'packages')).isSymbolicLink(),
  'Expected a packages directory',
);

const web = resolve(cwd, 'apps/web/package.json');
const app = json(web);
const ui = json(resolve(cwd, 'packages/ui/package.json'));
const packages = new Map();

async function include(id) {
  if (packages.has(id)) return;
  const [entry] = selected(id, variant);
  const item = await kitItem(variant, workspaceItem(entry));
  const files = await workspaceFiles({ item, destination: entry.destination });
  packages.set(id, { entry, item, files });
  for (const dependency of item.registryDependencies) await include(dependency);
}

if (ids.length === 1 && ids[0] === '--all')
  for (const entry of selected(undefined, variant)) await include(entry.id);
else for (const id of ids) await include(id);

// Preflight the entire set before writing the first package.
for (const { entry, item } of packages.values()) {
  assert(
    entry.kits[variant].includes(parseInt(kit.version)),
    'Unsupported kit version',
  );

  const dir = resolve(cwd, entry.destination);

  assert(
    !fs.lstatSync(dir, { throwIfNoEntry: false }) &&
      !app.dependencies[entry.packageName] &&
      !app.devDependencies?.[entry.packageName],
    'Already present: ' + entry.packageName,
  );

  for (const key of item.meta.workspacePackage.uiExports)
    assert(ui.exports['./' + key], 'Missing @kit/ui/' + key);
}

const edits = planVoid(
  cwd,
  [...packages.keys()],
  [...packages.values()].flatMap(({ entry }) =>
    optimizerEntries(variant, entry),
  ),
);

for (const { entry, files } of packages.values()) {
  for (const file of files) write(resolve(cwd, file.target), file.content);
  app.dependencies[entry.packageName] = 'workspace:*';
}

for (const [file, content] of edits) write(file, content);

app.dependencies = Object.fromEntries(
  Object.entries(app.dependencies).sort(([a], [b]) => a.localeCompare(b, 'en')),
);

write(web, app);

console.log(
  'Added ' +
    packages.size +
    ' packages. Run pnpm install --no-frozen-lockfile in ' +
    cwd +
    '\n\nImport from:\n' +
    [...packages.values()]
      .map(
        ({ entry }) =>
          '  ' + entry.packageName + ' (' + entry.destination + ')',
      )
      .join('\n'),
);
