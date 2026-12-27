import { expect, test, type Page } from '@playwright/test';

const marketing = process.env.MARKETING_URL;
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

test('search, switch examples, edit the installation prompt and copy a starter', async ({
  page,
}) => {
  await page.goto('/');
  await button(page, 'Search').click();
  const input = page.getByRole('searchbox');
  await input.fill('Studio equipment');
  await input.press('Enter');
  await expect(page).toHaveURL(/examples\/studio-booking\/?$/);
  await expect(button(page, '9:00 AM').first()).toBeVisible();
  // A missing component stylesheet stacks every day and slot in a single column.
  const first = await button(page, '9:00 AM').first().boundingBox();
  const second = await button(page, '10:00 AM').first().boundingBox();
  expect(first?.y).toBe(second?.y);
  expect(second!.x).toBeGreaterThan(first!.x);
  await button(page, 'AI prompt').click();
  const area = page.getByLabel('Integration prompt');
  await expect(area).toHaveValue(
    /npx @makerkit\/cli plugins add entity-picker properties timeline calendar/,
  );
  await area.fill('Use our clinic staff and rooms.');
  await button(page, 'Copy prompt').click();
  await expect(page.getByText('Copied to clipboard')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'Use our clinic staff and rooms.',
  );
  await page.keyboard.press('Escape');
  await page.getByLabel('Choose example').selectOption({ label: 'Clinic' });
  await expect(
    page.getByRole('heading', { name: 'Clinic', exact: true }),
  ).toBeVisible();
  await button(page, 'Copy code').click();
  await expect(button(page, 'Copied')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    '@kit/calendar',
  );
});

test('mobile component and example navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of [
    '/',
    '/examples',
    '/components/data-table',
    '/examples/lead-routing',
    '/embed/workflow-builder-kanban-transitions',
    '/embed/contact-import',
  ]) {
    await page.goto(route);
    if (!['/', '/examples'].includes(route))
      await expect(page.locator('[data-ready]')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  }
  await button(page, 'Use sample data').click();
  await expect(page.getByText('Match your columns')).toBeVisible();
});

