import { expect, test, type Page } from '@playwright/test';

const route = '/#/agentic/agent%20operations';
const operations = (page: Page) => page.getByTestId('agent-operations');

const button = (page: Page, name: string) =>
  operations(page).getByRole('button', { name, exact: true });

test('operations preserve revised inventory and reconcile an uncertain transfer exactly once', async ({
  page,
}) => {
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('agent-operations').waitFor();
  const desk = operations(page);

  await button(page, 'Rebalance stock').click();
  await expect(button(page, 'Transfer 32 packs')).toBeEnabled();
  await desk.getByText('Try recovery scenarios').click();
  await desk.getByRole('checkbox', { name: 'Simulate lost receipt' }).check();
  await button(page, 'Receive 12 packs').click();
  await expect(desk.getByRole('alert')).toContainText('Stock changed');
  await expect(button(page, 'Transfer 32 packs')).toHaveCount(0);
  await button(page, 'Refresh proposal').click();
  await button(page, 'Transfer 20 packs').click();
  await expect(button(page, 'Keep current stock')).toBeDisabled();
  await button(page, 'Check product photos').click();
  await button(page, 'Rebalance stock').click();

  await expect(desk.getByRole('alert')).toContainText(
    'Transfer confirmation missing',
  );

  await expect(button(page, 'Transfer 20 packs')).toHaveCount(0);
  await button(page, 'Check receipt').click();
  await expect(button(page, 'Checking…')).toBeDisabled();
  await expect(desk.getByText('20 packs transferred')).toBeVisible();

  await expect(
    desk.getByText('Oakland 66 · Portland 40 · Inventory revision 19'),
  ).toBeVisible();

  await expect(button(page, 'Check receipt')).toHaveCount(0);
  await button(page, 'Reset demo').click();
  await button(page, 'Keep current stock').click();

  await expect(
    desk.getByText('Oakland 86 · Portland 8 · Inventory revision 17'),
  ).toBeVisible();
});

test('operators pause one task independently, resume, stop and retry from its checkpoint', async ({
  page,
}) => {
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('agent-operations').waitFor();
  const desk = operations(page);
  const photos = button(page, 'Check product photos').locator('progress');
  const rates = button(page, 'Verify carrier rates').locator('progress');
  await button(page, 'Active').click();
  await expect(desk.locator('[data-slot=agent-task]')).toHaveCount(2);
  await button(page, 'Check product photos').press('Enter');
  await button(page, 'Pause').click();
  const checkpoint = await photos.getAttribute('value');
  const initialRates = await rates.getAttribute('value');
  await expect.poll(() => rates.getAttribute('value')).not.toBe(initialRates);
  expect(await photos.getAttribute('value')).toBe(checkpoint);
  await button(page, 'Resume').click();
  await expect.poll(() => photos.getAttribute('value')).not.toBe(checkpoint);
  await button(page, 'Stop').click();
  await expect(button(page, 'Retry')).toBeVisible();
  await button(page, 'Retry').click();
  await expect(desk.getByText(/Attempt 2 · Resumed after/)).toBeVisible();
  await expect(button(page, 'Pause')).toBeEnabled();
});

test('a narrow dispatch queue retains clarification drafts and filters completed work', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('agent-operations').waitFor();
  const desk = operations(page);
  await button(page, 'Needs attention').click();
  await expect(desk.locator('[data-slot=agent-task]')).toHaveCount(3);
  await button(page, 'Route priority orders').click();
  await expect(button(page, 'Assign carrier')).toBeDisabled();
  const air = desk.getByRole('radio', { name: /Air express/ });
  await air.check();
  await button(page, 'All tasks').click();
  await button(page, 'Sync supplier inventory').click();
  await expect(desk.getByText('Supplier connection interrupted')).toBeVisible();
  await button(page, 'Retry').click();
  await expect(desk.getByText('108 SKUs synchronized')).toBeVisible();
  await button(page, 'All tasks').click();
  await button(page, 'Route priority orders').click();
  await expect(air).toBeChecked();
  await button(page, 'Assign carrier').click();

  await expect(desk.getByText('12 orders assigned to Air express')).toBeVisible(
    { timeout: 14000 },
  );

  await button(page, 'All tasks').click();
  await expect(desk.locator('[data-slot=agent-task]')).toHaveCount(1);

  expect(
    await desk.evaluate((node) => node.scrollWidth - node.clientWidth),
  ).toBeLessThanOrEqual(1);
});
