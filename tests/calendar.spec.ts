import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';

test.use({
  trace: 'off',
  screenshot: 'off',
  video: 'off',
  reducedMotion: 'reduce',
});

const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });

async function visit(page: Page, story: string) {
  await page.goto('/#/calendar/' + encodeURIComponent(story.toLowerCase()));
  await expect(page.locator('main').last()).toBeVisible();
}

async function darkTheme(page: Page) {
  await page.evaluate(() => document.documentElement.classList.add('dark'));

  await page.evaluate(async () => {
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a instanceof CSSTransition)
        .map((a) => a.finished),
    );
  });
}

async function capture(p: Page, story: string) {
  if (process.env.CALENDAR_SHOTS)
    await p.screenshot({
      path: 'docs/calendar/' + story + '.png',
      animations: 'disabled',
    });
}

async function choose(p: Page, label: string, option: string) {
  await p.getByRole('combobox', { name: label, exact: true }).first().click();
  await p.getByRole('option', { name: option, exact: true }).click();
}

async function review(page: Page, slot = '9:00 AM') {
  await button(page, slot).first().click();
  await page.getByLabel('Your name').fill('Alex Doe');
  await page.getByLabel('Email', { exact: true }).fill('alex@example.org');
  await button(page, 'Review booking').click();
}

test('building visits use site hours and omit the visitor pass from a changed daytime slot', async ({
  page,
}) => {
  await visit(page, 'Building visits');
  await button(page, '6:30 PM').click();

  await expect(page.getByLabel('Email', { exact: true })).toHaveAttribute(
    'readonly',
    '',
  );

  await button(page, 'Review booking').click();

  await expect(
    page.locator('[data-slot="booking-widget"]').getByRole('alert'),
  ).toContainText('approved visitor pass');

  await page.getByLabel('Visitor pass').fill('FP-204');
  await button(page, 'Review booking').press('Enter');

  await expect(
    page.getByText('After-hours entry approved for this visit.'),
  ).toBeVisible();

  await button(page, 'Change time').click();
  await button(page, '5:30 PM').click();
  await expect(page.getByLabel('Visitor pass')).toHaveCount(0);
  await button(page, 'Review booking').click();
  await button(page, 'Confirm booking').click();
  await expect(page.getByText('Check in at the front desk.')).toBeVisible();
  await button(page, 'Remount story').click();
  await button(page, '6:30 PM').click();
  await page.getByLabel('Visitor pass').fill('FP-204');
  await button(page, 'Review booking').click();
  await button(page, 'Confirm booking').click();

  await expect(
    page.getByText('Meet security at the west entrance.'),
  ).toBeVisible();
});

test('shared pipeline, saved filters, schedule and timeline', async ({
  page,
}) => {
  await visit(page, 'CRM calendar');
  await expect(button(page, 'Table')).toBeVisible();
  await capture(page, 'pipeline');
  await button(page, 'Table').click();
  await page.getByText('My open deals', { exact: true }).click();
  const actions = button(page, 'Edit filters').locator('..').locator('button');
  await expect(button(page, 'Clear filters')).toBeVisible();

  const heights = await actions.evaluateAll((buttons) =>
    buttons.map((button) => button.getBoundingClientRect().height),
  );

  expect(new Set(heights).size).toBe(1);
  await button(page, 'Board').click();
  await expect(button(page, 'Fjord Labs').first()).toBeVisible();
  await button(page, 'Calendar').click();
  await page.getByRole('button', { name: /^Fjord Labs · Meeting/ }).click();
  await expect(button(page, 'Save changes')).toBeDisabled();
  await button(page, 'Add follow-up').click();
  await button(page, 'Schedule follow-up').click();
  await expect(button(page, 'Move Fjord Labs · Follow-up')).toBeVisible();
  await button(page, 'Move Fjord Labs · Meeting').click();
  const date = page.getByRole('dialog').locator('input[type=date]');
  await date.fill('2027-01-12');
  await button(page, 'Save move').click();

  await expect(
    page.getByText('Fjord Labs · Meeting moved', { exact: true }),
  ).toBeVisible();

  await button(page, 'Table').click();
  await button(page, 'Inspect Fjord Labs').click();
  await expect(page.getByText(/Meeting moved to/)).toBeVisible();
});

