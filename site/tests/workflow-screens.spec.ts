import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const navigate = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Workspace' })
    .getByRole('link', { name })
    .click();

async function selectView(page: Page, name: string) {
  await button(page, 'Manage views').click();

  await page
    .getByRole('dialog')
    .getByRole('button', { name, exact: true })
    .click();
}

test('a personal pipeline view follows the deals into the forecast', async ({
  page,
}) => {
  await page.goto('/screens/pipeline');
  await button(page, 'High value').click();
  await button(page, 'Table').click();
  await expect(page.locator('[data-row]')).toHaveCount(3);
  await button(page, 'Create view').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Priority leads');
  await dialog.getByRole('button', { name: 'Create view' }).click();
  await expect(dialog).toBeHidden();
  await selectView(page, 'All deals');
  await expect(page.locator('[data-row=d2]')).toBeVisible();
  await selectView(page, 'Priority leads');
  await expect(page.locator('[data-row]')).toHaveCount(3);
  await navigate(page, 'Forecast');

  await expect(
    page.getByText('Opportunities', { exact: true }).locator('..'),
  ).toContainText('3');
});

test('preview an owner change, discard, then explicitly apply and assign', async ({
  page,
}) => {
  await page.goto('/screens/support#triage');
  await button(page, 'Needs owner').click();
  const rows = page.locator('[data-row]');
  await expect(rows).toHaveCount(2);
  const csv = rows.filter({ hasText: 'CSV export' });
  await csv.getByRole('button', { name: 'Test rules' }).click();
  await button(page, 'Pause Product specialists').click();
  await button(page, 'Changes only').click();
  await expect(rows).toHaveCount(3);
  await expect(csv).toContainText('Maya Lin');
  await expect(csv).toContainText('Alex Morgan');
  await button(page, 'Discard').click();
  await expect(button(page, 'Apply rules')).toBeDisabled();
  await button(page, 'Pause Product specialists').click();
  await button(page, 'Apply rules').click();
  await navigate(page, 'Triage');
  await expect(rows).toHaveCount(2);
  await csv.getByRole('button', { name: 'Assign Alex' }).click();
  await expect(rows).toHaveCount(1);
  await navigate(page, 'Assigned to me');
  await expect(page.locator('main')).toContainText('Jonas Fischer');
});

test('rule examples include the shared source and all setup packages', async ({
  page,
}) => {
  await page.goto('/screens/support#routing-rules');
  await button(page, 'Code').click();
  await button(page, 'MakerKit starter kit').click();
  const command = await page.locator('#command-1').innerText();

  for (const id of ['data-table', 'filters', 'logic-engine'])
    expect(command.split(' ')).toContain(id);

  await button(page, 'record-views.tsx').click();
  await button(page, 'decision-rules.tsx').click();
  await button(page, 'Copy code').click();
  await expect(button(page, 'Copied')).toBeVisible();

  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "from '@kit/ui/plugins/logic-engine'",
  );
});

test('complete selected activities together and reopen just one', async ({
  page,
}) => {
  await page.goto('/screens/studio#run-sheet');
  await button(page, 'To do').click();
  const rows = page.locator('[data-row]');

  const names = await rows
    .getByRole('checkbox')
    .evaluateAll((nodes) =>
      nodes.slice(0, 2).map((node) => node.getAttribute('aria-label')!),
    );

  expect(names).toHaveLength(2);

  for (const name of names)
    await page.getByRole('checkbox', { name, exact: true }).click();

  await button(page, 'Complete').click();
  await selectView(page, 'Completed');

  await expect(
    page.getByRole('checkbox', { name: names[0], exact: true }),
  ).toBeVisible();

  await button(page, 'Next').click();

  await expect(
    page.getByRole('checkbox', { name: names[1], exact: true }),
  ).toBeVisible();

  await button(page, 'Previous').click();
  await page.getByRole('checkbox', { name: names[0], exact: true }).click();
  await button(page, 'Reopen').click();

  await expect(
    page.getByRole('checkbox', { name: names[0], exact: true }),
  ).toHaveCount(0);

  await expect(
    page.getByRole('checkbox', { name: names[1], exact: true }),
  ).toBeVisible();
});

