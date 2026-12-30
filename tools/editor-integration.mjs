// A focused shared-explorer rehearsal. Full compatibility and production
// checks still run in matrix.mjs. Never issue a release receipt here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

import { compilePreviewRoute } from './browser.mjs';
import { selected } from './component.mjs';
import { mountExplorer } from './explorer.mjs';
import { database, generateStart, mount, previewRoot, serve } from './host.mjs';
import { install } from './install.mjs';
import { json, root, run, write } from './shared.mjs';

const [name, rawPort] = process.argv.slice(2);
const port = Number(rawPort);
assert(Number.isInteger(port) && port >= 1024 && port < 65535);
const pins = json('tools/pins.json');
assert(Object.hasOwn(pins, name) && /^(next|void|tanstack)-/.test(name));
const folder = name + '-editor-stories-' + Date.now();
const next = name.startsWith('next-');
const origin = 'http://' + (next ? 'localhost' : '127.0.0.1') + ':' + port;
const stage = fs.mkdtempSync(root + '/hosts/story-registry-');

for (const item of ['catalog.json', 'hashes.json', 'r'])
  fs.cpSync('artifacts/' + item, stage + '/' + item, { recursive: true });

// The editor uses the shared Kanban fixtures, Entity Picker and Properties.
// Their combined stories also mount Filters and Data Table where available.
const families = [
  'kanban',
  'data-table',
  'filters',
  'entity-picker',
  'properties',
  'editor',
];

const entries = selected(undefined, name).filter((entry) =>
  families.includes(entry.id),
);

let cwd;

for (const entry of entries)
  cwd = install(name, folder, stage, entry.id, cwd).cwd;

assert(cwd);
const variant = name === 'void-internal-tools' ? 'internal-tools' : name;

const prefix =
  'r/' + variant + '/v' + parseInt(json(cwd + '/package.json').version) + '/';

const hashes = {};

for (const entry of entries) {
  const file = prefix + entry.id + '.json';
  hashes[file] = json(stage + '/hashes.json')[file];

  for (const part of json(stage + '/' + file).files)
    assert.equal(
      fs.readFileSync(cwd + '/' + part.target, 'utf8'),
      part.content,
      part.target,
    );
}

mount(cwd, name, entries);
mountExplorer(cwd, name, entries, previewRoot(cwd, name));
generateStart(cwd, name);
const stopDb = await database(cwd, name, port);

try {
  const web = cwd + '/apps/web';

  if (name.startsWith('void-'))
    run(web, 'pnpm', [
      'exec',
      'tsc',
      '--noEmit',
      '--lib',
      'ESNext,DOM,DOM.Iterable',
    ]);
  else run(web, 'pnpm', ['typecheck']);

  const stop = serve(cwd, name, port);

  try {
    const deadline = Date.now() + 240000;

    for (;;) {
      try {
        await compilePreviewRoute(origin + '/');
        break;
      } catch (error) {
        if (Date.now() > deadline || error.cause?.code !== 'ECONNREFUSED')
          throw error;

        await delay(500);
      }
    }

    run(
      root,
      'pnpm',
      ['test:browser', 'editor.spec.ts', '--output=test-results/' + folder],
      {
        KIT: name,
        BOARD_URL: origin,
      },
    );

    write('artifacts/' + name + '-editor-stories.json', {
      folder,
      name,
      revision: pins[name][1],
      hashes,
    });
  } finally {
    stop();
  }
} finally {
  stopDb();
}
