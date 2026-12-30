import { spawn } from 'node:child_process';
import fs from 'node:fs';

import { components, isPublished } from './component.mjs';
import { root, run } from './shared.mjs';
const names = process.argv.slice(2);

const focused = [
  '--timeline-only',
  '--money-only',
  '--properties-only',
].includes(names.at(-1))
  ? names.pop()
  : undefined;

if (!names.length) throw Error('Supply hosts');

for (const name of focused
  ? names.map((name) => name + focused.slice(1))
  : [
      ...names,
      ...names.map((name) => name + '-timeline-only'),
      'timeline-upgrade',
      'timeline-pairs',
      'timeline-evidence',
      ...names.map((name) => name + '-editor-only'),
      'editor-upgrade',
      'editor-evidence',
      ...names.map((name) => name + '-properties-only'),
      'properties-upgrade',
      'properties-evidence',
      ...names.map((name) => name + '-filters-only'),
      ...names.map((name) => name + '-entity-only'),
      'entity-upgrade',
      'entity-pairs',
      'entity-evidence',
      'filters-upgrade',
      'upgrade',
      'table-upgrade',
      'table-independent',
    ]) {
  if (!/^[a-z-]+$/.test(name)) throw Error('Invalid host name');
  fs.rmSync('artifacts/' + name + '.json', { force: true });
}

run(root, 'node', ['tools/registry.mjs']);
// The private browser suite exercises all source, including the authoring
// fixtures shared by Forms and Review. Never stage those in the public catalog.
if (!focused) {
  for (const { id } of components.filter((entry) => !isPublished(entry))) {
    run(root, 'node', ['tools/registry.mjs', id, '--fixture']);
  }
}

run(root, 'node', ['tools/prepare-cli.mjs']);
run(root + '/hosts/cli', 'pnpm', ['typecheck']);
run(root + '/hosts/cli', 'pnpm', ['test']);
// Only scratch checkouts created by these child processes are disposable.
process.env.MATRIX_DISPOSABLE = process.env.MATRIX_KEEP === '1' ? '0' : '1';
const failures = [];
const port = Number(process.env.MATRIX_PORT ?? 4520);
const workers = Number(process.env.MATRIX_WORKERS ?? 1);

if (
  !Number.isSafeInteger(workers) ||
  workers < 1 ||
  workers > 7 ||
  !Number.isSafeInteger(port) ||
  port < 1024 ||
  port > 65500
)
  throw Error('Invalid matrix settings');
// Keep separate checkouts, browser outputs and ports for each verification.
if (focused) {
  if (names.length !== 1 || names[0] !== 'next-supabase')
    throw Error('Use pnpm test:consumer ' + focused);

  run(root, 'node', [
    'tools/verify.mjs',
    'next-supabase',
    String(port),
    focused,
  ]);

  process.exit(0);
}

const jobs = names.flatMap((name, index) => [
  {
    label: name + '-timeline-only',
    args: [
      'tools/verify.mjs',
      name,
      String(port + 5 * names.length + index),
      '--timeline-only',
    ],
  },
  {
    label: name + '-editor-only',
    args: [
      'tools/verify.mjs',
      name,
      String(port + 4 * names.length + index),
      '--editor-only',
    ],
  },
  {
    label: name + '-properties-only',
    args: [
      'tools/verify.mjs',
      name,
      String(port + 3 * names.length + index),
      '--properties-only',
    ],
  },
  { label: name, args: ['tools/verify.mjs', name, String(port + index)] },
  {
    label: name + '-entity-only',
    args: [
      'tools/verify.mjs',
      name,
      String(port + names.length + index),
      '--entity-only',
    ],
  },
  {
    label: name + '-filters-only',
    args: [
      'tools/filters-independent.mjs',
      name,
      String(port + 2 * names.length + index),
    ],
  },
]);
// Verify independent installs before testing the combined previews.
function priority(job) {
  if (job.label.endsWith('-timeline-only')) return 0;
  if (job.label.endsWith('-editor-only')) return 1;
  return 2;
}

jobs.sort((a, b) => priority(a) - priority(b));

async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const child = spawn('node', job.args, { stdio: 'inherit' });
    const code = await new Promise((resolve) => child.once('exit', resolve));
    if (code !== 0) failures.push(job.label);
  }
}

await Promise.all(Array.from({ length: workers }, worker));
run(root, 'node', ['tools/upgrade.mjs']);

if (names.some((name) => !name.startsWith('tanstack-')))
  run(root, 'node', ['tools/table-upgrade.mjs']);

if (failures.length) throw Error('Failed: ' + failures.join(', '));

if (names.includes('next-supabase')) {
  run(root, 'node', ['tools/timeline-upgrade.mjs']);
  run(root, 'node', ['tools/timeline-pairs.mjs']);
  run(root, 'node', ['tools/editor-upgrade.mjs']);
  run(root, 'node', ['tools/properties-upgrade.mjs']);
  run(root, 'node', ['tools/entity-upgrade.mjs']);
  run(root, 'node', ['tools/entity-pairs.mjs']);
  run(root, 'node', ['tools/table-independent.mjs']);
  run(root, 'node', ['tools/filters-upgrade.mjs']);
}

run(root, 'node', ['tools/entity-evidence.mjs', '--editor', ...names]);
run(root, 'node', ['tools/entity-evidence.mjs', ...names]);
run(root, 'node', ['tools/entity-evidence.mjs', '--properties', ...names]);

run(root, 'node', ['tools/entity-evidence.mjs', '--timeline', ...names]);
