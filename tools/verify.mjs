import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';

import { browser } from './browser.mjs';
import { isPublished, selected } from './component.mjs';
import { mount, database, previewRoot, generateStart } from './host.mjs';
import { install, installPair } from './install.mjs';
import { root, run, write, json } from './shared.mjs';
import { checkStartServer } from './start-server.mjs';

const name = process.argv[2];
const port = Number(process.argv[3]);
const propertiesOnly = process.argv.includes('--properties-only');
const editorOnly = process.argv.includes('--editor-only');
const timelineOnly = process.argv.includes('--timeline-only');
const moneyOnly = process.argv.includes('--money-only');

const standalone = [
  ['--timeline-only', 'timeline'],
  ['--money-only', 'money-input'],
  ['--editor-only', 'editor'],
  ['--properties-only', 'properties'],
  ['--entity-only', 'entity-picker'],
].find(([flag]) => process.argv.includes(flag));

const alone = !!standalone;
const report = name + (standalone ? standalone[0].slice(1) : '');
const folder = report + '-' + Date.now();
console.log('Consumer', folder);

const entries = selected(
  standalone?.[1] ??
    (process.argv.includes('--kanban-only') ? 'kanban' : undefined),
  name,
);

const { cwd } =
  entries.length === 1
    ? install(name, folder, undefined, entries[0].id)
    : installPair(
        name,
        folder,
        name === 'next-drizzle' || name === 'void-cloudflare'
          ? 'data-table'
          : 'kanban',
      );

// The first pair is installed above. Registry dependencies (Editor for
// Inbox, Forms for its tools) precede their dependents in the catalog.
for (const entry of entries) {
  if (entries.length === 1 || ['kanban', 'data-table'].includes(entry.id))
    continue;

  const stage = isPublished(entry)
    ? undefined
    : root + '/hosts/registry-fixtures/' + entry.id;

  install(name, folder, stage, entry.id, cwd);
}

const variant = name === 'void-internal-tools' ? 'internal-tools' : name;
const hashes = {};

// Only record release evidence for items actually in the public registry.
for (const entry of entries.filter(isPublished)) {
  const file =
    'r/' +
    variant +
    '/v' +
    parseInt(json(cwd + '/package.json').version) +
    '/' +
    entry.id +
    '.json';

  const item = json('artifacts/' + file);

  for (const part of item.files)
    assert.equal(
      fs.readFileSync(cwd + '/' + part.target, 'utf8'),
      part.content,
    );

  hashes[file] = json('artifacts/hashes.json')[file];
}

const web = cwd + '/apps/web';
const next = name.startsWith('next');
const start = name.startsWith('tanstack-');

if (!alone && name.startsWith('void'))
  assert.match(
    fs.readFileSync(web + '/vite.config.ts', 'utf8'),
    /@kit\/kanban > @dnd-kit\/core/,
  );

if (name === 'void-cloudflare')
  run(cwd, 'pnpm', ['exec', 'vp', 'test', 'run', 'apps/web/tests/guards']);

mount(cwd, name, entries);
const components = previewRoot(cwd, name);

if (entries.some((e) => e.id === 'timeline')) {
  if (timelineOnly)
    for (const other of selected(undefined, name).filter(
      (e) => e.id !== 'timeline',
    ))
      assert(!fs.existsSync(cwd + '/' + other.destination));

  const examples = fs
    .readFileSync(cwd + '/packages/timeline/README.md', 'utf8')
    .split('```tsx')
    .slice(1);

  assert(examples.length >= 3);

  for (const [i, example] of examples.entries()) {
    const code = example.split('```')[0];

    if (!timelineOnly || !code.includes('@kit/editor'))
      write(components + '/timeline-example-' + i + '.tsx', code);
  }
}

if (entries.some((entry) => entry.id === 'data-table')) {
  const snippets = fs
    .readFileSync(cwd + '/packages/data-table/README.md', 'utf8')
    .split('```tsx')
    .slice(1);

  assert.equal(snippets.length, 3);

  snippets.forEach((snippet, i) =>
    write(components + '/table-example-' + i + '.tsx', snippet.split('```')[0]),
  );

  if (name.startsWith('void'))
    assert.match(
      fs.readFileSync(web + '/vite.config.ts', 'utf8'),
      /@kit\/data-table > @tanstack\/react-table/,
    );
}

