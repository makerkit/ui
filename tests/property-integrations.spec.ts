import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });

const input = (p: Page, name: string) =>
  p.getByRole('textbox', { name, exact: true });

const option = (p: Page, name: string) =>
  p.getByRole('option').filter({ hasText: name }).first();

const inspector = (p: Page) =>
  p.getByRole('complementary', { name: 'Deal inspector' });

async function outcome(p: Page, name: string) {
  await p.getByRole('combobox', { name: 'Outcome' }).click();
  await option(p, name).click();
}

test.beforeEach(async ({ page }) => {
  expect((await page.goto('/properties'))?.status()).toBe(200);
  await page.locator('[data-properties-ready=true]').first().waitFor();
  await expect(inspector(page)).toBeVisible();
});

test('inline editing, IME, cancellation, focus, outside clicks and multiline', async ({
  page,
}) => {
  const edit = button(page, 'Edit Deal name');
  const name = input(page, 'Deal name');
  await edit.click();
  await expect(name).toBeFocused();
  await name.fill('Draft');
  await name.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  await page.getByRole('heading', { name: 'Relationships' }).click();
  await expect(name).toHaveValue('Draft');
  await name.press('Escape');
  await expect(edit).toBeFocused();
  await edit.click();
  await expect(name).not.toHaveValue('Draft');
  await name.fill('Team expansion');
  await name.press('Enter');
  await expect(inspector(page)).toContainText('Team expansion');
  await button(page, 'Edit Notes').click();
  await input(page, 'Notes').fill('First');
  await input(page, 'Notes').press('Enter');
  await expect(input(page, 'Notes')).toHaveValue('First\n');
  await button(page, 'Cancel').click();
});

test('nested entity picker, calendar and tags keep the parent draft', async ({
  page,
}) => {
  await button(page, 'Edit Owner').click();
  await button(page, 'Owner').click();
  await page.getByRole('combobox', { name: 'Search Owner' }).press('Escape');
  await expect(button(page, 'Save')).toBeVisible();
  await button(page, 'Owner').click();
  await option(page, 'Otis Cole').click();
  await button(page, 'Save').click();
  await expect(inspector(page)).toContainText('Otis Cole');
  await button(page, 'Edit Expected close').click();
  await button(page, 'Calendar for Expected close').click();
  await page.keyboard.press('Escape');
  await expect(input(page, 'Expected close')).toBeVisible();
  await button(page, 'Cancel').click();
  await button(page, 'Edit Tags').click();
  await button(page, 'Tags').click();
  const search = page.getByRole('combobox', { name: 'Search Tags' });
  await search.fill('inbo');
  await search.press('Enter');
  await search.press('Escape');
  await button(page, 'Remove Partner').click();
  await button(page, 'Save').click();
  await expect(inspector(page)).toContainText('Inbound');
});

test('server refusal retains input, retry normalizes a value, unknown and stale writes require recovery', async ({
  page,
}) => {
  await button(page, 'Playground').click();
  const name = input(page, 'Name');
  await outcome(page, 'Server error');
  await button(page, 'Edit Name').click();
  await name.fill('  Helio  ');
  await name.press('Enter');
  await expect(name).toBeFocused();
  await expect(name).toHaveValue('  Helio  ');
  await outcome(page, 'Normal');
  await button(page, 'Retry').click();
  await button(page, 'Edit Name').click();
  await expect(name).toHaveValue('Helio');

  for (const mode of ['Unknown', 'Stale', 'Denied']) {
    await outcome(page, mode);
    await name.fill('Helio ' + mode);
    await name.press('Enter');
    await expect(button(page, 'Reload').first()).toBeVisible();
    await expect(name).toHaveValue('Helio ' + mode);
    await button(page, 'Reload').first().click();
    await button(page, 'Edit Name').click();
    await expect(name).toHaveValue('Helio');
  }
});

