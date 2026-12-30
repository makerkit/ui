import { write } from './shared.mjs';
export async function measureFilters(browser, url) {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });

  p.setDefaultTimeout(10000);
  const metrics = {};
  const dialog = p.getByRole('dialog');

  const button = (name, root = p) =>
    root.getByRole('button', { name, exact: true });

  const click = (name, root) => button(name, root).click();
  const search = p.getByLabel('Search options');

  async function measure(name, action) {
    const start = performance.now();
    await action();

    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => resolve(null)),
          ),
        ),
    );

    metrics[name] = Math.round(performance.now() - start);
    console.log(name, metrics[name]);
  }

  await p.goto(new URL('/filters', url).href);
  await p.locator('main[data-filters-ready=true]').waitFor();
  await click('Scenarios');
  await p.getByText(/^10000 records/).waitFor();
  await click('Search and filter');

  await measure('open100', async () => {
    await click('Add filter');
    await p.getByLabel('Search properties').waitFor();
  });

  await measure('findField', async () => {
    await p.getByLabel('Search properties').fill('Metric 95');
    await button('Metric 95').waitFor();
  });

  await click('Metric 95');
  await dialog.getByLabel('Value', { exact: true }).fill('500');

  await measure('apply10000', async () => {
    await click('Apply');
    await p.getByText(/^1 records/).waitFor();
  });

  await measure('remove', async () => {
    await click('Remove Metric 95');
    await p.getByText(/^10000 records/).waitFor();
  });

  async function add(name) {
    if (!(await button('Add filter').isVisible()))
      await click('Search and filter');

    await click('Add filter');
    await click(name, dialog);
  }

  await add(
    'Priority level from international enterprise agreements for distributed operations',
  );

  await measure('findOption1000', async () => {
    await search.fill('999');
    await button('Level 999').waitFor();
  });

  await p.keyboard.press('Escape');
  await add('Owner');
  await search.fill('slow');
  await p.waitForTimeout(300);

  await measure('replacePending1000', async () => {
    await search.fill('Otis');
    await button('Otis Cole', dialog).waitFor();
  });

  await p.keyboard.press('Escape');
  await click('Manage views');

  await measure('switch50', async () => {
    await p.getByLabel('Find a view').fill('Segment 42');
    await dialog.getByText('Segment 42', { exact: true }).click();
    await p.getByText(/^1799 records/).waitFor();
  });

  await click('Deals');
  await add('Advanced filter');
  await click('+ Group');

  await measure('nestedGroup', async () => {
    await click(
      '+ Group',
      p.getByRole('region', { name: 'Group 1', exact: true }),
    );

    await p.getByRole('region', { name: 'Group 1.1' }).waitFor();
  });

  await p.keyboard.press('Escape');

  await measure('board', async () => {
    await click('Board');
    await p.locator('[data-card]').first().waitFor();
  });

  await measure('table', async () => {
    await click('Table');
    await p.locator('tbody tr').first().waitFor();
  });

  await click('Customers');
  await p.getByText('100,000 accounts').waitFor();

  await measure('switch100000', async () => {
    await click('Enterprise customers');
    await p.getByText('25,000 accounts').waitFor();
  });

  let requests = 0;

  p.on('request', (r) => {
    if (r.url().includes('/api/filter-demo?')) requests++;
  });

  await measure('rapidSearch', async () => {
    await p.getByRole('searchbox').pressSequentially('team984@');

    await p
      .locator('tbody tr')
      .filter({ hasText: 'team984@' })
      .first()
      .waitFor();
  });

  if (requests !== 1)
    throw Error('Rapid search sent ' + requests + ' requests');

  write('artifacts/filters-performance.json', {
    browser: browser.version(),
    metrics,
    requests,
  });

  await p.close();
}
