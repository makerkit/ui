import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

test('open screens from the navigation, copy both sources and adapt the prompt', async ({
  page,
}) => {
  await page.goto('/');

  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Screens' })
    .click();

  const screens: { slug: string }[] = await (
    await page.request.get('/api/screens')
  ).json();

  await expect(page.locator('article')).toHaveCount(screens.length);

  const catalog: { id: string }[] = await (
    await page.request.get('/api/variants')
  ).json();

  const guides = await page
    .locator('article a[href^="/docs/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')));

  expect(new Set(guides)).toEqual(
    new Set(
      catalog.filter((c) => c.id !== 'form-studio').map((c) => '/docs/' + c.id),
    ),
  );

  await page.getByRole('link', { name: 'Sales pipeline', exact: true }).click();
  await button(page, 'Code').click();
  await button(page, 'Copy code').click();
  await expect(button(page, 'Copied')).toBeVisible();
  const code = await page.evaluate(() => navigator.clipboard.readText());
  expect(code).toContain("from '@/components/ui/button'");
  expect(code).toContain("from '@/components/kanban'");
  expect(code).toContain('export default function Pipeline');
  await button(page, 'MakerKit starter kit').click();
  const command = await page.locator('#command-1').innerText();

  for (const id of ['data-table', 'properties', 'filters', 'kanban'])
    expect(command.split(' ')).toContain(id);

  await button(page, 'Copy code').click();
  await expect(button(page, 'Copied')).toBeVisible();

  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "from '@kit/ui/plugins/kanban'",
  );

  await button(page, 'workspace.tsx').click();
  await button(page, 'Copy code').click();
  await expect(button(page, 'Copied')).toBeVisible();

  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "from '@kit/ui/plugins/global-search'",
  );

  await page.keyboard.press('Escape');
  await button(page, 'AI prompt').click();

  await expect(page.getByLabel('Integration prompt')).toHaveValue(
    new RegExp(command),
  );
});

test('a keyboard move and an edit update the filtered forecast and table', async ({
  page,
}) => {
  await page.goto('/screens/pipeline');
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('Summit');
  await expect(page.getByText('$9,600', { exact: true })).toBeVisible();
  await page.locator('[data-handle=d1]').press('Enter');
  await page.getByRole('combobox', { name: 'Column' }).click();
  await page.getByRole('option', { name: 'Won' }).click();
  await button(page, 'Move').press('Enter');
  await expect(page.locator('[data-column=Won]')).toContainText('Summit');
  await button(page, 'Table').click();
  await expect(page.locator('[data-row]')).toHaveCount(1);
  await expect(page.locator('[data-row]')).toContainText('Won');
  await button(page, 'Summit').click();
  await button(page, 'Edit Value').click();
  await page.getByRole('dialog').locator('input').fill('32000');
  await button(page, 'Save').click();
  await expect(button(page, 'Edit Value')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-row]')).toContainText('$32,000');
  await expect(page.getByText('$32,000', { exact: true })).toHaveCount(3);
  await button(page, 'Reset screen').click();
  await expect(page.locator('[data-column=Discovery]')).toContainText('Summit');
});

test('review budget changes, update the reserve and keep the receipt on mobile', async ({
  page,
}) => {
  await page.goto('/screens/budgets');
  await expect(page.getByText('$34,850')).toBeVisible();
  await button(page, 'Approve').click();
  await button(page, 'Confirm decision').click();
  await expect(page.getByText('$26,350')).toBeVisible();
  await expect(page.locator('[data-row=FIN-204]')).toContainText('Approved');
  await page.setViewportSize({ width: 360, height: 820 });
  await button(page, 'Pending').click();
  await page.getByRole('button', { name: /Research incentives/ }).click();
  await button(page, 'Decline').click();
  await expect(button(page, 'Confirm decision')).toBeDisabled();

  await page
    .getByRole('textbox', { name: 'Reason (required)' })
    .fill('Use the research grant.');

  await button(page, 'Confirm decision').click();
  await button(page, 'All requests').click();
  await button(page, 'Reviewed').click();
  await page.getByRole('button', { name: /Research incentives/ }).click();

  await expect(
    page.getByRole('region', { name: 'Request details' }),
  ).toContainText('Use the research grant.');

  await expect(page.getByText('$26,350')).toBeVisible();
});

