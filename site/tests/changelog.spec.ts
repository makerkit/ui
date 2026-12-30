import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import manifest from '../../package.json' with { type: 'json' };

const { version } = manifest;

test('the version opens the release notes and links to public guides', async ({
  page,
}) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const badge = nav.getByRole('link', { name: /Changelog/ });

  await expect(badge).toHaveAccessibleName(
    'Changelog for MakerKit UI v' + version,
  );

  await expect(badge).toHaveText('v1 Alpha');
  await badge.click();
  await expect(page).toHaveURL(/\/changelog\/?$/);
  await expect(page.locator('article h2').first()).toHaveText(version);
  await expect(page.locator('#upgrading-from-earlier-builds')).toBeVisible();
  const links = page.locator('article a[href^="/docs/"]');

  const variants: { id: string }[] = await (
    await page.request.get('/api/variants')
  ).json();

  const guides = variants.map(({ id }) => '/docs/' + id);

  const paths = await links.evaluateAll((items) =>
    items.map((a) => a.getAttribute('href')),
  );

  expect(paths).toContain('/docs/forms');
  for (const path of paths) expect(guides).toContain(path);

  await page.setViewportSize({ width: 360, height: 800 });
  await expect(badge).toHaveText('v1 Alpha');
  await page.getByRole('button', { name: 'Switch color theme' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);

  await page.getByLabel('Usage guide', { exact: true }).selectOption('/docs');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('searchbox').fill('changelog');
  await page.getByRole('searchbox').press('Enter');
  await expect(page.locator('article h1')).toHaveText('MakerKit UI changelog');

  await page
    .getByRole('contentinfo')
    .getByRole('link', { name: 'MIT license' })
    .click();

  const license = readFileSync(
    new URL('../../LICENSE', import.meta.url),
    'utf8',
  ).trim();

  await expect(page.locator('main pre')).toHaveText(license);
});
