import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page, type Locator } from '@playwright/test';

const lane = (page: Page, id: string) =>
  page.locator('[data-column="' + id + '"]');

const handle = (page: Page, id = '0') =>
  page.locator('[data-handle="' + id + '"]');

async function choose(page: Page, name: string, value: string) {
  await page.getByRole('combobox', { name, exact: true }).click();
  await page.getByRole('option', { name: value, exact: true }).click();
}

const scenario = (page: Page, value: string) => choose(page, 'Scenario', value);
const errors = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const issues: string[] = [];
  errors.set(page, issues);
  page.on('pageerror', (e) => issues.push(e.message));

  page.on('console', (msg) => {
    if (/invalid hook|hydration failed/i.test(msg.text()))
      issues.push(msg.text());
  });

  const response = await page.goto('/kanban', {
    waitUntil: 'domcontentloaded',
  });

  expect(response?.status()).toBe(200);

  if (process.env.CUSTOM)
    await expect(page.locator('[data-customer=deal]').first()).toBeVisible();

  await expect(page.locator('[data-ready=true]')).toBeVisible();
  await expect(page.locator('[data-board]')).toHaveCSS('display', 'flex');
});

test.afterEach(({ page }) => {
  expect(errors.get(page)).toEqual([]);
});

async function move(page: Page, to = 'Qualified') {
  await handle(page).press('Enter');
  await choose(page, 'Column', to);
  await page.getByRole('button', { name: 'Move', exact: true }).press('Enter');
}

async function point(locator: Locator, portion = 0.5) {
  const rect = await locator.boundingBox();
  if (!rect) throw Error('Missing target');
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height * portion };
}

async function drag(page: Page, target: Locator, portion: number) {
  const start = await point(handle(page));
  const end = await point(target, portion);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 18 });
  await page.mouse.up();
}

test('keyboard move restores focus and persists after reload', async ({
  page,
}) => {
  await handle(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('combobox', { name: 'Column' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: 'Lead' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('option', { name: 'Qualified' })).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('combobox', { name: 'Column' })).toContainText(
    'Qualified',
  );

  await expect(page.getByRole('combobox', { name: 'Column' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: 'Position' })).toBeFocused();
  await page.keyboard.press('Tab');

  await expect(
    page.getByRole('button', { name: 'Cancel', exact: true }),
  ).toBeFocused();

  await page.keyboard.press('Tab');

  await expect(
    page.getByRole('button', { name: 'Move', exact: true }),
  ).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page.getByText('Fjord Labs moved to Qualified')).toBeVisible();
  await expect(handle(page)).toBeFocused();
  await page.reload();

  await expect(
    lane(page, 'Qualified').locator('[data-card]').first(),
  ).toHaveAttribute('data-card', '0');
});

test('selects filter recruiters and place moves at a chosen anchor', async ({
  page,
}) => {
  await handle(page).click();
  await choose(page, 'Column', 'Qualified');
  await choose(page, 'Position', 'After Northstar');
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(page.getByText('Fjord Labs moved to Qualified')).toBeVisible();

  await expect(
    lane(page, 'Qualified').locator('[data-card]').nth(1),
  ).toHaveAttribute('data-card', '0');

  await page.getByRole('button', { name: 'Recruiting' }).click();
  const cards = page.locator('[data-card]');
  const initial = await cards.count();
  await choose(page, 'Recruiter', 'Ada Lin');
  expect(await cards.count()).toBeGreaterThan(0);
  expect(await cards.count()).toBeLessThan(initial);
  await choose(page, 'Recruiter', 'All recruiters');
  await expect(cards).toHaveCount(initial);
});

test('pointer reorders then crosses stages', async ({ page }) => {
  await drag(page, page.locator('[data-card="6"]'), 0.8);

  await expect(
    lane(page, 'Lead').locator('[data-card]').nth(1),
  ).toHaveAttribute('data-card', '0');

  await expect(page.getByText('Fjord Labs moved to Lead')).toBeVisible();
  await drag(page, page.locator('[data-card="1"]'), 0.2);
  await expect(page.getByText('Fjord Labs moved to Qualified')).toBeVisible();

  await expect(
    lane(page, 'Qualified').locator('[data-card]').first(),
  ).toHaveAttribute('data-card', '0');
});

