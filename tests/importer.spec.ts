import { readFile } from 'node:fs/promises';

import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const file = (page: Page) => page.locator('input[type=file]').first();

const upload = (content: string, name = 'leads.csv') => ({
  name,
  mimeType: 'text/csv',
  buffer: Buffer.from(content),
});

async function visit(page: Page, story: string) {
  await page.goto('/#/importer/' + encodeURIComponent(story.toLowerCase()));

  await expect(
    page.getByRole('heading', { name: story, exact: true }),
  ).toBeVisible({ timeout: 30000 });
}

async function download(page: Page, name: string) {
  const pending = page.waitForEvent('download');
  await button(page, name).click();
  const item = await pending;
  const text = await readFile(await item.path(), 'utf8');
  await item.delete();
  return text;
}

async function select(page: Page, label: string, name: string) {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name, exact: true }).click();
}

test('shift roster validates pasted staff and dates, resolves assignments and exports confirmed shifts', async ({
  page,
}) => {
  await visit(page, 'Shift roster');
  const editor = page.getByLabel('Paste spreadsheet rows');
  const valid = await editor.inputValue();

  await editor.fill(
    'Staff\tDay\tShift\n999\t2027-03-16\tDay\n042\t2027-02-30\tNight',
  );

  await button(page, 'Use pasted rows').click();
  await button(page, 'Check file').click();
  await expect(button(page, 'Review import')).toBeDisabled();
  await button(page, 'Back to File').click();
  await button(page, 'Replace spreadsheet').click();
  await button(page, 'Discard changes').click();
  await editor.fill(valid);
  await button(page, 'Use pasted rows').click();
  await button(page, 'Check file').click();
  await button(page, 'Show next decision →').click();
  await button(page, 'Replace shift').press('Enter');
  await button(page, 'Revalidate').click();
  await button(page, 'Review import').click();
  await button(page, 'Confirm import · 2').click();
  const pending = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download confirmed roster' }).click();
  const file = await pending;
  const csv = await readFile(await file.path(), 'utf8');
  await file.delete();

  expect(
    csv
      .replace(/^\ufeff/, '')
      .trim()
      .split('\r\n'),
  ).toEqual(['Staff,Day,Shift', '007,2027-03-16,Night', '042,2027-03-16,Day']);
});

async function shot(page: Page, name: string) {
  if (process.env.IMPORTER_SHOTS)
    await page.screenshot({
      path: 'docs/importer/' + name + '.png',
      animations: 'disabled',
    });
}

async function sample(page: Page) {
  const content = await download(page, 'Download sample CSV');
  await file(page).setInputFiles(upload(content));
  await button(page, 'Read columns').click();
  return content;
}

test('supplier file and column slots keep the latest file, positional mapping and discard protection', async ({
  page,
}) => {
  await visit(page, 'Paged mapping');
  await button(page, 'Import supplier products').click();
  const delivery = button(page, 'Use latest delivery');
  await delivery.press('Enter');
  await file(page).setInputFiles(upload('Item,Group\nLocal,Ink', 'local.csv'));
  await expect(delivery).toBeEnabled();
  const source = page.locator('[data-slot=import-file]');
  await expect(source).toContainText('local.csv');
  await expect(source).not.toContainText('delivery.csv');

  await delivery.click();
  await expect(source).toContainText('delivery.csv');
  await button(page, 'Read columns').click();
  const next = button(page, 'Continue');
  await expect(next).toBeDisabled();
  await button(page, 'Apply supplier aliases').press('Enter');
  await expect(next).toBeEnabled();
  await next.click();

  await expect(
    page.getByRole('combobox', { name: 'Map value Ink' }),
  ).toContainText('Ink');

  await button(page, 'Back to Columns').click();
  await button(page, 'Back to File').click();
  await delivery.click();

  await expect(
    page.getByText(
      'This removes the current file, mappings and draft changes.',
    ),
  ).toBeVisible();

  await page.keyboard.press('Escape');
  await button(page, 'Read columns').click();
  await expect(next).toBeEnabled();
  await next.click();
  await button(page, 'Check records').click();
  await expect(button(page, 'Review import')).toBeEnabled();
});

