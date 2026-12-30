import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/money-input');
  await page.locator('[data-money-ready=true]').waitFor();

  await expect(
    page.getByRole('textbox', { name: 'Amount', exact: true }),
  ).toHaveValue('$12,500.00');
});

test('localized editing, exact form values, precision and currency search', async ({
  page,
}) => {
  const amount = page.getByRole('textbox', { name: 'Amount', exact: true });
  await amount.focus();
  await expect(amount).toHaveValue('12500.00');
  await page.keyboard.type('12.34');
  await expect(amount).toHaveValue('12.34');
  await page.getByRole('button', { name: 'Amount currency, USD' }).click();
  const search = page.getByRole('combobox', { name: 'Search currencies' });
  await search.fill('JPY');
  await search.press('Enter');
  await expect(page.getByText(/cannot be represented/)).toBeVisible();
  await page.getByRole('button', { name: 'Amount currency, USD' }).click();
  await search.fill('€');
  await search.press('Enter');
  await page.getByRole('combobox', { name: 'Region' }).click();
  await page.getByRole('option', { name: 'Germany' }).click();
  await expect(amount).toHaveValue(/12,34\s€/);
  await amount.fill('12.345,67');
  await page.getByRole('button', { name: 'Save amount' }).click();

  await expect(
    page.getByText('Submitted 1234567 minor units · EUR'),
  ).toBeVisible();

  await amount.fill('12,345');
  await amount.blur();

  await expect(page.locator('[data-money]').getByRole('alert')).toContainText(
    '2 decimal places',
  );

  await expect(page.locator('[name="amount"]')).toBeDisabled();
  await page.getByRole('button', { name: 'Save amount' }).click();
  await expect(amount).toBeFocused();
  await amount.fill('100');
  await page.getByRole('button', { name: 'Amount currency, EUR' }).click();
  await search.fill('yen');
  await search.press('Enter');
  await expect(page.locator('[name="amount"]')).toHaveValue('100');
  await expect(page.locator('[name="currency"]')).toHaveValue('JPY');
});

test('arrows preserve invalid drafts and skip unavailable currencies', async ({
  page,
}) => {
  const price = page.getByRole('textbox', { name: 'Proposed price' });

  const currency = page.getByRole('button', {
    name: 'Proposed price currency, USD',
  });

  await price.click();
  await page.keyboard.type('12.345');
  await price.press('ArrowUp');
  await price.press('ArrowDown');
  await expect(price).toHaveValue('12.345');
  await expect(page.locator('[name=quoteAmount]')).toBeDisabled();
  await price.fill('');
  await price.press('ArrowUp');
  await expect(price).toHaveValue('0.00');
  await currency.click();
  const search = page.getByRole('combobox', { name: 'Search currencies' });
  await search.press('ArrowDown');
  const yen = page.getByRole('option', { name: /JPY/ });

  await expect(search).toHaveAttribute(
    'aria-activedescendant',
    (await yen.getAttribute('id'))!,
  );

  await search.fill('GBP');
  const sterling = page.getByRole('option', { name: /GBP/ });
  await expect(sterling).toBeDisabled();
  await expect(sterling).toContainText('Minimum quote of £100');
  await sterling.dispatchEvent('click');
  await search.press('Enter');
  await expect(search).toBeVisible();
  await search.press('Escape');
  await price.fill('100');
  await currency.click();
  await expect(sterling).toBeEnabled();
});

test('a leading currency picker supports office aliases and per-seat display without changing the draft', async ({
  page,
}) => {
  const row = page.locator('[data-quote-controls]');
  const price = row.getByRole('textbox', { name: 'Proposed price' });
  await expect(row.locator(':scope > button:first-child')).toContainText('USD');
  await expect(price).toHaveValue('$12.34 / seat');
  await price.focus();
  await expect(price).toHaveValue('12.34');
  await page.keyboard.type('57.89');
  await price.press('Alt+ArrowDown');
  const search = page.getByRole('combobox', { name: 'Search currencies' });
  await search.fill('tokyo');
  await expect(page.getByRole('option', { name: /JPY.*Tokyo/ })).toBeVisible();
  await search.press('Enter');
  await page.getByRole('button', { name: 'Keep USD' }).click();
  await expect(price).toBeFocused();
  await expect(price).toHaveValue('57.89');
  await page.getByRole('button', { name: 'Save quote' }).click();
  await expect(price).toHaveValue('$57.89 / seat');
  await expect(page.getByText('Quote saved · 5789 · USD')).toBeVisible();
});

