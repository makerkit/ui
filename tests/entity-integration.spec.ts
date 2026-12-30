import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });

const option = (p: Page, name: string) =>
  p.getByRole('option').filter({ hasText: name }).first();

test.beforeEach(async ({ page }) => {
  await page.goto('/entity-picker');
  await expect(button(page, 'Account owner')).toContainText('Sarah Mitchell');
});

test('draft detects an external change, incomplete batches retain IDs and scope resets labels', async ({
  page: p,
}) => {
  await p.clock.install();
  await button(p, 'Scenarios').click();
  await button(p, 'External change in 3s').click();
  await button(p, 'Review accounts').click();
  await expect(p.getByText('Unavailable', { exact: true })).toBeVisible();
  await expect(p.getByText('Team 0', { exact: true }).first()).toBeVisible();
  await p.clock.fastForward(3100);
  await expect(p.getByText(/Selection changed/)).toBeVisible();
  await button(p, 'Reload').click();
  await expect(p.getByText('2 selected', { exact: true }).last()).toBeVisible();
  await p.keyboard.press('Escape');
  await button(p, 'Switch team').click();
  await button(p, 'Review accounts').click();
  await expect(p.getByText('Team 0')).toHaveCount(0);
  await expect(p.getByText('Team 1').first()).toBeVisible();
  await p.keyboard.press('Escape');
  await button(p, 'Fail resolution').click();
  await button(p, 'Retry selected records').click();
  await button(p, 'Restore resolution').click();
  await expect(button(p, 'Retry selected records')).toBeHidden();
  await expect(button(p, 'Review accounts')).toContainText('2 selected');
});

test('scope resets uncontrolled single and multi IDs including form inputs', async ({
  page: p,
}) => {
  await button(p, 'Scenarios').click();
  await button(p, '100000 accounts').click();
  await option(p, 'Account 000001').click();
  await button(p, 'Team shortcuts').click();
  await option(p, 'Account 000001').click();
  await button(p, 'Apply').click();
  const account = p.locator('input[name=account]');
  const shortcuts = p.locator('input[name=shortcut]');
  await expect(account).toHaveValue('1');
  await expect(shortcuts).toHaveCount(2);
  await button(p, 'Switch team').click();
  await expect(account).toHaveCount(0);
  await expect(shortcuts).toHaveCount(1);
  await expect(shortcuts).toHaveValue('0');
});

for (const action of ['addition', 'removal'])
  test(
    'invalidates an unconfirmed ' + action + ' after a permission update',
    async ({ page: p }) => {
      await p.clock.install();
      await button(p, 'Scenarios').click();
      await button(p, 'Restrict shortcuts in 3s').click();
      await button(p, 'Team shortcuts').click();

      await option(
        p,
        action === 'addition' ? 'Account 000001' : 'Account 000000',
      ).click();

      await expect(button(p, 'Apply')).toBeEnabled();
      await p.clock.fastForward(3100);
      await expect(button(p, 'Apply')).toHaveCount(0);
      await expect(p.getByText(/Selection changed/)).toBeVisible();
      await button(p, 'Reload').click();

      await expect(option(p, 'Account 000000')).toHaveAttribute(
        'aria-disabled',
        'true',
      );

      await expect(option(p, 'Account 000001')).toHaveAttribute(
        'aria-disabled',
        'true',
      );

      await button(p, 'Apply').click();
      await expect(p.locator('input[name=shortcut]')).toHaveValue('0');
    },
  );