test('mouse drag opens a live slot, updates totals and cancels without saving', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const source = lane(page, 'Lead');
  const target = lane(page, 'Qualified');
  const first = target.locator('[data-card="1"]');
  const start = await point(source.locator('strong').first());
  const end = await point(first, 0.2);
  const y = await point(first);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 14 });
  await expect(target.locator('[data-placeholder]')).toBeVisible();
  await expect(page.locator('[data-lifted]')).toBeVisible();
  const overlay = page.locator('[data-slot=kanban-drag-overlay]');
  await expect(overlay).toContainText('Fjord Labs');
  await expect(overlay.locator('button')).toHaveCount(0);
  await expect(page.locator('[data-card="0"]')).toHaveCount(1);
  await expect(source.locator('header')).toContainText('$120,000');
  await expect(target.locator('header')).toContainText('$90,000');
  expect((await point(first)).y).toBeGreaterThan(y.y + 80);
  const lower = await point(first, 0.8);
  await page.mouse.move(lower.x, lower.y, { steps: 10 });

  await expect(target.locator('[data-card]').nth(1)).toHaveAttribute(
    'data-card',
    '0',
  );

  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('[data-board] [data-placeholder]')).toHaveCount(0);

  await expect(source.locator('[data-card]').first()).toHaveAttribute(
    'data-card',
    '0',
  );

  await expect(target.locator('header')).toContainText('$72,000');
  await expect(handle(page)).toBeFocused();
  await expect(page.getByText(/Fjord Labs moved/)).toHaveCount(0);
});

test('an empty lane previews the first card before drop', async ({ page }) => {
  await scenario(page, 'Empty column');
  const target = lane(page, 'Qualified');
  await expect(target.getByText('No cards')).toBeVisible();
  const start = await point(handle(page));
  const end = await point(target, 0.25);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 15 });
  await expect(target.locator('[data-placeholder]')).toBeVisible();
  await expect(target.getByText('No cards')).toHaveCount(0);
  await page.mouse.up();
  await expect(page.getByText('Fjord Labs moved to Qualified')).toBeVisible();
  await expect(target.locator('[data-card]')).toHaveCount(1);
});

