import { test, expect } from '@playwright/test';
test('review, edit and refine a proposed query in the shared deals example', async ({
  page,
}) => {
  await page.goto('/#/data-table/deals');
  const ask = page.getByRole('button', { name: 'Ask AI' });
  await ask.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Describe filters')).toBeFocused();
  await dialog.getByText('Deals over $40k closing this month').click();
  await expect(dialog.getByText(/greater than/)).toBeVisible();
  await expect(page).not.toHaveURL(/(?:entityPipeline|pipeline)\.query=/);
  await dialog.getByRole('button', { name: /Remove Expected close/i }).click();
  await dialog.getByRole('button', { name: /Value greater than/ }).click();

  const amount = page
    .getByRole('dialog')
    .last()
    .getByLabel('Value', { exact: true });

  await amount.fill('50000');
  await amount.press('Enter');
  await expect(dialog.getByText(/50,000/)).toBeVisible();
  await dialog.getByText('Apply filters').click();
  await expect(ask).toBeFocused();
  await expect(page).toHaveURL(/(?:entityPipeline|pipeline)\.query=/);
  await expect(page.getByText(/50,000/).first()).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(7);
  await ask.click();

  await dialog
    .getByLabel('Describe filters')
    .fill('Only those closing this quarter');

  await dialog.getByLabel('Describe filters').press('Enter');
  await expect(dialog.getByText(/greater than/)).toBeVisible();
  await expect(dialog.getByText(/this quarter/i)).toBeVisible();
  await dialog.getByText('Cancel').click();
  await expect(ask).toBeFocused();
  await expect(page.getByText(/this quarter/i)).toHaveCount(0);
});

test('mock ignores stale results and keeps unsupported prompts out of the query', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto('/#/filters/deals');
  await page.getByRole('button', { name: 'Ask AI' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Unassigned deals').click();

  await dialog
    .getByLabel('Describe filters')
    .fill('Deals over $20k near the moon');

  await dialog.getByLabel('Describe filters').press('Enter');
  await expect(dialog.getByRole('alert')).toContainText('No matching filters');
  await dialog.getByText('My deals in negotiation').click();
  await expect(dialog.getByText('Apply filters')).toBeVisible();

  await expect(
    dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).resolves.toBe(true);

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page).not.toHaveURL(/(?:entityPipeline|pipeline)\.query=/);
  await page.goto('/#/data-table/quick%20filters');
  await expect(page.getByText('Sales pipeline')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ask AI' })).toHaveCount(0);
});
