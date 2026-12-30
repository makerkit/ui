import { test, expect } from '@playwright/test';
test('shared CRM inspector, refusal, inline draft and board', async ({
  page,
}) => {
  await page.goto('/entity-picker');

  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });

  const option = (name: string) =>
    page.getByRole('option').filter({ hasText: name }).first();

  await expect(button('Account owner')).toContainText('Sarah Mitchell');
  await button('Deals').click();
  await button('Open Fjord Labs').first().click();
  await button('Deal owner').click();

  await page
    .getByRole('combobox', { name: 'Search Deal owner' })
    .fill('Daniel');

  await option('Daniel Brown').click();
  await expect(page.getByText(/Assignment refused/)).toBeVisible();
  await button('Deal owner').click();
  await option('Otis Cole').click();
  await expect(button('Deal owner')).toContainText('Otis Cole');
  await page.keyboard.press('Escape');
  await expect(button('Deal owner')).toBeHidden();
  const cell = page.getByRole('row').filter({ hasText: 'Fjord Labs' }).first();
  await cell.getByRole('button', { name: /Edit Owner/ }).click();

  await expect(
    page.getByRole('combobox', { name: 'Search owner' }),
  ).toBeFocused();

  await option('Sara Bell').click();
  await button('Save').click();

  await expect(
    cell.getByRole('button', { name: 'Edit Owner Sara Bell' }),
  ).toHaveAttribute('data-value', 'person-2');

  await expect(cell).toContainText('Sara Bell');
  await button('Board').click();
  await button('Assign Fjord Labs').click();
  await button('Assign to me').click();
  await expect(button('Assign Fjord Labs')).toContainText('Ada Lin');
  await button('Table').click();
  await expect(cell).toContainText('Ada Lin');
});

test('reviewer eligibility, concurrent reassignment and lost response recovery', async ({
  page,
}) => {
  await page.goto('/entity-picker');

  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });

  await expect(button('Account owner')).toContainText('Sarah Mitchell');
  await button('Scenarios').click();
  await button('Assignment').click();
  const reviewer = button('Reviewer');
  await expect(reviewer).toContainText('Ada Lin');

  const choose = async (name: string) => {
    await reviewer.click();
    await page.getByRole('option').filter({ hasText: name }).click();
  };

  await choose('Maya West');

  await expect(
    page.getByText('Assignment refused by project policy.'),
  ).toBeVisible();

  await expect(reviewer).toContainText('Ada Lin');
  await button('Reassign in another session').click();
  await expect(page.getByText(/Another editor/)).toBeVisible();
  await choose('Otis Cole');
  await expect(page.getByText(/Owner changed elsewhere/)).toBeVisible();
  await expect(reviewer).toContainText('Otis Cole');
  await page.getByLabel('Simulate a lost response').check();
  await choose('Ada Lin');
  await expect(page.getByText(/Response interrupted/)).toBeVisible();
  await expect(reviewer).toContainText('Ada Lin');
  await expect(page.getByRole('heading', { name: /Revision 3/ })).toBeVisible();
});