test('templates, paged mapping and request recovery survive dialog dismissal and navigation', async ({
  page,
}) => {
  await visit(page, 'Paged mapping');
  const open = button(page, 'Import supplier products');
  const check = button(page, 'Check records');
  const review = button(page, 'Review import');
  const request = button(page, 'Check request');

  const template = async (label: string) => {
    await button(page, 'Mapping options').click();
    await button(page, label).click();
    await button(page, 'Continue').click();
  };

  const map = async (source: string, label: string) => {
    await page.getByRole('combobox', { name: 'Map value ' + source }).click();
    await expect(page.getByRole('option', { name: /Archived/ })).toHaveCount(0);
    await page.getByRole('option', { name: label, exact: true }).click();
  };

  await open.click();
  await button(page, 'Use sample data').click();
  await template('Supplier template');
  await expect(check).toBeDisabled();
  await map('Sheets', 'Paper · paper');
  await check.click();

  await expect(
    page.getByText('Map all categories across every page.'),
  ).toBeVisible();

  await expect(review).toBeDisabled();
  await button(page, 'Back to Values').click();
  const search = page.getByLabel('Search source values');
  await search.fill('s');
  await search.fill('car');
  await expect(page.getByText('Cartridges', { exact: true })).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.getByText('Sheets', { exact: true })).toHaveCount(0);
  await map('Cartridges', 'Ink · ink');
  await button(page, 'Back to Columns').click();
  await template('Reverse columns');
  await expect(page.getByText('A4', { exact: true })).toBeVisible();
  await expect(check).toBeDisabled();
  await button(page, 'Back to Columns').click();
  await template('Supplier template');
  await expect(check).toBeDisabled();
  await map('Sheets', 'Paper · paper');
  await button(page, 'Next').click();

  await expect(
    page.getByRole('combobox', { name: 'Map value Cartridges' }),
  ).toContainText('Choose a value');

  await map('Cartridges', 'Ink · ink');
  await check.click();
  await review.click();
  await button(page, 'Confirm import · 2').click();
  await expect(page.getByText(/Starting import/)).toBeVisible();
  await page.keyboard.press('Escape');
  await open.click();
  await expect(request).toBeEnabled();
  await expect(button(page, 'Confirm import · 2')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Start requests · 1')).toBeVisible();
  await button(page, 'Remount import').click();
  await open.click();
  await expect(request).toBeEnabled();
  await page.keyboard.press('Escape');
  await button(page, 'Switch to South').click();
  await open.click();
  await expect(request).toHaveCount(0);
  await expect(button(page, 'Use sample data')).toBeEnabled();
  await page.keyboard.press('Escape');
  await button(page, 'Switch to North').click();
  await open.click();
  await request.click();

  await expect(
    page.getByRole('heading', { name: 'Import receipt' }),
  ).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByText('Start requests · 1')).toBeVisible();
  await open.click();

  await expect(
    page.getByRole('heading', { name: 'Import receipt' }),
  ).toBeVisible();

  await button(page, 'Start over').click();
  await expect(button(page, 'Use sample data')).toBeEnabled();
});

