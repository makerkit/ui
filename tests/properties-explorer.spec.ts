import { expect, test } from '@playwright/test';

test('edit records in all four Properties stories inside the shared explorer', async ({
  page,
}) => {
  await page.goto('/');

  const navigation = page.getByRole('navigation', {
    name: 'Component explorer',
  });

  const search = page.getByRole('textbox', {
    name: 'Search components and stories',
  });

  await search.fill('@kit/properties');
  const links = navigation.locator('a[href^="#/properties/"]');
  await expect(links).toHaveCount(4);

  await page
    .getByRole('main')
    .getByRole('heading', { name: 'Editable Properties', exact: true })
    .click();

  const story = (name: string) =>
    navigation.getByRole('link', { name, exact: true });

  await expect(story('Pipeline inspector')).toHaveAttribute(
    'aria-current',
    'page',
  );

  await expect(
    page.getByRole('navigation', { name: 'Properties examples' }),
  ).toHaveCount(0);

  await page
    .getByRole('button', { name: 'Edit Deal name', exact: true })
    .click();

  const name = page.getByRole('textbox', { name: 'Deal name', exact: true });
  await name.fill('Shared inspector');
  await name.press('Enter');

  await expect(
    page.getByRole('complementary', { name: 'Deal inspector' }),
  ).toContainText('Shared inspector');

  await page.getByLabel('Remount story').click();

  await expect(
    page.getByRole('complementary', { name: 'Deal inspector' }),
  ).not.toContainText('Shared inspector');

  await story('Task sidebar').click();

  await page
    .getByRole('button', { name: 'Edit Estimate', exact: true })
    .click();

  await page
    .getByRole('textbox', { name: 'Estimate', exact: true })
    .press('Escape');

  await story('Invoice review').click();

  await page
    .getByRole('textbox', { name: 'Amount', exact: true })
    .fill('35.25');

  await page
    .getByRole('button', { name: 'Review changes', exact: true })
    .click();

  await expect(
    page.getByRole('dialog', { name: 'Review invoice' }),
  ).toContainText('$35.25');

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await story('Editing scenarios').click();
  await page.reload();

  await expect(story('Editing scenarios')).toHaveAttribute(
    'aria-current',
    'page',
  );

  await page.getByRole('button', { name: 'Edit Name', exact: true }).click();

  await page
    .getByRole('button', { name: 'External update', exact: true })
    .click();

  await expect(page.getByText(/Record changed/)).toBeVisible();

  await expect(page.getByLabel('Open standalone playground')).toHaveAttribute(
    'href',
    '/properties#playground',
  );
});
