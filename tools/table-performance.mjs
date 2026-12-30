import { write } from './shared.mjs';
export async function measureTable(
  browser,
  url,
  output = 'artifacts/table-performance.json',
) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });

  const session = await page.context().newCDPSession(page);
  const results = [];

  async function choose(name, value) {
    await page.getByRole('combobox', { name, exact: true }).click();
    await page.getByRole('option', { name: value, exact: true }).click();
  }

  const button = (name) => page.getByRole('button', { name, exact: true });

  async function measure(workload, action) {
    const start = performance.now();
    await action();

    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        ),
    );

    const ms = Math.round(performance.now() - start);
    await session.send('HeapProfiler.collectGarbage');

    results.push({
      workload,
      ms,
      heap: (await session.send('Runtime.getHeapUsage')).usedSize,
      rows: await page.locator('[data-row]').count(),
      cells: await page.locator('tbody td').count(),
    });
  }

  await page.goto(new URL('/data-table', url).href);
  await page.waitForSelector('[data-table-ready=true]');
  await measure('50 × 10', () => button('Scenarios').click());

  for (const scenario of ['100 × 20', '500 custom', 'Many columns', '50 × 10'])
    await measure(scenario, () => choose('Scenario', scenario));

  await measure('six sorts and filters', async () => {
    for (const value of ['F', 'Fi', 'Fj', 'Fjo', 'Fjord', '']) {
      await page.getByLabel('Filter', { exact: true }).fill(value);
      await page.locator('thead button').first().click();
    }
  });

  await measure('resize 100px', async () => {
    const handle = await page
      .getByLabel('Resize Field 1', { exact: true })
      .boundingBox();

    await page.mouse.move(handle.x + 2, handle.y + 10);
    await page.mouse.down();
    await page.mouse.move(handle.x + 102, handle.y + 10, { steps: 30 });
    await page.mouse.up();
  });

  await measure('100k server', async () => {
    await button('Customers').click();
    await choose('Dataset', '100,000 customers');
  });

  await measure('select 99600', async () => {
    await page.getByLabel('Select page').click();
    await button('Select all 99,600 matching').click();
  });

  await measure('ten exclusions', async () => {
    for (let i = 0; i < 10; i++)
      await page.getByLabel('Select ' + i, { exact: true }).click();
  });

  await measure('stacked', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForSelector('table.block');
  });

  console.table(results);
  write(output, { browser: browser.version(), results });
  await page.close();
}