test('navigation, keyboard dates, move refusal, edit and create', async ({
  page,
}) => {
  await visit(page, 'Month');
  await button(page, 'Next').click();

  await expect(
    page.getByText('February 2027', { exact: true }).first(),
  ).toBeVisible();

  await button(page, 'Previous').click();
  const origin = page.locator('[data-day="2027-01-11"]');
  await origin.first().press('ArrowRight');
  await expect(page.locator('[data-day="2027-01-12"]').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByLabel('Title', { exact: true }).fill('Walkthrough');
  await button(page, 'Save event').click();

  await page
    .getByRole('button', { name: /Walkthrough/ })
    .first()
    .click();

  await page.getByLabel('Title', { exact: true }).fill('Demo');
  await button(page, 'Save event').click();
  await button(page, 'Reject move').click();
  const grip = button(page, 'Move Demo');
  await grip.press('Enter');
  await page.keyboard.press('Escape');
  await expect(grip).toBeFocused();
  await grip.press('Enter');
  await page.getByRole('dialog').locator('input[type=date]').fill('2027-01-13');
  await button(page, 'Save move').click();
  await expect(page.getByText('Move refused')).toBeVisible();
  await choose(page, 'Calendar view', 'Week');
  await choose(page, 'Calendar view', 'Day');
  await button(page, 'Time zone UTC').click();
  await page.getByLabel('Find time zone').fill('Kathmandu');
  await page.getByRole('button', { name: /Asia\/Kathmandu/ }).click();
  await choose(page, 'Calendar view', 'Agenda');
  await expect(button(page, 'Move Discovery').first()).toBeVisible();
});

test('sales conflict preserves customer, reconciles lost response, moves and cancels', async ({
  page,
}) => {
  await visit(page, 'Sales consultation');
  await expect(button(page, '9:00 AM')).toBeVisible();
  await capture(page, 'booking');
  await page.getByText('Demo controls', { exact: true }).click();
  await button(page, 'Lose next response').click();
  await button(page, 'Competing reservation').click();
  await review(page);
  await button(page, 'Confirm booking').click();
  await expect(page.getByText(/was just taken/)).toBeVisible();
  await button(page, '9:30 AM').first().click();
  await expect(page.getByText('Alex Doe', { exact: true })).toBeVisible();
  await button(page, 'Edit details').click();
  await expect(page.getByLabel('Your name')).toHaveValue('Alex Doe');
  await button(page, 'Lose next response').click();
  await button(page, 'Review booking').click();
  await button(page, 'Confirm booking').click();
  await button(page, 'Check reservation').click();
  await button(page, 'Reschedule').click();
  await button(page, '10:00 AM').click();
  await button(page, 'Confirm reschedule').click();
  await expect(page.getByText(/10:00 AM – 10:30 AM/)).toBeVisible();
  await expect(page.getByText('Unknown actor')).toHaveCount(0);
  await button(page, 'Cancel booking').click();
  await page.getByLabel('Reason').fill('Travel');
  await button(page, 'Confirm cancel booking').click();
  await expect(page.getByText('cancelled', { exact: true })).toBeVisible();
});

test('clinic approval', async ({ page }) => {
  await visit(page, 'Clinic');
  await review(page);
  await button(page, 'Request booking').click();
  await button(page, 'Review as staff').click();
  await button(page, 'Approve').click();
  await button(page, 'Confirm approve').click();

  await expect(
    page.getByRole('heading', { name: 'You’re booked' }),
  ).toBeVisible();

  await expect(
    page.getByText('Booking approved', { exact: true }),
  ).toBeVisible();

  await expect(
    page.getByRole('button', { name: /New patient visit confirmed/ }),
  ).toHaveCount(2);
});

test('studio resource filter and competing crews', async ({ page }) => {
  await visit(page, 'Studio equipment');
  await page.getByText('Demo controls', { exact: true }).click();
  await button(page, 'Competing reservation').click();
  await review(page);
  await button(page, 'Request booking').click();
  await expect(page.getByText(/was just taken/)).toBeVisible();
  await page.getByLabel('Filter resources', { exact: true }).first().click();
  await page.getByRole('option', { name: /Camera 1/ }).click();
  await expect(page.getByText(/Camera 1 · ×/).first()).toBeVisible();
});

test('scoped attendee details preserve the reviewed hold through a retry', async ({
  page,
}) => {
  const commands: unknown[] = [];

  await page.route('**/api/calendar-demo', async (route) => {
    const { op, data } = route.request().postDataJSON();

    if (op === 'write' && data.action === 'hold') {
      commands.push(data);

      if (commands.length === 1) {
        await route.abort('failed');
        return;
      }
    }

    if (op === 'check') {
      expect(data).toEqual(commands[0]);
      await route.fulfill({ json: 'retry' });
      return;
    }

    await route.continue();
  });

  await visit(page, 'Capacity class');
  await page.getByText('Demo controls', { exact: true }).click();
  await button(page, 'Prefilled').click();
  const time = button(page, '9:00 AM').first();
  const name = page.getByLabel('Your name', { exact: true });
  const email = page.getByLabel('Email', { exact: true });
  await time.click();
  await expect(name).toHaveValue('Mina Lee');
  await name.fill('Other guest');
  await page.getByLabel('Equipment kit').selectOption('Compact');
  await button(page, 'Review booking').click();
  await expect(page.getByText('Other guest', { exact: true })).toBeVisible();
  await button(page, 'Guest').click();
  await expect(page.getByText('Other guest', { exact: true })).toHaveCount(0);
  await time.click();
  await expect(name).toHaveValue('');
  await expect(email).toHaveValue('');
  await expect(page.getByLabel('Equipment kit')).toHaveValue('Standard');
  await button(page, 'Signed in').click();
  await overlaySwitch(page).click();

  await expect(time).toHaveAccessibleDescription(
    '2 seats left · Overlaps Design review',
  );

  await time.click();
  await expect(name).not.toBeEditable();
  await expect(email).not.toBeEditable();
  await page.getByLabel('Equipment kit').selectOption('Compact');
  await button(page, 'Review booking').click();
  await button(page, 'Reset kit draft').click();
  await expect(page.getByText('Equipment kit · Compact')).toBeVisible();

  await expect(page.locator('[data-slot=booking-review]')).toContainText(
    'mina@example.org',
  );

  await button(page, 'Hold seats').click();
  await button(page, 'Check reservation').click();
  await expect(button(page, 'Guest')).toBeDisabled();
  await button(page, 'Retry same request').click();
  await expect(button(page, 'Confirm hold')).toBeVisible();
  expect(commands).toHaveLength(2);
  expect(commands[1]).toEqual(commands[0]);

  expect(commands[0]).toMatchObject({
    name: 'Mina Lee',
    email: 'mina@example.org',
    answers: { gear: 'Compact' },
  });

  expect(JSON.stringify(commands)).not.toMatch(
    /Design review|calendarId|overlay|account|readOnly/,
  );
});

test('booking selection drives equipment choices and validates the reviewed snapshot before a hold', async ({
  page,
}) => {
  const writes: unknown[] = [];

  await page.route('**/api/calendar-demo', async (route) => {
    const { op, data } = route.request().postDataJSON();
    if (op === 'write') writes.push(data);
    await route.continue();
  });

  await visit(page, 'Capacity class');
  await page.getByText('Demo controls', { exact: true }).click();
  await button(page, 'Signed in').click();
  await choose(page, 'Seats', '2 seats');
  await button(page, '9:00 AM').first().click();
  const kit = page.getByLabel('Equipment kit');

  await expect(
    page.getByText('Standard includes equipment for all 2 attendees.'),
  ).toBeVisible();

  await kit.selectOption('Compact');
  await button(page, 'Review booking').press('Enter');

  await expect(
    page.getByText('Choose Standard for a group booking.'),
  ).toBeVisible();

  await expect(button(page, 'Hold seats')).toHaveCount(0);
  await kit.selectOption('Standard');
  await button(page, 'Review booking').click();
  await button(page, 'Change time').click();
  await button(page, '10:00 AM').first().click();
  await expect(button(page, 'Review booking')).toBeVisible();
  await expect(kit).toHaveValue('Standard');
  await button(page, 'Change time').click();
  await choose(page, 'Seats', '1 seat');
  await button(page, '10:00 AM').first().click();
  await expect(page.getByText('Choose a kit for one attendee.')).toBeVisible();
  await kit.selectOption('Compact');
  await button(page, 'Review booking').click();
  await button(page, 'Reset kit draft').click();
  await page.getByLabel('Compact kits in stock').uncheck();
  await button(page, 'Hold seats').press('Enter');

  await expect(
    page.getByText('Compact kits are no longer available.'),
  ).toBeVisible();

  await expect(kit).toHaveValue('Standard');
  expect(writes).toHaveLength(0);
  await button(page, 'Review booking').click();
  await button(page, 'Hold seats').click();
  await expect(button(page, 'Confirm hold')).toBeVisible();

  expect(writes).toMatchObject([
    { action: 'hold', seats: 1, answers: { gear: 'Standard' } },
  ]);
});

test('class seats, expired hold and confirmation', async ({ page }) => {
  await visit(page, 'Capacity class');
  await choose(page, 'Seats', '2 seats');
  await review(page);
  await button(page, 'Hold seats').click();
  await button(page, 'Advance five minutes').click();
  await expect(page.getByText('expired', { exact: true })).toBeVisible();
  await expect(page.getByText('Staff review')).toHaveCount(0);
  await button(page, 'Find another time').click();
  await review(page);
  await button(page, 'Hold seats').click();
  await button(page, 'Confirm hold').click();
  await expect(page.getByText('confirmed', { exact: true })).toBeVisible();
});

test('lost series and cancellation responses reconcile with reads only', async ({
  page,
}) => {
  const ops: string[] = [];

  await page.route('**/api/calendar-demo', async (route) => {
    const { op } = route.request().postDataJSON();
    if (op !== 'init') ops.push(op);

    if (op === 'series' || op === 'write') {
      await route.fetch();
      await route.abort('failed');
      return;
    }

    await route.continue();
  });

  await visit(page, 'Recurring sessions');
  await button(page, 'Create series').click();
  await button(page, 'Check series').click();
  await expect(button(page, 'Cancel occurrence')).toHaveCount(3);
  await button(page, 'Cancel occurrence').first().click();
  await button(page, 'Confirm cancellation').click();
  await button(page, 'Check cancellation').click();
  await expect(button(page, 'Cancel occurrence')).toHaveCount(2);
  expect(ops).toEqual(['series', 'check-series', 'write', 'check']);
});

test('recurring sessions and cancellation', async ({ page }) => {
  await visit(page, 'Recurring sessions');
  await button(page, 'Create series').click();
  await expect(button(page, 'Cancel occurrence')).toHaveCount(3);
  await button(page, 'Cancel occurrence').nth(1).click();
  await expect(page.getByRole('dialog')).toContainText('Jan 18');
  await button(page, 'Confirm cancellation').click();
  await expect(button(page, 'Cancel occurrence')).toHaveCount(2);
});

test('the draft uses host conflicts and live rules without saving', async ({
  page,
}) => {
  const writes: string[] = [];

  page.on('request', (r) => {
    if (
      r.url().endsWith('/api/calendar-demo') &&
      r.postDataJSON().op === 'settings'
    )
      writes.push('save');
  });

  await visit(page, 'Availability settings');

  const panel = page
    .getByRole('heading', { name: /^(Saved|Draft) availability$/ })
    .locator('..');

  await expect(panel.getByText('9:00 AM', { exact: true })).toBeVisible();
  await expect(panel.getByText('11:00 AM', { exact: true })).toHaveCount(0);
  await page.getByLabel('Monday start 1').fill('10:00');
  await button(page, 'Preview draft').click();
  await expect(panel.getByText('10:00 AM', { exact: true })).toBeVisible();
  await expect(panel.getByText('9:00 AM', { exact: true })).toHaveCount(0);
  await expect(panel.getByText('11:00 AM', { exact: true })).toHaveCount(0);
  await page.getByText('Booking rules', { exact: true }).click();
  await page.getByLabel('Minimum notice (min)').fill('1800');
  await expect(panel.getByText('2:30 PM', { exact: true })).toBeVisible();
  await expect(panel.getByText('10:00 AM', { exact: true })).toHaveCount(0);
  await button(page, 'Show saved times').click();
  await expect(panel.getByText('9:00 AM', { exact: true })).toBeVisible();
  expect(writes).toEqual([]);
});

test('weekly hours and override affect live slots', async ({ page }) => {
  await visit(page, 'Availability settings');

  await expect(
    page
      .locator('section')
      .filter({ hasText: 'Saved availability' })
      .last()
      .getByText('9:00 AM', { exact: true }),
  ).toBeVisible();

  await page.getByLabel('Monday start 1').fill('10:00');
  await button(page, 'Add exception').click();
  await page.getByRole('button', { name: /January 14/ }).click();
  await button(page, 'Save schedule').click();
  await expect(page.getByText('Schedule saved')).toBeVisible();

  await expect(
    page
      .locator('section')
      .filter({ hasText: 'Saved availability' })
      .last()
      .getByText('9:00 AM', { exact: true }),
  ).toHaveCount(0);
});

test('mobile booking, dark theme and accessibility', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page, 'Sales consultation');
  await expect(button(page, '9:00 AM')).toBeVisible();
  await darkTheme(page);
  await capture(page, 'mobile');

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  const results = await new AxeBuilder({ page }).include('main').analyze();

  expect(
    results.violations
      .filter((v) => v.impact === 'critical' || v.impact === 'serious')
      .map((v) => [v.id, v.nodes[0]?.target]),
  ).toEqual([]);
});