test('the downloaded daily report contains only qualifying days', async ({
  page,
}) => {
  await page.goto('/screens/analytics#daily-report');
  await button(page, 'High traffic').click();
  await button(page, 'Export report').click();
  const pending = page.waitForEvent('download');
  await button(page, 'Download CSV').click();
  const csv = await readFile(await (await pending).path(), 'utf8');
  const records = csv.trim().split('\n').slice(1);
  expect(records.length).toBeGreaterThan(0);
  expect(records.length).toBeLessThan(30);

  expect(records.every((line) => Number(line.split(',')[1]) >= 2200)).toBe(
    true,
  );

  await expect(
    page.getByText('Report columns · ' + records.length + ' days'),
  ).toBeVisible();
});

test('an empty reservation view can switch back to confirmed bookings', async ({
  page,
}) => {
  await page.goto('/screens/booking#reservations');
  await button(page, 'Cancelled').click();
  await expect(page.locator('[data-row]')).toHaveCount(0);
  await selectView(page, 'Confirmed');
  await expect(page.locator('[data-row]')).toHaveCount(12);
});

test('a changed engagement rule can empty a draft audience', async ({
  page,
}) => {
  await page.goto('/screens/email-marketing#segment-rules');
  await button(page, 'Pause Frequent readers').click();
  await button(page, 'Apply rules').click();
  await navigate(page, 'Overview');
  await button(page, 'New campaign').click();
  await page.getByLabel('Subject line').fill('Spring');
  await page.getByRole('textbox', { name: 'Email body' }).click();
  await page.keyboard.insertText('The spring issue is here.');
  await expect(button(page, 'Review campaign')).toBeEnabled();
  await page.getByRole('combobox', { name: 'Audience' }).click();
  await page.getByRole('option', { name: 'Engaged' }).click();
  await expect(page.getByText('Audience · 0 recipients')).toBeVisible();
  await expect(button(page, 'Review campaign')).toBeDisabled();
});

test('a revised reviewer recommendation leaves pending budgets undecided', async ({
  page,
}) => {
  await page.goto('/screens/budgets#review-policy');
  await button(page, 'Pause Large allocation').click();
  await button(page, 'Changes only').click();
  const rows = page.locator('[data-row]');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Executive');
  await expect(rows).toContainText('Finance');
  await button(page, 'Apply rules').click();
  await navigate(page, 'Requests');

  await expect(rows.filter({ hasText: 'Cloud infrastructure' })).toContainText(
    'Pending',
  );
});

test('a renewal recommendation creates a separate task with history', async ({
  page,
}) => {
  await page.goto('/screens/account#renewal-rules');
  await button(page, 'Pause Near seat limit').click();
  await button(page, 'Apply rules').click();
  await navigate(page, 'Overview');
  await button(page, 'Add task').click();
  await button(page, 'Complete').click();

  await expect(
    page.getByText(/completed a follow-up · Plan check-in/),
  ).toBeVisible();

  await expect(button(page, 'Reopen')).toBeVisible();
});

test('the portal requires both the delivery address and artwork approval', async ({
  page,
}) => {
  await page.goto('/screens/client-portal#handoff');
  await button(page, 'Open tasks').click();
  await expect(page.locator('[data-row]')).toHaveCount(3);
  await button(page, 'Confirm address').click();
  await expect(button(page, 'Confirm handoff')).toBeDisabled();
  await button(page, 'View approval').click();
  await button(page, 'Approve artwork').click();
  await button(page, 'Confirm decision').click();
  await navigate(page, 'Handoff');
  await expect(page.locator('[data-row]')).toHaveCount(1);
  await button(page, 'Confirm handoff').click();

  await expect(
    page
      .locator('main')
      .getByText('Print handoff confirmed. All tasks are complete.'),
  ).toBeVisible();

  await navigate(page, 'Project');
  await expect(page.getByText(/4 \/ 4.*100%/)).toBeVisible();
});

test('a filtered enquiry keeps its test record through routing edits on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/screens/intake');
  await selectView(page, 'Large teams');
  await expect(page.locator('[data-row]')).toHaveCount(3);
  await expect(page.locator('#response')).toContainText('Sales assisted');
  await button(page, 'Test routing').click();
  await button(page, 'Pause Sales assisted').click();

  await expect(page.locator('main')).toContainText(
    'Testing Tidal with 52 seats',
  );

  await button(page, 'Self-service · 8').click();
  await expect(page.locator('#response')).toContainText('Default route');
  await expect(page.locator('[data-row]')).toHaveCount(8);
});
