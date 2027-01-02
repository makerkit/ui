import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });

for (const viewport of [
  { width: 1150, height: 542 },
  { width: 356, height: 601 },
]) {
  const phone = viewport.width < 600;

  test.describe('Business demos at ' + viewport.width, () => {
    test.use({ viewport, hasTouch: phone });

    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        window.addEventListener('makerkit-ui:completed', () => {
          document.documentElement.dataset.completed = 'true';
        });
      });
    });

    test.afterEach(async ({ page }) => {
      await expect(page.locator('html')).toHaveAttribute(
        'data-completed',
        'true',
      );
    });

    test('review an increase, confirm the reserve and open its ledger entry', async ({
      page,
    }) => {
      await page.goto('/embed/screens/budgets');

      if (phone) {
        const request = button(page, /Cloud infrastructure/);
        await expect(request).toBeInViewport({ ratio: 1 });
        await request.tap();
      }

      await expect(page.getByText('Reserve after approval')).toContainText(
        '$26,350',
      );

      const approve = button(page, 'Approve');
      await expect(approve).toBeInViewport({ ratio: 1 });
      await approve.click();
      await expect(page.locator('html')).not.toHaveAttribute('data-completed');
      await button(page, 'Confirm decision').click();
      await expect(page.getByText('$26,350')).toBeInViewport({ ratio: 1 });
      await button(page, 'View ledger entry').click();

      await expect(page.locator('[data-row]').first()).toContainText(
        'Cloud infrastructure',
      );

      await expect(page.locator('[data-row]').first()).toContainText('$8,500');
    });

    test('match three items, inspect a bill and undo its match', async ({
      page,
    }) => {
      await page.goto('/embed/screens/accounting');
      const reconcile = button(page, /Reconcile 3 items/);
      await expect(reconcile).toBeInViewport({ ratio: 1 });
      await reconcile.click();
      const match = button(page, 'Match').first();

      for (let i = 0; i < 3; i++) {
        await expect(match).toBeInViewport({ ratio: 1 });

        await expect(page.locator('html')).not.toHaveAttribute(
          'data-completed',
        );

        await match.click();
      }

      await expect(
        page.getByText('Books balanced · 3 transactions matched'),
      ).toBeInViewport({ ratio: 1 });

      await expect(button(page, 'Undo match')).toHaveCount(3);
      await button(page, 'BILL-1054').click();
      await expect(page.getByRole('dialog')).toContainText('Paid');
      await page.keyboard.press('Escape');

      await page
        .locator('[data-row]')
        .filter({ hasText: 'Frame Rentals' })
        .getByRole('button', { name: 'Undo match' })
        .click();

      await expect(button(page, 'Match')).toHaveCount(1);
      await expect(page.getByText(/Books balanced/)).toBeHidden();
    });

    test('explain the selected lead and recalculate the queue', async ({
      page,
    }) => {
      await page.goto('/embed/screens/intake');
      const details = page.getByRole('region', { name: 'Selected enquiry' });

      await expect(
        details.getByText('52 seats meet the 25-seat threshold'),
      ).toBeInViewport({ ratio: 1 });

      await expect(button(page, 'Test routing')).toBeInViewport({ ratio: 1 });

      if (phone) {
        await button(page, 'See route').nth(1).tap();
        await expect(details).toContainText('Campfire');
        await button(page, 'See route').first().tap();
        await button(page, 'Show answers').tap();
      }

      await expect(details.getByText(/Jun 21, 2027.*Revision 1/)).toBeVisible();
      await button(page, 'Test routing').click();
      await button(page, 'Pause Sales assisted').click();
      await expect(button(page, 'Self-service · 8')).toBeVisible();
    });

    test('move a widget or edit its title and save the dashboard', async ({
      page,
    }) => {
      await page.goto('/embed/screens/analytics');
      const customize = button(page, 'Customize dashboard');
      await expect(customize).toBeInViewport({ ratio: 1 });

      await expect(
        page.getByText('Visitors by device', { exact: true }).first(),
      ).toBeInViewport({ ratio: 1 });

      await customize.click();

      if (phone) {
        await button(page, 'Configure Key metrics').tap();
        await page.getByLabel('Widget title').fill('Growth totals');
        await button(page, 'Apply').tap();
      } else {
        await button(page, 'Move Visitors').press('ArrowRight');
      }

      await button(page, 'Save changes').click();
      await expect(customize).toBeVisible();
      if (phone) await expect(page.getByText('Growth totals')).toBeVisible();
    });

    test('schedule the follow-up then expand account capacity', async ({
      page,
    }) => {
      await page.goto('/embed/screens/account');
      const add = button(page, 'Add task');
      await expect(add).toBeInViewport({ ratio: 1 });
      await add.click();
      await button(page, 'Complete').click();
      await expect(page.locator('html')).not.toHaveAttribute('data-completed');
      await button(page, 'Edit Seat limit').click();
      await page.getByLabel('Seat limit', { exact: true }).fill('120');
      await button(page, 'Save').click();
      await expect(page.getByText(/32 remaining/)).toBeVisible();

      await expect(
        page.getByText('Plan check-in', { exact: true }),
      ).toBeVisible();

      await expect(button(page, 'Reopen')).toBeVisible();
    });
  });
}

test('named notes still export their canonical document', async ({ page }) => {
  await page.goto('/embed/screens/account#documents');
  await page.getByText('Design team onboarding').click();
  const pending = page.waitForEvent('download');
  await button(page, 'Export JSON').click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe('Design team onboarding.json');
  const document = await readFile(await file.path(), 'utf8');
  expect(document).toContain('The design team has finished onboarding');
});

test('the filtered download matches the count on the export button', async ({
  page,
}) => {
  await page.goto('/embed/screens/analytics#daily-report');
  await button(page, 'High traffic').click();
  await button(page, 'Export report').click();
  const download = button(page, 'Download CSV');
  await expect(download).toContainText('11 matching days');

  await page.evaluate(() => {
    window.addEventListener('makerkit-ui:completed', () => {
      document.documentElement.dataset.completed = 'true';
    });
  });

  const pending = page.waitForEvent('download');
  await download.click();
  const csv = await readFile(await (await pending).path(), 'utf8');
  expect(csv.trim().split('\n').slice(1)).toHaveLength(11);
  await expect(page.locator('html')).toHaveAttribute('data-completed', 'true');
});