test('pointer drag, cancellation and read-only mode', async ({ page }) => {
  await visit(page, 'Editorial');
  const handle = button(page, 'Move Publish field guide');
  const day = page.locator('[data-day="2027-01-07"]');
  await handle.dragTo(day);

  await expect(
    day
      .locator('..')
      .locator('..')
      .getByText(/Publish field guide/),
  ).toBeVisible();

  await handle.press('Enter');
  await page.keyboard.press('Escape');
  await expect(handle).toBeFocused();
  await visit(page, 'Day');
  await button(page, 'Read only').click();
  await expect(button(page, 'Move Discovery')).toHaveCount(0);
  await expect(button(page, 'New event')).toBeDisabled();
});

test('atomic series conflict then recovery', async ({ page }) => {
  await visit(page, 'Recurring sessions');
  await page.getByText('Demo controls', { exact: true }).click();
  await button(page, 'Reserve second Monday first').click();
  await expect(page.getByText(/18 January at/)).toBeVisible();
  await button(page, 'Create series').click();
  await expect(page.getByText(/Series not confirmed/)).toBeVisible();
  await expect(button(page, 'Cancel occurrence')).toHaveCount(0);

  await expect(
    page.locator('ol li').filter({ hasText: 'Unavailable' }),
  ).toContainText('Jan 18');

  await button(page, 'Change start time').click();
  const start = page.getByRole('textbox', { name: /First session/ });
  await expect(start).toBeFocused();
  await start.fill('2027-01-12T10:00');
  await button(page, 'Create series').click();
  await expect(button(page, 'Cancel occurrence')).toHaveCount(3);
});

test('narrow schedules and editable combined AI instructions', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await visit(page, 'CRM calendar');
  await expect(button(page, 'Calendar')).toBeVisible();

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);

  await page
    .getByRole('button', { name: /AI prompt/i })
    .first()
    .click();

  const prompt = page.locator('textarea').first();
  await expect(prompt).toHaveValue(/plugins add .*calendar/);
  await expect(prompt).toHaveValue(/plugins add .*filters/);
  await prompt.fill('Customize the pipeline');
  await expect(prompt).toHaveValue('Customize the pipeline');
});

