import fs from 'node:fs';

import { components, optimizerEntries } from './component.mjs';
import { snapshot, run } from './shared.mjs';
const cli = snapshot('cli');
const mods = snapshot('plugins-codemods');
const handoff = snapshot('makerkit');

run(handoff, 'pnpm', [
  '--filter',
  '@makerkit/handoff',
  'install',
  '--frozen-lockfile',
  '--ignore-scripts',
]);

run(handoff, 'pnpm', ['--filter', '@makerkit/handoff', 'build']);
fs.copyFileSync('tools/pilot.ts.template', cli + '/src/pilot.ts');
const config = cli + '/tsdown.config.js';

fs.writeFileSync(
  config,
  fs
    .readFileSync(config, 'utf8')
    .replace(
      "entry: ['src/index.ts']",
      "entry: ['src/index.ts','src/pilot.ts']",
    ),
);

for (const component of components)
  for (const variant of Object.keys(component.kits)) {
    const dir = mods + '/codemods/' + variant + '/' + component.id;
    fs.mkdirSync(dir, { recursive: true });

    let workflow = fs
      .readFileSync('tools/workflow.yaml', 'utf8')
      .replaceAll('{{id}}', component.id);

    const entries = optimizerEntries(variant, component);

    if (variant === 'void-cloudflare' || variant === 'internal-tools') {
      const args = entries
        .map((entry) => "'" + entry.replaceAll("'", "'\\''") + "'")
        .join(' ');

      const code = fs
        .readFileSync('tools/void.cjs', 'utf8')
        .trim()
        .replaceAll("'", "'\\''")
        .split('\n')
        .map((line) => '          ' + line)
        .join('\n');

      workflow += `      - name: Include workspace styles and optimize dependencies on both runtimes
        run: |
          node -e '
${code}
          ' optimize ${component.id} ${args}
`;
    }

    fs.writeFileSync(dir + '/workflow.yaml', workflow);

    fs.writeFileSync(
      dir + '/codemod.yaml',
      `schema_version: "1.0"
name: "@makerkit/${variant}-${component.id}"
version: "0.1.0"
description: "Wire the ${component.id} workspace package"
author: MakerKit
workflow: workflow.yaml
category: migration
targets:
  languages: ["typescript"]
`,
    );
  }

const workspace = cli + '/pnpm-workspace.yaml';

if (!fs.readFileSync(workspace, 'utf8').includes('allowBuilds:'))
  fs.appendFileSync(workspace, '\nallowBuilds:\n  esbuild: false\n');

run(cli, 'pnpm', ['install', '--frozen-lockfile', '--ignore-scripts']);
run(cli, 'pnpm', ['build']);
