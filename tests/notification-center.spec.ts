import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
test.use({ trace: 'off', video: 'off', screenshot: 'off' });
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });
const logs = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  logs.set(page, errors);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
});
test.afterEach(({ page }) => expect(logs.get(page)).toEqual([]));
async function story(page: Page, name: string) {
  await page.goto(
    '/#/notification-center/' + encodeURIComponent(name.toLowerCase()),
  );
  await expect(page.locator('main[data-notifications]')).toBeVisible();
}
async function audit(page: Page, selector = 'main[data-notifications]') {
  const result = await new AxeBuilder({ page })
    .include(selector)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(
    result.violations.map((v) => [
      v.id,
      v.nodes.slice(0, 3).map((n) => [n.html.slice(0, 130), n.failureSummary]),
    ]),
  ).toEqual([]);
}
async function capture(page: Page, name: string) {
  if (process.env.NOTICE_VISUAL) await page.waitForTimeout(300);
  if (process.env.NOTICE_VISUAL)
    await page.screenshot({ path: '/private/tmp/mk-notify-' + name + '.png' });
}
async function fits(page: Page) {
  expect(
    await page
      .locator('main[data-notifications]')
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
}
for (const mobile of [false, true]) {
  test(
    'keyboard and focus in ' + (mobile ? 'sheet' : 'popover'),
    async ({ page }) => {
      if (mobile) await page.setViewportSize({ width: 375, height: 720 });
      await story(page, 'Notification bell');
      const bell = button(page, /Notifications, 2 unread/);
      await bell.focus();
      await page.keyboard.press('Enter');
      const selector = mobile
        ? '[data-slot=sheet-content]'
        : '[data-slot=popover-content]';
      const popup = page.locator(selector);
      await expect(popup).toBeVisible();
      await expect(popup.getByRole('listitem')).toHaveCount(3);
      await expect(popup).toHaveCSS('opacity', '1');
      await expect(popup).toHaveCSS('animation-name', 'none');
      await capture(page, mobile ? 'sheet' : 'popover');
      await audit(page, selector);
      const time = popup.locator('time').first();
      await expect(time).toHaveAccessibleDescription(/Dec 17, 2026.*9:54:00/);
      await time.focus();
      await expect(page.getByRole('tooltip')).toHaveText(
        /Dec 17, 2026.*9:54:00/,
      );
      await page.keyboard.press('Tab');
      await expect(button(page, /Mark as read · Sarah/)).toBeFocused();
      const box = await popup.boundingBox();
      expect(box!.x + box!.width).toBeLessThanOrEqual(mobile ? 376 : 1441);
      await page.keyboard.press('Escape');
      await expect(bell).toBeFocused();
      await bell.click();
      await button(page, /Mark as read · Sarah/).click();
      await expect(
        popup.getByRole('button', { name: /Mark as read/ }),
      ).toHaveCount(1);
      if (mobile) await button(page, 'Close').click();
      else await page.keyboard.press('Escape');
      await expect(button(page, /Notifications, 1 unread/)).toBeFocused();
    },
  );
}
test('full inbox, grouped children, search, actions and unloaded matches', async ({
  page,
}) => {
  await story(page, 'Full notification inbox');
  await capture(page, 'full');
  await audit(page);
  const group = button(page, /Acme discussion/);
  await group.click();
  await expect(group).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('James added a note')).toBeVisible();
  await group.click();
  await button(page, 'Load more').click();
  await expect(page.getByText('Earlier', { exact: true })).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Search notifications' })
    .fill('tomorrow');
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.getByRole('textbox', { name: 'Search notifications' }).clear();
  await button(page, 'Unread').click();
  await button(page, /Mark as read · Sarah/).click();
  await expect(
    page.getByRole('region', { name: 'Notification list' }),
  ).toBeFocused();
  await button(page, 'Mark as read').click();
  await page
    .getByRole('menuitem', { name: /Mark all matching as read/ })
    .click();
  await expect(
    page.getByText('No notifications', { exact: true }),
  ).toBeVisible();
  await button(page, 'All').click();
  await button(page, 'Preferences').click();
  await expect(page.getByRole('switch').first()).toBeVisible();
});
test('preferences, locked settings, rejection and retry', async ({ page }) => {
  await story(page, 'Notification preferences');
  await capture(page, 'prefs');
  await audit(page);
  await expect(
    page.getByRole('switch', { name: 'Security alerts · Email' }),
  ).toBeDisabled();
  await button(page, 'Test conditions').click();
  await page.getByRole('menuitem', { name: 'Fail next save' }).click();
  const email = page.getByRole('switch', { name: 'Form submissions · Email' });
  await email.click();
  await button(page, 'Save changes').click();
  await expect(page.getByText('Could not save changes.')).toBeVisible();
  await button(page, 'Retry').click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await expect(email).not.toBeChecked();
  await expect(
    page.getByRole('switch', { name: 'Form submissions · Inbox' }),
  ).toBeChecked();
});
test('dark mobile inbox and preference sections', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await story(page, 'Full notification inbox');
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.waitForTimeout(350);
  await fits(page);
  await capture(page, 'mobile');
  await audit(page);
  await button(page, 'Preferences').click();
  await page.waitForTimeout(350);
  await fits(page);
  await capture(page, 'settings');
  await audit(page);
});
test('form review, read receipt and future delivery', async ({ page }) => {
  await story(page, 'Stack Forms');
  await button(page, 'Submit enquiry').click();
  await expect(
    page.getByText('Pending', { exact: false }).last(),
  ).toBeVisible();
  await button(page, 'Review submission').click();
  await expect(page.getByText(/Authorized review/)).toBeVisible();
  await button(page, /Mark as read/).click();
  await expect(page.getByText('0 unread')).toBeVisible();
  await page.getByRole('switch', { name: 'Form submissions · Email' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await button(page, 'Submit enquiry').click();
  await expect(page.getByText(/Suppressed/)).toBeVisible();
  await expect(page.getByText('1 unread')).toBeVisible();
});
test('approval outcomes', async ({ page }) => {
  await story(page, 'Approval requests');
  await button(page, 'Approve').first().click();
  await expect(page.getByText('Submitting…')).toBeVisible();
  await button(page, 'Reject').first().click();
  await button(page, 'Approve').first().click();
  for (const text of ['Approved', 'Denied ·', 'Stale ·'])
    await expect(page.getByText(text).last()).toBeVisible();
});
test('recover initial load, rejected and uncertain reads, discard late pages', async ({
  page,
}) => {
  await story(page, 'Failure and recovery');
  await button(page, 'Retry').click();
  await button(page, /Mark as read · Sarah/).click();
  await expect(page.getByText('Could not mark as read.')).toBeVisible();
  await button(page, 'Retry').click();
  await expect(button(page, /Mark as read · Sarah/)).toHaveCount(0);
  await button(page, 'Lose next acknowledgement').click();
  await button(page, /Mark as read · New lead/).click();
  await expect(page.getByText('2 unread')).toBeVisible();
  await button(page, 'Load more').click();
  await button(page, 'Retry').click();
  await button(page, 'Switch workspace').click();
  await expect(page.getByText('South workspace opened')).toBeVisible();
  await page.waitForTimeout(950);
  await expect(page.getByRole('article')).toHaveCount(1);
  await button(page, 'Empty inbox').click();
  await expect(page.getByText('No notifications')).toBeVisible();
  await button(page, 'Revoke access').click();
  await expect(page.getByText(/no longer have access/)).toBeVisible();
});
test('stream deduplication, toast suppression and reconnect', async ({
  page,
}) => {
  await story(page, 'Realtime updates');
  await button(page, 'Send event').click();
  const toast = page.locator('[data-sonner-toast]');
  await expect(toast).toHaveCount(1);
  await button(page, 'Duplicate').click();
  await button(page, 'Reconnect').click();
  await button(page, 'Open inbox').click();
  await expect(toast).toHaveCount(0);
  await button(page, 'Send event').click();
  await expect(toast).toHaveCount(0);
  await button(page, '3 new notifications').click();
  await expect(page.getByRole('article')).toHaveCount(10);
});
test('deal inspector, composed reply and multi-plugin prompt', async ({
  page,
}) => {
  await story(page, 'CRM notifications');
  await button(page, 'AI prompt').click();
  const prompt = await page.locator('textarea').first().inputValue();
  expect(prompt.match(/npx @makerkit\/cli plugins add .+/g)).toEqual([
    'npx @makerkit/cli plugins add properties editor timeline notification-center',
  ]);
  await page.keyboard.press('Escape');
  await button(page, 'Sarah mentioned you in Acme').click();
  await expect(page.getByText('$24,000')).toBeVisible();
  await page
    .locator('[contenteditable=true]')
    .first()
    .fill('Tuesday is confirmed');
  await button(page, 'Reply').last().click();
  await expect(
    page.getByText('Tuesday is confirmed', { exact: true }),
  ).toBeVisible();
});
test('booking, transfer and email report integrations', async ({ page }) => {
  await story(page, 'Booking notifications');
  await button(page, 'Your meeting starts in 15 minutes').click();
  await expect(page.getByText('Acme discovery', { exact: true })).toHaveCount(
    2,
  );
  await expect(button(page, 'Booking cancelled')).toHaveCount(0);
  await story(page, 'Imports and exports');
  const download = page.waitForEvent('download');
  await button(page, 'Download').first().click();
  expect((await download).suggestedFilename()).toBe('deals.csv');
  await story(page, 'Delivery status');
  await button(page, 'Advance worker').click();
  await expect(page.getByRole('table').first()).toBeVisible();
});

test('navigation waits for overlay dismissal before switching stories', async ({
  page,
}) => {
  await story(page, 'Notification bell');
  await button(page, /Notifications, 2 unread/).click();
  await button(page, 'Preferences').click();
  await expect(page.getByRole('switch').first()).toBeVisible();
  await expect(page.locator('[data-slot=popover-content]')).toHaveCount(0);
  await page.setViewportSize({ width: 375, height: 710 });
  await story(page, 'Notification bell');
  await button(page, /Notifications, 2 unread/).click();
  await button(page, 'View all notifications').click();
  await expect(button(page, 'Unread')).toBeVisible();
  await expect(page.locator('[data-slot=sheet-content]')).toHaveCount(0);
});
test('topic queries and per-record actions leave read receipts independent', async ({
  page,
}) => {
  await story(page, 'Full notification inbox');
  await page.getByRole('combobox', { name: 'Topic' }).click();
  await page.getByRole('option', { name: 'Leads' }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await button(page, 'New lead from the contact form').click();
  await expect(page.getByText(/Review queue/)).toBeVisible();
  await expect(page.getByText('5 unread', { exact: true })).toBeVisible();
  await button(page, /More actions/).click();
  await page.getByRole('menuitem', { name: 'Archive' }).click();
  await expect(page.getByText('No notifications')).toBeVisible();
});
test('a pending read never overrides a newer server receipt', async ({
  page,
}) => {
  await story(page, 'Failure and recovery');
  await button(page, 'Retry').click();
  await button(page, /Mark as read · Sarah/).click();
  await expect(page.locator('article[aria-busy=true]')).toHaveCount(1);
  await button(page, 'Zero unread').click();
  await page.waitForTimeout(450);
  await expect(page.getByText('0 unread')).toBeVisible();
  await expect(page.getByText('Could not mark as read.')).toHaveCount(0);
});
test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 740 } });
  test('sheet actions and standalone settings are touch operable', async ({
    page,
  }) => {
    await story(page, 'Notification bell');
    await button(page, /Notifications, 2 unread/).tap();
    const read = button(page, /Mark as read · Sarah/);
    await expect(read).toBeVisible();
    expect((await read.boundingBox())!.height).toBeGreaterThanOrEqual(40);
    await read.tap();
    await expect(read).toHaveCount(0);
    await button(page, 'Close').tap();
    await page.goto('/notification-center?example=Notification%20preferences');
    await page.getByRole('switch', { name: 'Form submissions · Email' }).tap();
    await button(page, 'Save changes').tap();
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  });
});