test('refreshed booking version replaces an active countdown and revokes actions', async ({
  page,
}) => {
  await visit(page, 'Scheduling controls');
  await choose(page, 'Scheduling component', 'BookingHold');
  await button(page, 'Hold first available seat').click();
  await expect(page.getByRole('timer')).toBeVisible();
  await choose(page, 'Scheduling component', 'BookingWidget');
  await expect(button(page, 'Confirm hold')).toBeVisible();
  await button(page, 'Expire on server').click();
  await expect(page.getByText('expired', { exact: true })).toBeVisible();
  await expect(button(page, 'Confirm hold')).toHaveCount(0);
  await choose(page, 'Scheduling component', 'BookingDetails');

  await expect(
    page.getByRole('heading', { name: 'Hold expired' }),
  ).toBeVisible();

  await button(page, 'Revoke access').click();
  await expect(page.getByText('Scheduling access revoked')).toBeVisible();

  await expect(page.getByRole('heading', { name: 'Hold expired' })).toHaveCount(
    0,
  );
});

test('a full workshop slot disappears and releasing a hold frees capacity', async ({
  page,
}) => {
  await visit(page, 'Capacity class');
  await expect(button(page, '9:00 AM')).toContainText('2 seats left');

  await expect(button(page, '10:00 AM')).toHaveAttribute(
    'aria-description',
    '4 seats left',
  );

  await choose(page, 'Seats', '3 seats');
  await expect(button(page, '10:00 AM')).toBeVisible();
  await expect(button(page, '9:00 AM')).toHaveCount(0);
  await choose(page, 'Seats', '2 seats');
  await review(page);
  await button(page, 'Hold seats').click();
  await button(page, 'Release hold').click();
  await expect(page.getByText('cancelled', { exact: true })).toBeVisible();
  await button(page, 'Find another time').click();
  await expect(button(page, '9:00 AM')).toBeVisible();
});

test('repeated local hours have different offsets, and an edit conflict preserves the draft', async ({
  page,
}) => {
  await visit(page, 'Day');
  await button(page, 'DST').click();

  await expect(
    page.getByRole('button', { name: / 1:00 AM GMT-4$/ }),
  ).toHaveCount(1);

  await expect(
    page.getByRole('button', { name: / 1:00 AM GMT-5$/ }),
  ).toHaveCount(1);

  await button(page, 'Version conflict').click();
  await button(page, 'New event').click();
  await page.getByLabel('Title', { exact: true }).fill('Negotiation');
  await button(page, 'Save event').click();
  await expect(page.getByText(/Event changed/)).toBeVisible();

  await expect(page.getByLabel('Title', { exact: true })).toHaveValue(
    'Negotiation',
  );
});

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('tap a grip and change a deadline with the dialog', async ({ page }) => {
    await visit(page, 'Editorial');
    await page.locator('[data-day="2027-01-04"]').tap();
    await button(page, 'Move Publish field guide from agenda').tap();

    await page
      .getByRole('dialog')
      .locator('input[type=date]')
      .fill('2027-01-07');

    await button(page, 'Save move').tap();

    await expect(
      page.getByText('Publish field guide moved', { exact: true }),
    ).toBeVisible();
  });
});

async function accessible(page: Page) {
  const scan = await new AxeBuilder({ page }).include('main').analyze();

  expect(
    scan.violations
      .filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))
      .map((v) => [v.id, v.nodes[0]?.target, v.nodes[0]?.failureSummary]),
  ).toEqual([]);
}

test('pipeline preserves month and view, filters categories and fits all seven days', async ({
  page,
}) => {
  await visit(page, 'CRM calendar');
  await expect(button(page, 'Calendar')).toBeVisible();
  const grid = page.locator('[data-scroll]').first();
  await expect(grid.locator('[data-event-id]')).toHaveCount(40);

  expect(
    await grid
      .locator('[data-month-events] .line-clamp-2')
      .evaluateAll((nodes) =>
        nodes
          .filter(
            (el) =>
              el.scrollWidth > el.clientWidth + 1 ||
              el.scrollHeight > el.clientHeight + 1,
          )
          .map((el) => el.textContent),
      ),
  ).toEqual([]);

  await accessible(page);
  await button(page, 'Meeting').click();
  await expect(grid.locator('[data-event-id]')).toHaveCount(32);
  await button(page, 'Meeting').click();
  await button(page, 'Next').click();
  await button(page, 'Table').click();
  await button(page, 'Calendar').click();
  await expect(button(page, 'Jump to date February 2027')).toBeVisible();
  await expect(page.getByText('24 deals · 0 events in view')).toBeVisible();
  await button(page, 'Previous').click();
  await choose(page, 'Calendar view', 'Week');
  await button(page, 'Table').click();
  await button(page, 'Calendar').click();

  await expect(
    page.getByRole('combobox', { name: 'Calendar view' }),
  ).toHaveText(/Week/);

  await choose(page, 'Calendar view', 'Month');

  for (const width of [1440, 1024, 768, 390, 375]) {
    await page.setViewportSize({ width, height: 844 });

    expect(
      await grid.evaluate((e) => e.scrollWidth - e.clientWidth),
    ).toBeLessThanOrEqual(1);

    await expect(grid.getByText('Sun', { exact: true })).toBeInViewport();
  }

  await page.locator('[data-day="2027-01-13"]').click();
  await expect(page.getByText('Wednesday, Jan 13')).toBeVisible();

  await expect(
    button(page, 'Move Arcadia Health · Meeting from agenda'),
  ).toBeVisible();

  await accessible(page);
  const manager = button(page, 'Manage views');
  await expect(manager).toHaveAccessibleDescription('Pipeline');
  await manager.click();
  await expect(page.getByRole('dialog')).toContainText('My open deals');
  await page.keyboard.press('Escape');
  await expect(manager).toBeFocused();
});

