import { expect, test } from '@playwright/test';

test('combine app categories with component search and reset each independently', async ({
  page,
}) => {
  await page.goto('/screens');
  const filters = page.getByRole('group', { name: 'Filter apps by category' });
  const search = page.getByRole('searchbox', { name: /Filter apps/ });
  const apps = page.getByRole('article');
  const total = await apps.count();
  const scheduling = filters.getByRole('button', { name: 'Scheduling' });

  await scheduling.click();
  await expect(scheduling).toHaveAttribute('aria-pressed', 'true');

  await expect(apps.getByRole('heading')).toHaveText([
    'Clinic appointments',
    'Room bookings',
    'Production studio',
  ]);

  await search.fill('Harbour Rooms');
  await expect(apps.getByRole('heading')).toHaveText(['Room bookings']);
  await search.fill('calendar kanban');
  await expect(apps).toHaveCount(0);
  await expect(page.getByText(/No matching apps/)).toBeVisible();
  await filters.getByRole('button', { name: 'All apps' }).press('Enter');
  await expect(apps.getByRole('heading')).toHaveText(['Sales pipeline']);
  await search.clear();
  await expect(apps).toHaveCount(total);
});

test('all categories fit on a phone and cover every app', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto('/screens?theme=dark');
  const filters = page.getByRole('group', { name: 'Filter apps by category' });
  const headings = page.getByRole('article').getByRole('heading');
  const allApps = await headings.allTextContents();
  const grouped: string[] = [];

  for (const button of await filters.getByRole('button').all()) {
    await expect(button).toBeInViewport({ ratio: 1 });
    if ((await button.innerText()) === 'All apps') continue;
    await button.click();
    await expect(headings.first()).toBeVisible();
    grouped.push(...(await headings.allTextContents()));
  }

  expect(grouped.sort()).toEqual(allApps.sort());
});
