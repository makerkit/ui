import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

import { build } from 'vite-plus';

import { indexDays, layout, range } from '../components/calendar/src/model.ts';
import { selected } from './component.mjs';
import { kitItem } from './kit-source.mjs';
import { json, root } from './shared.mjs';

const [calendar] = selected('calendar');
const item = json('artifacts/r/next-supabase/v4/calendar.json');
assert.equal(item.name, calendar.id);

for (const [kit, majors] of Object.entries(calendar.kits)) {
  for (const major of majors) {
    assert.deepEqual(
      json('artifacts/r/' + kit + '/v' + major + '/calendar.json'),
      await kitItem(kit, item),
    );
  }
}

const manifest = json(calendar.source + '/package.json');
assert.equal(manifest.name, '@kit/calendar');
assert.equal(manifest.private, true);

assert.deepEqual(manifest.peerDependencies, {
  react: '^19',
  'react-dom': '^19',
});

assert.deepEqual(manifest.dependencies, {
  '@kit/ui': 'workspace:*',
  'temporal-polyfill': '1.0.9',
});

const folder = 'hosts/next-supabase/';

assert.equal(
  json(folder + 'apps/web/package.json').dependencies['@kit/calendar'],
  'workspace:*',
);

assert.deepEqual(
  json(folder + calendar.destination + '/package.json'),
  manifest,
);

const exports = json(folder + 'packages/ui/package.json').exports;

const files = [
  'README.md',
  'package.json',
  ...calendar.files.map((f) => 'src/' + f),
];

assert.deepEqual(
  item.files.map((f) => f.target),
  files.map((f) => calendar.destination + '/' + f),
);

const ui = new Set();

for (const [i, file] of item.files.entries()) {
  assert.equal(
    file.content,
    readFileSync(calendar.source + '/' + files[i], 'utf8'),
  );

  if (!files[i].startsWith('src/')) continue;
  assert.equal(file.content, readFileSync(folder + file.target, 'utf8'));

  for (const [, name] of file.content.matchAll(
    /from ['"]@kit\/ui\/([\w-]+)['"]/g,
  ))
    ui.add(name);

  assert.doesNotMatch(file.content, /@makerkit\/|next\/|pglite|calendar-demo/i);
}

assert.deepEqual(
  [...ui].sort((a, b) => a.localeCompare(b)),
  item.meta.workspacePackage.uiExports,
);

for (const name of ui) assert.ok(exports['./' + name]);

for (const [path, source] of Object.entries(manifest.exports)) {
  const entry = root + '/' + calendar.source + '/' + source;

  assert.ok(
    readFileSync(
      entry
        .replace('/components/calendar/', '/dist/components/calendar/')
        .replace(/\.ts$/, '.d.ts'),
      'utf8',
    ),
  );

  const result = await build({
    configFile: false,
    logLevel: 'error',
    build: {
      write: false,
      minify: true,
      target: 'es2023',
      rolldownOptions: {
        input: entry,
        external: [/^react(-dom)?(\/|$)/, /^@kit\/ui\//],
        output: { format: 'es' },
        preserveEntrySignatures: 'strict',
      },
    },
  });

  const chunks = result.output.filter((c) => c.type === 'chunk');
  const modules = chunks.flatMap((c) => Object.keys(c.modules)).join('\n');
  assert.doesNotMatch(modules, /lexical|@makerkit\/booking|pglite/);

  if (path === '.')
    assert.doesNotMatch(
      modules,
      /overlay\.tsx|reservations\.tsx|resources\.tsx|editors\.tsx|controls\.tsx/,
    );

  const code = chunks.map((c) => c.code).join('');

  console.log(
    path,
    Buffer.byteLength(code),
    'bytes',
    gzipSync(code).length,
    'gzip',
  );
}

console.log(
  'Verified',
  files.length,
  'files and',
  ui.size,
  'public UI exports',
);

function median(name, calculate) {
  const samples = Array.from({ length: 31 }, () => {
    const start = performance.now();
    calculate();
    return performance.now() - start;
  });

  console.log(name, samples.sort((a, b) => a - b)[15].toFixed(3), 'ms median');
}

const month = range('2027-01-11', 'month').days;

const rows = Array.from({ length: 750 }, (_, i) => ({
  record: i,
  event: {
    kind: 'date',
    id: String(i),
    title: 'Deal',
    date: month[4 + (i % 31)],
  },
}));

median('Index 750 records', () => indexDays(rows, month, 'Asia/Kathmandu'));

const intervals = Array.from({ length: 800 }, (_, i) => ({
  start: i % 100,
  end: (i % 100) + 7,
  id: String(i),
}));

median('Layout 800 intervals', () => layout(intervals, 0, 200));
