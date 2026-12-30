import { expect, test, type Page } from '@playwright/test';

async function open(page: Page) {
  await page.goto('/data-table');
  await expect(page.locator('[data-table-ready=true]')).toBeVisible();
}

async function choose(page: Page, control: string, value: string) {
  const trigger = page.getByRole('combobox', { name: control, exact: true });

  if (control.startsWith('Pin ')) {
    await trigger.press(value === 'Left' ? 'l' : 'r');
    await expect(trigger).toContainText(value);
    return;
  }

  await trigger.click();
  await page.getByRole('option', { name: value, exact: true }).click();
}

test('column drag, reset, cross-tab storage and responsive pin suspension', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await open(page);
  const second = await context.newPage();
  await open(second);
  await page.bringToFront();
  const control = page.getByRole('button', { name: /Columns/ });
  await control.click();
  const from = page.locator('[draggable=true]').filter({ hasText: 'Value' });

  const to = page
    .locator('[draggable=true]')
    .filter({ hasText: 'Opportunity' });

  await from.locator('.cursor-grab').dragTo(to.locator('.cursor-grab'));
  await expect(second.locator('thead th').nth(2)).toContainText('Value');
  await choose(page, 'Pin Opportunity', 'Left');
  await choose(page, 'Pin Value', 'Left');
  await choose(page, 'Pin Owner', 'Right');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(control).toBeFocused();
  const pin = page.locator('tbody tr').first().locator('td').nth(1);
  await expect(pin).toHaveCSS('backdrop-filter', /blur/);
  await expect(pin).toHaveCSS('left', '42px');

  await page.getByRole('region', { name: 'Opportunities' }).evaluate((el) => {
    el.style.width = '700px';
  });

  await expect(pin).toHaveCSS('left', 'auto');

  await page.getByRole('region', { name: 'Opportunities' }).evaluate((el) => {
    el.style.width = '1120px';
  });

  await expect(pin).toHaveCSS('left', '42px');
  await control.click();
  await page.getByText('Restore defaults').click();
  await expect(second.locator('thead th').nth(2)).toContainText('Opportunity');
});

test('page sizes, selection invalidation, grouping and retry', async ({
  page,
}) => {
  await open(page);
  await choose(page, 'Rows', '10');
  await expect(page.locator('[data-row]')).toHaveCount(10);
  await page.getByLabel('Select page').check();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByText('10 selected')).toBeVisible();
  await choose(page, 'Owner filter', 'Ada Lin');
  await expect(page.getByText('10 selected')).toHaveCount(0);
  await expect(page.getByText(/Page 1 ·/)).toBeVisible();
  await page.getByRole('button', { name: 'Transactions', exact: true }).click();
  await page.getByText(/Category totals/).click();
  await expect(page.locator('[data-row]')).toHaveCount(4);
  await page.getByRole('button', { name: /Subscription \(7\)/ }).click();
  await expect(page.locator('[data-row]')).toHaveCount(11);
  await page.getByRole('button', { name: 'Customers', exact: true }).click();
  const dataset = page.getByRole('combobox', { name: 'Dataset' });
  await expect(dataset).toHaveAttribute('data-source', 'customers');
  await dataset.press('Enter');

  await expect(
    page.getByRole('option', { name: 'Empty workspace' }),
  ).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dataset).toBeFocused();
  await page.getByText('Simulate outage').click();
  await expect(page.getByText('Could not load customers')).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.locator('[data-row]')).toHaveCount(50);
});

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('edit and inspect details on a stacked deal', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Edit Stage Lead' }).first().tap();
    await page.getByRole('combobox', { name: 'Stage', exact: true }).tap();
    await page.getByRole('option', { name: 'Won', exact: true }).tap();
    await page.getByRole('button', { name: 'Save', exact: true }).tap();
    await page.getByRole('button', { name: 'Open Fjord Labs' }).tap();
    await expect(page.getByRole('dialog')).toContainText('Won');
  });
});

