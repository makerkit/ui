import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

import { root, run } from './shared.mjs';

// Nitro evaluates production-only environment checks on the first request.
export async function checkStartServer(
  web,
  port,
  env,
  entityOnly = false,
  propertiesOnly = false,
  editorOnly = false,
  timelineOnly = false,
) {
  const origin = 'http://127.0.0.1:' + port;

  const scenario = [
    {
      enabled: timelineOnly,
      path: '/timeline',
      content: /Renewal history/,
      spec: 'timeline.spec.ts',
      pattern: 'standalone timeline',
    },
    {
      enabled: editorOnly,
      path: '/editor',
      content: /Launch notes/,
      spec: 'editor.spec.ts',
      pattern: 'independent editor',
    },
    {
      enabled: propertiesOnly,
      path: '/properties',
      content: /INV-1042/,
      spec: 'properties.spec.ts',
      pattern: 'invoice review',
    },
    {
      enabled: entityOnly,
      path: '/entity-picker',
      content: /Acme Studio/,
      spec: 'entity-picker.spec.ts',
      pattern: 'keyboard, draft',
    },
    {
      enabled: true,
      path: '/kanban',
      content: /Fjord Labs/,
      spec: 'board.spec.ts',
      pattern: 'selects filter recruiters',
    },
  ].find((item) => item.enabled);

  const child = spawn(
    process.execPath,
    ['--env-file=.env', '.output/server/index.mjs'],
    {
      cwd: web,
      stdio: 'inherit',
      env: { ...process.env, ...env, HOST: '127.0.0.1', PORT: String(port) },
    },
  );

  const exited = once(child, 'exit');

  try {
    const deadline = Date.now() + 30000;
    let response;

    while (!response) {
      try {
        response = await fetch(origin + scenario.path, {
          signal: AbortSignal.timeout(15000),
        });
      } catch (error) {
        if (
          child.exitCode !== null ||
          Date.now() >= deadline ||
          error.cause?.code !== 'ECONNREFUSED'
        )
          throw error;

        await delay(250);
      }
    }

    assert.equal(response.status, 200);

    assert.match(await response.text(), scenario.content);

    run(
      root,
      'pnpm',
      [
        'test:browser',
        scenario.spec,
        '-g',
        scenario.pattern,
        '--output=test-results/production-' + port,
      ],
      {
        BOARD_URL: origin,
        TIMELINE_ONLY: timelineOnly ? '1' : '0',
        EDITOR_ONLY: editorOnly ? '1' : '0',
        PROPERTIES_ONLY: propertiesOnly ? '1' : '0',
        CUSTOM: '1',
      },
    );
  } finally {
    child.kill();
    await exited;
  }
}