test('closing the bell does not cancel a pending receipt', async ({ page }) => {
  await story(page, 'Notification bell');
  await button(page, /Notifications, 2 unread/).click();
  await button(page, /Mark as read · Sarah/).click();
  await expect(page.locator('article[aria-busy=true]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-slot=popover-content]')).toHaveCount(0);
  const bell = button(page, /Notifications, 1 unread/);
  await expect(bell).toBeFocused();
  await bell.click();
  await expect(button(page, /Mark as read · Sarah/)).toHaveCount(0);
});
test('a review uses the original submission and disappears on revocation', async ({
  page,
}) => {
  await story(page, 'Stack Forms');
  const email = 'fixture-only@example.org';
  await page.getByRole('textbox', { name: 'Work email' }).fill(email);
  await button(page, 'Submit enquiry').click();
  await expect(page.locator('article')).not.toContainText(email);
  await button(page, 'Review submission').click();
  const details = page.getByRole('region', { name: 'Submission details' });
  await expect(details).toContainText(email);
  await expect(page.locator('article')).not.toContainText(email);
  await button(page, 'Revoke review access').click();
  await expect(details).toHaveCount(0);
  await expect(page.locator('article')).not.toContainText(email);
  await expect(button(page, 'Review submission')).toHaveCount(0);
  await button(page, 'Submit enquiry').click();
  await expect(page.locator('article')).toHaveCount(1);
});
test('incoming events keep the visible article in place until reveal', async ({
  page,
}) => {
  await story(page, 'Realtime updates');
  await button(page, 'Open inbox').click();
  const row = page.locator('article').nth(3);
  await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const before = await row.boundingBox();
  await button(page, 'Send event').click();
  const reveal = button(page, '1 new notification');
  await expect(reveal).toBeVisible();
  expect((await row.boundingBox())!.y).toBeCloseTo(before!.y, 0);
  await reveal.click();
  await expect(page.locator('article').first()).toContainText('New reply');
  await expect(page.locator('article').first()).toBeInViewport();
});
test('removed channels cannot be saved and unknown saves reconcile before editing', async ({
  page,
}) => {
  await story(page, 'Notification preferences');
  const email = page.getByRole('switch', { name: 'Form submissions · Email' });
  const inbox = page.getByRole('switch', { name: 'Form submissions · Inbox' });
  const condition = async (name: string) => {
    await button(page, 'Test conditions').click();
    await page.getByRole('menuitem', { name }).click();
  };
  await email.click();
  await condition('Remove email channel');
  await expect(email).toHaveCount(0);
  await expect(button(page, 'Save changes')).toBeDisabled();
  await expect(page.getByRole('form').getByRole('alert')).toHaveText(
    /Options changed/,
  );
  await button(page, 'Discard').click();
  await condition('Restore email channel');
  await expect(email).toBeChecked();
  await condition('Lose save acknowledgement');
  await email.click();
  await button(page, 'Save changes').click();
  await expect(page.getByText(/Save status unknown/)).toBeVisible();
  await expect(inbox).toBeDisabled();
  await button(page, 'Refresh').click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await expect(email).not.toBeChecked();
  await expect(inbox).toBeChecked();
  await expect(inbox).toBeEnabled();
});