test('compact sorting and column controls stay aligned and report active sorting', async ({
  page,
}) => {
  await open(page);
  const sort = page.getByRole('combobox', { name: 'Sort records' });
  const columns = page.getByRole('button', { name: 'Columns', exact: true });
  const left = (await sort.boundingBox())!;
  const right = (await columns.boundingBox())!;
  await expect(sort.locator('..')).toHaveCSS('height', '32px');
  expect(left.height).toEqual(right.height);
  expect(right.x + right.width - left.x).toBeLessThanOrEqual(64);
  await sort.click();
  await page.getByRole('option', { name: 'Value ↓' }).click();
  await expect(sort.getByText('1')).toBeVisible();
  await sort.click();
  await page.getByRole('option', { name: 'Clear sorting' }).click();
  await expect(sort.getByText('1')).toHaveCount(0);
  await columns.click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('stacked directory cards reuse cells and keep server page sizes and selection', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page.getByRole('button', { name: 'CRM toolbar' }).click();
  const table = page.getByRole('region', { name: 'CRM customers' });
  const cards = table.locator('[data-slot="data-table-card"]');
  await expect(cards).toHaveCount(12);

  await expect(cards.first().getByRole('link')).toHaveAttribute(
    'href',
    /^mailto:/,
  );

  await table.locator('tbody').getByRole('checkbox').first().press('Space');
  await expect(cards.first()).toContainText('Selected');
  const pager = table.getByRole('navigation');
  const rows = pager.getByRole('combobox', { name: 'Rows' });
  await rows.press('Enter');
  await expect(page.getByRole('option')).toHaveText(['12', '24', '48']);
  await page.getByRole('option', { name: '24' }).click();
  await expect(cards).toHaveCount(24);
  await pager.getByRole('button', { name: 'Next' }).press('Enter');
  await expect(pager).toContainText('Page 2');
  await expect(cards.first()).not.toContainText('Selected');
  await pager.getByRole('button', { name: 'Previous' }).click();
  await expect(cards.first()).toContainText('Selected');
  await table.getByRole('button', { name: 'Show table' }).click();
  await expect(cards).toHaveCount(0);

  await expect(
    table.locator('tbody').getByRole('checkbox').first(),
  ).toBeChecked();
});

test('CRM toolbar keeps server paging, header sorting, resize, scoped selection and narrow layouts', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 850 });
  await open(page);
  await page.getByRole('button', { name: 'CRM toolbar' }).click();
  const table = page.getByRole('region', { name: 'CRM customers' });
  await expect(table.getByRole('button', { name: 'Columns' })).toHaveCount(0);
  const width = table.getByRole('separator', { name: 'Resize Customer' });
  await width.press('ArrowRight');
  await expect(width).toHaveAttribute('aria-valuenow', '194');
  await table.getByRole('button', { name: 'Sort Customer' }).click();

  await expect(table.locator('th[aria-sort=ascending]')).toContainText(
    'Customer',
  );

  await table.getByRole('button', { name: 'Most seats' }).click();

  await expect(table.locator('th[aria-sort=descending]')).toContainText(
    'Seats',
  );

  await table.getByLabel('Select page').check();
  await table.getByRole('button', { name: 'Next' }).click();
  await expect(table).toContainText('Page 2');
  await expect(table).toContainText('12 selected');
  await page.setViewportSize({ width: 390, height: 844 });
  await table.getByRole('button', { name: 'Show table' }).click();
  await expect(width).toHaveAttribute('aria-valuenow', '194');
  await table.getByRole('button', { name: 'Show cards' }).click();
  await expect(width).toHaveCount(0);
  await expect(table).toContainText('Page 2');
  await table.getByRole('button', { name: 'Trials only' }).click();
  await expect(table).not.toContainText('12 selected');
  await expect(table).toContainText('Page 1');
});