test('input keys respect capture, composition and the custom currency shortcut', async ({
  page,
}) => {
  const price = page.getByRole('textbox', { name: 'Proposed price' });

  const currency = page.getByRole('button', {
    name: 'Proposed price currency, USD',
  });

  await price.click();

  await price.evaluate((el) => {
    el.closest('form')!.addEventListener('keydown', (e) => e.preventDefault(), {
      capture: true,
      once: true,
    });
  });

  await page.keyboard.press('ArrowUp');
  await price.dispatchEvent('keydown', { key: 'ArrowUp', isComposing: true });
  await expect(price).toHaveValue('12.34');
  await page.keyboard.press('ArrowUp');
  await expect(price).toHaveValue('12.35');
  await page.keyboard.press('Alt+ArrowDown');
  const search = page.getByRole('combobox', { name: 'Search currencies' });
  await expect(search).toBeFocused();
  await expect(page.locator('[name=quoteAmount]')).toHaveValue('1235');
  await search.press('Escape');
  await expect(currency).toBeFocused();
});

test('fixed currencies, negative amounts and step validation', async ({
  page,
}) => {
  const fee = page.getByLabel('Service fee');
  await fee.focus();
  await fee.press('ArrowUp');
  await expect(fee).toHaveValue('2600');

  for (const [raw, error] of [
    ['1.1', 'whole amount'],
    ['-100', 'non-negative'],
    ['50100', 'Maximum'],
    ['250', 'increments'],
  ] as const) {
    await fee.fill(raw);
    await fee.blur();

    await expect(page.locator('[data-money]').getByRole('alert')).toContainText(
      error,
    );
  }

  await fee.fill('200');
  const credit = page.getByRole('textbox', { name: 'Adjustment', exact: true });
  await credit.fill('-123.456');
  await credit.blur();
  await expect(credit).toHaveValue(/-.*123\.456/);
  await expect(page.locator('[data-money]').getByRole('alert')).toHaveCount(0);
});

test('phone currency list fits, supports keyboard dismissal and accessible focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const trigger = page.getByRole('button', { name: 'Amount currency, USD' });
  await trigger.click();
  const search = page.getByRole('combobox', { name: 'Search currencies' });
  await expect(search).toBeFocused();
  await search.fill('zzz');
  await expect(page.getByText('No currencies found')).toBeVisible();
  await search.fill('dollar');
  await search.press('ArrowDown');
  const panel = await page.getByRole('dialog').boundingBox();
  expect(panel!.x).toBeGreaterThanOrEqual(0);
  expect(panel!.x + panel!.width).toBeLessThanOrEqual(390);

  const result = await new AxeBuilder({ page })
    .include('[data-money]')
    .include('[data-slot=popover-content]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();

  expect(
    result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);

  await search.press('Escape');
  await expect(trigger).toBeFocused();
});

test('empty, zero and incomplete drafts stay distinct', async ({ page }) => {
  const amount = page.getByRole('textbox', { name: 'Amount', exact: true });
  const minor = page.locator('[name="amount"]');
  await amount.clear();
  await page.getByRole('button', { name: 'Save amount' }).click();
  await expect(minor).toBeDisabled();
  await expect(amount).toBeFocused();
  await amount.fill('0');
  await expect(minor).toHaveValue('0');
  await page.getByRole('button', { name: 'Save amount' }).click();
  await expect(page.getByText('Submitted 0 minor units · USD')).toBeVisible();

  const adjustment = page.getByRole('textbox', {
    name: 'Adjustment',
    exact: true,
  });

  await adjustment.focus();
  await adjustment.pressSequentially('-0.001');
  await adjustment.blur();
  await expect(adjustment).toHaveValue(/-.*0\.001/);
});

test('lets the app cancel, clear or confirm a currency request before form submission', async ({
  page,
}) => {
  const field = page.getByRole('textbox', { name: 'Proposed price' });

  const usd = page.getByRole('button', {
    name: 'Proposed price currency, USD',
  });

  const yen = page.getByRole('button', {
    name: 'Proposed price currency, JPY',
  });

  const search = page.getByRole('combobox', { name: 'Search currencies' });
  const save = page.getByRole('button', { name: 'Save quote' });
  const amount = page.locator('[name="quoteAmount"]');
  const currency = page.locator('[name="quoteCurrency"]');
  await field.fill('12.345');
  await field.blur();
  await expect(usd).toBeDisabled();
  await expect(amount).toBeDisabled();
  await expect(currency).toBeDisabled();
  await field.fill('12.34');

  for (const action of ['Keep USD', 'Clear and switch to JPY']) {
    await usd.click();
    await search.fill('JPY');
    await search.press('Enter');
    await expect(amount).toHaveValue('1234');
    await expect(currency).toHaveValue('USD');
    await page.getByRole('button', { name: action }).click();
    if (action === 'Keep USD') await expect(field).toBeFocused();
    await save.click();

    await expect(
      page.getByText(
        action === 'Keep USD'
          ? 'Quote saved · 1234 · USD'
          : 'Quote saved · Empty · JPY',
      ),
    ).toBeVisible();
  }

  await field.fill('17');
  await yen.click();
  await search.fill('USD');
  await search.press('Enter');
  await page.getByRole('button', { name: 'Switch to USD' }).click();
  await save.click();
  await expect(page.getByText('Quote saved · 1700 · USD')).toBeVisible();
});