test('one keyboard entry for Week, arrow navigation and dirty draft protection', async ({
  page,
}) => {
  await visit(page, 'Week');
  const entry = page.locator('[data-coordinate][tabindex="0"]');
  await expect(entry).toHaveCount(1);
  const grid = page.locator('[data-scroll]').first();

  expect(
    await grid.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);

  await capture(page, 'week');
  await accessible(page);
  await entry.focus();
  await page.keyboard.press('ArrowDown');
  await expect(button(page, 'Mon, Jan 11 8:30 AM')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(button(page, 'Tue, Jan 12 8:30 AM')).toBeFocused();
  await page.keyboard.press('Enter');
  const title = page.getByLabel('Title', { exact: true });
  await title.fill('Planning meeting');
  await page.keyboard.press('Escape');
  await button(page, 'Keep editing').click();
  await expect(title).toHaveValue('Planning meeting');
  await button(page, 'Cancel').click();
  await button(page, 'Discard changes').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('date and resource navigation never display stale joint slots', async ({
  page,
}) => {
  await visit(page, 'Studio equipment');
  const heading = page.getByRole('heading', { name: /Joint availability/ });
  await expect(heading).toContainText('Jan 11, 2027');
  const cards = page.locator('[data-event-id]').filter({ hasText: 'Studio B' });
  await expect(cards).toHaveCount(3);
  await cards.first().hover();
  await expect(page.locator('[data-linked]')).toHaveCount(3);
  await expect(page.locator('[data-scroll]')).not.toContainText(/\br\d+\b/);
  let release!: () => void;

  const hold = new Promise<void>((r) => {
    release = r;
  });

  await page.route('**/api/calendar-demo', async (route) => {
    const { op, data } = route.request().postDataJSON();
    if (op === 'list' && data.from === '2027-01-12') await hold;
    await route.continue();
  });

  await button(page, 'Next').click();
  await expect(heading).toContainText('Jan 12, 2027');
  await expect(page.getByText('Checking availability…')).toBeVisible();
  await button(page, 'Next').click();
  release();
  await expect(heading).toContainText('Jan 13, 2027');
  await expect(page.getByText('No joint openings on this day.')).toBeVisible();

  await expect(
    page.getByText('No available times. Choose another day.'),
  ).toBeVisible();

  await expect(button(page, '9:00 AM')).toHaveCount(0);
  await button(page, 'Next opening · Jan 14, 2027').click();
  await expect(heading).toContainText('Jan 14, 2027');
  await expect(button(page, '9:00 AM')).toBeVisible();
  await button(page, 'Time zone UTC').click();
  await page.getByLabel('Find time zone').fill('Singapore');
  await page.getByRole('button', { name: /Asia\/Singapore/ }).click();
  await expect(heading).toContainText('Asia/Singapore');
  await expect(button(page, '5:00 PM')).toBeVisible();
});

test('failed availability offers retry without claiming the date is full', async ({
  page,
}) => {
  await visit(page, 'Sales consultation');
  await expect(button(page, '9:00 AM')).toBeVisible();

  await page.route(
    '**/api/calendar-demo',
    (route) => route.fulfill({ status: 503, body: 'busy' }),
    { times: 1 },
  );

  await button(page, 'Refresh times').click();

  await expect(
    page.getByRole('alert').filter({ hasText: /Could not load availability/ }),
  ).toBeVisible();

  await expect(page.getByText(/No available times/)).toHaveCount(0);
  await expect(button(page, '9:00 AM')).toHaveCount(0);
  await button(page, 'Try again').click();
  await expect(button(page, '9:00 AM')).toBeVisible();
});

test('phone booking moves focus into details, review and refreshed alternatives', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page, 'Sales consultation');
  await page.getByText('Demo controls', { exact: true }).click();
  await button(page, 'Competing reservation').click();
  await page.getByText('Demo controls', { exact: true }).click();
  await button(page, '9:00 AM').click();

  await expect(
    page.getByRole('heading', { name: 'Your details' }),
  ).toBeFocused();

  await expect(page.getByLabel('Your name')).toBeInViewport({ ratio: 1 });
  await page.getByLabel('Your name').fill('Alex Doe');
  await page.getByLabel('Email', { exact: true }).fill('alex@example.org');
  await button(page, 'Review booking').click();

  await expect(
    page.getByRole('heading', { name: 'Review your booking' }),
  ).toBeFocused();

  await expect(page.getByText('alex@example.org')).toBeVisible();
  await button(page, 'Confirm booking').click();
  await expect(page.getByText(/was just taken/)).toBeVisible();
  await expect(button(page, '9:30 AM')).toBeInViewport({ ratio: 1 });
  await expect(page.getByText(/SLOT_UNAVAILABLE/)).toHaveCount(0);
  await button(page, '9:30 AM').click();
  await button(page, 'Confirm booking').click();

  await expect(
    page.getByRole('heading', { name: 'You’re booked' }),
  ).toBeFocused();

  await expect(page.getByText('Version', { exact: true })).toHaveCount(0);
  await button(page, 'Reschedule').click();
  await button(page, '10:00 AM').click();
  await expect(button(page, 'Confirm reschedule')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('dialog')).not.toContainText(/\br\d+\b/);
  await expect(page.getByRole('dialog')).toContainText('10:00 AM – 10:30 AM');
});

test('split intervals survive closures, weekday copy is reversible, saved preview follows date', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page, 'Availability settings');

  const toggle = (name: string) =>
    page.getByRole('switch', { name, exact: true }).click();

  await toggle('Monday');
  await toggle('Monday');
  await expect(page.getByLabel('Monday end 1')).toHaveValue('12:00');
  await expect(page.getByLabel('Monday start 2')).toHaveValue('13:00');
  await expect(button(page, 'Save schedule')).toBeDisabled();
  await toggle('Tuesday');
  await page.getByLabel('Monday start 1').fill('10:00');
  await button(page, 'Copy hours from Monday').click();
  await page.getByRole('button', { name: /Apply to open weekdays/ }).click();
  await expect(page.getByLabel('Tuesday start 1')).toHaveCount(0);
  await expect(page.getByLabel('Wednesday start 1')).toHaveValue('10:00');
  await button(page, 'Undo copy').click();
  await expect(page.getByLabel('Wednesday start 1')).toHaveValue('09:00');
  await button(page, 'Discard').click();
  await expect(page.getByLabel('Tuesday start 1')).toHaveValue('09:00');
  await page.getByLabel('Preview date').fill('2027-01-13');
  await expect(page.getByText(/No available times/)).toBeVisible();
  await toggle('Closed 2027-01-13');
  await page.getByLabel('2027-01-13 start 1').fill('11:00');
  await toggle('Closed 2027-01-13');
  await toggle('Closed 2027-01-13');
  await expect(page.getByLabel('2027-01-13 start 1')).toHaveValue('11:00');
  await button(page, 'Save schedule').click();
  await expect(page.getByText('Schedule saved')).toBeVisible();

  await expect(
    page
      .locator('section')
      .filter({ hasText: 'Saved availability' })
      .last()
      .getByText('11:00 AM', { exact: true }),
  ).toBeVisible();
});

