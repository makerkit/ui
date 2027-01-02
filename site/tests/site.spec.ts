import { expect, test, type Page } from '@playwright/test';

const formStudioEnabled = process.env.NEXT_PUBLIC_ENABLE_FORM_STUDIO === 'true';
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
    '@/components/calendar',
  );

  await button(page, 'MakerKit starter kit').click();
  await button(page, 'Copy code').click();

  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    '@kit/ui/plugins/calendar',
  );
});

test('featured prompts and setup guides match the components to install', async ({
  page,
}) => {
  await page.goto('/');

  const destinations = await page
    .locator('#features a')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')));

  expect(destinations).toEqual([
    '/screens',
    '/examples/agentic-coding-agent',
    '/examples/lead-routing',
    '/examples/studio-booking',
    '/examples/kanban-pipeline',
    '/examples/contact-import',
  ]);

  await button(page, 'AI prompt').click();
  const area = page.getByLabel('Integration prompt');

  await expect(area).toHaveValue(
    /plugins add filters entity-picker properties editor workflow-builder/,
  );

  await expect(area).toHaveValue(/7,500 lead/);
  await page.keyboard.press('Escape');

  await page.goto('/examples/shared-inbox');
  const setup = page.locator('#integration');

  const links = await setup
    .locator('dl a')
    .evaluateAll((items) =>
      items.map((item) => item.getAttribute('href')?.replace('/docs/', '')),
    );

  expect(links).toContain('inbox');
  expect(links).toContain('entity-picker');

  await expect(setup.locator('dl')).toContainText(
    'Assign tickets and choose a reviewer.',
  );

  await expect(setup.locator('pre code').first()).toHaveText(
    'npx shadcn@4.24.1 add ' + links.map((id) => '@makerkit/' + id).join(' '),
  );

  await expect(setup.locator('pre code').nth(1)).toHaveText(
    'npx @makerkit/cli plugins add ' + links.join(' '),
  );

  for (const method of ['shadcn Base UI', 'MakerKit starter kit']) {
    await button(page, method).click();
    await expect(button(page, method)).toHaveAttribute('aria-pressed', 'true');
    const command = setup.locator('pre:visible code').first();

    await expect(command).toHaveText(
      method === 'shadcn Base UI'
        ? /^npx shadcn@/
        : /^npx @makerkit\/cli plugins add /,
    );

    await button(page, 'Copy command').click();

    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      await command.textContent(),
    );
  }

  await button(page, 'AI prompt').click();
  await expect(area).toHaveValue(/cannot read the private note/);
});