test('restricted actions, review and independent pages', async ({ page }) => {
  await lane(page, 'Lead').getByText('Load more').click();
  await expect(lane(page, 'Lead').locator('[data-card]')).toHaveCount(4);
  await moveWithDismiss(page);
  await scenario(page, 'Restricted');
  await expect(handle(page)).toHaveCount(0);
  await scenario(page, 'Default');
  await page.getByText('Delivery', { exact: true }).click();
  await handle(page).click();
  await page.getByRole('combobox', { name: 'Column' }).click();
  await expect(page.getByRole('option', { name: 'Planned' })).toBeVisible();
  await expect(page.getByRole('option', { name: 'Done' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByLabel('Actions for Audit checkout redirects').click();
  await page.getByText('Assign to Ada').click();
  await page.getByText('Recruiting', { exact: true }).click();
  await expect(handle(page, '4')).toHaveCount(0);
});

async function moveWithDismiss(page: Page) {
  page.once('dialog', (popup) => popup.dismiss());
  await move(page, 'Lost');
  await expect(page.getByText('Move cancelled')).toBeVisible();
}

test('pending lock, rejection, revalidation and unknown outcome', async ({
  page,
}) => {
  for (const name of [
    'Concurrent changes',
    'Server rejection',
    'Failed move',
  ]) {
    await scenario(page, name);
    await move(page);

    await expect(
      lane(page, 'Qualified').locator('[aria-busy=true]'),
    ).toBeVisible();

    await expect(handle(page, '1')).toHaveAttribute('aria-disabled', 'true');

    await expect(
      page.getByText(
        name === 'Failed move' ? /Could not confirm/ : /Move refused/,
      ),
    ).toBeVisible();

    await expect(lane(page, 'Lead').locator('[data-card="0"]')).toBeVisible();

    if (name === 'Concurrent changes')
      await expect(page.getByText('Updated by Ada')).toBeVisible();
  }
});

test('scroll during drag and keep the thousand-record DOM bounded', async ({
  page,
}) => {
  await scenario(page, '1,000 records');
  await expect(page.locator('[data-card]')).toHaveCount(120);
  const start = await point(handle(page));
  const board = page.locator('[data-board]');
  const end = await board.boundingBox();
  if (!end) throw Error('Missing board');
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width - 6, start.y + 60, { steps: 16 });

  await expect
    .poll(() => board.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(10);

  await page.keyboard.press('Escape');
});

test('accessibility and card details', async ({ page }) => {
  await page.locator('[data-card="0"] button').first().click();
  await expect(page.getByText(/Annual contract/)).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const result = await new AxeBuilder({ page })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();

  expect(
    result.violations.map((v) => [
      v.id,
      v.nodes.slice(0, 2).map((n) => n.failureSummary),
    ]),
  ).toEqual([]);
});

test.describe('mobile', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('touch move', async ({ page }) => {
    await handle(page).tap();
    await page.getByRole('combobox', { name: 'Column' }).tap();
    await page.getByRole('option', { name: 'Qualified' }).tap();
    await page.getByRole('button', { name: 'Move', exact: true }).tap();
    await expect(page.getByText('Fjord Labs moved to Qualified')).toBeVisible();
  });
});

test('visual examples', async ({ page }) => {
  await page.evaluate(() => document.fonts.ready);

  for (const example of ['Pipeline', 'Delivery', 'Recruiting']) {
    await page.getByRole('button', { name: example, exact: true }).click();

    await expect(page.locator('main').first()).toHaveScreenshot(
      example + '.png',
    );
  }

  await page.getByLabel('Toggle dark mode').click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.setViewportSize({ width: 390, height: 844 });

  await expect(page.locator('main').first()).toHaveScreenshot(
    'mobile-dark.png',
  );
});

test('empty, loading, retry, read-only and long content', async ({ page }) => {
  await scenario(page, 'Empty board');
  await expect(page.getByText('No cards')).toHaveCount(6);
  await scenario(page, 'Loading');
  await expect(lane(page, 'Qualified').getByText('Loading…')).toBeVisible();
  await scenario(page, 'Failed loading');
  await lane(page, 'Qualified').getByText('Retry').click();
  await expect(handle(page, '1')).toBeVisible();
  await scenario(page, 'Read only');
  await expect(page.locator('[data-handle]')).toHaveCount(0);
  await scenario(page, 'Long titles');
  const card = page.locator('[data-card="0"]');

  expect(await card.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );

  await scenario(page, 'Empty column');
  await move(page);
  await expect(page.getByText('Fjord Labs moved to Qualified')).toBeVisible();

  await expect(
    lane(page, 'Qualified').locator('[data-card="0"]'),
  ).toBeVisible();
});

async function touchMove(page: Page, fraction: number) {
  const cdp = await page.context().newCDPSession(page);

  await cdp.send('Emulation.setTouchEmulationEnabled', {
    enabled: true,
    maxTouchPoints: 1,
  });

  const start = await point(handle(page));
  const end = await point(page.locator('[data-card="1"]'), fraction);

  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [start],
  });

  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        {
          x: start.x + ((end.x - start.x) * i) / 12,
          y: start.y + ((end.y - start.y) * i) / 12,
        },
      ],
    });
  }

  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });

  await expect(page.getByText('Fjord Labs moved to Qualified')).toBeVisible();
}

test('touch drag on the grip moves the card', async ({ page }) => {
  await touchMove(page, 0.2);
});

test('touch drag on a custom grip respects pinned neighbors', async ({
  page,
}) => {
  await scenario(page, 'Pinned first card');
  await expect(handle(page)).toHaveText('Move');
  await touchMove(page, 0.85);

  await expect(
    lane(page, 'Qualified').locator('[data-card]').first(),
  ).toHaveAttribute('data-card', '1');
});