test('paged decisions survive recheck until a target changes off-page', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page, 'Paged decisions');
  const trigger = button(page, 'Open directory import');
  await trigger.focus();
  await page.keyboard.press('Enter');
  await button(page, 'Use sample data').click();
  const update = button(page, 'Update contact');
  const review = button(page, 'Review import');
  await expect(page.getByText('Lina Holt', { exact: true })).toBeVisible();
  await expect(review).toBeDisabled();
  await update.click();
  await expect(page.getByText('Last checked totals')).toBeVisible();
  // Check the settled action color after the disabled button becomes enabled.
  await button(page, 'Revalidate').evaluate(async (node) => {
    await Promise.all(
      node.getAnimations().map((animation) => animation.finished),
    );
  });

  const reviewAudit = await new AxeBuilder({ page })
    .include('[data-slot="import-wizard"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  expect(reviewAudit.violations).toEqual([]);
  await button(page, 'Next').click();
  await expect(page.getByText('Ren Ito', { exact: true })).toBeVisible();
  await update.click();
  await button(page, 'Revalidate').click();
  await expect(review).toBeEnabled();
  await button(page, 'Next').click();
  await expect(update).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Simulate a directory edit').click();
  await button(page, 'Check matches').click();

  await expect(
    page.getByText('1 decision changed. Review the latest match.'),
  ).toBeVisible();

  await expect(review).toBeDisabled();
  await expect(update).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Next').click();
  await expect(update).toHaveAttribute('aria-pressed', 'false');
  await update.click();
  await button(page, 'Revalidate').click();
  await review.click();
  await button(page, 'Confirm import · 2').click();

  await expect(
    page.getByRole('heading', { name: 'Import receipt' }),
  ).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('CRM · map by keyboard, edit, resolve, recheck concurrency, inspect receipt and repeat', async ({
  page,
}) => {
  await visit(page, 'CRM contacts');
  const csv = await sample(page);
  await expect(button(page, 'Continue')).toBeDisabled();
  await shot(page, 'mapping');
  await page.getByRole('checkbox', { name: 'Unresolved only' }).click();
  const ignore = button(page, 'Ignore');
  await ignore.focus();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Continue')).toBeFocused();
  await button(page, 'Continue').click();
  await select(page, 'Map value Demo booked', 'Demo');
  await button(page, 'Check records').click();
  await expect(page.getByText('Dry run only.', { exact: false })).toBeVisible();
  await shot(page, 'review');

  await expect(
    page.getByText('2 decisions required.', { exact: false }),
  ).toBeVisible();

  await button(page, 'Update existing').click();
  await button(page, 'Skip repeated row').click();
  await button(page, 'Corrections 3').click();

  await page
    .getByRole('button', { name: /company/i })
    .first()
    .click();

  await page.getByText('Sora Studio', { exact: true }).last().click();
  await button(page, 'Next').first().click();
  await page.getByRole('button', { name: /Edit email/ }).click();
  await page.getByRole('textbox', { name: /email/i }).fill('max@studio.test');
  await page.keyboard.press('Enter');
  await button(page, 'Decisions 0').click();

  await expect(button(page, 'Update existing')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await expect(button(page, 'Skip repeated row')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await button(page, 'Revalidate').click();
  await expect(page.getByText('Choose an available company')).toHaveCount(0);
  await button(page, 'Review import').click();
  await page.getByRole('checkbox').first().click();
  await page.getByText('Demo controls for confirmation').click();
  await button(page, 'Simulate concurrent edit').click();
  await page.getByRole('button', { name: /^Confirm import · [1-9]/ }).click();

  await expect(
    page.getByRole('alert').filter({ hasText: 'target changed' }),
  ).toBeVisible();

  await expect(button(page, 'Confirm import · 3')).toHaveCount(0);

  await expect(
    page.getByRole('alert').filter({ hasText: 'target changed' }),
  ).toBeFocused();

  await button(page, 'Check latest changes').click();
  await expect(page.getByText('Edited by another teammate')).toBeVisible();

  await expect(button(page, 'Skip repeated row')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await expect(button(page, 'Update existing')).toHaveAttribute(
    'aria-pressed',
    'false',
  );

  await button(page, 'Update existing').click();
  await button(page, 'Revalidate').click();
  await button(page, 'Review import').click();
  await page.getByRole('checkbox').first().click();
  await page.getByRole('button', { name: /^Confirm import · [1-9]/ }).click();
  await expect(page.getByText('All records accounted for')).toBeVisible();
  await page.getByText(/Inspect receipt rows/).click();

  await expect(
    page.getByRole('cell', { name: '$24,000.00', exact: true }),
  ).toBeVisible();

  await expect(page.getByText('2400000', { exact: true })).toHaveCount(0);

  expect(await download(page, 'Download with corrections')).toContain(
    'max@studio.test',
  );

  expect(await download(page, 'Original rejected rows')).toContain(
    'not-an-email',
  );

  await button(page, 'View records').click();

  await expect(
    page.getByTitle('jo@studio.test', { exact: true }),
  ).toBeVisible();

  await button(page, 'Import contacts').click();
  await button(page, 'Start over').click();
  await file(page).setInputFiles(upload(csv));
  await button(page, 'Read columns').click();
  await button(page, 'Ignore').last().click();
  await button(page, 'Continue').click();
  await select(page, 'Map value Demo booked', 'Demo');
  await button(page, 'Check records').click();

  await expect(
    page.getByText('Unchanged', { exact: true }).first(),
  ).toBeVisible();
});

test('file replacement, drop, invalid format, access changes and narrow dark layout', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page, 'CRM contacts');
  await page.locator('html').evaluate((el) => el.classList.add('dark'));
  await file(page).setInputFiles(upload('x', 'bad.exe'));
  await expect(page.getByText('Unsupported file type')).toBeVisible();
  await file(page).setInputFiles(upload('Email\na@b.test', 'first.csv'));
  await file(page).setInputFiles(upload('Email\nb@b.test', 'second.csv'));
  await expect(page.getByText('first.csv')).toHaveCount(0);
  await file(page).setInputFiles(upload('x', 'bad.exe'));
  await expect(page.getByText('second.csv')).toBeVisible();
  await button(page, 'Remove').click();

  await file(page).evaluate((el) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File(['Email\nc@test.test'], 'dropped.csv'));
    el.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer }));
  });

  await expect(page.getByText('dropped.csv')).toBeVisible();
  await button(page, 'Read columns').click();
  await expect(page.getByText('Match your columns')).toBeVisible();

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  await page.getByText('Demo controls').click();
  await button(page, 'Switch account').click();
  await expect(page.getByText('dropped.csv')).toHaveCount(0);
  await button(page, 'Revoke access').click();
  await expect(file(page)).toHaveCount(0);
  await button(page, 'Restore access').click();
  await expect(button(page, 'Read columns')).toBeDisabled();
});

