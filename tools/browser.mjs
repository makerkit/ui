import { connect } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';

import { selected } from './component.mjs';
import { serve } from './host.mjs';
import { root, run } from './shared.mjs';
// A bound socket can still be minutes away from the first compiled route.
// Fail on an unsuccessful cold request before measuring browser interactions.
export async function compilePreviewRoute(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });

  if (response.status !== 200)
    throw Error(url + ' returned ' + response.status);

  await response.text();
}

export async function browser(
  cwd,
  name,
  port,
  entries = selected(undefined, name),
) {
  const editorOnly = entries.length === 1 && entries[0].id === 'editor';
  const propertiesOnly = entries.length === 1 && entries[0].id === 'properties';

  const suffixes = {
    timeline: '-timeline-only',
    'money-input': '-money-only',
    editor: '-editor-only',
    properties: '-properties-only',
    'entity-picker': '-entity-only',
  };

  const output =
    name + (entries.length === 1 ? (suffixes[entries[0].id] ?? '') : '');

  const next = name.startsWith('next');
  const stop = serve(cwd, name, port);

  try {
    const host = next ? 'localhost' : '127.0.0.1';
    const deadline = Date.now() + 240000;

    while (true) {
      const listening = await new Promise((resolve) => {
        const socket = connect(port, host);

        socket.once('connect', () => {
          socket.destroy();
          resolve(true);
        });

        socket.once('error', () => resolve(false));
      });

      if (listening) break;

      if (Date.now() > deadline)
        throw Error(
          name + ' server did not bind port ' + port + ' within four minutes',
        );

      await delay(500);
    }

    if (next || name.startsWith('void'))
      await compilePreviewRoute(
        'http://' + host + ':' + port + '/' + entries[0].id,
      );

    if (
      process.env.CAPTURE_TIMELINE === '1' &&
      entries.length > 1 &&
      entries.some((c) => c.id === 'timeline')
    ) {
      run(root, 'node', ['tools/timeline-screens.mjs'], {
        KIT: name,
        BOARD_URL: 'http://' + host + ':' + port,
      });
    }

    if (
      process.env.CAPTURE_ENTITY === '1' &&
      entries.some((c) => c.id === 'entity-picker')
    ) {
      run(
        root,
        'pnpm',
        [
          'test:browser',
          'entity-picker.spec.ts',
          '-g',
          'visual entity picker',
          '--update-snapshots=changed',
          '--output=test-results/entity-' + output,
        ],
        { KIT: name, BOARD_URL: 'http://localhost:' + port },
      );
    }

    if (
      process.env.CAPTURE_FILTERS === '1' &&
      entries.some((c) => c.id === 'filters')
    ) {
      run(
        root,
        'pnpm',
        [
          'test:browser',
          'filters.spec.ts',
          '-g',
          'host visual baseline',
          '--update-snapshots=changed',
          '--output=test-results/filter-capture-' + name,
        ],
        { KIT: name, BOARD_URL: 'http://localhost:' + port },
      );
    }

    if (
      process.env.CAPTURE_TABLE === '1' &&
      entries.some((c) => c.id === 'data-table')
    ) {
      run(
        root,
        'pnpm',
        [
          'test:browser',
          'table.spec.ts',
          '-g',
          'visual tables',
          '--update-snapshots=changed',
          '--output=test-results/capture-' + name,
        ],
        { KIT: name, BOARD_URL: 'http://localhost:' + port, CUSTOM: '1' },
      );
    }

    run(
      root,
      'pnpm',
      [
        'test:browser',

        ...entries.map((c) => c.spec),
        ...(entries.some((e) => e.id === 'properties') && !propertiesOnly
          ? ['property-integrations.spec.ts']
          : []),
        ...(entries.some((e) => e.id === 'entity-picker') &&
        entries.some((e) => e.id === 'kanban')
          ? ['entity-project.spec.ts']
          : []),
        ...(entries.some((e) => e.id === 'entity-picker') &&
        entries.some((e) => e.id === 'data-table')
          ? ['entity-workspace.spec.ts']
          : []),
        '--output=test-results/' + output,
      ],
      {
        TIMELINE_ONLY:
          entries.length === 1 && entries[0].id === 'timeline' ? '1' : '0',
        EDITOR_CANVAS: '1',
        EDITOR_ONLY: editorOnly ? '1' : '0',
        PROPERTIES_ONLY: propertiesOnly ? '1' : '0',
        KIT: name,
        BOARD_URL: 'http://localhost:' + port,
        CUSTOM: '1',
      },
    );
  } finally {
    stop();
  }
}