test('closing an uncertain edit preserves the original receipt until reconciliation', async ({
  page,
}) => {
  await button(page, 'Playground').click();
  await outcome(page, 'Receipt pending');
  await button(page, 'Edit Name').click();
  await input(page, 'Name').fill('Unconfirmed');
  await input(page, 'Name').press('Enter');
  await expect(page.getByText(/Save outcome unknown/)).toBeVisible();
  await button(page, 'Cancel').first().click();
  await button(page, 'Edit Name').click();
  await button(page, 'Reload').first().click();
  await expect(page.getByText(/Save outcome unknown/)).toBeVisible();
  await expect(page.getByText(/1 writes/)).toBeVisible();
  await outcome(page, 'Normal');
  await button(page, 'Reload').first().click();
  await button(page, 'Edit Name').click();
  await expect(input(page, 'Name')).toHaveValue('Harbor Energy');
  await expect(page.getByText(/Save outcome unknown/)).toHaveCount(0);
});

test('slow duplicate submissions, stale response, scope and permission switches', async ({
  page,
}) => {
  await button(page, 'Playground').click();
  await outcome(page, 'Slow');
  await button(page, 'Edit Name').click();
  const name = input(page, 'Name');
  await name.fill('Late result');
  await name.press('Enter');
  await page.keyboard.press('Enter');
  await expect(name).toBeDisabled();
  await button(page, 'External update').click();
  await expect(page.getByText(/1 writes/)).toBeVisible();
  await expect(name).toBeEnabled();
  await expect(name).toHaveValue('Late result');
  await button(page, 'Reload').first().click();
  await button(page, 'Edit Name').click();
  await expect(name).toHaveValue('External 1');
  await name.fill('Sensitive');
  await button(page, 'Switch record').click();
  await expect(name).toHaveCount(0);
  await button(page, 'Edit Name').click();
  await expect(name).toHaveValue('Account 2');
  await name.fill('Second');
  await name.press('Enter');
  await button(page, 'Revoke access').click();
  await expect(name).toHaveCount(0);
  await expect(button(page, 'Edit Name')).toHaveCount(0);
});

test('an unknown group save cannot be cleared by reloading the same snapshot', async ({
  page,
}) => {
  await button(page, 'Playground').click();
  await outcome(page, 'Unknown');
  await input(page, 'Account').fill('Pending change');
  await button(page, 'Review changes').click();
  await button(page, 'Confirm changes').click();
  await expect(page.getByText(/Save outcome unknown/)).toBeVisible();
  await expect(button(page, 'Reload')).toBeDisabled();
  await button(page, 'External update').click();
  await button(page, 'Reload').click();
  await expect(input(page, 'Account')).toHaveValue('External 1');
  await expect(page.getByText(/Save outcome unknown/)).toHaveCount(0);
});

test('a withdrawn plan stays unavailable until repaired, and returns with its original ID', async ({
  page,
}) => {
  await button(page, 'Playground').click();
  await button(page, 'Edit Plan').click();
  const plan = page.getByRole('combobox', { name: 'Plan', exact: true });
  await expect(plan).toHaveAttribute('data-plan-trigger', '');
  await plan.click();
  await option(page, 'Active').click();
  const retire = page.getByLabel('Retire the Active plan');
  await retire.check();
  await expect(plan).toContainText('Unavailable');
  await retire.uncheck();
  await expect(plan).toContainText('Active');
});

test('delayed approval expires on back and edit, but accepts an unchanged review', async ({
  page,
}) => {
  await button(page, 'Playground').click();
  await outcome(page, 'Delayed approval');
  const account = input(page, 'Account');
  await account.fill('First draft');
  await button(page, 'Review changes').click();
  await button(page, 'Request approval').click();
  await button(page, 'Back').click();
  await account.fill('Second draft');
  await button(page, 'Approve reviewed changes').click();
  await expect(account).toHaveValue('Second draft');
  await expect(page.getByText(/Revision 1 ·/)).toBeVisible();
  await button(page, 'Review changes').click();
  await button(page, 'Request approval').click();
  await button(page, 'Approve reviewed changes').click();
  await expect(page.getByText(/Revision 2 ·/)).toBeVisible();
  await expect(account).toHaveValue('Second draft');
});

test('custom embedded money keeps a multi-digit draft and respects keyboard overrides', async ({
  page,
}) => {
  await button(page, 'Playground').click();
  await button(page, 'Edit Credit').click();
  const credit = input(page, 'Credit');
  await expect(page.locator('[data-credit-input] input')).toHaveCount(1);
  await credit.press('ControlOrMeta+a');
  await credit.pressSequentially('1234.567');
  await credit.press('ArrowDown');
  await expect(credit).toHaveValue('1234.567');
  await credit.blur();
  await expect(credit).toHaveValue(/1,234\.567.*\/ month/);
  await credit.focus();
  await expect(credit).toHaveValue('1234.567');
  await credit.press('Escape');
  await expect(button(page, 'Edit Credit')).toBeFocused();
});

