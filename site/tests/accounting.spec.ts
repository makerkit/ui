import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const navigate = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Workspace' })
    .getByRole('link', { name })
    .click();

test('revise a draft invoice, post a partial payment and filter the register', async ({
  page,
}) => {
  await page.goto('/screens/accounting');
  await button(page, 'New invoice').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Customer').fill('Bay Goods');
  await dialog.getByLabel('Description 1').fill('Window design');
  await dialog.getByLabel('Quantity 1').fill('2');
  const price = dialog.getByLabel('Unit price 1');
  await price.pressSequentially('123.45');
  await price.blur();
  await price.focus();
  await expect(price).toHaveValue('123.45');
  await button(page, 'Add line').click();
  await dialog.getByLabel('Description 2').fill('Travel');
  await dialog.getByLabel('Unit price 2').fill('10.01');
  await expect(dialog).toContainText('$256.91');
  await button(page, 'Save draft').click();
  await expect(dialog).toContainText('Draft total');
  await button(page, 'Edit draft').click();
  await dialog.getByLabel('Quantity 1').fill('3');
  await button(page, 'Approve invoice').click();
  await expect(dialog).toContainText('$380.36');
  const payment = dialog.getByLabel('Payment amount');
  await payment.fill('381');
  await expect(button(page, 'Record payment')).toBeDisabled();
  await payment.fill('80.35');
  await button(page, 'Record payment').click();
  await expect(dialog).toContainText('Part paid');
  await expect(dialog).toContainText('$300.01');
  await page.keyboard.press('Escape');
  await button(page, 'Search and filter').click();
  await page.getByPlaceholder('Search invoices…').fill('Bay Goods');
  await expect(page.locator('[data-row]')).toHaveCount(1);
  await expect(page.locator('[data-row]')).toContainText('Part paid');
  await navigate(page, 'Profit and loss');

  await expect(
    page
      .getByText('Net profit', { exact: false })
      .filter({ hasText: '$69,722.36' }),
  ).toBeVisible();

  await navigate(page, 'Dashboard');

  await expect(
    page.getByRole('button', { name: /Business checking/ }),
  ).toContainText('$78,355.35');

  await expect(
    page.getByRole('button', { name: /Invoices owed/ }),
  ).toContainText('$25,035.51');
});

test('bank matching and undo change the books without counting deposits twice', async ({
  page,
}) => {
  await page.goto('/screens/accounting');
  await button(page, 'Reconcile transactions').click();
  const bank = page.getByRole('button', { name: /Business checking/ });
  const deposit = page.locator('[data-row]').filter({ hasText: 'Northstar' });
  await deposit.getByRole('button', { name: 'Match', exact: true }).click();
  await expect(bank).toContainText('$78,275.00');
  await expect(bank).toContainText('$72,900.00');
  await expect(deposit).toHaveCount(0);
  await button(page, 'Reconciled').click();
  await deposit.getByRole('button', { name: 'Undo match' }).click();
  await expect(bank).toContainText('$69,700.00');
  await navigate(page, 'Dashboard');

  await expect(
    page.getByRole('button', { name: /Invoices owed/ }),
  ).toContainText('$24,735.50');

  await button(page, '3 months').click();
  await page.getByRole('button', { name: /View report/ }).click();
  const download = page.waitForEvent('download');
  await button(page, 'Export CSV').click();
  const csv = await readFile(await (await download).path(), 'utf8');
  expect(csv.split('\r\n')).toHaveLength(4);
  expect(csv).toContain('Jun 2027,36250.00,14075.00,22175.00');
});

test('record a supplier bill on a phone and check cash out', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/screens/accounting?theme=dark');
  await button(page, 'New bill').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Supplier').fill('Bakery');
  await dialog.getByLabel('Description 1').fill('Catering');
  await dialog.getByLabel('Unit price 1').fill('55.49');

  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );

  await button(page, 'Approve bill').click();
  await button(page, 'Record payment').click();
  await expect(dialog.getByRole('heading')).toContainText('Paid');
  await page.keyboard.press('Escape');
  await button(page, 'Toggle sidebar').click();
  await navigate(page, 'Dashboard');

  await expect(
    page.getByRole('button', { name: /Business checking/ }),
  ).toContainText('$78,219.51');

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test('Daybook ships its ledger and forms with the starter kit example', async ({
  page,
}) => {
  await page.goto('/screens/accounting?setup=kit');
  const setup = page.getByRole('dialog');
  await expect(setup.locator('#command-1')).toContainText('money-input');

  for (const file of ['forms', 'ledger', 'register', 'report']) {
    await setup
      .getByRole('button', { name: 'accounting/' + file + '.tsx' })
      .click();
  }

  await expect(
    setup.getByRole('button', { name: 'record-views.tsx' }),
  ).toBeVisible();
});

test('open Accounting in the marketing gallery and reconcile a payment', async ({
  page,
}) => {
  const marketing = process.env.MARKETING_URL;
  test.skip(!marketing, 'Set MARKETING_URL to exercise both local sites');
  await page.goto(marketing + '/demos');
  await page.getByRole('searchbox', { name: /Find an app/ }).fill('Daybook');
  const card = page.locator('article').filter({ hasText: 'Accounting' });

  await card
    .locator('img:visible')
    .evaluate((img: HTMLImageElement) => img.decode());

  await card.getByRole('link').click();
  await expect(page).toHaveURL(marketing + '/demos/accounting');
  const demo = page.frameLocator('iframe[src*="/embed/screens/accounting"]');
  await demo.getByRole('button', { name: /Northstar/ }).click();
  await demo.getByRole('button', { name: /Match TX-/ }).click();
  await expect(demo.getByRole('dialog')).toContainText('Paid');
});