test('owner picker in a saved filter resolves beyond page one and reassignment leaves the view', async ({
  page: p,
}) => {
  await button(p, 'Deals').click();
  await button(p, 'Search and filter').click();
  await button(p, 'Add filter').click();
  const dialog = p.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Owner', exact: true }).click();
  await dialog.getByRole('button', { name: 'Owner', exact: true }).click();
  await button(p, 'Load more').click();
  await option(p, 'Noor Patel').click();
  await button(p, 'Apply').click();
  await expect(p.locator('tbody tr').first()).toContainText('Noor Patel');
  await button(p, 'Save as').click();
  await p.getByLabel('Name', { exact: true }).fill('Noor pipeline');
  await button(p, 'Create view').click();
  await expect(dialog).toHaveCount(0);
  await p.reload();
  await expect(button(p, 'Account owner')).toContainText('Sarah Mitchell');
  await button(p, 'Deals').click();
  await expect(p.locator('tbody tr').first()).toContainText('Noor Patel');

  const restrict = p.getByRole('checkbox', {
    name: /Restrict owner filter directory/,
  });

  await restrict.check();
  await expect(button(p, 'Owner is Unavailable')).toBeVisible();
  await restrict.uncheck();
  await expect(button(p, 'Owner is Noor Patel')).toBeVisible();
  await expect(p.locator('tbody tr').first()).toContainText('Noor Patel');
  const count = await p.locator('tbody tr').count();
  await button(p, 'Board').click();

  await p
    .getByRole('button', { name: /^Assign / })
    .first()
    .click();

  await button(p, 'Assign to me').click();
  await button(p, 'Table').click();
  await expect(p.locator('tbody tr')).toHaveCount(count - 1);
});

test('nested Escape, editor cancel and focus', async ({ page: p }) => {
  await button(p, 'Deals').click();
  await button(p, 'Open Fjord Labs').first().click();
  await button(p, 'Deal owner').click();
  await p.keyboard.press('Escape');
  await expect(button(p, 'Deal owner')).toBeFocused();
  await p.keyboard.press('Escape');
  const editor = p.getByRole('button', { name: /Edit Company/ }).first();
  const row = p.locator('tbody tr').first();
  const height = (await row.boundingBox())!.height;
  await editor.click();

  await expect(
    p.getByRole('combobox', { name: 'Search company' }),
  ).toBeFocused();

  await expect(button(p, 'Save')).toBeDisabled();
  await option(p, 'Northstar').click();
  await expect(button(p, 'Save')).toBeEnabled();
  expect((await row.boundingBox())!.height).toBe(height);
  await p.keyboard.press('Escape');
  await expect(editor).toBeFocused();
});

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('dark mobile selection, contrast and no overflow', async ({
    page: p,
  }) => {
    await button(p, 'Dark').tap();
    await button(p, 'Participants').tap();
    await option(p, 'Otis Cole').tap();
    await button(p, 'Apply').tap();
    await expect(button(p, 'Participants')).toContainText('4 selected');

    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);

    await button(p, 'Account owner').tap();
    await option(p, 'Ada Lin').waitFor();

    const axe = await new AxeBuilder({ page: p })
      .include('[data-entities]')
      .include('[data-slot=popover-content]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();

    expect(
      axe.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  });
});

test('bulk reassign selected deals and edit the associated company', async ({
  page: p,
}) => {
  await button(p, 'Deals').click();
  const rows = p.locator('tbody tr');
  for (const i of [0, 1]) await rows.nth(i).getByRole('checkbox').click();
  await button(p, 'Reassign deals').click();
  await option(p, 'Sara Bell').click();

  for (const i of [0, 1]) {
    const owner = rows
      .nth(i)
      .getByRole('button', { name: 'Edit Owner Sara Bell' });

    await expect(owner).toHaveAttribute('data-value', 'person-2');
  }

  await rows
    .first()
    .getByRole('button', { name: /Edit Company/ })
    .click();

  await option(p, 'Northstar').click();
  await button(p, 'Save').click();

  await expect(
    rows.first().getByRole('button', { name: 'Edit Company Northstar' }),
  ).toHaveAttribute('data-value', 'company-1');

  await expect(rows.first()).toContainText('Northstar');
  await p.reload();
  await expect(button(p, 'Account owner')).toContainText('Sarah Mitchell');
  await button(p, 'Deals').click();
  await expect(rows.first()).toContainText('Sara Bell');
  await expect(rows.first()).toContainText('Northstar');
});

