import { expect, test, type Page } from '@playwright/test';

async function expectWorkspaceEmpty(page: Page) {
  const panel = page.locator('[data-slot="screen-empty"]:visible');
  await expect(panel).toHaveCount(1);
  await expect(panel.getByRole('button')).toBeInViewport({ ratio: 1 });

  // Allow for the workspace gutter and the border around the results.
  await expect
    .poll(() =>
      panel.evaluate((el) =>
        Math.abs(innerHeight - el.getBoundingClientRect().bottom),
      ),
    )
    .toBeLessThanOrEqual(42);
}

test('a workspace search can recover without closing the dialog', async ({
  page,
}) => {
  await page.goto('/embed/screens/pipeline');
  await page.getByRole('button', { name: 'Search workspace' }).click();
  const dialog = page.getByRole('dialog');
  const search = dialog.getByRole('combobox', { name: 'Search workspace' });
  await search.fill('missing-workspace-item');

  await expect(
    dialog.getByRole('heading', { name: 'No results found' }),
  ).toBeVisible();

  await dialog.getByRole('button', { name: 'Clear search' }).click();
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await expect(dialog.getByRole('option').first()).toBeVisible();
});

test('empty folder search restores the current documents', async ({ page }) => {
  await page.goto('/embed/screens/account#documents');
  const search = page.getByRole('searchbox', { name: 'Search folder' });
  await search.fill('missing-workspace-file');

  await expect(
    page.getByRole('heading', { name: 'No matching files' }),
  ).toBeVisible();

  await expectWorkspaceEmpty(page);

  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();

  await expect(
    page.getByRole('list', { name: 'Folder contents' }),
  ).toBeVisible();
});

test('an unmatched conversation has one recovery action on desktop and phone', async ({
  page,
}) => {
  await page.goto('/embed/screens/support?theme=dark');

  for (const width of [1360, 375]) {
    await page.setViewportSize({ width, height: 800 });
    const search = page.getByPlaceholder('Search conversations');

    if (width === 375)
      await page.getByRole('button', { name: 'Back to inbox' }).click();

    await search.fill('missing-ticket');

    await expect(
      page.getByRole('heading', { name: 'No matching conversations' }),
    ).toBeVisible();

    await expectWorkspaceEmpty(page);

    await expect(
      page.getByText('Choose a conversation to read and reply.'),
    ).not.toBeVisible();

    await page.getByRole('button', { name: 'Show conversations' }).click();
    await expect(search).toHaveValue('');
  }
});

test('the empty bookings table fits on a phone and can restore the full list', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await page.goto('/embed/screens/booking?theme=dark#reservations');
  await page.getByRole('button', { name: 'Manage views' }).click();

  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancelled', exact: true })
    .click();

  const panel = page.locator('[data-slot="screen-empty"]');
  await expect(panel.getByRole('heading')).toHaveText('No matching bookings');
  const viewport = page.locator('[data-slot="data-table-viewport"]');

  await expect
    .poll(() => viewport.evaluate((el) => el.scrollWidth <= el.clientWidth))
    .toBe(true);

  await expect(page.locator('[data-slot="data-table-pager"]')).toBeHidden();
  await expectWorkspaceEmpty(page);
  await page.setViewportSize({ width: 1366, height: 900 });
  await expectWorkspaceEmpty(page);
  await panel.getByRole('button', { name: 'Show all bookings' }).click();
  await expect(panel).toHaveCount(0);
  await expect(page.locator('[data-row]')).toHaveCount(12);
});

test('the board and forecast share a working search reset', async ({
  page,
}) => {
  await page.goto('/screens/pipeline');
  const search = page.getByRole('searchbox', { name: 'Search deals' });
  await search.fill('missing-deal');

  await expect(
    page.getByRole('heading', { name: 'No matching deals' }),
  ).toBeVisible();

  await expectWorkspaceEmpty(page);

  await page
    .getByRole('navigation', { name: 'Workspace' })
    .getByRole('link', { name: 'Forecast' })
    .click();

  await page.getByRole('button', { name: 'Show all deals' }).click();
  await expect(search).toHaveValue('');
  await expect(page.locator('[data-row]').first()).toBeVisible();
});

test('first saved report and both source formats include the empty state', async ({
  page,
}) => {
  await page.goto('/screens/agentic-workspace#saved-reports');

  await expect(
    page.getByRole('heading', { name: 'No saved reports yet' }),
  ).toBeVisible();

  await expectWorkspaceEmpty(page);

  await page.getByRole('button', { name: 'Open analyst' }).click();
  await expect(page.getByLabel('Ask Prism')).toBeVisible();
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  await page.getByRole('button', { name: 'empty-state.tsx' }).click();

  for (const [index, alias] of [
    '@/components/ui/button',
    '@kit/ui/button',
  ].entries()) {
    if (index)
      await page.getByRole('button', { name: 'MakerKit starter kit' }).click();

    const code = page.locator(
      '#snippet-' + index + ' [data-content]:visible pre',
    );

    await expect(code).toContainText('export function EmptyState');
    await expect(code).toContainText(alias);
  }
});