test('custom actions and keyboard submit use the same editor and bound field layout', async ({
  page,
}) => {
  await button(page, 'Playground').click();
  const trigger = button(page, 'Edit Notes');
  await expect(trigger).toHaveText('Update');
  await trigger.click();
  const notes = input(page, 'Notes');
  await notes.fill('Company contact');
  await notes.press('Enter');
  await expect(notes).toHaveValue('Company contact\n');
  await expect(button(page, 'Save notes')).toBeEnabled();
  await notes.press('Control+Enter');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(notes).toHaveValue('Company contact\n');
  await button(page, 'Discard').click();
  const rows = page.locator('[data-profile-fields]');
  await expect(rows.locator('[data-field]')).toHaveCount(3);
  await expect(rows.locator('[data-field=secret]')).toHaveCount(0);
  await input(page, 'Score').fill('7');
  await button(page, 'Review changes').click();

  await expect(page.locator('[data-score-review]')).toContainText(
    /4.*updated to.*7/,
  );

  await button(page, 'Confirm changes').click();
  await expect(input(page, 'Score')).toHaveValue('7');
});

test('cross-field and inaccessible field errors', async ({ page }) => {
  await button(page, 'Playground').click();
  const score = input(page, 'Score');
  await score.fill('0');
  await button(page, 'Review changes').click();
  await expect(score).toBeFocused();
  await score.fill('2');
  await outcome(page, 'Hidden error');
  await button(page, 'Review changes').click();
  await button(page, 'Confirm changes').click();
  await expect(page.getByText(/field is no longer editable/)).toBeFocused();
  await expect(page.getByText('Restricted information')).toHaveCount(0);
});

test('popover, timezone gaps and disabled actions', async ({ page }) => {
  await button(page, 'Playground').click();
  const name = button(page, 'Edit Name');
  await expect(name).toHaveAttribute('data-edit', 'name');
  await name.click();
  await input(page, 'Name').press('Escape');
  await expect(name).toBeFocused();
  await expect(button(page, 'Edit Email')).toHaveText('Change');
  await button(page, 'Edit Email').click();
  await input(page, 'Email').fill('work@example.com');
  await input(page, 'Email').press('Escape');
  await expect(input(page, 'Email')).toHaveCount(0);
  await expect(button(page, 'Edit Email')).toBeFocused();
  await button(page, 'Edit Appointment').click();
  const appointment = input(page, 'Appointment');
  await appointment.fill('2027-03-14T02:30');
  await expect(appointment).toHaveAttribute('aria-invalid', 'true');
  await appointment.fill('2027-11-07T01:30');
  await expect(appointment).toHaveAttribute('aria-invalid', 'true');
  await appointment.fill('2027-06-02T03:30');
  await appointment.press('Enter');
  await expect(page.getByText(/Jun 2, 2027/)).toBeVisible();
  await expect(button(page, 'Edit Disabled')).toHaveCount(0);
});

test('drag preview keeps one mounted stage picker and Escape restores the card', async ({
  page,
}) => {
  if (!process.env.KIT?.startsWith('tanstack-'))
    await button(page, 'Board').click();

  const handle = page.locator('[data-handle="0"]');
  const picker = page.locator('[aria-label^="Stage for Fjord Labs"]');
  await expect(picker).toHaveCount(1);
  await handle.scrollIntoViewIfNeeded();
  const box = await handle.boundingBox();
  if (!box) throw Error('Missing drag handle');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 50, y + 30, { steps: 8 });
  const overlay = page.locator('[data-slot="kanban-drag-overlay"]');
  await expect(overlay).toContainText('Fjord Labs');
  await expect(picker).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(overlay).toHaveCount(0);
  await expect(picker).toContainText('Qualified');
});

