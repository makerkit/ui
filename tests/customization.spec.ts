import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map((error) => error.message)).toEqual([]);
});

test('a settings picker survives re-renders and expires on close, switch or removal', async ({
  page,
}) => {
  await page.goto('/#/custom-dashboard/traffic%20sources');
  const dialog = page.getByRole('dialog');

  const start = async () => {
    await button(page, 'Configure Visits').click();
    await button(page, 'Request source').click();
  };

  const finish = async () => button(page, 'Return paid traffic').click();
  await button(page, 'Customize').click();
  await start();
  await finish();
  await expect(dialog).toContainText('Source · Paid traffic');
  await button(page, 'Apply').click();
  await expect(dialog).toBeHidden();
  await start();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await finish();
  await expect(dialog).toBeHidden();
  await start();
  await page.keyboard.press('Escape');
  await button(page, 'Configure Signups').click();
  await finish();
  await expect(dialog.getByLabel('Widget title')).toHaveValue('Signups');
  await expect(dialog).toContainText('Source · All channels');
  await page.keyboard.press('Escape');
  await start();
  await button(page, 'Remove').click();
  await expect(dialog).toBeHidden();
  await finish();
  await expect(dialog).toBeHidden();
  await expect(button(page, 'Configure Visits')).toHaveCount(0);
  await expect(button(page, 'Configure Signups')).toBeVisible();
});

test('a localized review queue opens without submitting and reconciles withdrawn decisions', async ({
  page,
}) => {
  await page.goto('/#/form-review/decision%20receipts');

  await expect(page.getByRole('table', { name: 'Candidatures' })).toHaveCount(
    1,
  );

  await expect(
    page.getByText('Candidat', { exact: true }).first(),
  ).toBeVisible();

  await button(page, 'Jo').click();
  await expect(page.getByText('Opened 1 · Saved 0')).toBeVisible();
  await button(page, 'Jo').press('Enter');
  await expect(page.getByText('Opened 2 · Saved 0')).toBeVisible();
  await button(page, 'Modifications').click();
  await expect(page.getByText('Active', { exact: true })).toBeVisible();
  await expect(page.getByText('Hidden', { exact: true })).toBeVisible();
  await expect(button(page, 'Approuver').locator('svg')).toHaveCount(1);
  await button(page, 'Approuver').click();

  const writes = page
    .getByRole('list', { name: 'Requests' })
    .getByRole('listitem');

  await expect(writes).toHaveCount(1);
  const first = await writes.first().innerText();
  expect(first).toMatch(/^accept · .+/);
  await button(page, 'Retry same decision').click();
  await expect(writes).toHaveText([first, first]);
  await button(page, 'Withdraw approval').click();
  await expect(button(page, 'Retry same decision')).toHaveCount(0);
  await button(page, 'Refresh review').click();

  await expect(
    page.getByText('Checked ' + first.split(' · ')[1]),
  ).toBeVisible();

  await expect(writes).toHaveCount(2);
  await button(page, 'Save queue').click();
  await expect(page.getByText('Opened 2 · Saved 1')).toBeVisible();
});

test('the intake portal permits upload and rename without folder creation or moves', async ({
  page,
}) => {
  await page.goto('/#/file-manager/upload%20and%20rename');
  await expect(button(page, 'Upload')).toBeEnabled();
  await expect(button(page, 'New folder')).toHaveCount(0);

  await page.getByLabel('Select files', { exact: true }).setInputFiles({
    name: 'Details.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('notes'),
  });

  await button(page, 'Details for Details.txt').click();
  await expect(button(page, 'Move')).toHaveCount(0);
  await button(page, 'Rename').click();

  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Notes.txt');

  await button(page, 'Save name').click();
  await expect(button(page, 'Open Notes.txt')).toBeVisible();
});

test('a custom studio layout shares selection, undo and publishing with the canvas', async ({
  page,
}) => {
  await page.goto('/#/form-studio/brief%20sections');
  const nav = page.getByRole('navigation', { name: 'Brief sections' });

  const section = (name: string) =>
    nav.getByRole('button', { name, exact: true });

  await expect(button(page, 'Layout')).toHaveAttribute('aria-pressed', 'true');
  const outline = page.getByRole('complementary', { name: 'Brief outline' });

  await expect(
    outline.getByRole('navigation', { name: 'Page outline' }),
  ).toBeVisible();

  await section('Production details').click();

  await expect(page.getByLabel('Editing surface')).toContainText(
    'Preferred date',
  );

  await button(page, 'Previous page').click();

  await expect(section('Tell us about your project')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await section('Add notes page').click();

  await expect(section('Delivery notes')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await button(page, 'Undo').click();
  await expect(section('Delivery notes')).toHaveCount(0);
  await button(page, 'Redo').click();
  await expect(section('Delivery notes')).toBeVisible();
  await expect(outline).toContainText('Delivery notes');
  await button(page, 'Publish').click();
  await expect(page.getByRole('dialog')).toContainText('Delivery notes');
  await button(page, 'Confirm publication').click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await expect(
    page.getByText('Published', { exact: true }).first(),
  ).toBeVisible();
});

test('integration cards omit null icons and retain the fallback for undefined', async ({
  page,
}) => {
  await page.goto('/#/integration-center/workspace%20apps');

  const card = (name: string) =>
    page
      .locator('[data-slot="integration-card"]')
      .filter({ has: button(page, 'View ' + name) });

  await expect(card('Google Calendar')).toBeVisible();
  await expect(card('Google Calendar').locator('svg')).toHaveCount(0);
  await expect(card('Stripe').locator('svg.lucide-plug')).toHaveCount(1);
  await expect(card('Slack').getByText('Sl', { exact: true })).toBeVisible();
});
