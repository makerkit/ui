import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { resolve, dirname } from 'node:path';

import pins from './pins.json' with { type: 'json' };
export const root = resolve(import.meta.dirname, '..');
export const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
// Keep the upgrade fixture older than the current release, including prereleases.
export function predecessorManifest(content) {
  const manifest = JSON.parse(content);
  manifest.version = '0.0.9';
  return JSON.stringify(manifest, null, 2) + '\n';
}
export function write(file, data) {
  fs.mkdirSync(dirname(file), { recursive: true });

  fs.writeFileSync(
    file,
    typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n',
  );
}
export function run(cwd, cmd, args, env = {}) {
  execFileSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', ...env },
  });
}
export const source = resolve(process.env.KIT_SOURCES ?? '..');
export function snapshot(name, folder = name, allocated = false) {
  const [repo, revision] = pins[name];
  const cwd = resolve('hosts', folder);

  if (allocated || !fs.existsSync(cwd)) {
    fs.mkdirSync(dirname(cwd), { recursive: true });

    run(root, 'git', [
      'clone',
      '-q',
      // Short-lived matrix jobs can borrow pinned objects read-only.
      allocated ? '--shared' : '--no-hardlinks',
      '--no-checkout',
      resolve(source, repo),
      cwd,
    ]);

    run(cwd, 'git', ['checkout', '-q', '--detach', revision]);
  }
  // A source archive in the sole local development host has no checkout. Never accept it for release jobs.
  if (
    process.argv[2] === 'dev' &&
    process.argv[1] === resolve(root, 'tools/host.mjs') &&
    !allocated &&
    name === 'next-supabase' &&
    folder === name &&
    !fs.existsSync(cwd + '/.git/HEAD') &&
    fs.existsSync(cwd + '/.archive-revision') &&
    fs.readFileSync(cwd + '/.archive-revision', 'utf8').trim() === revision
  )
    return cwd;

  if (
    execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd,
      encoding: 'utf8',
    }).trim() !== revision
  )
    throw Error('Wrong host revision. Rename ' + cwd + ' and retry.');

  return cwd;
}
