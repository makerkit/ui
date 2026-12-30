import fs from 'node:fs';
import { gzipSync } from 'node:zlib';

import { write } from './shared.mjs';
export async function measureEntities(browser, url) {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });

  p.setDefaultTimeout(12000);
  const cdp = await p.context().newCDPSession(p);
  const button = (name) => p.getByRole('button', { name, exact: true });
  const click = (name) => button(name).click();
  const options = p.getByRole('option');
  const search = p.getByRole('combobox');

  async function measure(action) {
    const start = performance.now();
    await action();

    await p.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done(null))),
        ),
    );

    return Math.round(performance.now() - start);
  }

  async function heap() {
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize;
  }

  await p.goto(new URL('/entity-picker', url).href);
  await button('Account owner').filter({ hasText: 'Sarah Mitchell' }).waitFor();
  await click('Scenarios');

  const result = {
    chromium: browser.version(),
    local: [],
    initialHeap: await heap(),
  };

  const commits = async () =>
    Number(await p.locator('[data-batches]').getAttribute('data-commits'));

  for (const size of [100, 1000, 10000]) {
    await click(size + ' local');
    const before = await commits();

    const open = await measure(async () => {
      await click('Local accounts');
      await options.first().waitFor();
    });

    const rendered = await options.count();
    const opened = await commits();

    const filter = await measure(async () => {
      await search.fill('000071');
      await options.filter({ hasText: '000071' }).waitFor();
    });

    const filtered = await commits();

    result.local.push({
      size,
      open,
      rendered,
      filter,
      ...(filtered
        ? { openCommits: opened - before, filterCommits: filtered - opened }
        : {}),
    });

    await p.keyboard.press('Escape');
  }

  result.reopenFive = await measure(async () => {
    for (let i = 0; i < 5; i++) {
      await click('Local accounts');
      await options.first().waitFor();
      await p.keyboard.press('Escape');
    }
  });

  result.remote = await measure(async () => {
    await click('100000 accounts');
    await options.first().waitFor();
    for (const text of ['4', '42', '421', '4210']) await search.fill(text);
    await options.filter({ hasText: '004210' }).waitFor();
  });

  result.remoteCount = await options.count();
  await search.fill('800');
  await p.locator('[data-requests="3"]').waitFor();
  await p.keyboard.press('Escape');
  await click('Switch team');
  await p.locator('[data-aborts="1"]').waitFor();
  result.requests = await p.locator('[data-batches]').innerText();

  result.selected = await measure(async () => {
    await click('Review accounts');
    await button('Apply').waitFor();
  });

  await p.keyboard.press('Escape');
  result.afterHeap = await heap();

  result.table = await measure(async () => {
    await click('100 cells');
    await p.locator('tbody tr').nth(99).waitFor();
  });

  result.board = await measure(async () => {
    await click('300 cards');
    await p.locator('[data-card]').nth(299).waitFor();
  });

  const files = fs.readdirSync('components/entity-picker/src');

  result.sourceGzip = gzipSync(
    files
      .map((file) =>
        fs.readFileSync('components/entity-picker/src/' + file, 'utf8'),
      )
      .join('\n'),
  ).length;

  write('artifacts/entity-performance.json', result);
  console.log(result);
  await p.close();
}