test('inventory · updates SKU, rejects invalid quantities and exports', async ({
  page,
}) => {
  await visit(page, 'Inventory');
  await sample(page);
  await button(page, 'Continue').click();
  await button(page, 'Update existing').click();
  await button(page, 'Revalidate').click();

  await expect(
    page.getByText(/Check currency precision/).first(),
  ).toBeVisible();

  await expect(
    page.getByText(/Stock cannot be negative/).first(),
  ).toBeVisible();

  await button(page, 'Review import').click();
  await page.getByRole('checkbox').first().click();
  await page.getByRole('button', { name: /^Confirm import · [1-9]/ }).click();
  await button(page, 'View records').click();
  await button(page, 'Export').click();
  await button(page, 'Create export').click();

  expect(await download(page, 'Download')).toContain(
    '0001,Merino scarf,North,49.95',
  );
});

test('Internal Tools · atomic CSV refusal, partial JSON and stalled job', async ({
  page,
}) => {
  await visit(page, 'Internal Tools');
  const csv = await download(page, 'Sample CSV');
  const json = await download(page, 'Sample JSON');
  await button(page, 'Import deals').click();
  await file(page).setInputFiles(upload(csv));
  await button(page, 'Check file').click();
  await expect(button(page, 'Review import')).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.getByRole('checkbox', { name: 'Allow partial imports' }).click();

  for (const state of ['stalled', 'failed', 'done']) {
    await button(page, state).click();
    await button(page, 'Import deals').click();
    await file(page).setInputFiles(upload(json, 'deals.json'));
    await button(page, 'Check file').click();
    await button(page, 'Review import').click();
    await page.getByRole('button', { name: /^Confirm import · [1-9]/ }).click();

    await expect(page.getByRole('dialog')).toContainText(
      state === 'done' ? 'Import receipt' : state,
    );

    await page.keyboard.press('Escape');

    if (state === 'stalled') {
      await button(page, 'Import deals').click();
      await expect(button(page, 'Refresh status')).toBeEnabled();
      await expect(page.getByRole('dialog')).toContainText('stalled');
      await page.keyboard.press('Escape');
    }
  }
});

