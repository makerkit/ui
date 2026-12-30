import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });

const input = (p: Page, name: string) =>
  p.getByRole('textbox', { name, exact: true });

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      /hydration|didn't match|hydrating/i.test(m.text())
    )
      errors.push(m.text());
  });

  expect((await page.goto('/properties'))?.status()).toBe(200);
  await page.locator('[data-properties-ready=true]').first().waitFor();

  if (process.env.PROPERTIES_ONLY !== '1')
    await button(page, 'Invoice').click();

  await expect(input(page, 'Amount')).toBeVisible();
  expect(errors).toEqual([]);
});

test('invoice review, precision, reset, commit and real host CSS', async ({
  page,
}) => {
  const amount = input(page, 'Amount');

  await expect(
    page.getByRole('group').filter({ has: amount }).first(),
  ).toHaveCSS('display', 'grid');

  await expect(amount).toHaveValue('$4,820.00');
  await amount.focus();
  await expect(amount).toHaveValue('4820.00');
  await amount.fill('23.999');
  await button(page, 'Review changes').click();
  await expect(amount).toBeFocused();
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await amount.fill('23.90');
  await button(page, 'Reset').click();
  await expect(amount).toHaveValue('$4,820.00');
  await amount.fill('19.99');
  await button(page, 'Review changes').click();
  const dialog = page.getByRole('dialog', { name: 'Review invoice' });
  await expect(dialog).toContainText('$19.99');
  await expect(dialog).not.toContainText('INV-1042');
  await button(page, 'Back').click();
  await expect(amount).toHaveValue('$19.99');
  await button(page, 'Review changes').click();
  await button(page, 'Confirm changes').click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('complementary').first()).toContainText('$19.99');
  await expect(amount).toHaveValue('$19.99');
  await expect(button(page, 'Review changes')).toBeDisabled();
  await amount.fill('31.00');
  await button(page, 'Reset').click();
  await expect(amount).toHaveValue('$19.99');
});

test('search currencies, reject excess precision, choose status and calendar day', async ({
  page,
}) => {
  await button(page, 'Currency').click();
  const search = page.getByRole('combobox', { name: 'Search Currency' });
  await search.fill('yen');
  await search.press('Enter');
  await expect(button(page, 'Currency')).toContainText('JPY');
  await expect(input(page, 'Amount')).toHaveValue('¥4,820');
  await input(page, 'Amount').fill('19.1');

  await expect(
    page.getByRole('alert').filter({ hasText: 'JPY' }),
  ).toBeVisible();

  await input(page, 'Amount').fill('20');
  await page.getByRole('combobox', { name: 'Payment status' }).click();
  await page.getByRole('option', { name: 'Paid', exact: true }).click();
  await button(page, 'Calendar for Due date').click();

  await page
    .getByRole('button', { name: /April 19.*2027/ })
    .first()
    .click();

  await expect(input(page, 'Due date')).toHaveValue('2027-04-19');
  await button(page, 'Review changes').click();
  await expect(page.getByRole('dialog')).toContainText('Paid');
});

test('invoice controls pass axe A and AA checks', async ({ page }) => {
  const checks = await new AxeBuilder({ page })
    .include('section[aria-label="Invoice editor"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();

  expect(
    checks.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
});

test('currency changes retain amounts that need correction and block invalid drafts', async ({
  page,
}) => {
  const amount = input(page, 'Amount');
  await amount.fill('19.99');
  await button(page, 'Currency').click();
  const search = page.getByRole('combobox', { name: 'Search Currency' });
  await search.fill('JPY');
  await search.press('Enter');
  await amount.press('ArrowUp');
  await expect(amount).toHaveValue('19.99');
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await button(page, 'Review changes').click();
  await expect(amount).toBeFocused();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await amount.fill('-5');
  await expect(page.getByText(/Below minimum/).first()).toBeVisible();
  await amount.fill('1,234');
  await button(page, 'Review changes').click();
  await expect(page.getByRole('dialog')).toContainText('¥1,234');
});

test('a format change retains rejected text and never submits the last valid amount', async ({
  page,
}) => {
  const amount = input(page, 'Amount');
  await amount.fill('23.999');
  await button(page, 'Currency').click();
  const search = page.getByRole('combobox', { name: 'Search Currency' });
  await search.fill('JPY');
  await search.press('Enter');
  await expect(amount).toHaveValue('23.999');
  await button(page, 'Review changes').click();
  await expect(amount).toBeFocused();

  await expect(page.getByRole('alert').first()).toContainText(
    'Check the amount',
  );

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.type('1234');
  await button(page, 'Review changes').click();
  await expect(page.getByRole('dialog')).toContainText('¥1,234');
});

test('dependent invoice fields follow reset and show each revision in its own currency', async ({
  page,
}) => {
  const chooseYen = async () => {
    await button(page, 'Currency').click();
    const search = page.getByRole('combobox', { name: 'Search Currency' });
    await search.fill('JPY');
    await search.press('Enter');
  };

  await chooseYen();
  await expect(input(page, 'Amount')).toHaveValue('¥4,820');
  await button(page, 'Review changes').click();
  const amounts = page.getByRole('dialog', { name: 'Review invoice' });
  await expect(amounts).toContainText('$4,820.00');
  await expect(amounts).toContainText('¥4,820');
  await button(page, 'Back').click();
  await button(page, 'Reset').click();
  await expect(input(page, 'Amount')).toHaveValue('$4,820.00');
  await expect(button(page, 'Currency')).toContainText('USD');
  await chooseYen();
  await input(page, 'Amount').fill('1234');
  await button(page, 'Review changes').click();

  const comparison = page
    .getByRole('dialog', { name: 'Review invoice' })
    .locator('[data-slot=property-changes]');

  await expect(comparison).toContainText('$4,820.00');
  await expect(comparison).toContainText('¥1,234');
  await expect(comparison.locator('dt')).toHaveCount(2);
  await button(page, 'Confirm changes').click();
  await expect(comparison).toHaveCount(0);

  const saved = page
    .getByRole('complementary')
    .first()
    .locator('[data-slot=property-changes]');

  await expect(saved).toContainText('$4,820.00');
  await expect(saved).toContainText('¥1,234');
  await expect(saved.locator('dt')).toHaveCount(2);
});
