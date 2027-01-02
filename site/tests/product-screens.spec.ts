import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const navigate = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Workspace' })
    .getByRole('link', { name })
    .click();

test('compose for a segment, update eligibility and retain the delivery snapshot', async ({
  page,
}) => {
  await page.goto('/screens/email-marketing');
  await button(page, 'Last 6').click();
  await expect(button(page, 'Last 6')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'New campaign').click();
  await expect(button(page, 'Review campaign')).toBeDisabled();
  await page.getByLabel('Subject line').fill('High lakes');
  await page.getByRole('combobox', { name: 'Audience' }).click();
  await page.getByRole('option', { name: 'Readers' }).click();
  await expect(page.getByText('Audience · 160 recipients')).toBeVisible();
  await button(page, 'Lake days').click();
  await page.getByRole('textbox', { name: 'Email body' }).click();
  await page.keyboard.insertText('Pack a towel for our Friday swim.');
  await expect(page.locator('article')).toContainText('Friday swim');
  await button(page, 'Save draft').click();
  await navigate(page, 'Audience');
  const find = page.getByRole('searchbox', { name: 'Find a subscriber' });
  await find.fill('Noah Hall');
  await button(page, 'Unsubscribe').click();
  await navigate(page, 'Campaigns');
  await button(page, 'Drafts').click();
  await button(page, 'High lakes').click();

  await expect(button(page, 'Lake days')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await button(page, 'Review campaign').click();
  await expect(page.getByText('Readers · 159 recipients')).toBeVisible();
  await button(page, 'Simulate send').click();

  await expect(
    page.getByRole('heading', { name: 'Campaign report' }),
  ).toBeVisible();

  await navigate(page, 'Audience');
  await button(page, 'Subscribe').click();
  await navigate(page, 'Campaigns');
  await button(page, 'Sent').click();
  await button(page, 'High lakes').click();
  await expect(page.getByText('Readers · 159 recipients')).toBeVisible();
  await button(page, 'Duplicate as draft').click();

  await expect(page.getByLabel('Subject line')).toHaveValue(
    'High lakes (copy)',
  );

  await expect(page.getByText('Audience · 160 recipients')).toBeVisible();
});

test('use an illustrated newsletter template on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto('/screens/email-marketing#templates');

  await page
    .locator('article')
    .filter({ hasText: 'Northern lights' })
    .getByRole('button', { name: 'Use template' })
    .click();

  await expect(page.getByLabel('Subject line')).toHaveValue(
    'Under the midnight sky',
  );

  await button(page, 'Review campaign').click();
  await button(page, 'Edit draft').click();
  await expect(page.locator('article')).toContainText('north shore');
  await expect(page.getByRole('textbox', { name: 'Email body' })).toBeVisible();

  expect(
    await page.locator('main .isolate').evaluate((el) => el.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test('approve the packaging proof and discuss it with the studio', async ({
  page,
}) => {
  await page.goto('/screens/client-portal');
  await button(page, 'Primary logo').click();
  await button(page, 'Enlarge artwork').click();
  await expect(page.getByRole('dialog')).toContainText('Primary logo');
  await page.keyboard.press('Escape');
  await button(page, 'Coffee packaging').click();
  await button(page, 'Review artwork').click();
  await button(page, 'Approve artwork').click();
  await button(page, 'Confirm decision').click();
  await expect(button(page, 'Approve artwork')).toBeHidden();
  await navigate(page, 'Project');
  await expect(page.getByText(/3 \/ 4.*75%/)).toBeVisible();
  await button(page, 'Open conversation').click();
  await expect(page.getByText(/Approved · Coffee packaging V3/)).toBeVisible();
  await page.getByRole('textbox', { name: 'Project message' }).click();
  await page.keyboard.insertText('Please send the print schedule.');
  await button(page, 'Post message').click();
  await navigate(page, 'Project');
  await expect(page.getByText('Please send the print schedule.')).toBeVisible();
  await button(page, 'All files').click();
  await button(page, 'Open Sola-wordmark.svg').click();
  const download = page.waitForEvent('download');
  await page.getByText('Download SVG', { exact: true }).click();
  expect((await download).suggestedFilename()).toBe('Sola-wordmark.svg');
});

test('client change requests require feedback and leave the proof unapproved', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto('/screens/client-portal');
  await button(page, 'Review artwork').click();
  await button(page, 'Request changes').click();
  await expect(button(page, 'Confirm decision')).toBeDisabled();
  await page.getByLabel('Reason (required)').fill('Increase the type size.');
  await button(page, 'Confirm decision').click();
  await expect(page.getByText('Increase the type size.')).toBeVisible();
  await button(page, 'Toggle sidebar').click();
  await navigate(page, 'Project');

  await expect(
    page.getByText('Changes requested', { exact: true }),
  ).toBeVisible();

  await expect(page.getByText(/2 \/ 4.*50%/)).toBeVisible();
  await button(page, 'Open conversation').click();
  await expect(page.getByText(/Increase the type size/)).toBeVisible();
});

test('gallery includes copyable artwork and setup for both products', async ({
  page,
}) => {
  for (const [name, file, code, plugin] of [
    [
      'Email marketing',
      'email-marketing/letters.tsx',
      'export function Cover',
      'editor',
    ],
    [
      'Client portal',
      'client-portal/artwork.tsx',
      'export function Artwork',
      'approvals',
    ],
  ] as const) {
    await page.goto('/screens');
    await page.getByRole('link', { name, exact: true }).click();
    await button(page, 'Code').click();
    await button(page, 'MakerKit starter kit').click();

    expect((await page.locator('#command-1').innerText()).split(' ')).toContain(
      plugin,
    );

    await button(page, file).click();
    await button(page, 'Copy code').click();
    await expect(button(page, 'Copied')).toBeVisible();

    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
      code,
    );
  }
});
