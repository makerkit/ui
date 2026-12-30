import { spawnSync } from 'node:child_process';
import { realpathSync, statSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { json } from 'node:stream/consumers';

const root = resolve(import.meta.dirname, '../..');
const { cwd, tool_input: input } = await json(process.stdin);
const path = input?.file_path;
if (typeof path !== 'string' || !/\.[cm]?[jt]sx?$/.test(path)) process.exit(0);

const target = resolve(cwd ?? root, path);
if (!statSync(target, { throwIfNoEntry: false })?.isFile()) process.exit(0);

const file = relative(root, realpathSync(target));
if (isAbsolute(file) || file.startsWith('..' + sep)) process.exit(0);

const ignored = spawnSync('git', ['check-ignore', '-q', '--', file], {
  cwd: root,
});

if (ignored.status === 0) process.exit(0);

// Use the installed CLI directly so edits never trigger a dependency install.
const vp = resolve(root, 'node_modules/vite-plus/bin/vp');

// Keep the filename out of the shell, including when it starts with a dash.
function check(...args) {
  const result = spawnSync(process.execPath, [vp, ...args, './' + file], {
    cwd: root,
    encoding: 'utf8',
    timeout: 40_000,
  });

  if (result.status === 0) return;

  const message = [result.error?.message, result.stdout, result.stderr]
    .filter(Boolean)
    .join('\n')
    .trim();

  console.error(`vp ${args[0]} failed for ${file}\n${message.slice(0, 4000)}`);
  // PostToolUse sends stderr back to Claude on exit 2. Run both checks first.
  process.exitCode = 2;
}

check('check', '--continue-on-error');

if (/^components\/[^/]+\/src\//.test(file.split(sep).join('/'))) {
  check(
    'lint',
    '--config',
    'tools/lint/void.vite.config.ts',
    '--deny-warnings',
    '-f',
    'unix',
  );
}