test('kit and React prompts keep separate drafts for the same feature', async ({
  page,
}) => {
  for (const route of [
    '/examples/studio-booking',
    ...(marketing ? [marketing + '/ui#studio-booking'] : []),
  ]) {
    await page.goto(route);

    await button(
      page,
      route.startsWith('/') ? 'AI prompt' : 'Edit AI prompt',
    ).click();

    const editor = page.getByRole('dialog').getByRole('textbox');

    await expect(editor).toHaveValue(
      /plugins add entity-picker properties timeline calendar/,
    );

    await editor.fill('My kit draft');
    await button(page, 'Existing React app').click();
    await expect(editor).toHaveValue(/calendar#without-makerkit/);

    if (route.startsWith('http')) {
      await expect(editor).toHaveValue(
        /npx shadcn@4\.24\.1 add @makerkit\/entity-picker @makerkit\/properties @makerkit\/timeline @makerkit\/calendar/,
      );
    }

    await expect(editor).not.toHaveValue(/plugins add|npx @makerkit/);
    await editor.fill('My React app draft');
    await button(page, 'MakerKit starter kit').click();
    await expect(editor).toHaveValue('My kit draft');
    await button(page, 'Existing React app').click();
    await expect(editor).toHaveValue('My React app draft');
    await button(page, 'Copy prompt').click();

    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe('My React app draft');
  }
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

  test('the kit comparison matches registry targets for complete examples', async ({
    page,
  }) => {
    const readTargets = async (id: string) => {
      await page.goto('/docs/' + id);

      const registry = await page
        .locator('#with-makerkit p')
        .filter({ hasText: 'Registry targets' })
        .textContent();

      const targets = registry
        ?.split('·')[1]
        ?.split('. Check')[0]
        ?.trim()
        .split(', ');

      expect(targets?.length).toBeGreaterThan(0);
      return new Set(targets);
    };

    const booking = await readTargets('calendar');
    expect(booking.size).toBe(8);

    expect([...booking].some((name) => name.includes('React Router'))).toBe(
      false,
    );

    for (const id of [
      'inbox',
      'data-table',
      'kanban',
      'notification-center',
      'custom-dashboard',
      'file-manager',
      'global-search',
      'integration-center',
      'logic-engine',
      'document-builder',
      'approvals',
      'forms',
      ...(formStudioEnabled ? ['form-studio'] : []),
      'form-review',
      'metrics',
      'properties',
      'timeline',
      'entity-picker',
      'workflow-builder',
      'filters',
      'editor',
      'money-input',
      'importer',
    ]) {
      expect(await readTargets(id)).toEqual(booking);
    }

    await page.goto(marketing + '/ui#access');
    const targets = page.locator('#access li');
    await expect(targets).toHaveCount(booking.size);
    expect(new Set(await targets.allTextContents())).toEqual(booking);
  });

  test('inbox composition and editable clinic prompt with clipboard fallback', async ({
    page,
  }) => {
    await page.goto(marketing + '/ui#shared-inbox');
    const parts = page.locator('#examples dl dt');
    await expect(parts).toHaveCount(6);
    await expect(parts).toContainText(['Inbox', 'Entity Picker']);
    await button(page, 'Edit clinic prompt').click();
    const area = page.getByRole('dialog').getByRole('textbox');

    await expect(area).toHaveValue(
      /plugins add entity-picker properties timeline calendar/,
    );

    await expect(area).toHaveValue(/Test two clinicians/);
    await area.fill('Use our clinic records.');
    await button(page, 'Copy prompt').click();

    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe('Use our clinic records.');

    await page.evaluate(() => {
      Object.defineProperty(navigator.clipboard, 'writeText', {
        value: () => Promise.reject(new Error('Denied')),
      });
    });

    await button(page, 'Copy prompt').click();
    await expect(page.getByText(/Prompt selected/)).toBeVisible();
  });

  test('a booking conflict preserves the guest, then reset opens a clean session', async ({
    page,
  }) => {
    await page.goto(marketing + '/ui#studio-booking');
    await page.evaluate(() => document.documentElement.classList.add('dark'));

    await expect(page.locator('#examples iframe[src*="/embed/"]')).toHaveCount(
      1,
    );
    // Usage docs may open on the UI site. Examples must stay embedded.
    const uiLinks = page.locator(
      'a[href*="ui.makerkit.dev"], a[href*=":4321"]',
    );

    const urls = await uiLinks.evaluateAll((links) =>
      links.map((link) => {
        const url = new URL((link as HTMLAnchorElement).href);
        return url.pathname + url.hash;
      }),
    );

    await expect(
      page.locator('[data-track-links="ui-hero"]').getByRole('link', {
        name: 'Install with the shadcn CLI',
      }),
    ).toHaveAttribute('href', /\/docs#with-shadcn$/);

    expect(urls.sort()).toEqual([
      '/docs',
      '/docs#manual-installation',
      '/docs#with-a-makerkit-starter-kit',
      '/docs#with-shadcn',
      '/docs#with-shadcn',
      '/docs/calendar',
    ]);

    const frame = page.frameLocator('iframe[title*="Studio booking"]');

    const click = async (name: string) =>
      frame.getByRole('button', { name, exact: true }).first().click();

    await expect(
      page.locator('#examples').getByText('Loading example…'),
    ).toHaveCount(0);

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

    await expect(
      page.locator('#examples').getByText('Loading example…'),
    ).toHaveCount(0);

    await expect(frame.locator('html')).not.toHaveClass(/dark/);
    await expect(page.locator('html')).toHaveClass(/dark/);
    await button(page, 'Walkthrough').click();
    await expect(button(page, 'Next step')).toBeVisible();
    await button(page, 'Try live example').click();
    await button(page, 'Edit AI prompt').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    const table = page.getByRole('tab', { name: 'Advanced data table' });
    await table.click();
    const deals = page.frameLocator('iframe[title*="Advanced data table"]');
    const views = deals.getByRole('navigation', { name: 'Saved views' });

    await views
      .getByRole('button', { name: 'High-value opportunities' })
      .click();

    const condition = views.getByRole('button', {
      name: 'Value greater than $40,000',
    });

    await expect(condition).toBeVisible();

    await expect(
      views.getByRole('button', { name: 'Add filter' }),
    ).toBeVisible();

    await expect(deals.locator('html')).not.toHaveClass(/dark/);
    await page.getByRole('tab', { name: 'Studio booking' }).click();
    await table.click();
    await expect(condition).toBeVisible();
    await expect(deals.getByText(/11 opportunities/)).toBeVisible();
  });

  test('dragging a rule in the gallery changes the lead destination', async ({
    page,
  }) => {
    await page.goto(marketing + '/ui#components');

    await page
      .locator('#components [data-track-example="logic-engine-lead-routing"]')
      .click();

    const frame = page.getByRole('dialog').frameLocator('iframe');
    const result = frame.getByRole('status', { name: 'Test result' });
    await expect(result).toContainText('Sales team');

    const grip = (name: string) =>
      frame.getByRole('button', { name: 'Drag ' + name, exact: true });

    await grip('Enterprise').dragTo(grip('High budget'), { steps: 12 });
    await expect(result).toContainText('Enterprise team');
    await frame.getByLabel('Seats', { exact: true }).fill('10');
    await frame.getByLabel('Budget (USD)', { exact: true }).fill('500');
    await expect(result).toContainText('Self-service');
  });

  test('Form Studio respects the marketing flag even with a stale directory', async ({
    page,
  }) => {
    const count = formStudioEnabled ? 25 : 24;
    const visible = formStudioEnabled ? 1 : 0;

    await page.route('**/api/variants', (route) =>
      route.fulfill({
        json: [
          {
            id: 'forms',
            title: 'Forms',
            items: [{ name: 'Client brief', slug: 'forms-north-studio-leads' }],
          },
          {
            id: 'form-studio',
            title: 'Form Studio',
            items: [{ name: 'Build a form', slug: 'form-studio' }],
          },
          {
            title: 'Older editor',
            items: [
              { name: 'Blank draft', slug: 'form-studio-start-from-scratch' },
            ],
          },
        ],
      }),
    );

    await page.goto(marketing + '/ui#components');

    await expect(page.locator('#components [data-track-example]')).toHaveCount(
      count,
    );

    await expect(
      page.getByText(count + ' editable component families', { exact: false }),
    ).toBeVisible();

    await expect(
      page.locator('#components [data-track-example="form-studio"]'),
    ).toHaveCount(visible);

    await page
      .locator('#components [data-track-example="forms-north-studio-leads"]')
      .click();

    const dialog = page.getByRole('dialog');

    await expect(
      dialog.getByText('Client brief', { exact: true }),
    ).toBeVisible();

    await expect(
      dialog.locator('summary').filter({ hasText: 'Form Studio' }),
    ).toHaveCount(visible);

    await expect(
      dialog.locator('summary').filter({ hasText: 'Older editor' }),
    ).toHaveCount(visible);

    await page.goto(marketing + '/stack/forms');

    await expect(page.locator('a[href$="/examples/form-studio"]')).toHaveCount(
      visible,
    );

    await expect(
      page.locator('a[href$="/examples/forms-north-studio-leads"]'),
    ).toBeVisible();

    await expect(
      page.locator('a[href$="/examples/form-review-submission-management"]'),
    ).toBeVisible();

    const screenshot = await page.request.get(
      marketing + '/images/ui-stack/gallery/form-studio-dark.webp',
      { maxRedirects: 0 },
    );

    expect(screenshot.status()).toBe(formStudioEnabled ? 200 : 307);
    const index = await page.request.get(marketing + '/llms.txt');
    expect(index.ok()).toBe(true);

    expect((await index.text()).includes('Form Studio')).toBe(
      formStudioEnabled,
    );
  });

  test('switch between Logic Engine examples in the marketing gallery', async ({
    page,
  }) => {
    await page.goto(marketing + '/ui#components');

    await page
      .locator('#components [data-track-example="logic-engine-lead-routing"]')
      .click();

    const dialog = page.getByRole('dialog');
    const search = dialog.getByRole('searchbox', { name: 'Filter variants' });
    await search.fill('logic engine');
    const frame = dialog.frameLocator('iframe');
    const result = frame.getByRole('status', { name: 'Test result' });

    for (const [name, outcome] of [
      ['Support triage', 'Incident response'],
      ['Expense approvals', 'Request receipt'],
      ['Renewal outreach', 'Schedule a call'],
    ] as const) {
      await dialog.getByRole('button', { name, exact: true }).click();
      await expect(result).toContainText(outcome);
    }
  });

  test('a visitor can try every component inside the marketing site', async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.goto(marketing + '/ui');

    const tabs = page.locator('#examples').getByRole('tab');

    await expect(tabs).toHaveText([
      'Lead routing',
      'Studio booking',
      'Coding agent',
      'Sales Pipeline',
      'Shared inbox',
      'Custom Dashboard',
      'Advanced data table',
      'Kanban',
    ]);

    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');

    await page.getByRole('tab', { name: 'Sales Pipeline' }).click();

    await expect(
      page
        .frameLocator('iframe[title*="Sales Pipeline"]')
        .getByText('Board', { exact: true }),
    ).toBeVisible();

    await page.getByRole('tab', { name: 'Lead routing' }).click();

    await expect(
      page.getByRole('heading', { name: 'Build a lead routing workflow' }),
    ).toBeVisible();

    await page.getByRole('tab', { name: 'Kanban', exact: true }).click();

    await expect(
      page.getByRole('heading', { name: 'Build a product delivery board' }),
    ).toBeVisible();

    const items = page.locator('#components').getByRole('button');
    await expect(items).toHaveCount(formStudioEnabled ? 25 : 24);

    await expect(
      page.locator('[data-track-example="form-studio"]'),
    ).toHaveCount(formStudioEnabled ? 1 : 0);

    for (const item of await items.all()) {
      await item.scrollIntoViewIfNeeded();
      const screenshot = item.locator('img:visible');
      await expect(screenshot).toHaveCount(1);
      const slug = await item.getAttribute('data-track-example');

      expect(await screenshot.getAttribute('src')).toContain(
        '/gallery/' + slug + '-',
      );

      await screenshot.evaluate((img: HTMLImageElement) => img.decode());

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

    await expect(page).toHaveURL(marketing + '/ui#kanban-delivery');
  });

  test('both Stack pages load the intended feature', async ({ page }) => {
    await page.goto(marketing + '/stack/forms');

    await expect(page.locator('a[href$="/examples/form-studio"]')).toHaveCount(
      formStudioEnabled ? 1 : 0,
    );

    for (const slug of [
      ...(formStudioEnabled ? ['form-studio'] : []),
      'forms-north-studio-leads',
      'form-review-submission-management',
    ]) {
      await expect(page.locator(`a[href$="/examples/${slug}"]`)).toBeVisible();
    }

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
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light only');
  await page.goto('/embed/contact-import?theme=dark');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
  await page.goto('/examples/contact-import');
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('Form Studio confirms replacement of edited drafts in an embed', async ({
  page,
}) => {
  test.skip(!formStudioEnabled, 'Form Studio is unpublished');
  await page.goto('/embed/form-studio?view=writing');
  const writing = page.getByRole('region', { name: 'Writing surface' });
  const title = writing.getByRole('heading').first();
  await title.click();
  await page.keyboard.press('End');
  await page.keyboard.type('Edited');
  await expect(title).toContainText('Edited');
  await button(page, 'New form').click();
  const blank = page.getByRole('button', { name: /^Blank form/ });
  await blank.click();
  await button(page, 'Cancel').click();
  await page.keyboard.press('Escape');
  await expect(title).toContainText('Edited');
  await button(page, 'New form').click();
  await blank.click();
  await button(page, 'Replace example').click();
  await expect(title).toHaveText('Untitled form');
});
