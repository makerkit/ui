import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('statement credits retain the entered text and submit exact signed cents', async ({
  page,
}) => {
  await page.goto('/money-input');
  await page.locator('[data-money-ready=true]').waitFor();
  const form = page.getByRole('form', { name: 'Statement adjustment' });
  const field = form.getByRole('textbox', { name: 'Statement amount' });
  const submit = form.getByRole('button', { name: 'Record adjustment' });
  const hidden = form.locator('input[name=adjustment]');
  await field.focus();
  await field.pressSequentially('($1,234.50)');
  await expect(field).toHaveValue('($1,234.50)');
  await expect(hidden).toHaveValue('-123450');
  await submit.click();
  await expect(form.getByRole('status')).toHaveText('Recorded -123450 cents');
  await expect(field).toHaveValue('($1,234.50)');
  await field.focus();
  await expect(field).toHaveValue('-1234.50');

  for (const bad of ['(€1)', '($-1.00)', '(1.001)', '(1,23.45)', '($0.00)']) {
    await field.fill(bad);
    await expect(hidden).toBeDisabled();
    await submit.click();
    await expect(form.getByRole('status')).toHaveCount(0);
  }

  await field.fill('($90,071,992,547,409.91)');
  await submit.click();
  await expect(field).toHaveValue('($90,071,992,547,409.91)');

  await expect(form.getByRole('status')).toHaveText(
    'Recorded -9007199254740991 cents',
  );

  await field.fill('5.76');
  await field.press('ArrowUp');
  await expect(hidden).toHaveValue('577');
  await field.clear();
  await expect(hidden).toBeDisabled();
  const standard = page.getByRole('textbox', { name: 'Amount', exact: true });
  await standard.fill('($4.00)');
  await standard.blur();
  await expect(standard).toHaveAttribute('aria-invalid', 'true');
});

test('a meal claim uses the visible draft and enforces the allowance at review', async ({
  page,
}) => {
  await page.goto('/properties#expense');
  const editor = page.getByRole('region', { name: 'Team meal' });
  const receipt = editor.getByRole('textbox', { name: 'Receipt total' });
  const claim = editor.getByRole('textbox', { name: 'Reimbursement' });
  const attendees = editor.getByLabel('Attendees', { exact: true });

  const button = (name: string) =>
    editor.getByRole('button', { name, exact: true });

  const apply = button('Use eligible amount');
  await expect(editor.getByText('Eligible $100.00')).toBeVisible();
  await attendees.fill('1');
  await button('Review changes').click();

  await expect(
    editor.getByText('Claim exceeds the eligible amount.'),
  ).toBeVisible();

  await apply.click();
  await expect(claim).toHaveValue('$50.00');
  await receipt.fill('47.991');
  await expect(apply).toBeDisabled();
  await expect(editor.getByText('Check receipt and attendees')).toBeVisible();
  await receipt.fill('47.99');
  await apply.click();
  await expect(claim).toHaveValue('$47.99');
  await claim.fill('47.991');
  await apply.click();
  await expect(claim).toHaveValue('$47.99');
  await expect(editor.getByRole('alert')).toHaveCount(0);
  await button('Reset').click();
  await expect(claim).toHaveValue('$90.00');
  await attendees.fill('3');
  await apply.click();
  await expect(claim).toHaveValue('$142.00');
  await button('Review changes').click();
  const changes = editor.locator('[data-slot=property-changes]');

  await expect(changes.locator('dt')).toHaveText([
    'Attendees',
    'Reimbursement',
  ]);

  await button('Confirm changes').click();

  await expect(editor.getByRole('status')).toHaveText(
    'Saved $142.00 for 3 attendees',
  );

  await expect(button('Review changes')).toBeDisabled();
});

test('customer finance controls fit a phone and have accessible names and contrast', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });

  for (const [path, selector] of [
    ['/properties#expense', 'section[aria-label="Team meal"]'],
    ['/money-input', 'form[aria-label="Statement adjustment"]'],
  ] as const) {
    await page.goto(path);
    await page.locator(selector).waitFor();
    await page.locator(selector).scrollIntoViewIfNeeded();

    expect(
      await page
        .locator(selector)
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);

    const results = await new AxeBuilder({ page })
      .include(selector)
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();

    expect(results.violations.map((v) => v.id)).toEqual([]);
  }
});
