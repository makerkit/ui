import { expect, test } from '@playwright/test';

test('navigate the directory by component, search and keyboard', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Explore \d+ variants/ }).click();
  const tree = page.getByRole('navigation', { name: 'Component variants' });
  await expect(tree).toBeVisible();
  const items = tree.locator('a');
  const response = await page.request.get('/api/variants');
  expect(response.ok()).toBe(true);
  const groups = await response.json();

  const urls = groups.flatMap((g: { items: { slug: string }[] }) =>
    g.items.map((i) => '/examples/' + i.slug),
  );

  expect(urls).toContain('/examples/lead-routing');

  expect(
    await items.evaluateAll((links) =>
      links.map((link) => link.getAttribute('href')),
    ),
  ).toEqual(urls);

  await page.getByRole('button', { name: 'Expand all' }).click();
  await expect(tree.getByRole('link')).toHaveCount(urls.length);
  await page.getByRole('button', { name: 'Collapse all' }).click();
  await expect(tree.getByRole('link')).toHaveCount(0);
  await tree.locator('summary').filter({ hasText: 'Kanban' }).click();
  await tree.getByRole('link', { name: 'Recruiting' }).click();
  await expect(page.locator('[data-ready="kanban-recruiting"]')).toBeVisible();
  await page.keyboard.press('/');
  const input = tree.getByRole('searchbox');
  await expect(input).toBeFocused();
  await input.fill('missing example');
  await expect(tree.getByText('No matching variants')).toBeVisible();
  await input.press('Escape');
  await expect(input).toHaveValue('');
  await input.fill('calendar clinic');
  await input.press('ArrowDown');
  await expect(tree.getByRole('link', { name: 'Clinic' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/examples\/calendar-clinic\/?$/);
  await expect(tree.locator('[aria-current="page"]')).toHaveText('Clinic');
  await expect(input).toHaveValue('calendar clinic');

  await expect(
    page.getByRole('button', { name: '9:00 AM' }).first(),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Hide variants' }).click();
  await expect(tree).toBeHidden();
  await page.getByRole('button', { name: 'Browse variants' }).click();
  await expect(tree).toBeVisible();
  const clinicIndex = urls.indexOf('/examples/calendar-clinic');
  expect(clinicIndex).toBeGreaterThanOrEqual(0);
  const nextUrl = urls[clinicIndex + 1];
  const next = page.getByRole('link', { name: 'Next variant' });
  await expect(next).toHaveAttribute('href', nextUrl);
  await next.click();

  await expect(
    page.locator(`[data-ready="${nextUrl.split('/').pop()}"]`),
  ).toBeVisible();

  await expect(input).toHaveValue('');
  await page.goBack();
  await expect(page.locator('[data-ready="calendar-clinic"]')).toBeVisible();
});

test('browse variants on a phone without losing the preview', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/examples');
  const tree = page.getByRole('navigation', { name: 'Component variants' });
  await expect(tree).toBeHidden();
  await page.getByRole('button', { name: 'Browse variants' }).click();
  await tree.getByRole('searchbox').fill('import crm');
  await tree.getByRole('link', { name: 'CRM contacts' }).click();
  await expect(tree).toBeHidden();
  await page.getByRole('button', { name: 'Use sample data' }).click();
  await page.getByRole('button', { name: 'Browse variants' }).click();
  await tree.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByText('Match your columns')).toBeVisible();
});

test('browse all variants from the marketing page without leaving the dialog', async ({
  page,
}) => {
  test.skip(!process.env.MARKETING_URL);
  await page.goto(process.env.MARKETING_URL + '/ui');

  await expect(page.locator('iframe[title*="Lead routing"]')).toHaveAttribute(
    'src',
    /embed\/lead-routing/,
  );

  await page.getByRole('button', { name: 'Browse components' }).click();
  const dialog = page.getByRole('dialog');
  const filter = dialog.getByRole('searchbox', { name: 'Filter variants' });
  const frame = dialog.frameLocator('iframe');

  await expect(
    frame.locator('[data-ready="metrics-sales-overview"]'),
  ).toBeVisible();

  await dialog
    .getByRole('button', { name: 'Switch preview to dark mode' })
    .click();

  await filter.fill('workflow routing');
  await dialog.getByRole('button', { name: 'Stack Forms routing' }).click();
  await expect(frame.locator('[data-ready="lead-routing"]')).toBeVisible();
  await expect(frame.locator('html')).toHaveClass(/dark/);
  await page.setViewportSize({ width: 390, height: 844 });
  await filter.fill('kanban delivery');
  await filter.press('Enter');
  await expect(frame.locator('[data-ready="kanban-delivery"]')).toBeVisible();
  await expect(filter).toBeHidden();
  await dialog.getByRole('button', { name: 'Toggle variants' }).click();
  await expect(filter).toBeVisible();
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page).toHaveURL(/\/ui$/);
});

test('long previews scroll without moving the explorer header', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1162, height: 994 });
  await page.goto('/examples/metrics-sales-overview');

  await expect(
    page.locator('[data-ready="metrics-sales-overview"]'),
  ).toBeVisible();

  for (const width of [1162, 390]) {
    await page.setViewportSize({ width, height: 994 });
    const back = page.getByRole('link', { name: /Back to preview/ });
    await back.scrollIntoViewIfNeeded();
    await expect(back).toBeInViewport();

    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );

    await expect(page.getByRole('banner')).toBeInViewport({ ratio: 1 });
    await back.click();

    await expect(
      page.locator('[data-ready="metrics-sales-overview"]'),
    ).toBeInViewport();
  }
});