test('migration · reload, recover a failed step, reopen completed receipt', async ({
  page,
}) => {
  await visit(page, 'CRM migration');
  await button(page, 'Load example files').click();
  await button(page, 'Check all files').click();
  await expect(page.getByText(/Missing or rejected parent/)).toBeVisible();
  await expect(page.getByText(/4 of 6 rows to write/)).toBeVisible();
  await button(page, 'Confirm migration').click();
  await expect(page.getByText('processing', { exact: true })).toBeVisible();
  await page.reload();
  await button(page, 'Resume migration').click();
  await expect(page.getByText('Migration reconciled')).toBeVisible();
  await button(page, 'Close migration').click();
  await button(page, 'Reopen migration').click();
  await expect(page.getByText('Migration reconciled')).toBeVisible();
});

test('review ignores late corrections after access or the draft changes', async ({
  page,
}) => {
  await visit(page, 'Playground');

  const fixture = page
    .locator('details')
    .filter({ has: page.locator('summary', { hasText: 'Review access' }) });

  await fixture.locator('summary').first().click();
  await fixture.getByRole('button', { name: 'Use sample data' }).click();
  const suggest = button(page, 'Queue suggestion');
  const deliver = button(page, 'Receive suggestion');
  const lock = page.getByLabel('Lock corrections');
  await suggest.click();
  await lock.check();
  await expect(suggest).toHaveCount(0);
  await deliver.click();
  await expect(fixture.getByText('Draft email · Unchanged')).toBeVisible();
  await lock.uncheck();
  await suggest.click();
  await fixture.getByLabel('Correct email').fill('manual@studio.test');
  await deliver.click();

  await expect(
    fixture.getByText('Draft email · manual@studio.test'),
  ).toBeVisible();

  await suggest.click();
  await deliver.click();

  await expect(
    fixture.getByText('Draft email · ada@studio.test'),
  ).toBeVisible();
});

test('exports recover the original scoped request without withdrawn options', async ({
  page,
}) => {
  await visit(page, 'Playground');
  await page.locator('summary').filter({ hasText: 'ExportDialog' }).click();
  const open = button(page, 'Export');
  const submit = button(page, 'Create export');
  const lookup = button(page, 'Check request');
  const dialog = page.getByRole('dialog');
  await open.click();
  await dialog.getByText('File options').click();
  await dialog.getByLabel('File name').fill('Withdrawn name');
  await page.keyboard.press('Escape');
  await page.getByLabel('Use fixed file names').check();
  await open.click();
  await expect(dialog.getByText('File options')).toHaveCount(0);
  await submit.click();
  await expect(lookup).toBeEnabled();
  await page.keyboard.press('Escape');
  await button(page, 'Switch to South').click();
  await open.click();
  await expect(submit).toBeEnabled();
  await expect(lookup).toHaveCount(0);
  await page.keyboard.press('Escape');
  await button(page, 'Switch to North').click();
  await open.click();
  await expect(submit).toBeDisabled();
  await lookup.click();
  await expect(dialog.getByText('North · Standard file name')).toBeVisible();
  await page.keyboard.press('Escape');

  await expect(
    page.getByText('North · Lost response simulation · Export requests 1'),
  ).toBeVisible();
});

