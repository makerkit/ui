import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

import { selected } from './component.mjs';
import { root, snapshot, write, run, json } from './shared.mjs';
export function install(
  name,
  folder,
  stage = root + '/artifacts',
  id = 'kanban',
  existing,
) {
  // Matrix consumers have a unique, newly allocated directory. Never
  // register an existing folder, a development host or a sibling for removal.
  if (!existing && process.env.MATRIX_DISPOSABLE === '1') {
    assert.match(folder, /^[a-z][a-z-]+-\d+$/);
    const path = root + '/hosts/' + folder;
    fs.mkdirSync(path);

    process.once('exit', () =>
      fs.rmSync(path, { recursive: true, force: true, maxRetries: 3 }),
    );
  }

  const cwd =
    existing ?? snapshot(name, folder, process.env.MATRIX_DISPOSABLE === '1');

  const [entry] = selected(id, name);
  const before = json(cwd + '/apps/web/package.json');
  const tmp = fs.mkdtempSync(root + '/hosts/session-');

  process.once('exit', () =>
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }),
  );

  write(tmp + '/makerkit-username', 'local-pilot');

  const env = {
    TMPDIR: tmp,

    STAGE: stage,
    MAKERKIT_PACKAGE_RUNNER: 'env HOME=' + process.env.HOME + ' npx --yes',
    MAKERKIT_CODEMODS_PATH: root + '/hosts/plugins-codemods',
    MAKERKIT_PLUGINS_REGISTRY_URL: 'https://makerkit.dev/catalog.json',
    PILOT_HOME: tmp,
  };

  run(
    cwd,
    'node',
    [
      '--import',
      root + '/tools/stage.mjs',
      ...(existing
        ? [root + '/tools/add-next.mjs']
        : [root + '/hosts/cli/dist/index.mjs', 'plugins', 'add']),
      id,
    ],
    env,
  );

  const variant = name === 'void-internal-tools' ? 'internal-tools' : name;
  const major = parseInt(json(cwd + '/package.json').version);

  const item = json(
    stage + '/r/' + variant + '/v' + major + '/' + id + '.json',
  );

  for (const file of item.files)
    assert.equal(
      fs.readFileSync(cwd + '/' + file.target, 'utf8'),
      file.content,
      file.target,
    );

  const web = cwd + '/apps/web/package.json';
  assert.equal(json(web).dependencies[entry.packageName], 'workspace:*');
  const after = json(web);
  delete after.dependencies[entry.packageName];
  assert.deepEqual(after, before);
  const app = createRequire(web);

  assert.equal(
    app.resolve(entry.packageName),
    cwd + '/' + entry.destination + '/src/index.ts',
  );

  for (const dep of ['react', 'react-dom']) {
    const pkg = createRequire(app.resolve(entry.packageName));
    assert.equal(pkg.resolve(dep), app.resolve(dep));

    if (entry.runtime === '@tanstack/react-form') {
      // Form imports React. Its store owns the React DOM peer. Resolving a
      // phantom dependency from Form can pick up an unrelated hoisted copy.
      const form = createRequire(pkg.resolve(entry.runtime));

      const peers = json(
        pkg.resolve(entry.runtime + '/package.json'),
      ).peerDependencies;

      assert.ok(peers.react);

      if (dep === 'react' || peers[dep])
        assert.equal(form.resolve(dep), app.resolve(dep));

      const store = createRequire(form.resolve('@tanstack/react-store'));
      assert.equal(store.resolve(dep), app.resolve(dep));
    } else if (entry.runtime)
      assert.equal(
        createRequire(pkg.resolve(entry.runtime)).resolve(dep),
        app.resolve(dep),
      );
  }

  if (id === 'editor') {
    const pkg = createRequire(app.resolve(entry.packageName));
    const engine = pkg.resolve('lexical');
    const manifest = json(cwd + '/packages/editor/package.json');

    for (const [dep, version] of Object.entries(manifest.dependencies)) {
      if (!dep.startsWith('@lexical/') && dep !== 'lexical') continue;
      assert.equal(version, '0.54.0');

      const source = pkg.resolve(
        dep === '@lexical/react' ? dep + '/LexicalExtensionComposer' : dep,
      );

      const consumer = createRequire(source);
      assert.equal(consumer.resolve('lexical'), engine);

      if (dep === '@lexical/react')
        for (const peer of ['react', 'react-dom'])
          assert.equal(consumer.resolve(peer), app.resolve(peer));
    }

    if (name === 'void-internal-tools') {
      const ui = createRequire(app.resolve('@kit/ui/button'));
      assert.equal(ui.resolve('lexical'), engine);

      assert.equal(
        ui.resolve('@lexical/react/LexicalComposerContext'),
        pkg.resolve('@lexical/react/LexicalComposerContext'),
      );
    }
  }

  for (const key of entry.subpaths ?? [])
    app.resolve(entry.packageName + '/' + key);

  for (const key of item.meta.workspacePackage.uiExports)
    app.resolve('@kit/ui/' + key);

  return { cwd, env, files: item.files };
}
if (process.argv[1] === import.meta.filename)
  install(process.argv[2], process.argv[3]);

export function installPair(name, folder, first = 'kanban', secondStage) {
  const result = install(name, folder, undefined, first);
  const { cwd, files } = result;

  const read = () =>
    files.map(({ target }) =>
      [
        target,
        'node_modules/.cache/makerkit/bases/' + first + '/' + target,
      ].map((path) => fs.readFileSync(cwd + '/' + path, 'utf8')),
    );

  const snapshotBefore = read();

  const second = install(
    name,
    folder,
    secondStage,
    first === 'kanban' ? 'data-table' : 'kanban',
    cwd,
  );

  assert.deepEqual(read(), snapshotBefore);
  return second;
}