if (entries.some((e) => e.id === 'filters')) {
  const snippets = fs
    .readFileSync(cwd + '/packages/filters/README.md', 'utf8')
    .split('```tsx')
    .slice(1);

  assert.equal(snippets.length, 3);

  snippets.forEach((code, i) =>
    write(components + '/filter-example-' + i + '.tsx', code.split('```')[0]),
  );
}

if (entries.some((e) => e.id === 'entity-picker')) {
  const snippets = fs
    .readFileSync(cwd + '/packages/entity-picker/README.md', 'utf8')
    .split('```tsx')
    .slice(1);

  assert.equal(snippets.length, 3);

  const forms = fs
    .readFileSync('docs/entity-picker-forms.md', 'utf8')
    .split('```tsx')
    .slice(1);

  assert.equal(forms.length, 2);
  const app = json(web + '/package.json');

  for (const [index, dependency] of [
    'react-hook-form',
    '@tanstack/react-form',
  ].entries()) {
    if (app.dependencies[dependency])
      write(
        components + '/entity-form-' + index + '.tsx',
        forms[index].split('```')[0],
      );
  }

  snippets.forEach((snippet, i) =>
    write(
      components + '/entity-example-' + i + '.tsx',
      snippet.split('```')[0],
    ),
  );
}

if (entries.some((e) => e.id === 'properties')) {
  const snippets = fs
    .readFileSync(cwd + '/packages/properties/README.md', 'utf8')
    .split('```tsx')
    .slice(1);

  assert.ok(snippets.length >= 3);

  snippets.forEach((snippet, i) =>
    write(
      components + '/properties-example-' + i + '.tsx',
      snippet.split('```')[0],
    ),
  );

  const forms = fs
    .readFileSync('docs/properties-forms.md', 'utf8')
    .split('```tsx')
    .slice(1);

  assert.equal(forms.length, 2);

  for (const [i, dep] of [
    'react-hook-form',
    '@tanstack/react-form',
  ].entries()) {
    if (json(web + '/package.json').dependencies[dep])
      write(
        components + '/properties-form-' + i + '.tsx',
        forms[i].split('```')[0],
      );
  }

  if (name.startsWith('void'))
    assert.match(
      fs.readFileSync(web + '/vite.config.ts', 'utf8'),
      /@kit\/properties > @tanstack\/react-form/,
    );

  if (propertiesOnly)
    for (const id of [
      'money-input',
      'entity-picker',
      'kanban',
      'data-table',
      'filters',
    ])
      assert(!fs.existsSync(cwd + '/packages/' + id));
}

if (entries.some((e) => e.id === 'editor')) {
  if (editorOnly)
    for (const other of [
      'kanban',
      'data-table',
      'filters',
      'properties',
      'entity-picker',
    ])
      assert(!fs.existsSync(cwd + '/packages/' + other));

  const snippets = fs
    .readFileSync(cwd + '/packages/editor/README.md', 'utf8')
    .split('```tsx')
    .slice(1);

  assert(snippets.length);

  const samples = fs
    .readFileSync('docs/editor-forms.md', 'utf8')
    .split('```tsx')
    .slice(1);

  assert.equal(samples.length, 3);

  for (const [i, dep] of [
    'react-hook-form',
    '@tanstack/react-form',
    '@kit/ui/attachment',
  ].entries()) {
    if (
      i === 2
        ? !!json(cwd + '/packages/ui/package.json').exports['./attachment']
        : json(web + '/package.json').dependencies[dep]
    )
      write(
        components + '/editor-optional-' + i + '.tsx',
        samples[i].split('```')[0],
      );
  }

  snippets.forEach((snippet, i) =>
    write(
      components + '/editor-example-' + i + '.tsx',
      snippet.split('```')[0],
    ),
  );
}

