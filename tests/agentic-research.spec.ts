import { expect, test, type Page } from '@playwright/test';

const path = '/#/agentic/deep%20research';
const root = (page: Page) => page.getByTestId('deep-research');

const button = (page: Page, name: string) =>
  root(page).getByRole('button', { name, exact: true });

const papers = (page: Page) => root(page).locator('[data-slot=research-paper]');

test('research desk pauses parallel checks, traces new evidence and restores an immutable report', async ({
  page,
}) => {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('deep-research').waitFor();
  await expect(papers(page)).toContainText('+$32');
  await root(page).getByText('Investigation plan · 3 checks').click();

  await expect(
    root(page).getByText('Reconcile margin with payroll'),
  ).toBeVisible();

  await button(page, 'Run investigation').click();
  await button(page, 'Pause').click();
  await expect(button(page, 'Exclude Evening shift memo')).toBeDisabled();

  await expect(
    root(page).getByText('Investigation paused. Resume to continue.'),
  ).toBeVisible();

  await button(page, 'Demand').click();

  await expect(
    root(page).locator('[data-slot=subagent-detail]').first(),
  ).toContainText('Friday route log');

  await button(page, 'Resume').click();
  await expect(papers(page)).toContainText('Hold the Friday rollout');
  await expect(papers(page)).toContainText('−$32');
  await button(page, 'Inspect Evening shift memo').press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Research evidence' });

  await expect(dialog.locator('mark')).toHaveText(
    'Two extra packing hours at $32 per hour add $64 to every Friday route.',
  );

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await button(page, 'Compare reports').click();
  await expect(papers(page)).toHaveCount(2);

  await expect(
    root(page).getByText(/Net change −\$64 per Friday/),
  ).toBeVisible();

  await expect(papers(page).first()).toContainText('+$32');
  await expect(papers(page).last()).toContainText('−$32');
  await button(page, 'Report 1').click();
  await button(page, 'Restore version').click();
  await button(page, 'Confirm restore').click();

  await expect(button(page, 'Report 3')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await expect(papers(page)).toContainText('+$32');
  await button(page, 'Report 2').click();
  await expect(papers(page)).toContainText('−$32');
});

test('research on mobile recalculates scope, flags missing costs and preserves earlier evidence', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('deep-research').waitFor();
  await button(page, 'Exclude Evening shift memo').click();
  await button(page, 'Exclude Vehicle contract').click();
  await button(page, 'Run investigation').click();
  await expect(papers(page)).toContainText('The estimate needs more evidence');
  await expect(papers(page)).not.toContainText('Net per Friday');
  await button(page, 'Include Vehicle contract').click();
  await button(page, 'Include Evening shift memo').click();
  await button(page, '+20 stops').click();
  await button(page, 'Regenerate report').click();
  await expect(papers(page)).toContainText('+$33');
  await expect(papers(page)).toContainText('116 stops');
  await button(page, 'Report 1').click();
  await expect(papers(page)).toContainText('+$32');
  await expect(button(page, 'Include Evening shift memo')).toBeVisible();

  expect(
    await root(page).evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
});
