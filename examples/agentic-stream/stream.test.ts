import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';

import { chromium } from '@playwright/test';

import { startServer } from './server.ts';

let server: Awaited<ReturnType<typeof startServer>>;
let url: string;

before(async () => {
  server = await startServer(0);
  const local = server.resolvedUrls?.local[0];
  assert.ok(local);
  url = local;
});

after(async () => {
  await server?.close();
});

function post(value: unknown, cookie = '') {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(value),
  };
}

void test('HTTP replay, ownership, stale revisions and one decision per request', async () => {
  const create = await fetch(
    url + 'api/runs',
    post({ notes: '• Review draft\n- Review draft\nWalk through café ☕' }),
  );

  assert.equal(create.status, 201);
  const { id } = await create.json();
  const run = url + 'api/runs/' + String(id);
  const cookie = create.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie);
  const headers = { cookie };
  assert.equal((await fetch(run + '/events')).status, 404);

  assert.equal(
    (await fetch(run + '/events?after=999', { headers })).status,
    400,
  );

  const stream = await fetch(run + '/events?after=0', { headers });
  assert.match(stream.headers.get('content-type') ?? '', /x-ndjson/u);
  const body = stream.body?.getReader();
  assert.ok(body);
  const first = await body.read();
  assert.match(new TextDecoder().decode(first.value), /"sequence":1/u);
  await body.cancel();

  async function events(cursor: number) {
    const response = await fetch(run + '/events?after=' + String(cursor), {
      headers,
    });

    return (await response.text())
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((row) => JSON.parse(row));
  }

  const tail = await events(1);

  assert.deepEqual(
    tail.map((row) => row.sequence),
    [2, 3, 4, 5, 6],
  );

  const request = tail.at(-1);
  assert.equal(request.type, 'request');
  const key = { id: request.id, revision: 0, decision: 'approved' };

  const decide = (value: unknown) =>
    fetch(run + '/decision', post(value, cookie));

  assert.equal((await decide({ ...key, revision: 1 })).status, 409);
  assert.equal((await decide({ ...key, id: 'another' })).status, 409);

  await assert.rejects(
    decide({ ...key, dropReply: true }).then((response) => response.json()),
  );

  const receipt = await fetch(run + '/receipt?id=' + String(key.id), {
    headers,
  });

  const expected = {
    ...key,
    revision: 1,
    checklist: '- [ ] Review draft\n- [ ] Walk through café ☕\n',
  };

  assert.deepEqual(await receipt.json(), expected);
  assert.deepEqual(await (await decide(key)).json(), expected);
  assert.equal((await decide({ ...key, decision: 'denied' })).status, 409);

  assert.deepEqual(
    (await events(6)).map((row) => row.type),
    ['decision', 'finish'],
  );
});

void test('React reconnects from its cursor, checks an unknown result and restores the saved checklist', async () => {
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(12000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const streams: string[] = [];

    page.on('request', (req) => {
      const path = new URL(req.url());
      if (path.pathname.endsWith('/events')) streams.push(path.search);
    });

    const button = (name: string) => page.getByRole('button', { name });
    await page.goto(url);
    await button('Prepare checklist').click();
    await page.getByText(/Event [1-9]/u).waitFor();
    await button('Disconnect').click();
    await page.getByRole('alert').waitFor();
    await button('Reconnect').click();
    await button('Save checklist').waitFor();
    assert.equal(streams[0], '?after=0');
    assert.match(streams[1] ?? '', /^\?after=[1-9]/u);
    const text = await page.getByRole('log').innerText();
    assert.equal(text.match(/Confirm launch date/gu)?.length, 1);
    await page.getByLabel('Drop the reply').check();
    await button('Save checklist').click();
    await button('Check receipt').waitFor();
    assert.equal(await button('Save checklist').count(), 0);
    await button('Check receipt').click();
    await page.getByText('Checklist saved').waitFor();
    await page.setViewportSize({ width: 375, height: 790 });
    await page.reload();
    await page.getByText('Checklist saved').waitFor();
    const pending = page.waitForEvent('download');
    await page.getByText('Download Markdown').click();
    const download = await pending;
    assert.equal(download.suggestedFilename(), 'tasks.md');

    assert.match(
      await readFile(await download.path(), 'utf8'),
      /- \[ \] Share the recording/u,
    );

    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );

    await page.getByText('Start over').click();
    await page.getByLabel('Source notes').fill('Review cost');
    await button('Prepare checklist').click();
    await button('Discard').click();
    await page.getByText('Checklist discarded').waitFor();
    assert.equal(await page.getByText('Download Markdown').count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
