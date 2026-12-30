import { expect, test, type Page } from '@playwright/test';
const project = '/#/file-manager/project%20files';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

test('inspect an older version, move the current file and navigate back', async ({
  page,
}) => {
  await page.goto(project);
  await button(page, 'Open Project brief.pdf').click();
  await button(page, 'Draft 1').click();
  await expect(page.getByText('Explore two launch markets.')).toBeVisible();
  await expect(button(page, 'Move')).toHaveCount(0);
  await button(page, 'Current').click();
  await button(page, 'Move').click();
  await button(page, 'Project files / Brand assets').click();
  await button(page, 'Move here').click();
  await expect(button(page, 'Saving…')).toBeDisabled();
  await expect(button(page, 'Open Project brief.pdf')).toHaveCount(0);
  await button(page, 'Open Brand assets').click();
  await expect(button(page, 'Open Project brief.pdf')).toBeVisible();
  await button(page, 'Project files').click();
  await expect(button(page, 'Open Brand assets')).toBeVisible();
});

test('retry uncertain folder creation and reject duplicate names', async ({
  page,
}) => {
  await page.goto(project);
  await button(page, 'Interrupt next save').click();
  await button(page, 'New folder').click();
  const name = page.getByRole('textbox', { name: 'Name', exact: true });
  await name.fill('Design');
  await button(page, 'Create folder').click();
  await expect(button(page, 'Retry request')).toBeVisible();
  await expect(name).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(button(page, 'New folder')).toBeDisabled();
  await button(page, 'Open Finance').click();
  await button(page, 'Resume request').click();
  await expect(name).toHaveValue('Design');
  await button(page, 'Retry request').click();
  await button(page, 'Project files').click();
  await expect(button(page, 'Open Design')).toHaveCount(1);
  await button(page, 'Details for Design').click();
  await button(page, 'Rename').click();
  await name.fill('Finance');
  await button(page, 'Save name').click();

  await expect(
    page.getByText('A file or folder already uses that name.'),
  ).toBeVisible();

  await name.fill('Archive');
  await button(page, 'Save name').click();
  await expect(button(page, 'Open Archive')).toBeVisible();
});

test('file drops keep the upload destination during navigation and retry', async ({
  page,
}) => {
  await page.goto(project);
  await button(page, 'Interrupt next save').click();
  await button(page, 'Open Finance').click();

  const dataTransfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();

    transfer.items.add(
      new File(['Example'], 'estimate.txt', { type: 'text/plain' }),
    );

    return transfer;
  });

  const manager = page.locator('[data-slot=file-manager]');
  await manager.dispatchEvent('dragover', { dataTransfer });
  await manager.dispatchEvent('drop', { dataTransfer });
  await expect(manager.getByRole('progressbar')).toBeVisible();
  await button(page, 'Project files').click();
  await button(page, 'Retry upload').click();
  await expect(page.getByText('Uploaded to Finance.')).toBeVisible();
  await expect(button(page, 'Open estimate.txt')).toHaveCount(0);
  await button(page, 'Open Finance').click();
  await expect(button(page, 'Open estimate.txt')).toHaveCount(1);
});

test('mobile grid and read-only portal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 840 });
  await page.goto('/#/file-manager/client%20portal');

  await expect(button(page, 'Grid view')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await expect(button(page, 'Upload')).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Search folder' }).fill('print');
  await expect(page.locator('[data-slot=file-entry]')).toHaveCount(1);
  await button(page, 'List view').click();
  await button(page, 'Open Print brief.md').click();
  await expect(page.getByText(/Two-sided A5/)).toBeVisible();
  await expect(button(page, 'Rename')).toHaveCount(0);

  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