test('duplicate names, maximum and unavailable selections', async ({
  page: p,
}) => {
  await button(p, 'Participants').click();
  const duplicates = p.getByRole('option').filter({ hasText: 'Sara Bell' });
  await expect(duplicates).toHaveCount(2);
  await duplicates.first().click();
  await duplicates.last().click();
  await expect(option(p, 'Otis Cole')).toHaveAttribute('aria-disabled', 'true');
  await expect(option(p, 'Ada Lin')).toHaveAttribute('aria-disabled', 'true');
  await button(p, 'Apply').click();
  await button(p, 'Save changes').click();

  for (const id of ['u2', 'u7', 'missing'])
    await expect(p.locator('output')).toContainText(
      '["participant","' + id + '"]',
    );
});

test('required form, nested creation, duplicate rejection, read-only IDs and reset', async ({
  page: p,
}) => {
  await button(p, 'Scenarios').click();
  await button(p, 'Contract').click();
  await button(p, 'Save contract').click();
  await expect(p.getByText('Select at least 1')).toBeVisible();
  const input = p.getByRole('combobox', { name: 'Search Contract company' });
  await expect(input).toBeFocused();
  await input.fill('Mo');
  const short = button(p, 'Create “Mo”');
  await expect(short).toBeDisabled();

  await expect(short).toHaveAccessibleDescription(
    'Enter at least three characters.',
  );

  await input.fill('  northSTAR ');
  await expect(button(p, 'Create “northSTAR”')).toHaveCount(0);
  await expect(p.getByRole('option').first()).toBeVisible();
  await expect(input).toBeFocused();
  await input.fill('Mosaic');
  await input.press('Enter');
  await expect(p.getByLabel('Company name')).toHaveCount(0);
  await button(p, 'Create “Mosaic”').click();
  const field = p.getByLabel('Company name');
  await expect(field).toHaveValue('Mosaic');
  await field.fill('Northstar');
  await button(p, 'Create company').click();
  await expect(p.getByText('Enter a unique company name.')).toBeVisible();
  await field.fill('Mosaic');
  await button(p, 'Create company').click();
  await expect(button(p, 'Contract company')).toContainText('Mosaic');
  await button(p, 'Save contract').click();
  await expect(p.locator('output')).toContainText('["company",');
  await expect(p.locator('output')).toContainText('["billing","c2"]');
  await expect(p.locator('output')).not.toContainText('archived');
  await button(p, 'Reset contract').click();
  await expect(p.locator('input[name="company"]')).toHaveCount(0);
  await button(p, 'Save contract').press('Enter');
  await expect(input).toBeFocused();
});

test('board enforces the same territory refusal as the inspector', async ({
  page: p,
}) => {
  await button(p, 'Deals').click();
  await button(p, 'Board').click();
  const assign = button(p, 'Assign Fjord Labs').first();
  const original = await assign.textContent();
  await assign.click();
  await option(p, 'Daniel Brown').click();
  await expect(p.getByText(/Assignment refused/)).toBeVisible();
  await expect(assign).toHaveText(original ?? '');
});

test('already-linked contacts and rejected links keep the original list', async ({
  page: p,
}) => {
  await button(p, 'Link Contacts').click();
  await expect(option(p, 'Ada Lin')).toHaveAttribute('aria-disabled', 'true');
  await option(p, 'Daniel Brown').click();
  await button(p, 'Apply').click();
  await expect(p.getByText('Daniel belongs to another company.')).toBeVisible();
  await button(p, 'Load more Contacts').click();
  await expect(p.getByRole('button', { name: /^Unlink / })).toHaveCount(3);
  await expect(button(p, 'Unlink Daniel Brown')).toHaveCount(0);
});