if (entries.some((entry) => entry.id === 'money-input')) {
  // Exercise the explicit Tailwind source with an ignored workspace.
  if (name.startsWith('void'))
    fs.appendFileSync(cwd + '/.gitignore', '\n/packages/money-input/\n');

  const snippets = fs
    .readFileSync(cwd + '/packages/money-input/README.md', 'utf8')
    .split('```tsx')
    .slice(1);

  assert.equal(snippets.length, 1);
  write(components + '/money-example.tsx', snippets[0].split('```')[0]);

  if (moneyOnly)
    for (const other of [
      'kanban',
      'data-table',
      'filters',
      'entity-picker',
      'properties',
      'editor',
    ])
      assert(!fs.existsSync(cwd + '/packages/' + other));
}

if (standalone?.[1] === 'entity-picker') {
  for (const other of ['kanban', 'data-table', 'filters'])
    assert(!fs.existsSync(cwd + '/packages/' + other));

  const path = components + '/entity-picker-preview/index.tsx';

  const custom = fs
    .readFileSync(path, 'utf8')
    .replace('Inactive member', 'Retired employee');

  assert.match(custom, /Retired employee/);
  write(path, custom);
}

if (!alone) {
  const examples = fs
    .readFileSync(cwd + '/packages/kanban/README.md', 'utf8')
    .split('```tsx')
    .slice(1);

  assert.equal(examples.length, 2);

  examples.forEach((block, index) =>
    write(
      components + '/kanban-example-' + index + '.tsx',
      block.split('```')[0],
    ),
  );

  const cards = components + '/kanban-preview/cards.tsx';

  write(
    cards,
    fs
      .readFileSync(cards, 'utf8')
      .replace(
        '<div className="space-y-3">',
        '<div data-customer="deal" className="space-y-3">',
      ),
  );

  assert.match(fs.readFileSync(cards, 'utf8'), /data-customer/);
}

const stopDb = await database(cwd, name, port);

const env = {
  NEXT_PUBLIC_SITE_URL: 'https://preview.invalid',
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  NEXT_PUBLIC_SUPABASE_PUBLIC_KEY:
    'sb_publishable_00000000000000000000000000000000000',
  BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
  DATABASE_URL: 'postgresql://localhost:5432/synthetic',
};

try {
  generateStart(cwd, name);

  if (next || start) run(web, 'pnpm', ['typecheck']);
  else {
    run(cwd, 'pnpm', ['exec', 'vp', 'check', '--no-fmt', '--no-lint']);

    run(web, 'pnpm', ['exec', 'tsc', '--noEmit']);
  }

  if (start) {
    const production = {
      VITE_SITE_URL: env.NEXT_PUBLIC_SITE_URL,
      VITE_SUPABASE_URL: env.NEXT_PUBLIC_SUPABASE_URL,
      VITE_SUPABASE_PUBLIC_KEY: env.NEXT_PUBLIC_SUPABASE_PUBLIC_KEY,
    };

    run(web, 'pnpm', ['run', 'build'], production);

    await checkStartServer(
      web,
      port,
      production,
      alone,
      propertiesOnly,
      editorOnly,
      timelineOnly,
    );
  } else
    run(web, 'pnpm', ['exec', next ? 'next' : 'vp', 'build'], next ? env : {});

  if (
    name.startsWith('void') &&
    entries.some(({ id }) => id === 'money-input')
  ) {
    const styles = fs
      .globSync('.cloudflare/output/*/workers/default/assets/**/*.css', {
        cwd: web,
      })
      .map((path) => fs.readFileSync(web + '/' + path, 'utf8'))
      .join('\n');

    for (const utility of ['pe-14', 'end-3'])
      assert.ok(
        styles.includes('.' + utility + '{'),
        'Missing Money Input style: ' + utility,
      );
  }

  await browser(cwd, name, port, entries);
  // Save the exact installed files after verification, not a copy of the stage.
  // Evidence checks can then release the full dependency tree immediately.
  for (const file of Object.keys(hashes)) {
    for (const part of json('artifacts/' + file).files) {
      const installed = fs.readFileSync(cwd + '/' + part.target, 'utf8');
      assert.equal(installed, part.content);
      write('artifacts/installed/' + report + '/' + part.target, installed);
    }
  }

  write('artifacts/' + report + '.json', {
    installed: 'artifacts/installed/' + report,
    folder,
    name,
    revision: json('tools/pins.json')[name][1],
    hashes,
  });
} finally {
  stopDb();
}