test('keyboard placement requires a new choice after the last loaded neighbor changes', async ({
  page,
}) => {
  const lead = lane(page, 'Lead');
  const more = lead.getByText('Load more');
  await expect(more).toBeVisible();
  await handle(page, '1').press('Enter');
  await choose(page, 'Position', 'After Linear Grove');
  // Simulate a response appending the next page while the dialog is open.
  await more.dispatchEvent('click');
  await expect(lead.locator('[data-card]')).toHaveCount(4);
  const save = page.getByRole('button', { name: 'Move', exact: true });
  await expect(save).toBeDisabled();
  await expect(page.getByText('Position changed. Choose again.')).toBeVisible();
  await choose(page, 'Position', 'After Linear Grove');
  await save.click();

  await expect(lead.locator('[data-card]').nth(3)).toHaveAttribute(
    'data-card',
    '1',
  );
});

test('a concurrent lane change cancels the active drag', async ({ page }) => {
  await page.clock.install();
  await scenario(page, 'Manager review');
  await page.getByText('Move the first card externally in 3s').click();
  const first = await point(handle(page));

  const end = await point(
    lane(page, 'Qualified').locator('[data-card="1"]'),
    0.15,
  );

  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 12 });

  await expect(
    lane(page, 'Qualified').locator('[data-placeholder]'),
  ).toBeVisible();

  await page.clock.fastForward(3100);

  await expect(lane(page, 'Proposal').locator('[data-card="0"]')).toBeVisible();
  await page.mouse.up();
  await expect(page.getByText('Approve move')).toHaveCount(0);
  await expect(page.locator('[data-placeholder]')).toHaveCount(0);
  await expect(lane(page, 'Proposal').locator('[data-card="0"]')).toBeVisible();
});

test('late approval after a scope change never starts a write', async ({
  page,
}) => {
  await scenario(page, 'Manager review');
  await move(page);
  const approve = page.getByRole('button', { name: 'Approve move' });
  await expect(approve).toBeEnabled();
  await page.getByRole('button', { name: 'Refresh access' }).click();
  await approve.click();
  await expect(approve).toHaveCount(0);
  await expect(page.getByText('Access revision 2 · 0 submitted')).toBeVisible();
  await move(page);
  await approve.click();
  await expect(page.getByText('Fjord Labs moved to Qualified')).toBeVisible();
  await expect(page.getByText('Access revision 2 · 1 submitted')).toBeVisible();
});

test('pinned first card excludes the first keyboard position', async ({
  page,
}) => {
  await scenario(page, 'Pinned first card');
  await expect(handle(page, '1')).toHaveCount(0);
  await expect(handle(page)).toHaveText('Move');
  await expect(handle(page)).toHaveAccessibleName('Move Fjord Labs');
  await handle(page).press('Space');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(handle(page)).toBeFocused();
  await handle(page).press('Enter');
  await expect(page.getByRole('combobox', { name: 'Column' })).toBeFocused();
  await choose(page, 'Column', 'Qualified');
  const position = page.getByRole('combobox', { name: 'Position' });
  await expect(position).toContainText('After Northstar');
  await page.getByRole('button', { name: 'Move', exact: true }).press('Enter');
  await expect(page.getByText('Fjord Labs moved to Qualified')).toBeVisible();

  await expect(
    lane(page, 'Qualified').locator('[data-card]').first(),
  ).toHaveAttribute('data-card', '1');
});

test('pinned first card blocks pointer placement and restores a partial count', async ({
  page,
}) => {
  await scenario(page, 'Pinned first card');
  const count = lane(page, 'Lead').locator('[data-slot=kanban-column-count]');
  const first = lane(page, 'Qualified').locator('[data-card="1"]');
  await expect(count).toHaveText('3+');
  const start = await point(handle(page));
  const before = await point(first, 0.15);
  const after = await point(first, 0.85);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(after.x, after.y, { steps: 12 });
  await expect(count).toHaveText('2+');
  await page.mouse.move(before.x, before.y, { steps: 8 });
  await expect(count).toHaveText('3+');
  await page.mouse.up();
  await expect(page.getByText('Move cancelled')).toBeVisible();
  await expect(lane(page, 'Lead').locator('[data-card="0"]')).toBeVisible();
});