test('200% zoom keeps the details field and compact month usable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 900 });
  await visit(page, 'Sales consultation');

  const zoom = () =>
    page
      .locator('main')
      .last()
      .evaluate((el) => {
        el.style.zoom = '2';
      });

  await zoom();
  await button(page, '9:00 AM').click();
  await expect(page.getByLabel('Your name')).toBeInViewport({ ratio: 1 });
  await visit(page, 'Month');
  await zoom();
  await button(page, 'New event').click();

  const title =
    'Quarterly planning session with international partners and the research team';

  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByRole('switch', { name: 'All day' }).click();
  await button(page, 'Save event').click();
  const grid = page.locator('[data-scroll]').first();

  expect(
    await grid.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);

  const event = page.getByRole('button', {
    name: title + ' All day',
    exact: true,
  });

  await expect(event).toBeVisible();

  expect(
    await event.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);

  await event.click();
  await expect(page.getByRole('switch', { name: 'All day' })).toBeChecked();

  await expect(page.getByLabel('Start', { exact: true })).toHaveValue(
    '2027-01-11',
  );
});

test('week comparison books the chosen day and reuses the bounded read', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let reads = 0;

  page.on('request', (r) => {
    if (
      r.url().endsWith('/api/calendar-demo') &&
      r.postDataJSON().op === 'list'
    )
      reads++;
  });

  await visit(page, 'Sales consultation');
  await expect(button(page, '9:00 AM')).toBeVisible();

  const height = await button(page, '9:00 AM').evaluate(
    (e) => e.getBoundingClientRect().height,
  );

  const before = reads;
  await button(page, 'Compare week').click();
  const week = page.getByRole('region', { name: 'Weekly openings' });

  expect(
    await week
      .getByRole('button', { name: '9:00 AM', exact: true })
      .first()
      .evaluate((e) => e.getBoundingClientRect().height),
  ).toBe(height);

  await expect(week.getByRole('region', { name: 'Wed, Jan 13' })).toContainText(
    'No openings',
  );

  await button(page, 'Next week').click();
  await expect(week.getByRole('region', { name: 'Mon, Jan 18' })).toBeVisible();
  expect(reads).toBe(before);
  await accessible(page);

  await week
    .getByRole('region', { name: 'Tue, Jan 19' })
    .getByRole('button', { name: '9:30 AM', exact: true })
    .click();

  await expect(page.getByText(/Tue, Jan 19, 2027 · 9:30 AM/)).toBeVisible();
  await page.getByLabel('Your name').fill('Alex Doe');
  await page.getByLabel('Email', { exact: true }).fill('alex@example.org');
  await button(page, 'Review booking').click();
  await button(page, 'Confirm booking').click();

  await expect(
    page.getByRole('heading', { name: 'You’re booked' }),
  ).toBeVisible();

  await expect(page.getByText(/Tue, Jan 19, 2027 · 9:30 AM/)).toBeVisible();
});

test('editing hours keeps row controls aligned and validates the saved preview', async ({
  page,
}) => {
  await visit(page, 'Availability settings');
  const from = page.getByLabel('Monday start 1');
  const copy = button(page, 'Copy hours from Monday');
  await expect(copy).toBeVisible();

  for (const width of [1440, 1024, 375]) {
    await page.setViewportSize({ width, height: 844 });

    const controls = [
      from,
      page.getByLabel('Monday end 1'),
      copy,
      button(page, 'Remove interval 1 for Monday'),
      button(page, 'Add interval for Monday'),
    ];

    const heights = await Promise.all(
      controls.map((c) => c.evaluate((e) => e.getBoundingClientRect().height)),
    );

    expect(new Set(heights).size).toBe(1);

    const row =
      width === 375 ? page.getByRole('switch', { name: 'Monday' }) : from;

    const center = async (c: typeof from) =>
      c.evaluate((e) => {
        const r = e.getBoundingClientRect();
        return r.y + r.height / 2;
      });

    expect(Math.abs((await center(row)) - (await center(copy)))).toBeLessThan(
      2,
    );
  }

  await page.getByText('Booking rules', { exact: true }).click();
  const cap = page.getByLabel('Daily limit (0 off)');
  await cap.fill('32768');
  await expect(cap).toHaveAttribute('aria-invalid', 'true');
  await expect(button(page, 'Save schedule')).toBeDisabled();
  await cap.fill('32767');
  await expect(button(page, 'Save schedule')).toBeEnabled();
  await cap.fill('0');
  const days = page.getByLabel('Booking window (days)');
  await days.fill('0');
  await expect(page.getByText('Same-day bookings only')).toBeVisible();
  await days.fill('365');
  const interval = page.getByLabel('Slot interval (min)');
  await interval.fill('');
  await expect(button(page, 'Save schedule')).toBeDisabled();
  await interval.fill('60');
  await page.getByLabel('Minimum notice (min)').fill('1800');
  await expect(page.getByText(/1800 min notice/)).toBeVisible();
  await button(page, 'Save schedule').click();
  await expect(page.getByText('Schedule saved')).toBeVisible();

  const preview = page
    .getByRole('heading', { name: 'Saved availability' })
    .locator('..');

  await expect(preview.getByText('3:00 PM', { exact: true })).toBeVisible();
  await expect(preview.getByText('9:00 AM', { exact: true })).toHaveCount(0);
  await expect(preview.getByText('3:30 PM', { exact: true })).toHaveCount(0);
  await accessible(page);
});

test('recurrence and date controls fit on a phone and invalid drafts cannot submit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await visit(page, 'Recurring sessions');
  const field = page.getByRole('textbox', { name: /First session/ });
  await expect(field).toBeVisible();

  const controls = [
    field,
    button(page, 'Calendar for First session'),
    page.getByRole('combobox', { name: 'Frequency' }),
    page.getByLabel('Occurrences', { exact: true }),
  ];

  const heights = await Promise.all(
    controls.map((c) => c.evaluate((e) => e.getBoundingClientRect().height)),
  );

  expect(new Set(heights).size).toBe(1);
  await accessible(page);
  await field.fill('2027-03-28T01:30');
  await expect(button(page, 'Create series')).toBeDisabled();
  await field.fill('2027-03-28T10:30');
  await expect(button(page, 'Create series')).toBeEnabled();
  await page.getByLabel('Occurrences', { exact: true }).fill('1');
  await expect(button(page, 'Create series')).toBeDisabled();
});

