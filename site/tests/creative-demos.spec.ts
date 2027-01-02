import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });

async function open(page: Page, app: string) {
  await page.goto('/embed/screens/' + app + '?theme=light');

  await page.evaluate(() => {
    window.addEventListener('makerkit-ui:completed', () => {
      document.body.dataset.complete = 'yes';
    });
  });
}

for (const viewport of [
  { width: 1150, height: 542 },
  { width: 356, height: 601 },
]) {
  test.describe('Creative demos at ' + viewport.width, () => {
    test.use({ viewport });

    test('the decision unlocks handoff and updates the studio preview', async ({
      page,
    }) => {
      await open(page, 'client-portal');
      const review = button(page, 'Review artwork');
      await expect(review).toBeInViewport({ ratio: 1 });
      await review.click();
      const approve = button(page, 'Approve artwork');
      await expect(approve).toBeInViewport({ ratio: 1 });
      await approve.click();
      await expect(page.locator('body')).not.toHaveAttribute('data-complete');
      await button(page, 'Confirm decision').click();

      await expect(page.locator('body')).toHaveAttribute(
        'data-complete',
        'yes',
      );

      await expect(page.getByText(/3 of 4 milestones complete/)).toBeVisible();
      const next = button(page, 'Continue to handoff');
      await expect(next).toBeInViewport({ ratio: 1 });
      await next.click();
      await expect(button(page, 'Confirm handoff')).toBeDisabled();
      await button(page, 'Confirm address').click();
      await button(page, 'Confirm handoff').click();
      await button(page, 'View as studio').click();
      const panel = page.getByRole('dialog');
      await expect(panel).toContainText('Alex Morgan · Approved');
      await expect(panel).toContainText('Print release confirmed');
      await button(page, 'Send sample reply as Maya').click();

      await expect(
        page.getByText(/files are ready for the printer/),
      ).toBeVisible();
    });

    test('the featured draft keeps delivery separate from sample engagement', async ({
      page,
    }) => {
      await open(page, 'email-marketing');
      const edit = button(page, 'Edit sample campaign');
      await expect(edit).toBeInViewport({ ratio: 1 });
      await edit.click();
      await page.getByRole('combobox', { name: 'Audience' }).click();
      await page.getByRole('option', { name: 'Readers' }).click();
      await button(page, 'Lake days').click();
      await button(page, 'Review campaign').click();
      await button(page, 'Simulate send').click();

      await expect(page.locator('body')).toHaveAttribute(
        'data-complete',
        'yes',
      );

      await expect(page.getByText('Readers · 160 recipients')).toBeVisible();
      await expect(page.getByText('Simulation complete')).toBeVisible();
      await expect(page.getByText(/0 opens · 0 clicks/)).toHaveCount(0);
      await button(page, 'View sample results').click();
      await expect(page.getByText(/148 opens · 18 clicks/)).toBeVisible();
    });

    test('the shoot agenda, calendar and project still share the campaign', async ({
      page,
    }) => {
      await open(page, 'studio');
      const kickoff = button(page, /Maya · Creative kickoff/);
      await expect(kickoff).toBeInViewport({ ratio: 1 });
      await kickoff.click();
      await button(page, /Crew member/).click();
      await page.getByRole('option', { name: /Sam/ }).click();
      await page.keyboard.press('Escape');

      await expect(page.locator('body')).toHaveAttribute(
        'data-complete',
        'yes',
      );

      await expect(button(page, /Sam · Creative kickoff/)).toBeVisible();
      await button(page, 'Calendar').click();
      await expect(button(page, 'Agenda')).toBeVisible();
      await button(page, 'Agenda').click();
      await button(page, 'Project files').click();
      await page.getByText('coast-athletics.webp').click();

      await page
        .getByRole('img', { name: /Three runners/ })
        .evaluate((img: HTMLImageElement) => img.decode());

      const download = page.waitForEvent('download');
      await page.getByText('Download artwork').click();
      expect((await download).suggestedFilename()).toBe('coast-athletics.webp');
    });
  });
}
