import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';

const alone = process.env.TIMELINE_ONLY === '1';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const box = (page: Page, name = 'Comment') =>
  page.getByRole('textbox', { name, exact: true });

async function visit(page: Page, view = 'deal') {
  const response = await page.goto('/timeline?view=' + view);
  expect(response?.status()).toBe(200);

  if (['deal', 'issue', 'lab'].includes(view)) {
    if (view === 'lab')
      await expect(button(page, 'Switch record')).toBeVisible();

    if (view === 'issue')
      await expect(
        page.getByText(/MK-142 · Keyboard navigation/),
      ).toBeVisible();

    await expect(box(page)).toBeVisible({ timeout: 30000 });
  }
}

async function post(page: Page, text: string, name = 'Comment') {
  await box(page, name).fill(text);
  await button(page, name).click();
}

test('standalone timeline filters plain text without an editor', async ({
  page,
}) => {
  test.skip(!alone, 'isolated registry item');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/timeline');
  await expect(page.getByText('Renewal history')).toBeVisible();
  await page.locator('[data-timeline-ready=true]').waitFor();
  await expect(page.getByText(/Approved/)).toBeVisible();
  await page.getByRole('tab', { name: 'Comments' }).click();

  await expect(page.getByRole('tab', { name: 'Comments' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  await expect(page.getByText(/signed order/)).toBeVisible();
  await expect(page.getByText(/Approved/)).toHaveCount(0);
  await expect(page.locator('[contenteditable]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test.describe('combined timeline', () => {
  test.skip(alone, 'integrated application');

  test('parcel claim history tabs enforce audit access and preserve keyboard navigation', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await visit(page, 'claim');
    const history = page.getByRole('tab', { name: /History/ });
    const audit = page.getByRole('tab', { name: /Audit/ });
    const files = page.getByRole('tab', { name: /Files/ });
    await expect(audit).toBeDisabled();
    await expect(audit).toContainText('Locked');
    await expect(files).toHaveAttribute('data-claim-files', '');
    await expect(page.locator('[data-activity]')).toHaveCount(3);
    await history.press('End');
    await expect(files).toBeFocused();
    await files.press('Enter');
    await expect(files).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-activity]')).toHaveCount(1);

    await expect(page.locator('[data-activity]')).toContainText(
      'attached parcel.jpg',
    );

    const access = page.getByLabel('Reviewer access');
    await access.check();
    await expect(audit).toBeEnabled();
    await files.press('ArrowLeft');
    await expect(audit).toBeFocused();
    await audit.press('Enter');
    await expect(audit).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('replacement shipment')).toBeVisible();
    await access.uncheck();
    await expect(audit).toBeDisabled();
    await expect(history).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('replacement shipment')).toHaveCount(0);
    await expect(page.locator('[data-activity]')).toHaveCount(3);
  });

  test('monthly activity keeps keyboard disclosure and the visible anchor when prepending', async ({
    page,
  }) => {
    await visit(page, 'months');
    const march = button(page, 'March 2026');
    await expect(march).toHaveAttribute('data-month', '2026-03');
    await expect(march).toHaveAttribute('aria-expanded', 'false');
    await march.press('Enter');
    await expect(march).toBeFocused();
    await expect(march).toHaveAttribute('aria-expanded', 'true');
    const viewport = page.getByRole('region', { name: 'Account activity' });
    const anchor = viewport.locator('[data-activity]').first();
    await expect(anchor).toBeVisible();
    await expect(anchor).toContainText('Fjord Labs · recorded a call');
    await viewport.evaluate((n) => (n.scrollTop = 100));
    const before = await anchor.evaluate((n) => n.getBoundingClientRect().top);
    await button(page, 'Load January').click();

    await expect(button(page, 'January 2026')).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    await expect(march).toHaveAttribute('aria-expanded', 'true');

    await expect
      .poll(async () =>
        Math.abs(
          (await anchor.evaluate((n) => n.getBoundingClientRect().top)) -
            before,
        ),
      )
      .toBeLessThan(2);

    await march.press('Space');
    await expect(march).toHaveAttribute('aria-expanded', 'false');
  });

  test('authorized mentions, files, early subscription, edit and confirmed deletion', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await visit(page);
    await page.getByText('Delivery simulation').click();
    await button(page, 'Duplicate live event').click();
    await box(page).click();
    await page.keyboard.type('@ada');

    await page
      .getByRole('option')
      .filter({ hasText: 'Ada Lin' })
      .first()
      .click();

    await page.keyboard.type(' review this quote');

    await page
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        name: 'estimate.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('Authorized estimate'),
      });

    await expect(page.getByText('estimate.txt')).toBeVisible();
    await box(page).press('Control+Enter');
    await box(page).press('Control+Enter');
    const history = page.getByTestId('history');
    await expect(history.getByText(/review this quote/)).toHaveCount(1);

    await expect(
      history.locator('strong').filter({ hasText: '@Ada Lin' }).first(),
    ).toBeVisible();

    await expect(button(page, 'Comment actions')).toHaveCount(1);
    const download = page.waitForEvent('download');
    await history.getByRole('button', { name: /estimate.txt/ }).click();
    expect((await download).suggestedFilename()).toBe('estimate.txt');
    await button(page, 'Comment actions').click();
    await page.getByRole('menuitem', { name: 'Edit comment' }).click();
    await expect(box(page, 'Save changes')).toContainText('review this quote');
    await post(page, 'Revised quote', 'Save changes');
    await expect(history.getByText('Revised quote')).toBeVisible();

    await expect(
      history.getByRole('button', { name: /estimate.txt/ }),
    ).toHaveCount(1);

    await button(page, 'Comment actions').click();
    await page.getByRole('menuitem', { name: 'Delete comment' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await button(page, 'Cancel').click();
    await expect(button(page, 'Comment actions')).toBeFocused();
    await button(page, 'Comment actions').click();
    await page.getByRole('menuitem', { name: 'Delete comment' }).click();
    await button(page, 'Delete').click();
    await expect(history.getByText('Comment deleted')).toBeVisible();
    await expect(history.getByText('Revised quote')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('a custom comment menu keeps delete recovery and focus', async ({
    page,
  }) => {
    await visit(page);
    await post(page, 'Remember this quote');
    const trigger = button(page, 'Comment actions');
    await expect(trigger).toHaveCount(1);
    await trigger.press('Enter');
    await page.getByRole('menuitem', { name: 'Bookmark comment' }).click();

    await expect(
      page.getByTestId('history').getByText('Saved', { exact: true }),
    ).toBeVisible();

    await page.getByText('Delivery simulation').click();
    await button(page, 'Fail next').click();
    await trigger.press('Enter');
    await page.getByRole('menuitem', { name: 'Delete comment' }).click();
    await button(page, 'Cancel').click();
    await expect(trigger).toBeFocused();
    await trigger.press('Enter');
    await page.getByRole('menuitem', { name: 'Delete comment' }).click();
    await button(page, 'Delete').click();

    await expect(page.getByRole('alertdialog')).toContainText(
      'Could not delete comment',
    );

    await button(page, 'Delete').click();

    await expect(
      page.getByTestId('history').getByText('Comment deleted'),
    ).toBeVisible();

    await expect(trigger).toHaveCount(0);
  });

  test('revoking delete keeps custom menu actions and requires fresh confirmation after restoration', async ({
    page,
  }) => {
    await visit(page);
    await post(page, 'Keep the draft');
    await page.getByText('Delivery simulation').click();
    await button(page, 'Revoke on delete').click();
    const trigger = button(page, 'Comment actions');
    const remove = page.getByRole('menuitem', { name: 'Delete comment' });
    const dialog = page.getByRole('alertdialog');
    await trigger.press('Enter');
    await remove.press('Enter');
    await button(page, 'Delete').press('Enter');
    await expect(dialog).toHaveCount(0);
    await trigger.press('Enter');
    await expect(remove).toHaveCount(0);

    await page
      .getByRole('menuitem', { name: 'Bookmark comment' })
      .press('Enter');

    await button(page, 'Restore delete permission').press('Enter');
    await expect(dialog).toHaveCount(0);
    await trigger.press('Enter');
    await remove.press('Enter');
    await expect(dialog).toBeVisible();
    await button(page, 'Cancel').press('Enter');
    await expect(trigger).toBeFocused();
    await expect(page.getByTestId('history')).toContainText('Keep the draft');
  });

  test('refuses a stale edit and reopens the current revision', async ({
    page,
  }) => {
    await visit(page);
    await post(page, 'Initial note');
    await button(page, 'Comment actions').click();
    await page.getByRole('menuitem', { name: 'Edit comment' }).click();
    await box(page, 'Save changes').fill('Stale draft');
    await page.getByText('Delivery simulation').click();
    await button(page, 'Remote edit').click();
    await button(page, 'Save changes').click();
    await expect(page.getByText(/Comment changed/)).toBeVisible();
    await expect(box(page, 'Save changes')).toHaveText('Stale draft');

    await expect(
      page.getByTestId('history').getByText('Edited elsewhere'),
    ).toBeVisible();

    await button(page, 'Cancel').click();
    await button(page, 'Comment actions').click();
    await page.getByRole('menuitem', { name: 'Edit comment' }).click();
    await expect(box(page, 'Save changes')).toHaveText('Edited elsewhere');
  });

  test('a cancelled reply retains the main draft and posts into one thread', async ({
    page,
  }) => {
    await visit(page);
    await box(page).fill('Unsent main note');
    await button(page, 'Reply').first().click();
    await expect(page.getByText('Replying to Sarah Chen')).toBeVisible();
    await box(page, 'Send reply').fill('Reply draft');
    await button(page, 'Cancel').click();
    await expect(box(page)).toHaveText('Unsent main note');
    await button(page, 'Reply').first().click();
    await expect(box(page, 'Send reply')).toHaveText('Reply draft');
    await button(page, 'Send reply').click();
    await expect(box(page)).toHaveText('Unsent main note');
    const toggle = page.getByRole('button', { name: /2 replies/ });
    await toggle.click();
    await expect(page.getByText('Reply draft')).toBeHidden();
    await toggle.click();
    await expect(page.getByText('Reply draft')).toBeVisible();
  });

  test('retains failure, retries once and resolves uncertain delivery by lookup', async ({
    page,
  }) => {
    await visit(page);
    await page.getByText('Delivery simulation').click();
    await button(page, 'Fail next').click();
    await post(page, 'Known rejection');
    await expect(page.getByText(/Could not send/)).toBeVisible();
    await expect(box(page)).toHaveText('Known rejection');
    await button(page, 'Comment').click();
    await expect(box(page)).toHaveText('');

    await expect(
      page.getByText('Known rejection', { exact: true }),
    ).toHaveCount(1);

    await button(page, 'Unknown outcome').click();
    await post(page, 'Uncertain delivery');
    await expect(button(page, 'Check delivery')).toBeVisible();

    await expect(
      page.getByText(/Check the server before retrying/),
    ).toBeVisible();

    await button(page, 'Check delivery').click();
    await expect(box(page)).toHaveText('');

    await expect(
      page.getByText('Uncertain delivery', { exact: true }),
    ).toHaveCount(1);
  });

  test('loads older activity, filters by keyboard, expands changes and passes axe', async ({
    page,
  }) => {
    await visit(page);
    await button(page, 'Load older activity').click();
    await expect(page.getByText(/created the deal/)).toBeVisible();
    await page.getByRole('button', { name: /View property changes/ }).click();
    await expect(page.getByText(/42,000/)).toBeVisible();
    const all = page.getByRole('tab', { name: 'All activity' });
    await all.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');

    await expect(page.getByRole('tab', { name: 'Comments' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    await expect(page.getByText(/created the deal/)).toHaveCount(0);
    await all.click();

    const result = await new AxeBuilder({ page })
      .include('main')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();

    expect(
      result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  });

  test('revocation and navigation isolate in-flight writes and resolved mentions', async ({
    page,
  }) => {
    await visit(page, 'lab');
    await post(page, 'Record one secret');
    await button(page, 'Switch record').click();
    await expect(page.getByText('Record 2', { exact: true })).toBeVisible();
    await expect(box(page)).toHaveText('');
    await button(page, 'Revoke access').click();
    await expect(box(page)).toHaveCount(0);

    await expect(
      page.getByText('Unavailable', { exact: false }).first(),
    ).toBeVisible();

    await expect(page.getByText(/Record one secret|@Ada Lin/)).toHaveCount(0);
    await button(page, 'Restore access').click();
    await expect(box(page)).toHaveText('');
    await button(page, 'Failed page').click();
    await button(page, 'Retry').click();
    await expect(page.getByText(/Could not load older/)).toHaveCount(0);
  });

  test('mobile issue and long content support dark mode and touch actions', async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL: baseURL!,
      viewport: { width: 360, height: 800 },
      hasTouch: true,
      colorScheme: 'dark',
      reducedMotion: 'reduce',
    });

    try {
      const page = await context.newPage();
      await visit(page, 'issue');
      await page.evaluate(() => document.documentElement.classList.add('dark'));
      await button(page, '320px').tap();
      await button(page, 'Reply').first().tap();
      await expect(box(page, 'Send reply')).toBeVisible();
      await button(page, 'Cancel').tap();

      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);

      await visit(page, 'lab');
      await button(page, '320px').tap();
      await button(page, 'Long content').tap();

      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    } finally {
      await context.close();
    }
  });

  test('support drafts never change audience', async ({ page }) => {
    await visit(page, 'support');
    await button(page, 'Internal note').click();
    await box(page, 'Add internal note').fill('Only for the team');
    await button(page, 'Public reply').click();
    await expect(box(page, 'Reply to customer')).toHaveText('');
    await button(page, 'Internal note').click();

    await expect(box(page, 'Add internal note')).toHaveText(
      'Only for the team',
    );

    await button(page, 'Add internal note').click();

    const note = page
      .getByRole('article')
      .filter({ hasText: 'Only for the team' });

    await expect(note).toContainText('Internal note · Team only');
    await expect(note).not.toContainText('Customer conversation');
  });

  test('legacy adapter, archived history and dashboard', async ({ page }) => {
    await visit(page, 'legacy');
    await expect(page.getByText(/Sender not verified/)).toBeVisible();
    await expect(button(page, 'Formatting')).toHaveCount(0);
    await box(page, 'Plain comment').fill('Plain comment body');
    await button(page, 'Post comment').click();

    await expect(
      page.getByText('Plain comment body', { exact: true }),
    ).toBeVisible();

    await button(page, 'Archive record').click();
    await expect(box(page, 'Plain comment')).toHaveCount(0);
    await page.getByRole('link', { name: 'Older' }).click();
    await expect(page.getByRole('link', { name: 'Newer' })).toBeVisible();
    await visit(page, 'dashboard');
    await button(page, 'View all activity').click();

    await expect(
      page.getByRole('link', { name: 'Common Ground' }),
    ).toBeVisible();

    await page.getByRole('link', { name: 'Common Ground' }).click();

    await expect(
      page.getByText('Selected account · Common Ground'),
    ).toBeVisible();

    await expect(page.locator('[contenteditable]')).toHaveCount(0);
  });

  test('a cancelled amount edit is silent and a confirmed edit adds one change', async ({
    page,
  }) => {
    await visit(page);
    const history = page.getByTestId('history');

    const changes = history.getByRole('button', {
      name: /View property changes/,
    });

    await expect(changes).toHaveCount(1);
    await button(page, 'Edit Amount').first().click();
    await box(page, 'Amount').fill('55000');
    await button(page, 'Cancel').click();
    await expect(changes).toHaveCount(1);
    await button(page, 'Edit Amount').first().click();
    await box(page, 'Amount').fill('52000');
    await button(page, 'Save').click();
    await expect(changes).toHaveCount(2);
    await changes.first().click();
    await expect(history.getByText(/52,000/)).toBeVisible();
    await expect(history.getByText(/55,000/)).toHaveCount(0);
  });

  test('one confirmed pipeline move emits one matching event', async ({
    page,
  }) => {
    await visit(page);
    await button(page, 'Open pipeline').click();
    await page.locator('[data-handle="0"]').press('Enter');
    await page.getByRole('combobox', { name: 'Column', exact: true }).click();
    await page.getByRole('option', { name: 'Qualified', exact: true }).click();
    await button(page, 'Move').click();

    await expect(
      page
        .getByTestId('history')
        .getByText(/moved the deal from Won to Qualified/),
    ).toHaveCount(1);
  });

  test('anchors a large paginated history on live insertion', async ({
    page,
  }) => {
    await visit(page, 'lab');
    const started = Date.now();
    await button(page, '500 events').click();
    const history = page.getByTestId('history');
    await expect(history.locator('[data-activity]')).toHaveCount(500);
    console.log('500 mounted ms', Date.now() - started);

    await history.evaluate((el) => {
      el.scrollTop = 2500;
    });

    const row = history
      .locator('[data-activity]')
      .filter({ hasText: 'completed automation run 9940' });

    const offset = () =>
      row.evaluate(
        (el) =>
          el.getBoundingClientRect().top -
          el.closest('[data-testid="history"]')!.getBoundingClientRect().top,
      );

    const before = await offset();
    await button(page, 'Insert live').click();
    await expect(history.getByText(/live update/)).toHaveCount(1);
    expect(Math.abs((await offset()) - before)).toBeLessThan(2);
    await button(page, 'Buffer event').click();
    await page.getByRole('button', { name: /1 new activit/ }).click();
    await expect(history.getByText(/live update/)).toHaveCount(2);
  });
});