test.describe('MakerKit marketing site', () => {
  test.skip(!marketing, 'Set MARKETING_URL to exercise both local sites');
  test('a booking conflict preserves the guest, then reset opens a clean session', async ({
    page,
  }) => {
    await page.goto(marketing + '/ui');
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await expect(page.locator('iframe[src*="/embed/"]')).toHaveCount(1);
    // Usage docs may open on the UI site. Examples must stay embedded.
    const uiLinks = page.locator(
      'a[href*="ui.makerkit.dev"], a[href*=":4321"]',
    );
    expect(
      await uiLinks.evaluateAll((links) =>
        links.map((link) => new URL((link as HTMLAnchorElement).href).pathname),
      ),
    ).toEqual(['/docs', '/docs/calendar']);
    const frame = page.frameLocator('iframe[title*="Studio booking"]');
    const click = async (name: string) =>
      frame.getByRole('button', { name, exact: true }).first().click();
    await expect(page.getByText('Loading example…')).toHaveCount(0);
    await expect(
      frame.getByRole('button', { name: 'Competing reservation' }),
    ).toBeVisible();
    await expect(frame.locator('html')).not.toHaveClass(/dark/);
    await expect(frame.getByText('Staff calendar')).toHaveCount(0);
    await expect(frame.getByRole('navigation', { name: 'Main' })).toHaveCount(
      0,
    );
    await button(page, 'Toggle full screen').click();
    await expect(page.locator(':fullscreen')).toHaveCount(1);
    await expect(button(page, 'Walkthrough')).toHaveCount(0);
    await expect(button(page, 'Edit AI prompt')).toHaveCount(0);
    const bounds = await page
      .locator('iframe[title*="Studio booking"]')
      .boundingBox();
    expect(bounds!.height).toBeGreaterThan(page.viewportSize()!.height - 100);
    await button(page, 'Toggle full screen').click();
    await expect(page.locator(':fullscreen')).toHaveCount(0);
    await click('Competing reservation');
    await click('9:00 AM');
    await frame.getByLabel('Your name').fill('Alex Doe');
    await frame.getByLabel('Email', { exact: true }).fill('alex@example.org');
    await button(page, 'Switch preview to dark mode').click();
    await expect(frame.locator('html')).toHaveClass(/dark/);
    await expect(frame.getByLabel('Your name')).toHaveValue('Alex Doe');
    await click('Review booking');
    await click('Request booking');
    await expect(frame.getByText(/was just taken/)).toBeVisible();
    await click('10:00 AM');
    await expect(frame.getByText('Alex Doe', { exact: true })).toBeVisible();
    await button(page, 'Restart example').click();
    await expect(
      frame.getByRole('button', { name: '9:00 AM', exact: true }).first(),
    ).toBeVisible();
    await expect(frame.locator('html')).toHaveClass(/dark/);
    await button(page, 'Switch preview to light mode').click();
    await expect(frame.locator('html')).not.toHaveClass(/dark/);
    await Promise.all([
      page.waitForEvent('framenavigated', (f) =>
        f.url().includes('/embed/studio-booking'),
      ),
      frame.locator('html').evaluate(() => location.reload()),
    ]);
    await expect(
      frame.getByRole('button', { name: 'Competing reservation' }),
    ).toBeVisible();
    await expect(page.getByText('Loading example…')).toHaveCount(0);
    await expect(frame.locator('html')).not.toHaveClass(/dark/);
    await expect(page.locator('html')).toHaveClass(/dark/);
    await button(page, 'Walkthrough').click();
    await expect(button(page, 'Next step')).toBeVisible();
    await button(page, 'Try live example').click();
    await button(page, 'Edit AI prompt').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'CSV import' }).click();
    const csv = page.frameLocator('iframe[title*="Contact import"]');
    await csv.getByRole('button', { name: 'Use sample data' }).click();
    await expect(csv.getByText('Match your columns')).toBeVisible();
    await expect(csv.getByText('Demo controls', { exact: true })).toHaveCount(
      0,
    );
    await expect(csv.locator('html')).not.toHaveClass(/dark/);
    await page.getByRole('tab', { name: 'Studio booking' }).click();
    await page.getByRole('tab', { name: 'CSV import' }).click();
    await expect(csv.getByText('Match your columns')).toBeVisible();
  });
  test('a visitor can try every component inside the marketing site', async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.goto(marketing + '/ui');
    await expect(
      page.getByRole('heading', { name: 'Build a studio booking app' }),
    ).toBeVisible();
    await page.getByRole('tab', { name: 'Lead routing' }).click();
    await expect(
      page.getByRole('heading', { name: 'Build a lead routing workflow' }),
    ).toBeVisible();
    await page.getByRole('tab', { name: 'CSV import' }).click();
    await expect(
      page.getByRole('heading', { name: 'Build a CRM importer' }),
    ).toBeVisible();
    const items = page.locator('#components').getByRole('button');
    await expect(items).toHaveCount(14);
    for (const item of await items.all()) {
      await item.click();
      const dialog = page.getByRole('dialog');
      const frame = dialog.frameLocator('iframe');
      await expect(frame.locator('[data-ready]').first()).toBeVisible();
      await expect(frame.locator('html')).not.toHaveClass(/dark/);
      await expect(
        frame.getByRole('button', { name: 'Toggle dark mode' }),
      ).toHaveCount(0);
      await dialog
        .getByRole('button', { name: 'Switch preview to dark mode' })
        .click();
      await expect(frame.locator('html')).toHaveClass(/dark/);
      await dialog.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(dialog).toBeHidden();
    }
    await expect(page).toHaveURL(marketing + '/ui#contact-import');
  });
  test('both Stack pages load the intended feature', async ({ page }) => {
    await page.goto(marketing + '/stack/forms');
    const lead = page.frameLocator('iframe[title*="Lead routing"]');
    await lead
      .locator('.react-flow__node')
      .filter({ hasText: 'Qualify lead' })
      .click();
    await lead.getByLabel('Threshold (USD)').fill('9000');
    await expect(
      lead.getByRole('status').filter({ hasText: 'No → Add to review queue' }),
    ).toBeVisible();
    await page.goto(marketing + '/stack/booking');
    await expect(
      page
        .frameLocator('iframe[title*="Studio booking"]')
        .getByRole('button', { name: '9:00 AM', exact: true })
        .first(),
    ).toBeVisible();
  });
});

test('the visitor can retry a busy booking demo', async ({ page }) => {
  await page.route(
    '**/api/calendar-demo',
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await page.goto('/embed/studio-booking');
  await button(page, 'Start again').click();
  await expect(button(page, '9:00 AM').first()).toBeVisible();
});

test('booking sessions remain separate when more visitors arrive', async ({
  request,
  baseURL,
}) => {
  const post = (op: string, token?: string, origin = baseURL!) =>
    request.post('/api/calendar-demo', {
      data: { op, token },
      headers: { origin },
    });
  expect((await post('init', undefined, 'https://example.org')).status()).toBe(
    403,
  );
  const tokens = new Set<string>();
  for (let i = 0; i < 17; i++) {
    const res = await post('init');
    expect(res.ok()).toBe(true);
    tokens.add((await res.json()).token);
  }
  expect(tokens.size).toBe(17);
  expect((await post('read-settings', [...tokens][0])).ok()).toBe(true);
  expect((await post('read-settings', 'invalid')).status()).toBe(410);
});

test('embeds default to light independently of browser and saved catalog theme', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() => localStorage.setItem('ui-theme', 'dark'));
  await page.goto('/embed/contact-import');
  await expect(button(page, 'Use sample data')).toBeVisible();
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  await page.goto('/embed/contact-import?theme=dark');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
  await page.goto('/examples/contact-import');
  await expect(page.locator('html')).toHaveClass(/dark/);
});