test('uncertain cancellation keeps one recovery path and the original command', async ({
  page,
}) => {
  const writes: string[] = [];

  page.on('request', (r) => {
    if (r.url().endsWith('/api/calendar-demo')) {
      const { op, data } = r.postDataJSON();
      if (data?.action === 'cancel') writes.push(op + ' ' + data.key);
    }
  });

  await visit(page, 'Sales consultation');
  await review(page);
  await button(page, 'Confirm booking').click();
  await expect(button(page, 'Cancel booking')).toBeVisible();
  await page.getByText('Demo controls', { exact: true }).click();
  await button(page, 'Lose next response').click();
  await button(page, 'Cancel booking').click();
  await button(page, 'Confirm cancel booking').click();
  await expect(button(page, 'Check reservation')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await button(page, 'Check reservation').click();

  await expect(
    page.getByRole('heading', { name: 'Booking cancelled' }),
  ).toBeVisible();

  expect(writes).toHaveLength(2);
  expect(writes[1]).toBe(writes[0]!.replace('write ', 'check '));
});

test('moving and browsing dates stay separate and loading never claims an empty agenda', async ({
  page,
}) => {
  await visit(page, 'Week');
  await button(page, 'Move Discovery').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /Next Month/i }).click();
  await expect(dialog.locator('input[type=date]')).toHaveValue('2027-01-11');
  await dialog.locator('input[type=date]').fill('2027-03-08');
  await expect(dialog.getByText('March 2027')).toBeVisible();
  await button(page, 'Cancel').click();
  await choose(page, 'Calendar view', 'Agenda');
  await button(page, 'Loading').click();

  await expect(
    page.getByRole('status').filter({ hasText: 'Loading' }),
  ).toBeVisible();

  await expect(page.getByText('No events in this range')).toHaveCount(0);
  await expect(button(page, 'Move Discovery')).toHaveCount(0);
});

test('a lost hold reconciles once and keeps the deadline across views', async ({
  page,
}) => {
  const start = Date.now();
  await page.clock.setFixedTime(start);
  let writes = 0;

  await page.route('**/api/calendar-demo', async (route) => {
    const { op, data } = route.request().postDataJSON();

    if (op === 'write' && data.action === 'hold') {
      writes++;
      await route.fetch();
      await route.abort('failed');
      return;
    }

    await route.continue();
  });

  await visit(page, 'Scheduling controls');
  await choose(page, 'Scheduling component', 'BookingHold');
  await button(page, 'Hold first available seat').click();
  await expect(button(page, 'Hold first available seat')).toHaveCount(0);
  await button(page, 'Check reservation').click();
  await expect(page.getByRole('timer')).toHaveText('5:00');
  await choose(page, 'Scheduling component', 'BookingDetails');
  await page.clock.setFixedTime(start + 65000);
  await choose(page, 'Scheduling component', 'BookingWidget');
  await expect(page.getByRole('timer')).toHaveText('3:55');
  expect(writes).toBe(1);
});

test('arrow keys recover off-step times in both directions', async ({
  page,
}) => {
  await visit(page, 'Playground');
  await page.getByText('Date and time controls', { exact: true }).click();
  const time = page.getByLabel('Time', { exact: true });
  await time.fill('10:07');
  await time.press('ArrowUp');
  await expect(time).toHaveValue('10:15');
  await time.fill('10:07');
  await time.press('ArrowDown');
  await expect(time).toHaveValue('10:00');
});

test('a lost settings response reloads the committed hours and rules before further edits', async ({
  page,
}) => {
  let writes = 0;

  await page.route('**/api/calendar-demo', async (route) => {
    if (route.request().postDataJSON().op === 'settings') {
      writes++;

      if (writes === 1) {
        await route.fetch();
        await route.abort('failed');
        return;
      }
    }

    await route.continue();
  });

  await visit(page, 'Availability settings');
  const start = page.getByLabel('Monday start 1');
  await start.fill('10:00');
  await page.getByText('Booking rules', { exact: true }).click();
  const cap = page.getByLabel('Daily limit (0 off)');
  await cap.fill('3');
  const save = button(page, 'Save schedule');
  await save.click();
  await expect(button(page, 'Reload saved settings')).toBeVisible();
  await expect(save).toHaveCount(0);
  await button(page, 'Reload saved settings').click();
  await expect(page.getByText('Latest schedule loaded')).toBeVisible();
  await expect(start).toHaveValue('10:00');
  await expect(cap).toHaveValue('3');
  expect(writes).toBe(1);
  await start.fill('10:30');
  await save.click();
  await expect(page.getByText('Schedule saved')).toBeVisible();
  expect(writes).toBe(2);
});

const overlaySwitch = (page: Page) =>
  page.getByRole('switch', { name: 'Overlay my calendar' });

test('personal overlay compares calendars privately through booking and rescheduling', async ({
  page,
}) => {
  const requests: string[] = [];

  page.on('request', (r) => {
    if (r.url().endsWith('/api/calendar-demo'))
      requests.push(r.postData() ?? '');
  });

  await visit(page, 'Sales consultation');
  const nine = button(page, '9:00 AM');
  await expect(nine).toBeVisible();
  const reads = requests.length;
  await expect(overlaySwitch(page)).not.toBeChecked();
  await overlaySwitch(page).press('Space');
  await expect(nine).toHaveAccessibleDescription('Overlaps Design review');
  await accessible(page);

  await expect(button(page, '9:30 AM')).toHaveAccessibleDescription(
    'Overlaps Design review',
  );

  await expect(button(page, '10:00 AM')).not.toHaveAttribute('title');
  await button(page, '2 calendars').click();
  await page.getByRole('switch', { name: 'Work', exact: true }).click();
  await expect(page.getByText('School pickup', { exact: true })).toBeVisible();
  await expect(nine).not.toHaveAttribute('title');
  await page.getByRole('switch', { name: 'Work', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(nine).toHaveAccessibleDescription('Overlaps Design review');
  await button(page, 'Compare week').click();
  const monday = page.getByRole('region', { name: 'Mon, Jan 11' });
  await expect(monday).toContainText('10 of 14 clear');

  await expect(page.getByRole('region', { name: 'Fri, Jan 15' })).toContainText(
    '0 of 14 clear',
  );

  await expect(page.getByRole('region', { name: 'Thu, Jan 14' })).toContainText(
    '14 of 14 clear',
  );

  expect(requests).toHaveLength(reads);
  await capture(page, 'overlay');
  await accessible(page);
  await monday.getByRole('button', { name: '9:00 AM', exact: true }).click();
  await expect(page.getByText(/Overlaps Design review/)).toBeVisible();
  await page.getByLabel('Your name').fill('Alex Doe');
  await page.getByLabel('Email', { exact: true }).fill('alex@example.org');
  await button(page, 'Review booking').click();
  await expect(page.getByText(/Overlaps Design review/)).toBeVisible();
  await button(page, 'Confirm booking').click();
  await button(page, 'Reschedule').click();

  await expect(button(page, '9:30 AM')).toHaveAccessibleDescription(
    'Overlaps Design review',
  );

  await button(page, '9:30 AM').click();

  await expect(page.getByRole('dialog')).toContainText(
    'Overlaps Design review',
  );

  await button(page, 'Confirm reschedule').click();
  await expect(page.getByText(/9:30 AM – 10:00 AM/)).toBeVisible();

  expect(requests.join(' ')).not.toMatch(
    /Design review|School pickup|calendarId|overlay|sample-guest|personalSchedule/,
  );
});

test('personal overlay handles outages, stale reads, changed access and mobile weeks', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await visit(page, 'Sales consultation');
  await page.getByText('Demo controls', { exact: true }).click();
  await button(page, 'Fail next calendar read').click();
  await overlaySwitch(page).click();
  await expect(button(page, 'Retry calendar')).toBeVisible();
  await expect(button(page, '9:00 AM')).toBeEnabled();
  await button(page, 'Retry calendar').click();
  await expect(page.getByText('Design review', { exact: true })).toBeVisible();
  await button(page, 'Compare week').click();
  await accessible(page);

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);

  await button(page, 'Next week').click();
  await expect(page.getByText('Design review', { exact: true })).toHaveCount(0);
  await button(page, 'Previous week').click();
  await expect(page.getByText('Design review', { exact: true })).toBeVisible();
  await expect(page.getByText('Busy', { exact: true })).toHaveCount(0);
  await button(page, 'Reset calendar access').click();
  await expect(overlaySwitch(page)).not.toBeChecked();
  await expect(page.getByText('Design review', { exact: true })).toHaveCount(0);
  await overlaySwitch(page).click();
  await overlaySwitch(page).click();
  await expect(overlaySwitch(page)).not.toBeChecked();
  await button(page, 'By date').click();
  await button(page, 'Time zone UTC').click();
  await page.getByLabel('Find time zone').fill('Singapore');
  await page.getByRole('button', { name: /Asia\/Singapore/ }).click();
  await overlaySwitch(page).click();

  await expect(button(page, '5:00 PM')).toHaveAccessibleDescription(
    'Overlaps Design review',
  );

  await darkTheme(page);
  await accessible(page);
});

