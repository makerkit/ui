import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

for (const viewport of [
  { width: 1150, height: 542 },
  { width: 356, height: 601 },
]) {
  test.describe('UI demo at ' + viewport.width + 'px', () => {
    test.use({ viewport, hasTouch: viewport.width < 600 });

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

    test('move Summit to Won and see the weighted change', async ({ page }) => {
      await page.goto('/embed/screens/pipeline');
      const move = button(page, 'Move Summit');
      await expect(move).toBeInViewport({ ratio: 1 });

      if (viewport.width === 1150) {
        await expect(page.locator('[data-column=Won] header')).toBeInViewport({
          ratio: 1,
        });

        await move.press('Enter');
      } else {
        await move.tap();
      }

      await page.getByRole('combobox', { name: 'Column' }).click();
      await page.getByRole('option', { name: 'Won' }).click();
      await button(page, 'Move').click();

      const receipt = page
        .getByRole('status')
        .filter({ hasText: 'weighted forecast' });

      await expect(receipt).toContainText('+$38,400');
      await expect(receipt).toContainText('Discovery already counted 20%');
      await receipt.getByRole('button', { name: 'Forecast' }).click();
      await expect(page.getByText('$296,210', { exact: true })).toBeVisible();
    });

    test('book the first Cove opening without typing guest details', async ({
      page,
    }) => {
      await page.goto('/embed/screens/booking#new-booking');
      const sample = page.getByRole('checkbox', { name: 'Use sample guest' });
      await expect(sample).toBeChecked();
      const slot = button(page, '10:00');
      await expect(slot).toBeInViewport({ ratio: 1 });
      await slot.click();
      await expect(sample).toBeHidden();
      await expect(page.getByLabel('Your name')).toHaveValue('Jamie Woods');
      await button(page, 'Review booking').click();
      await button(page, 'Confirm booking').click();
      await button(page, 'View room calendar').click();
      const event = page.getByRole('button', { name: /Jamie Woods/ });
      await expect(event).toBeInViewport();
      await expect(event).toContainText('Booked');
    });

    test('send an editable reply and explore routing after resolution', async ({
      page,
    }) => {
      await page.goto('/embed/screens/support');
      const sample = button(page, 'Try a sample reply');
      await expect(sample).toBeInViewport({ ratio: 1 });
      await sample.click();
      const draft = page.getByRole('textbox', { name: 'Reply' });
      await expect(draft).toContainText('finance lead');
      await expect(sample).toBeHidden();
      await button(page, 'Send reply').click();
      await button(page, 'Resolve').click();
      await expect(page.getByText('Ticket resolved')).toBeVisible();
      await button(page, 'See how tickets are assigned').click();

      await expect(
        page.getByRole('combobox', { name: 'Test record' }),
      ).toContainText('CSV export');
    });

    test('inspect and check in the next arrival', async ({ page }) => {
      await page.goto('/embed/screens/clinic');

      const arrival = page.getByRole('button', {
        name: /Next arrival.*Eli Mason/,
      });

      await expect(arrival).toBeInViewport({ ratio: 1 });
      await arrival.click();
      await button(page, 'Check in').click();

      await expect(
        page
          .locator('[data-slot=calendar]')
          .getByRole('button', { name: /Eli Mason.*Checked in/ }),
      ).toBeVisible();
    });

    test('follow up on partner sales and save the report', async ({ page }) => {
      await page.goto('/embed/screens/agentic-workspace');
      const next = button(page, 'Explore Partners');
      await expect(next).toBeInViewport({ ratio: 1 });
      await next.click();
      await expect(page.getByRole('log')).toContainText('966');
      await button(page, 'Save report').last().click();
      await button(page, 'Confirm save').click();
      await button(page, 'View reports').click();

      await expect(
        page.getByRole('heading', { name: 'Orders · Partners', level: 2 }),
      ).toBeVisible();
    });
  });
}