test('account edits and notes appear in the right activity categories', async ({
  page,
}) => {
  await page.goto('/screens/account');
  await button(page, '4w').click();
  await expect(page.getByText('+12 seats')).toBeVisible();
  await button(page, 'Edit Health').click();
  await page.getByRole('combobox', { name: 'Health' }).click();
  await page.getByRole('option', { name: 'At risk' }).click();
  await expect(page.locator('main header')).toContainText('At risk');
  const note = page.getByRole('textbox', { name: 'Internal note' });
  await note.click();
  await note.pressSequentially('Call the account owner.');
  await expect(note).toHaveText('Call the account owner.');
  await button(page, 'Add note').click();
  await expect(note).toHaveText('');
  await page.getByRole('tab', { name: 'Notes' }).click();
  await expect(page.getByText('Call the account owner.')).toBeVisible();
  await page.getByRole('tab', { name: 'Changes' }).click();
  await expect(page.getByText('Call the account owner.')).toBeHidden();

  await expect(
    page.getByText(/changed account health from Healthy to At risk/),
  ).toBeVisible();
});

test('phone layouts fit and the gallery points to working dark previews', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto('/screens?theme=dark');

  const screens: { slug: string }[] = await (
    await page.request.get('/api/screens')
  ).json();

  await expect(page.locator('article img:visible')).toHaveCount(screens.length);

  for (const image of await page.locator('article img:visible').all()) {
    await expect(image).toHaveAttribute('src', /-dark.png$/);
    await image.scrollIntoViewIfNeeded();

    await expect
      .poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }

  for (const slug of ['', ...screens.map((app) => '/' + app.slug)]) {
    if (slug) await page.goto('/screens' + slug + '?theme=dark');
    await expect(page.locator('main h1')).toBeVisible();

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
  }
});

const navigate = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Workspace' })
    .getByRole('link', { name })
    .click();

