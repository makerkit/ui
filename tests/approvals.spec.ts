import { expect, test, type Page } from '@playwright/test';

const refunds = '/#/approvals/refund%20requests';
const access = '/#/approvals/access%20exceptions';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const details = (page: Page) =>
  page.getByRole('region', { name: 'Request details' });

test('review changes, require a reason and retain a terminal decision', async ({
  page,
}) => {
  await page.goto(refunds);

  await expect(
    details(page).locator('[data-slot=property-changes]'),
  ).toContainText('1,280.00');

  await button(page, 'Request changes').click();
  const confirm = button(page, 'Confirm decision');
  await expect(confirm).toBeDisabled();
  const reason = page.getByRole('textbox', { name: 'Reason (required)' });
  await reason.fill('  ');
  await expect(confirm).toBeDisabled();
  await reason.fill('Attach the second receipt.');
  await confirm.click();
  await expect(button(page, 'Saving…')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(details(page)).toContainText('Attach the second receipt.');
  await expect(button(page, 'Approve')).toHaveCount(0);
  await button(page, 'Pending').click();
  await expect(button(page, 'Review Northstar Studio')).toHaveCount(0);
  await button(page, 'Decided').click();
  await expect(details(page)).toContainText('Changes requested');
});

test('mobile queue supports read-only assignments, reject and approve', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto(refunds);
  await button(page, 'Review Harbor & Co.').click();
  await expect(details(page)).toContainText('Assigned to another reviewer.');
  await expect(button(page, 'Approve')).toHaveCount(0);
  await button(page, 'Review Orbit Supply').click();
  await button(page, 'Reject').click();

  await page
    .getByRole('textbox', { name: 'Reason (required)' })
    .fill('Outside trial period');

  await button(page, 'Confirm decision').click();
  await expect(details(page)).toContainText('Outside trial period');
  await button(page, 'Review Summit Labs').click();
  await button(page, 'Approve').click();
  await button(page, 'Confirm decision').click();
  await expect(details(page)).toContainText('Approved');

  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test('retry an unconfirmed access decision without changing key or note', async ({
  page,
}) => {
  await page.goto(access);
  await button(page, 'Ask for context').click();
  const reason = page.getByRole('textbox', { name: 'Reason (required)' });
  await reason.fill('Which dates are needed?');
  await button(page, 'Confirm decision').click();
  await expect(reason).toBeDisabled();
  await page.keyboard.press('Escape');
  await button(page, 'Resume decision').click();
  await expect(reason).toHaveValue('Which dates are needed?');
  await button(page, 'Retry decision').click();
  await expect(details(page)).toContainText('Context requested');
  await expect(details(page)).toContainText('Which dates are needed?');
});

test('reassignment invalidates the draft and removes decision actions', async ({
  page,
}) => {
  await page.goto(access);
  await button(page, 'Simulate reassignment').click();
  await button(page, 'Grant access').click();
  await button(page, 'Confirm decision').click();
  await expect(page.getByRole('dialog')).toContainText('This request changed');
  await expect(button(page, 'Confirm decision')).toHaveCount(0);
  await button(page, 'Cancel').click();
  await expect(details(page)).toContainText('Alex Lee now owns this review.');
  await expect(button(page, 'Grant access')).toHaveCount(0);
});
