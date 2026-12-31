import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

import { component } from './component.mjs';
import { json, root, write } from './shared.mjs';

const installer = join(root, 'tools/install-void.mjs');

// The files the installer reads and edits in a Void Cloudflare kit.
function disposableKit(t) {
  const kit = mkdtempSync(join(tmpdir(), 'kit-install-'));
  t.after(() => rmSync(kit, { recursive: true, force: true }));

  write(join(kit, 'package.json'), {
    name: 'void-cloudflare-saas-kit',
    version: component.kits['void-cloudflare'][0] + '.0.0',
  });

  write(join(kit, 'apps/web/package.json'), { dependencies: {} });

  write(
    join(kit, 'apps/web/vite.config.ts'),
    "const compilerRuntime = ['react/compiler-runtime'];\n",
  );

  write(join(kit, 'apps/web/styles/globals.css'), '');

  write(join(kit, 'packages/ui/package.json'), {
    exports: Object.fromEntries(
      component.uiExports.map((name) => ['./' + name, './' + name + '.tsx']),
    ),
  });

  return kit;
}

const install = (cwd, folder) =>
  execFileSync(process.execPath, [installer, folder, 'kanban'], {
    cwd,
    encoding: 'utf8',
  });

await test('installed packages carry the kit setup and describe where they are', (t) => {
  const kit = disposableKit(t);
  install(kit, '.');
  const dir = join(kit, 'packages/kanban');
  const readme = readFileSync(join(dir, 'README.md'), 'utf8');

  // Without these the kit checks the package against the Worker's types only.
  assert.equal(
    json(join(dir, 'tsconfig.json')).extends,
    '@kit/tsconfig/isomorphic.json',
  );

  assert.equal(
    json(join(dir, 'package.json')).devDependencies['@kit/tsconfig'],
    'workspace:*',
  );

  assert.ok(!readme.includes('packages/ui/src/plugins'));
  assert.match(readme, /workspace package in `packages\/kanban`/);
});

await test('the workspace installer gives the same files from any directory', (t) => {
  const inside = disposableKit(t);
  const outside = disposableKit(t);

  const output = install(inside, '.');
  install(root, outside);

  assert.match(output, /@kit\/kanban/);

  assert.equal(
    json(join(inside, 'apps/web/package.json')).dependencies['@kit/kanban'],
    'workspace:*',
  );

  for (const name of ['package.json', 'README.md', 'src/index.ts']) {
    const file = join('packages/kanban', name);

    assert.equal(
      readFileSync(resolve(inside, file), 'utf8'),
      readFileSync(resolve(outside, file), 'utf8'),
      name,
    );
  }
});