test('the workspace rail keeps links and opens a full drawer on mobile', async ({
  page,
}) => {
  await page.goto('/screens/email-marketing');
  const nav = page.getByRole('navigation', { name: 'Workspace' });
  const toggle = button(page, 'Toggle sidebar');
  const campaigns = nav.getByRole('link', { name: 'Campaigns' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(nav).toHaveCSS('width', '48px');
  await expect(nav.getByText('Fieldnotes')).toBeHidden();
  await expect(nav.getByRole('button', { name: /Notifications/ })).toBeHidden();
  await button(page, 'Switch workspace').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tooltip', { name: 'Overview' })).toBeVisible();
  await campaigns.hover();
  await expect(page.getByRole('tooltip', { name: 'Campaigns' })).toBeVisible();
  await campaigns.click();
  await expect(campaigns).toHaveAttribute('aria-current', 'page');
  await button(page, 'Switch workspace').click();
  await expect(page.getByText('Workspaces', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 375, height: 800 });
  await expect(nav).toBeHidden();
  await toggle.click();
  await expect(nav.getByText('Fieldnotes')).toBeVisible();
  await expect(campaigns).toContainText('Campaigns');
  await navigate(page, 'Members');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(nav).toHaveCSS('width', '48px');
  await page.keyboard.press('Control+b');
  await expect(nav.getByText('Fieldnotes')).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
});

test('workspace navigation, search, notifications and mobile menu', async ({
  page,
}) => {
  await page.goto('/screens/analytics');
  await page.getByRole('button', { name: /Notifications/ }).click();
  await button(page, 'June report ready').click();
  await expect(page.locator('main h1')).toHaveText('Daily report');
  const crumb = page.locator('span[aria-current="page"]');
  await expect(crumb).toBeVisible();
  await expect(crumb).toHaveText('Daily report');
  await page.keyboard.press('Control+k');
  await page.getByPlaceholder('Search workspace').fill('Members');
  await page.getByPlaceholder('Search workspace').press('Enter');
  await expect(page.locator('main h1')).toHaveText('Members');
  await page.goBack();
  await expect(page.locator('main h1')).toHaveText('Daily report');
  await button(page, 'Switch workspace').click();
  await page.getByRole('link', { name: 'Daylight Studio' }).click();
  await expect(page.locator('main h1')).toHaveText('Spring campaign');
  await page.setViewportSize({ width: 360, height: 820 });
  await button(page, 'Toggle sidebar').click();
  await navigate(page, 'Creative brief');
  await expect(page.locator('main h1')).toHaveText('Creative brief');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('dashboard range carries into the daily report and export', async ({
  page,
}) => {
  await page.goto('/screens/analytics');
  await expect(page.getByText('Traffic share', { exact: true })).toBeVisible();
  await button(page, '7 days').click();
  await navigate(page, 'Daily report');
  await expect(page.locator('[data-row]')).toHaveCount(7);
  await button(page, 'Export report').click();
  await expect(page.getByText('Report columns · 7 days')).toBeVisible();
  const download = page.waitForEvent('download');
  await button(page, 'Download CSV').click();
  expect((await download).suggestedFilename()).toBe('pulse-june.csv');
});

test('a support reply follows its conversation across queues', async ({
  page,
}) => {
  await page.goto('/screens/support');
  const message = 'Your finance lead has a copy.';
  const reply = page.getByRole('textbox', { name: 'Reply' });
  await reply.click();
  await reply.pressSequentially(message);
  await expect(reply).toHaveText(message);
  await button(page, 'Send reply').click();
  await button(page, 'Resolve').click();
  await expect(page).toHaveURL(/#resolved$/);
  await button(page, 'Reopen').click();
  await expect(page).toHaveURL(/#inbox$/);
  await expect(page.getByText(message).last()).toBeVisible();
});

test('edited production steps appear in the live project files', async ({
  page,
}) => {
  await page.goto('/screens/studio');
  await navigate(page, 'Production plan');
  await button(page, 'Add step').click();
  await page.getByLabel('Step title').fill('Confirm lighting hire');
  await button(page, 'Save step').click();
  await navigate(page, 'Files');
  await page.getByText('Production plan.txt').click();
  await expect(page.getByText(/5\. Confirm lighting hire/)).toBeVisible();
  await button(page, 'Open Production plan').click();
  await expect(page.getByText('Confirm lighting hire')).toBeVisible();
});

test('a new enquiry becomes the test record for routing', async ({ page }) => {
  await page.goto('/screens/intake');
  await navigate(page, 'New enquiry');
  await page.getByLabel('Company').fill('Harbour');
  await page.getByLabel('Work email').fill('alex@harbour.example');
  await page.getByLabel('Team size').fill('44');

  await page
    .getByLabel('What would you like to build')
    .fill('A booking system');

  await button(page, 'Submit enquiry').click();
  await expect(page.locator('[data-row]').first()).toContainText('Harbour');
  await button(page, 'Test routing').click();
  await expect(page.getByText(/Testing Harbour with 44 seats/)).toBeVisible();
  await navigate(page, 'Automation');
  await expect(page.getByText(/5 sales enquiries/)).toBeVisible();
  await expect(page.getByText('Create follow-up').first()).toBeVisible();
});

test('a new whole-dollar request carries the entered amount through approval', async ({
  page,
}) => {
  await page.goto('/screens/budgets');
  await navigate(page, 'New request');
  await page.getByLabel('Budget name').fill('Workshops');
  const amount = page.getByLabel('Allocation', { exact: true });
  await amount.pressSequentially('1234');
  await amount.blur();
  await amount.focus();

  await expect(
    page.getByRole('region', { name: 'Request preview' }),
  ).toContainText('$10,566');

  await page.getByLabel('Business case').fill('Train the operations team.');
  await button(page, 'Submit request').click();
  await expect(page.locator('[data-row=FIN-205]')).toContainText('Workshops');
  await expect(page.getByText('Train the operations team.')).toBeVisible();
  await button(page, 'Approve').click();
  await button(page, 'Confirm decision').click();
  await expect(page.getByText('$33,616')).toBeVisible();
  await navigate(page, 'Ledger');
  await expect(page.locator('[data-row=FIN-205]')).toContainText('$1,234');
});

test('compare rooms on the same day and in the same time zone', async ({
  page,
}) => {
  await page.goto('/screens/booking#new-booking');
  await expect(button(page, 'Cove')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'Cove')).toContainText('5 slots');
  await expect(button(page, 'Pier')).toContainText('6 slots');
  await expect(button(page, 'Loft')).toContainText('4 slots');
  await page.getByRole('button', { name: /Tuesday, 15 June 2027/ }).click();
  await page.getByRole('button', { name: /Time zone Europe/ }).click();
  await page.getByLabel('Find time zone').fill('Tokyo');
  await page.getByRole('button', { name: /Asia\/Tokyo/ }).click();
  await button(page, 'Loft').click();
  await expect(button(page, 'Loft')).toHaveAttribute('aria-pressed', 'true');

  await expect(
    page.getByRole('button', { name: /Time zone Asia\/Tokyo/ }),
  ).toBeVisible();

  await expect(page.getByText('Openings for Tue 15 Jun')).toBeVisible();
  // Tokyo's Tuesday includes one free late Monday slot at Loft and seven on Tuesday.
  await expect(button(page, 'Loft')).toContainText('8 slots');
  await expect(button(page, 'Pier')).toContainText('9 slots');
  await expect(button(page, '17:00')).toBeVisible();
  await button(page, 'Code').click();
  await button(page, 'booking/rooms.tsx').click();
  await button(page, 'Copy code').click();
  await expect(button(page, 'Copied')).toBeVisible();
  const source = await page.evaluate(() => navigator.clipboard.readText());
  expect(source).toContain('export function RoomPicker');
  expect(source).toContain("from '@/components/calendar/model'");
});

test('a reserved room is unavailable until the guest moves or cancels', async ({
  page,
}) => {
  await page.goto('/screens/booking');
  await button(page, 'New booking').click();
  await button(page, '10:00').click();
  await page.getByLabel('Your name').fill('Taylor Moon');
  await page.getByLabel('Email', { exact: true }).fill('taylor@example.org');
  await button(page, 'Review booking').click();
  await button(page, 'Confirm booking').click();

  await expect(
    page.getByText('Ground floor · Garden wing', { exact: true }),
  ).toBeVisible();

  await button(page, 'View room calendar').click();
  await button(page, 'New booking').click();
  await expect(button(page, 'Cove')).toContainText('4 slots');
  await navigate(page, 'Room calendar');
  await page.getByRole('button', { name: /Taylor Moon/ }).click();
  await button(page, 'Reschedule').click();
  await expect(button(page, '12:00')).toBeVisible();
  await expect(button(page, '10:00')).toHaveCount(0);
  await button(page, '12:00').click();
  await button(page, 'Confirm reschedule').click();
  await button(page, 'All reservations').click();
  await expect(page.locator('[data-row]').first()).toContainText('12:00');
  await button(page, 'Taylor Moon').click();
  await expect(page.getByText('taylor@example.org')).toBeVisible();
  await button(page, 'Cancel booking').click();
  await page.getByLabel('Reason', { exact: true }).fill('Meeting moved online');
  await button(page, 'Confirm cancel booking').click();

  await expect(
    page.getByText('Cancellation reason · Meeting moved online'),
  ).toBeVisible();

  await button(page, 'All reservations').click();
  await expect(page.locator('[data-row]').first()).toContainText('cancelled');
  await button(page, 'New booking').click();
  await expect(button(page, '10:00')).toBeVisible();
  await expect(button(page, '12:00')).toBeVisible();
  await expect(button(page, 'Cove')).toContainText('5 slots');
});

test('closing Mondays preserves reservations while removing open slots', async ({
  page,
}) => {
  await page.goto('/screens/booking');
  await navigate(page, 'Opening hours');
  await page.getByRole('switch', { name: 'Monday' }).click();
  await button(page, 'Save hours').click();
  await expect(page.getByRole('button', { name: /Lena Ortiz/ })).toBeVisible();
  await button(page, 'New booking').click();

  await expect(
    page.getByText('No available times. Choose another day.', { exact: true }),
  ).toBeVisible();

  await expect(button(page, '10:00')).toHaveCount(0);
  await expect(button(page, 'Cove')).toContainText('No slots');
});

test('filter the lead queue without losing the selected test record', async ({
  page,
}) => {
  await page.goto('/screens/intake');
  await button(page, 'Self-service').click();
  await expect(page.locator('[data-row]')).toHaveCount(4);
  await expect(page.locator('#response')).toContainText('Campfire');
  await button(page, 'Test routing').click();
  await expect(page.getByText(/Testing Campfire with 14 seats/)).toBeVisible();
  await navigate(page, 'Enquiries');
  await expect(page.locator('#response')).toContainText('Campfire');
});

test('claim a ticket from the unassigned support queue', async ({ page }) => {
  await page.goto('/screens/support');
  await navigate(page, 'Unassigned');
  await button(page, 'Assign to me').click();
  await expect(page).toHaveURL(/#assigned-to-me$/);
  await expect(page.locator('main')).toContainText('Jonas Fischer');
  await navigate(page, 'Unassigned');
  await expect(page.locator('main')).not.toContainText('Jonas Fischer');
});

test('changing seat capacity updates the meter and history', async ({
  page,
}) => {
  await page.goto('/screens/account');
  await button(page, 'Edit Seat limit').click();
  await page.getByLabel('Seat limit', { exact: true }).fill('120');
  await button(page, 'Save').click();
  await expect(page.getByText(/32 remaining/)).toBeVisible();

  await expect(
    page.getByText(/changed the seat limit from 100 to 120/),
  ).toBeVisible();
});

test('a deal can close on a different day from the inspector', async ({
  page,
}) => {
  await page.goto('/screens/pipeline');
  await button(page, 'Summit').click();
  await button(page, 'Edit Close date').click();
  await page.getByRole('dialog').locator('input').fill('2027-06-25');
  await button(page, 'Save').click();
  await expect(button(page, 'Edit Close date')).toBeVisible();
  await page.keyboard.press('Escape');
  await button(page, 'Table').click();
  await expect(page.locator('[data-row=d1]')).toContainText('2027-06-25');
});

test('filter the studio schedule and reassign a shoot', async ({ page }) => {
  await page.goto('/screens/studio');
  await button(page, 'Maya').click();
  await expect(page.getByText(/of 9 complete/)).toBeVisible();

  await page
    .getByRole('button', { name: /Creative kickoff/ })
    .first()
    .click();

  await page.getByRole('button', { name: /Crew member/ }).click();
  await page.getByRole('option', { name: /Sam/ }).click();
  await page.keyboard.press('Escape');
  await expect(button(page, 'Sam')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/Sam · Creative kickoff/)).toBeVisible();
});

test('find apps that pair components and open the booking desk', async ({
  page,
}) => {
  await page.goto('/screens');

  const find = page.getByRole('searchbox', {
    name: 'Filter apps by name or component',
  });

  await find.fill('calendar kanban');
  await expect(page.locator('article:visible')).toHaveCount(1);
  await expect(page.locator('article:visible')).toContainText('Sales pipeline');
  await find.fill('Harbour Rooms');
  await page.getByRole('link', { name: 'Open screen' }).click();
  await expect(button(page, 'Cove')).toBeVisible();
  await navigate(page, 'Room calendar');

  await expect(
    page.getByRole('heading', { name: 'Room calendar' }),
  ).toBeVisible();

  const slots = page
    .locator('[data-slot=metric-card]')
    .filter({ hasText: 'Open slots' });

  await expect(slots).toContainText('15');
  await expect(slots).toHaveCSS('border-width', '0px');
  await expect(slots.locator('..')).toHaveCSS('border-width', '1px');
  await expect(slots.locator('..')).toHaveCSS('gap', '1px');
  await page.getByRole('combobox', { name: 'Calendar view' }).click();
  await page.getByRole('option', { name: 'Week' }).click();
  await expect(slots).toContainText('123');
});

test('a guest can choose a different room and book from a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto('/screens/booking');
  await button(page, 'New booking').click();
  await button(page, 'Pier').click();

  await expect(button(page, 'Pier')).toHaveAccessibleDescription(
    /8 seats.*Video calls.*6 slots/,
  );

  await button(page, '9:00').click();
  await expect(button(page, 'Pier')).toBeHidden();
  await expect(page.getByText('Pier · 8 seats')).toBeVisible();
  await page.getByLabel('Your name').fill('Sky Kim');
  await page.getByLabel('Email', { exact: true }).fill('sky@example.org');
  await button(page, 'Review booking').click();
  await button(page, 'Confirm booking').click();
  await button(page, 'All reservations').click();
  await expect(page.locator('[data-row]').first()).toContainText('Sky Kim');
  await expect(page.locator('[data-row]').first()).toContainText('Pier');
});