test('shared saved view and board status mutation', async ({ page }) => {
  if (!process.env.KIT?.startsWith('tanstack-'))
    await button(page, 'Board').click();

  await button(page, 'Qualified deals').click();
  const stage = page.getByRole('combobox', { name: /Stage for Fjord Labs/ });
  await stage.click();
  await option(page, 'Won').click();
  await expect(stage).toHaveCount(0);

  await expect(
    page.getByText('This deal no longer matches the view.'),
  ).toBeVisible();

  await expect(inspector(page)).toContainText('Won');
});

test('table currency, date, tags, status and owner use string drafts without row navigation', async ({
  page,
}) => {
  test.skip(
    !!process.env.KIT?.startsWith('tanstack-'),
    'Data Table is not shipped on Start',
  );

  const table = page.getByRole('table');
  await button(page, 'Close').click();

  const edit = (label: string) =>
    table
      .getByRole('button', { name: new RegExp('^Edit ' + label + ' ') })
      .first()
      .click();

  await edit('Amount');
  await input(page, 'Amount').fill('28.309');
  await button(page, 'Save').click();
  await expect(input(page, 'Amount')).toBeVisible();
  await input(page, 'Amount').fill('28.30');
  await button(page, 'Save').click();
  await expect(table).toContainText('$28.30');
  await edit('Expected close');
  await input(page, 'Expected close').fill('2027-05-15');
  await input(page, 'Expected close').press('Enter');
  await expect(table).toContainText('May 15');
  await edit('Tags');
  await button(page, 'Remove Partner').click();
  await button(page, 'Save').click();
  await edit('Owner');
  await button(page, 'Owner').click();
  await option(page, 'Sara Bell').click();
  await button(page, 'Save').click();
  await edit('Stage');
  await page.getByRole('combobox', { name: 'Stage', exact: true }).click();
  await option(page, 'Won').click();
  await button(page, 'Save').click();
  await expect(inspector(page)).toHaveCount(0);
  await button(page, 'Fjord Labs · Team rollout').click();
  await expect(inspector(page)).toContainText('Sara Bell');
  await expect(inspector(page)).toContainText('Won');
});

test.describe('touch', () => {
  test.use({ hasTouch: true });

  test('dark 320px inspector supports editing and wrapping', async ({
    page,
  }) => {
    await button(page, 'Dark mode').click();
    await page.setViewportSize({ width: 320, height: 780 });
    await button(page, 'Edit Amount').tap();
    await input(page, 'Amount').fill('19.99');
    await button(page, 'Save').tap();
    await expect(inspector(page)).toContainText('$19.99');
    await expect(page.locator('html')).toHaveClass(/dark/);

    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);

    const results = await new AxeBuilder({ page })
      .include('aside[aria-label="Deal inspector"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();

    expect(
      results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  });
});

test('tag creation recovers after rejection and retains unresolved IDs', async ({
  page,
}) => {
  await button(page, 'Playground').click();
  await button(page, 'Edit Tags').click();
  await expect(button(page, 'Tags')).toHaveAttribute('data-tag-trigger', '');
  await button(page, 'Tags').click();
  const search = page.getByRole('combobox', { name: 'Search Tags' });
  await search.fill('live');
  await expect(option(page, 'Active')).toBeVisible();
  await search.fill('Active');
  await expect(button(page, 'Create “Active”')).toHaveCount(0);
  await search.fill('ab');
  await expect(button(page, 'Create “ab”')).toBeDisabled();
  await expect(page.getByText('Use at least three characters.')).toBeVisible();
  await search.fill('fail');
  await button(page, 'Create “fail”').click();
  await expect(page.getByText('Could not create. Try again.')).toBeVisible();
  await search.fill('Priority');
  await button(page, 'Create “Priority”').click();

  await expect(option(page, 'Priority')).toHaveAttribute(
    'aria-selected',
    'true',
  );

  await search.press('Escape');
  await expect(button(page, 'Remove unavailable tag')).toBeVisible();
  await button(page, 'Save').click();
  await button(page, 'Edit Tags').click();
  await expect(button(page, 'Remove Priority')).toBeVisible();
  await expect(button(page, 'Remove unavailable tag')).toBeVisible();
  await button(page, 'Tags').click();
  await search.press('Backspace');
  await search.press('Escape');
  await expect(button(page, 'Remove Priority')).toHaveCount(0);
  await button(page, 'Tags').press('Escape');
  await expect(button(page, 'Edit Tags')).toBeVisible();
});
