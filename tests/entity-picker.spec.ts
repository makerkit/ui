import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const option = (page: Page, name: string) =>
  page.getByRole('option').filter({ hasText: name }).first();

test.beforeEach(async ({ page }) => {
  await page.goto('/entity-picker');
  await expect(button(page, 'Account owner')).toContainText('Sarah Mitchell');
});

test('keyboard, draft cancel, locked selection, native IDs and scoped lookup', async ({
  page,
}) => {
  const owner = button(page, 'Account owner');
  await owner.click();
  await expect(option(page, 'Ada Lin')).toBeVisible();
  const input = page.getByRole('combobox', { name: 'Search Account owner' });
  await input.press('ArrowDown');
  await input.press('Enter');
  await expect(owner).toBeFocused();
  await expect(owner).toContainText('Ada Lin');
  await button(page, 'Participants').click();
  await expect(option(page, 'Ada Lin').getByTitle('Locked')).toBeVisible();
  await option(page, 'Otis Cole').click();
  await button(page, 'Cancel').click();
  await expect(button(page, 'Participants')).toContainText('3 selected');
  await button(page, 'Participants').click();
  await option(page, 'Otis Cole').click();
  await button(page, 'Apply').click();
  await button(page, 'Save changes').click();
  await expect(page.locator('output')).toContainText('["participant","u1"]');
  await expect(page.locator('output')).toContainText('["owner","u0"]');
  await button(page, 'Reset').click();
  await owner.click();
  await input.fill('slow');
  await button(page, 'Partner directory').click();
  await expect(owner).toContainText('Guest reviewer');
  await expect(input).toBeHidden();
});

test('immediate recipient changes never require a confirmation draft', async ({
  page,
}) => {
  const recipients = button(page, 'Notify');
  await recipients.click();
  await option(page, 'Ada Lin').click();
  await expect(button(page, 'Apply')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(recipients).toContainText('1 selected');
  await button(page, 'Remove Ada Lin').click();
  await expect(recipients).toContainText('Add recipients');
});

test('retry page, search again, clear and restore', async ({ page }) => {
  await button(page, 'Account owner').click();
  await button(page, 'Load more').click();
  await button(page, 'Retry').click();
  await option(page, 'Olivia Chen').click();
  await expect(button(page, 'Account owner')).toContainText('Olivia Chen');
  await button(page, 'Account owner').click();
  await button(page, 'Clear selection').click();
  await expect(page.locator('[name="owner"]')).toHaveCount(0);
  await button(page, 'Reset').click();
  await expect(button(page, 'Account owner')).toContainText('Sarah Mitchell');
});

test('create, link, confirm unlink and preserve mention text', async ({
  page,
}) => {
  await button(page, 'Link Contacts').click();
  await page.getByRole('combobox').fill('Maya West');
  await button(page, 'Create “Maya West”').click();
  await expect(button(page, 'Create “Maya West”')).toHaveCount(0);
  await page.getByRole('combobox').fill('Maya North');
  const create = button(page, 'Create “Maya North”');
  await expect(create).toBeDisabled();

  await expect(create).toHaveAccessibleDescription(
    'Apply your staged links before adding another contact.',
  );

  await button(page, 'Apply').click();
  await button(page, 'Load more Contacts').click();
  await button(page, 'Unlink Maya West').click();
  await button(page, 'Confirm unlink').click();
  await expect(button(page, 'Unlink Maya West')).toHaveCount(0);
  const draft = page.getByLabel('Comment', { exact: true });
  await draft.fill('Ask @sara');
  await draft.press('Enter');
  await expect(draft).toHaveValue('Ask @Sara Bell ');
  await button(page, 'Remove Sara Bell').click();
  await expect(draft).toHaveValue('Ask @Sara Bell ');
});

test('visual entity picker', async ({ page }) => {
  await button(page, 'Company').click();
  await expect(option(page, 'Northstar')).toBeVisible();

  await expect(page).toHaveScreenshot(
    (await button(page, 'Account').count())
      ? 'entity-workspace.png'
      : 'entity-picker.png',
  );

  const result = await new AxeBuilder({ page })
    .include('[data-entities]')
    .include('[data-slot=popover-content]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();

  expect(
    result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
});

test('opening a picker preserves field positions and matches the host button', async ({
  page,
}) => {
  const company = button(page, 'Company');
  const owner = button(page, 'Account owner');
  const link = button(page, 'Link Contacts');
  const height = (await button(page, 'Save changes').boundingBox())!.height;
  const top = (await owner.boundingBox())!.y;

  for (const control of [company, owner, link]) {
    expect((await control.boundingBox())!.height).toBe(height);
  }

  await expect(company).not.toContainText('acme.studio');
  await expect(link).toHaveText('Link');
  await company.click();
  const search = page.getByRole('combobox', { name: 'Search Company' });
  await expect(search).toBeFocused();
  await expect(option(page, 'Acme Studio')).toContainText('acme.studio');
  expect((await owner.boundingBox())!.y).toBe(top);
});

test('custom host trigger keeps keyboard, ID matching, form fields and focus restoration', async ({
  page,
}) => {
  const trigger = button(page, 'Company');
  await expect(trigger).toHaveAttribute('data-company-trigger', '');
  await trigger.press('Enter');
  const search = page.getByRole('combobox', { name: 'Search Company' });
  await expect(search).toBeFocused();
  await search.fill(' C2 ');
  await expect(page.getByRole('option')).toHaveCount(1);
  await search.press('ArrowDown');
  await search.press('Enter');
  await expect(trigger).toBeFocused();
  await expect(trigger).toContainText('Northstar');
  await expect(page.locator('input[name="company"]')).toHaveValue('c2');
  await trigger.click();
  await search.press('Escape');
  await expect(trigger).toBeFocused();
});

test('remove inactive participants without re-adding them to a draft', async ({
  page,
}) => {
  const trigger = button(page, 'Participants');
  await trigger.click();
  await button(page, 'Remove Former member').click();
  const former = option(page, 'Former member');
  await expect(former).toHaveAttribute('aria-disabled', 'true');
  await expect(former).toHaveAttribute('aria-selected', 'false');
  await button(page, 'Cancel').click();
  await trigger.click();
  await expect(button(page, 'Remove Former member')).toBeVisible();
  await button(page, 'Clear all').click();
  await expect(former).toHaveAttribute('aria-disabled', 'true');
  await button(page, 'Apply').click();
  await expect(trigger).toContainText('1 selected');
  await expect(page.locator('[name=participant]')).toHaveValue('u0');
});
