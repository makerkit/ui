import { expect, test } from '@playwright/test';

const workspace = '/#/global-search/workspace%20search';

test('open recents, search across groups, select with arrows and return to the most recent record', async ({
  page,
}) => {
  await page.goto(workspace);

  const trigger = page.getByRole('button', {
    name: 'Search workspace',
    exact: true,
  });

  await expect(trigger).toBeVisible();
  await page.keyboard.press('Control+k');
  const search = page.getByRole('combobox', { name: 'Search workspace' });
  await expect(search).toBeFocused();
  const options = page.getByRole('option');
  await expect(options).toHaveCount(3);
  await search.fill('northstar');
  await expect(options).toHaveCount(3);
  await expect(options.first()).toContainText('Northstar Labs');
  await search.press('ArrowUp');
  await expect(options.last()).toHaveAttribute('aria-selected', 'true');
  await search.press('Alt+Enter');

  await expect(
    page.getByRole('region', { name: 'Record details' }),
  ).toContainText('updated Northstar renewal');

  await trigger.click();
  await expect(options.first()).toContainText('Northstar renewal');
  await page.getByRole('button', { name: 'People', exact: true }).click();
  await search.fill('ADA@NORTHSTAR.COM');
  await expect(options).toHaveCount(1);
  await search.press('Enter');

  await expect(
    page.getByRole('region', { name: 'Record details' }),
  ).toContainText('Ada Lin');

  await expect(trigger).toBeFocused();
});

test('one failed source leaves the other usable, retries, and clears results on scope change', async ({
  page,
}) => {
  await page.goto('/#/global-search/support%20lookup');

  const trigger = page.getByRole('button', {
    name: 'Search support',
    exact: true,
  });

  await trigger.click();
  const search = page.getByRole('combobox', { name: 'Search support' });

  const ticket = page
    .getByRole('option')
    .filter({ hasText: 'Billing · Receipt missing' });

  await expect(
    page.getByRole('option').filter({ hasText: 'Refund policy' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Retry Tickets' }).click();
  await expect(ticket).toBeVisible();
  await search.fill('slow');
  await expect(ticket).toHaveCount(0);
  await search.fill('refund');

  await expect(
    page.getByRole('option').filter({ hasText: 'Billing · Refund pending' }),
  ).toBeVisible();

  await search.press('ArrowDown');
  await page.getByRole('button', { name: 'Draft reply', exact: true }).click();

  await expect(
    page.getByText('Reply to Billing · Refund pending'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Switch team' }).click();
  await trigger.click();
  await page.getByRole('button', { name: 'Retry Tickets' }).click();

  await expect(
    page.getByRole('option').filter({ hasText: 'Renewals · Receipt missing' }),
  ).toBeVisible();

  await expect(ticket).toHaveCount(0);
});

test('mobile search recovers from empty state and dismisses', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto(workspace);

  const trigger = page.getByRole('button', {
    name: 'Search workspace',
    exact: true,
  });

  await trigger.click();
  const search = page.getByRole('combobox', { name: 'Search workspace' });
  await search.fill('never-present');

  await expect(
    page.getByText('No results. Try a different search.'),
  ).toBeVisible();

  await search.fill('Lumen');
  await expect(page.getByRole('option')).toHaveCount(3);
  const dialog = page.getByRole('dialog', { name: 'Search workspace' });

  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );

  await search.press('Escape');
  await expect(dialog).toBeHidden();
});
