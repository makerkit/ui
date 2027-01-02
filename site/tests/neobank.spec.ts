import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const navigate = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Workspace' })
    .getByRole('link', { name })
    .click();

test('transfer both legs, keep total cash unchanged and export the filtered register', async ({
  page,
}) => {
  await page.goto('/screens/neobank');
  await button(page, 'Transfer').click();
  const dialog = page.getByRole('dialog');
  const amount = dialog.getByLabel('Amount', { exact: true });
  await amount.fill('100000');
  await expect(button(page, 'Review details')).toBeDisabled();
  await amount.clear();
  await amount.pressSequentially('123.45');
  await amount.blur();
  await amount.focus();
  await expect(amount).toHaveValue('123.45');
  await dialog.getByLabel('Reference').fill('=test, "June"');
  await button(page, 'Review details').click();
  await expect(dialog).toContainText('$98,658.77');
  await button(page, 'Confirm transfer').click();
  await expect(page.getByText('$141,432.22')).toBeVisible();

  await expect(page.getByRole('button', { name: /^Payroll/ })).toContainText(
    '$24,023.45',
  );

  await button(page, 'View all').click();
  await button(page, 'Search and filter').click();
  await page.getByPlaceholder('Search transactions…').fill('=test');
  const rows = page.locator('[data-row]');
  await expect(rows).toHaveCount(2);
  const download = page.waitForEvent('download');
  await button(page, 'Export CSV').click();
  const csv = await readFile(await (await download).path(), 'utf8');
  expect(csv.split('\r\n')).toHaveLength(3);
  expect(csv).toContain(`"'=test, ""June""","-123.45"`);
  expect(csv).toContain('"123.45"');
});

test('only a confirmed approval posts a supplier payment', async ({ page }) => {
  await page.goto('/screens/neobank');
  await button(page, 'New payment').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Amount', { exact: true }).fill('123.45');
  await button(page, 'Review details').click();
  await button(page, 'Submit for approval').click();
  const request = page.locator('[data-row]').filter({ hasText: 'PAY-103' });
  await expect(request).toContainText('In review');
  await navigate(page, 'Overview');
  await expect(page.getByText('$141,432.22')).toBeVisible();
  await navigate(page, 'Payments');
  await request.getByRole('button', { name: 'Review' }).click();
  await button(page, 'Approve payment').click();
  await button(page, 'Confirm decision').click();
  await expect(dialog).toContainText('Approved');
  await expect(button(page, 'Approve payment')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(request).toContainText('Approved');
  await button(page, 'Review').first().click();
  await button(page, 'Decline').click();
  await expect(button(page, 'Confirm decision')).toBeDisabled();
  await page.getByLabel('Reason (required)').fill('Duplicate invoice');
  await button(page, 'Confirm decision').click();
  await expect(dialog).toContainText('Duplicate invoice');
  await page.keyboard.press('Escape');
  await navigate(page, 'Overview');
  await expect(page.getByText('$141,308.77')).toBeVisible();
});

test('review rechecks the available balance after a transfer', async ({
  page,
}) => {
  await page.goto('/screens/neobank#payments');

  await expect(
    page.getByRole('heading', { name: 'Payments', exact: true }),
  ).toBeVisible();

  await button(page, 'Transfer').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Amount', { exact: true }).fill('95000');
  await button(page, 'Review details').click();
  await button(page, 'Confirm transfer').click();
  await button(page, 'Review').first().click();
  await expect(dialog).toContainText('Insufficient funds');
  await expect(button(page, 'Approve payment')).toHaveCount(0);
  await expect(button(page, 'Decline')).toBeEnabled();
  await page.keyboard.press('Escape');
  await button(page, 'Review').last().click();
  await expect(button(page, 'Approve payment')).toBeEnabled();
});

test('freeze and control a team card, then post a purchase to Operating', async ({
  page,
}) => {
  await page.goto('/screens/neobank');
  await button(page, 'Freeze').click();
  await button(page, 'Manage').click();

  const card = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Operations' }) })
    .last();

  const purchase = card.getByRole('button', { name: 'Simulate purchase' });
  await expect(purchase).toBeDisabled();
  await card.getByRole('button', { name: 'Unfreeze' }).click();
  await card.getByRole('button', { name: 'Edit limit' }).click();
  const dialog = page.getByRole('dialog');
  const limit = dialog.getByLabel('Monthly limit', { exact: true });
  await limit.fill('1400');
  await expect(button(page, 'Save limit')).toBeDisabled();
  await limit.fill('1500');
  await button(page, 'Save limit').click();
  await purchase.click();
  const amount = dialog.getByLabel('Amount', { exact: true });
  await amount.fill('86');
  await expect(button(page, 'Review details')).toBeDisabled();
  await amount.fill('10.25');
  await button(page, 'Review details').click();
  await button(page, 'Confirm purchase').click();
  await expect(card).toContainText('$1,424.45');
  await navigate(page, 'Overview');

  await expect(page.getByRole('button', { name: /^Operating/ })).toContainText(
    '$98,771.97',
  );
});

test('mobile transfer respects the selected account and fits in the dark embed', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/embed/screens/neobank?theme=dark');
  await page.getByRole('button', { name: /^Payroll/ }).click();

  await expect(
    page.getByRole('heading', { name: 'Payroll balance' }),
  ).toBeVisible();

  await button(page, 'Transfer').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('From account')).toContainText('Payroll');
  await dialog.getByLabel('Amount', { exact: true }).fill('100');
  await button(page, 'Review details').click();
  await expect(dialog).toContainText('$23,800.00');

  expect(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
    true,
  );

  await button(page, 'Confirm transfer').click();

  await expect(
    page.getByText('$23,800.00', { exact: true }).first(),
  ).toBeVisible();

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test('the banking kit includes the model, payment review and money input', async ({
  page,
}) => {
  await page.goto('/screens/neobank?setup=kit');
  await expect(page.locator('#command-1')).toContainText('money-input');
  await expect(page.locator('#command-1')).toContainText('approvals');
  await expect(button(page, 'neobank/bank.tsx')).toBeVisible();
});

test('open the full banking demo from the marketing site', async ({ page }) => {
  test.skip(!process.env.MARKETING_URL);
  await page.goto(process.env.MARKETING_URL + '/demos/neobank');
  const frame = page.frameLocator('iframe[src*="/embed/screens/neobank"]');

  await expect(
    frame.getByRole('heading', { name: 'Total balance' }),
  ).toBeVisible();
});