test('exports · selected IDs, column order, all matching, cancellation, quota and expiry', async ({
  page,
}) => {
  await visit(page, 'Export center');
  await page.getByRole('checkbox', { name: /Ada Lin/ }).click();
  await button(page, 'Export').click();
  await expect(page.getByRole('dialog')).toContainText('Selected records');
  await button(page, 'Name up').click();
  await page.getByRole('checkbox', { name: /Annual revenue/ }).click();
  await shot(page, 'export');
  await button(page, 'Create export').click();

  expect(await download(page, 'Download')).toContain(
    'Name,External ID,Email\r\nAda Lin,001,ada@studio.test\r\n',
  );

  await button(page, 'Request another export').click();
  await page.getByRole('combobox', { name: 'Records' }).click();
  await page.getByRole('option', { name: /All matching/ }).click();
  await button(page, 'Create export').click();
  expect((await download(page, 'Download')).trim().split('\n')).toHaveLength(7);
  await button(page, 'Request another export').click();
  await button(page, 'Create export').click();
  await button(page, 'Cancel export').click();
  await expect(page.getByRole('dialog')).toContainText('cancelled');
  await button(page, 'Request another export').click();
  await page.keyboard.press('Escape');
  await page.getByText('Simulate quota refusal').click();
  await button(page, 'Export').click();
  await button(page, 'Create export').click();

  await expect(page.getByRole('dialog')).toContainText(
    'Daily allowance reached',
  );

  await page.keyboard.press('Escape');
  await page.getByText('Simulate quota refusal').click();
  await page.getByText('Simulate expiry').click();
  await button(page, 'Export').click();
  await button(page, 'Create export').click();
  await expect(page.getByRole('dialog')).toContainText('expired');
});

test('accessible upload and bounded 100k server page', async ({ page }) => {
  await visit(page, 'CRM contacts');

  const axe = await new AxeBuilder({ page })
    .include('section:has(input[type=file])')
    .analyze();

  expect(
    axe.violations
      .filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))
      .map((v) => v.id),
  ).toEqual([]);

  await visit(page, 'Playground');
  await page.getByText('Server page', { exact: true }).click();

  const section = page
    .locator('details')
    .filter({ has: page.getByText('Server page', { exact: true }) });

  await expect(section.locator('tbody tr')).toHaveCount(20);
  const start = Date.now();
  await section.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(section.getByText('21–40 / 100,000')).toBeVisible();

  console.log(
    'Synthetic page switch including Playwright checks, ms',
    Date.now() - start,
  );
});

test('cancelled checks, scope changes and lost start responses never replay writes', async ({
  page,
}) => {
  await visit(page, 'Playground');
  await page.getByText('Recovery', { exact: true }).click();

  const demo = page
    .locator('details')
    .filter({ has: page.getByText('Recovery', { exact: true }) });

  const check = async () => {
    await demo.locator('input[type=file]').setInputFiles(upload('id\n1'));
    await button(page, 'Check file').click();
  };

  await check();
  await button(page, 'Cancel check').click();
  await check();
  await button(page, 'Change scope').click();
  await expect(button(page, 'Check file')).toBeDisabled();
  await check();
  await button(page, 'Review import').click();

  await page
    .getByRole('button', { name: /^Confirm import · [1-9]/ })
    .dblclick();

  await expect(
    page.getByRole('button', { name: /^Confirm import · [1-9]/ }),
  ).toBeDisabled();

  await button(page, 'Check request').click();
  await expect(demo).toContainText('checkpoint zero');
  await demo.getByRole('button', { name: 'Resume', exact: true }).click();
  await expect(demo).toContainText('All records accounted for');
  await expect(demo).toContainText('1 start requests');
});

test('all matching selection preserves exclusions across pages and saved views', async ({
  page,
}) => {
  await visit(page, 'Export center');
  await page.getByRole('checkbox', { name: 'Select page' }).click();
  await button(page, 'Select all 6 matching').click();
  await page.getByRole('checkbox', { name: /Ada Lin/ }).click();
  await button(page, 'Export').click();

  await expect(page.getByRole('dialog')).toContainText(
    'All matching except exclusions',
  );

  await expect(page.getByRole('dialog')).toContainText(
    '5 records · 1 excluded',
  );

  await button(page, 'Create export').click();
  const csv = await download(page, 'Download');
  expect(csv).not.toContain('Ada Lin');
  expect(csv).toContain('Ken West');
  await page.keyboard.press('Escape');
  await button(page, 'Studio contacts').click();
  await button(page, 'Export').click();
  await page.getByRole('combobox', { name: 'Records' }).click();
  await page.getByRole('option', { name: /Studio contacts/ }).click();
  await button(page, 'Create export').click();
  const view = await download(page, 'Download');
  expect(view).toContain('Ada Lin');
  expect(view).not.toContain('Ken West');
});