test('personal overlay also works in a standalone slot picker', async ({
  page,
}) => {
  await visit(page, 'Scheduling controls');
  await choose(page, 'Scheduling component', 'TimeSlotPicker');
  await overlaySwitch(page).click();
  await expect(page.getByText('Design review', { exact: true })).toBeVisible();
  const slot = page.getByRole('button', { name: /9:00 AM/ }).first();

  await expect(slot).toHaveAccessibleDescription(
    '2 seats left · Overlaps Design review',
  );

  await slot.click();
  await expect(slot).toHaveAttribute('aria-pressed', 'true');
  await overlaySwitch(page).click();
  await expect(slot).not.toHaveAttribute('title');
  await expect(slot).toHaveAttribute('aria-pressed', 'true');
});

test('room hours restrict drag, selection and dialog movement across lunch', async ({
  page,
}) => {
  await visit(page, 'Playground');
  await button(page, 'Room hours').click();

  const cell = (x: number, y: number) =>
    page.locator('[data-coordinate="' + x + '-' + y + '"]');

  await expect(cell(0, 6)).toHaveCount(0);
  await expect(cell(1, 6)).toBeVisible();
  await cell(0, 5).press('ArrowDown');
  await expect(cell(0, 8)).toBeFocused();
  await cell(0, 8).press('ArrowUp');
  await expect(cell(0, 5)).toBeFocused();
  await cell(0, 5).dragTo(cell(0, 8));
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await expect(page.locator('[data-slot=calendar-status]')).toHaveText(
    'This time is unavailable.',
  );

  const handle = button(page, 'Move Discovery');
  await handle.dragTo(cell(0, 5));

  await expect(page.locator('[data-slot=calendar-status]')).toHaveText(
    'This time is unavailable.',
  );

  await handle.press('Enter');
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type=time]').fill('11:30');
  await expect(button(page, 'Save move')).toBeDisabled();
  await choose(page, 'Resource', 'East room');
  await button(page, 'Save move').click();

  await expect(page.locator('[data-slot=calendar-status]')).toHaveText(
    'Discovery moved',
  );

  await cell(1, 7).press('Enter');
  await page.getByLabel('Title', { exact: true }).fill('East lunch');
  await button(page, 'Save event').click();
  await expect(button(page, 'Move East lunch')).toBeVisible();
});

test('keyboard slot selection still works after cancelling a pointer drag', async ({
  page,
}) => {
  await visit(page, 'Playground');
  await button(page, 'Room hours').click();
  const cell = page.locator('[data-coordinate="1-1"]');
  const box = (await cell.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 10, box.y + box.height + 10, { steps: 4 });
  await page.keyboard.press('Escape');
  await page.mouse.up();

  await expect(page.locator('[data-slot=calendar-status]')).toHaveText(
    'Move cancelled',
  );

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await cell.press('Enter');

  await expect(
    page.getByRole('heading', { name: 'Event details' }),
  ).toBeVisible();
});

for (const permission of [
  'Fixed duration',
  'West room only',
  'Keep assigned room',
]) {
  test(
    'an open move respects a live policy change · ' + permission,
    async ({ page }) => {
      await visit(page, 'Playground');
      await button(page, 'Room hours').click();
      const policy = page.getByLabel(permission, { exact: true });
      const grip = button(page, 'Move Discovery');
      await grip.press('Enter');

      if (permission === 'Fixed duration')
        await page
          .getByRole('dialog')
          .getByLabel('Duration in minutes')
          .fill('45');
      else {
        await choose(page, 'Resource', 'East room');

        await expect(
          page.getByRole('combobox', { name: 'Resource', exact: true }),
        ).toContainText('East room');
      }

      await expect(button(page, 'Save move')).toBeEnabled();
      // Simulate an external policy refresh while the modal remains open.
      await policy.dispatchEvent('click');
      await expect(policy).toBeChecked();
      await expect(button(page, 'Save move')).toBeDisabled();

      await expect(page.getByRole('dialog').getByRole('alert')).toHaveText(
        'This time is unavailable.',
      );

      await page.getByRole('dialog').locator('input[type=time]').press('Enter');
      await expect(page.getByRole('dialog')).toBeVisible();
      await button(page, 'Cancel').click();
      await grip.press('Enter');
      await expect(button(page, 'Save move')).toBeEnabled();
      await button(page, 'Save move').click();

      await expect(page.locator('[data-slot=calendar-status]')).toHaveText(
        'Discovery moved',
      );
    },
  );
}

test('Sunday booking week aligns the private overlay and available dates', async ({
  page,
}) => {
  await visit(page, 'Capacity class');
  await page.getByText('Demo controls', { exact: true }).click();
  await page.getByLabel('Sunday-first weeks').check();
  await overlaySwitch(page).click();
  await button(page, 'Compare week').click();

  await expect(
    page.getByRole('region', { name: 'Weekly openings' }),
  ).toContainText(/Jan 10/);

  await expect(
    page.getByRole('region', { name: 'Weekly openings' }),
  ).toContainText(/Jan 16/);
});