test('selected, loaded and matching receipts have distinct scopes', async ({
  page,
}) => {
  await story(page, 'Full notification inbox');
  const action = async (name: RegExp) => {
    await button(page, 'Mark as read').click();
    await page.getByRole('menuitem', { name }).click();
  };
  await action(/Select notifications/);
  await page.getByRole('checkbox', { name: /Sarah mentioned/ }).check();
  await button(page, 'Mark selected as read (1)').click();
  await expect(page.getByText('4 unread', { exact: true })).toBeVisible();
  await action(/Mark loaded as read \(3\)/);
  await expect(page.getByText('1 unread', { exact: true })).toBeVisible();
  await action(/Mark all matching as read \(1\)/);
  await button(page, 'Load more').click();
  await expect(button(page, /Mark as read · Acme moved/)).toHaveCount(0);
  await expect(page.getByText('0 unread', { exact: true })).toBeVisible();
});
test('automatic paging pauses on error until keyboard retry', async ({
  page,
}) => {
  await story(page, 'Failure and recovery');
  await button(page, 'Retry').click();
  await button(page, 'Load automatically').click();
  await expect(page.getByText(/Could not load older/)).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(2);
  await button(page, 'Retry').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('End of notifications')).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(7);
});
test('immediate save preserves keyboard focus and ignores a second toggle while pending', async ({
  page,
}) => {
  await story(page, 'Stack Forms');
  const email = page.getByRole('switch', { name: 'Form submissions · Email' });
  await email.focus();
  await page.keyboard.press('Space');
  await expect(page.getByText('Saving…')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await expect(email).toBeFocused();
  await expect(email).not.toBeChecked();
});
test('concurrent receipts settle independently and duplicate clicks do not double-count', async ({
  page,
}) => {
  await story(page, 'Failure and recovery');
  await button(page, 'Retry').click();
  const first = button(page, /Mark as read · Sarah/);
  await first.dblclick();
  await button(page, /Mark as read · New lead/).click();
  await expect(page.getByText('Could not mark as read.')).toBeVisible();
  await expect(page.getByText('3 unread', { exact: true })).toBeVisible();
  await expect(first).toBeEnabled();
  await expect(button(page, /Mark as read · New lead/)).toHaveCount(0);
  await button(page, 'Retry').click();
  await expect(page.getByText('2 unread', { exact: true })).toBeVisible();
});