test('wide mapping stays paged and a keyboard can choose a destination', async ({
  page,
}) => {
  await visit(page, 'CRM contacts');
  const headers = Array.from({ length: 100 }, (_, i) => 'Field ' + i);

  await file(page).setInputFiles(
    upload(headers.join(',') + '\n' + headers.join(',')),
  );

  await button(page, 'Read columns').click();
  const columns = page.getByRole('combobox', { name: /Map column/ });
  await expect(columns).toHaveCount(20);
  await columns.first().focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(columns.first()).toContainText('First name');
  await button(page, 'Next').click();

  await expect(
    page.getByRole('combobox', { name: 'Map column 21 Field 20' }),
  ).toBeVisible();
});

test('mobile review keeps the next action in view and preserves unrelated choices', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page, 'CRM contacts');
  await button(page, 'Use sample data').click();
  await button(page, 'Review Legacy note →').click();
  await button(page, 'Ignore').click();
  await button(page, 'Continue').click();
  await select(page, 'Map value Demo booked', 'Demo');
  await button(page, 'Check records').click();
  await expect(button(page, 'Show next decision →')).toBeInViewport();
  await button(page, 'Update existing').click();
  await button(page, 'Show next decision →').click();
  await expect(button(page, 'Skip repeated row')).toBeFocused();
  await button(page, 'Skip repeated row').click();
  await expect(button(page, 'Revalidate')).toBeInViewport();
  await button(page, 'Revalidate').click();
  await button(page, 'Review import').click();

  await expect(
    page.getByRole('heading', { name: 'Import 2 of 6 records?' }),
  ).toBeVisible();

  await button(page, 'Back to Review').click();
  await button(page, 'Decisions 0').click();

  await expect(button(page, 'Update existing')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test('mapping undo, guarded draft changes and accessible review', async ({
  page,
}) => {
  await visit(page, 'Inventory');
  await button(page, 'Use sample data').click();
  await button(page, 'Mapping options').click();
  await button(page, 'Clear all').click();
  await expect(button(page, 'Continue')).toBeDisabled();
  await button(page, 'Undo').click();
  await button(page, 'Continue').click();
  await button(page, 'Update existing').click();
  await button(page, 'Back to Columns').click();
  await button(page, 'Ignore').first().click();

  await expect(page.getByRole('dialog')).toContainText(
    'clears corrections and decisions',
  );

  await button(page, 'Keep editing').click();
  await button(page, 'Continue').click();
  await button(page, 'Decisions 0').click();

  await expect(button(page, 'Update existing')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  const axe = await new AxeBuilder({ page })
    .include('section:has([data-decision])')
    .analyze();

  expect(
    axe.violations
      .filter((v) => ['critical', 'serious'].includes(v.impact ?? ''))
      .map((v) => v.id),
  ).toEqual([]);

  await button(page, 'Start over').click();
  await button(page, 'Discard changes').click();
  await expect(button(page, 'Read columns')).toBeDisabled();
});

test('transfer history prioritizes recovery, counts active jobs and explains empty filters', async ({
  page,
}) => {
  await visit(page, 'Playground');
  await page.getByText('TransferHistory', { exact: true }).click();

  await expect(
    page.getByRole('button', { name: /^Open / }).first(),
  ).toHaveAccessibleName('Open Accounts');

  await button(page, 'Resume Accounts').click();
  await select(page, 'Transfer type', 'import');
  await select(page, 'Status', 'queued');
  await expect(page.getByText(/No matching transfers/)).toBeVisible();
  await page.getByText('TransferStatus', { exact: true }).click();
  await expect(button(page, 'Transfers · 1 active')).toBeVisible();
});
