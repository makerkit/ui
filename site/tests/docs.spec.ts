import { expect, test } from '@playwright/test';

test('usage guides cover the public catalog and link each example back to its component', async ({
  page,
}) => {
  await page.goto('/');

  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Docs' })
    .click();

  await expect(page.locator('article a[href="/changelog"]')).toBeVisible();

  await expect(page.locator('article h1 + blockquote')).toContainText(
    'v1 Alpha',
  );

  const groups: { id: string; items: { slug: string }[] }[] = await (
    await page.request.get('/api/variants')
  ).json();

  const nav = page.getByRole('navigation', { name: 'Usage guides' });
  await expect(nav.getByRole('link')).toHaveCount(groups.length + 2);
  await page.getByRole('button', { name: 'Copy', exact: true }).first().click();

  const setup =
    'npx shadcn@4.24.1 registry add "@makerkit=https://ui.makerkit.dev/r/{name}.json"';

  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(setup);

  for (const { id, items } of groups) {
    await nav.locator('a[href="/docs/' + id + '"]').click();
    await expect(page.locator('article h1')).toHaveCount(1);

    if (id !== 'form-studio') {
      await expect(page.locator('article h1 + blockquote')).toContainText(
        'v1 Alpha',
      );
    }

    const widget = page.locator('[data-widget]:visible');
    await expect(widget.locator('astro-island:not([ssr])')).toHaveCount(1);
    await expect(widget.getByText('Loading example…')).toHaveCount(0);
    await expect(widget).not.toContainText('This example could not load');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('tab', { name: 'Code', exact: true }).click();

    await expect(page.locator('[data-source]:visible code')).toContainText(
      '@kit/' + id,
    );

    await page.getByRole('tab', { name: 'Preview', exact: true }).click();
    await expect(page.locator('#install')).toHaveCount(1);
    const steps = page.locator('#with-shadcn pre');

    await expect(
      page.locator('#with-shadcn a[href="#with-makerkit"]'),
    ).toBeVisible();

    await expect(steps.first()).toHaveText(setup);
    await expect(steps.last()).toContainText("from '@/components/" + id + "'");
    const command = steps.nth(1);
    await expect(command).toBeVisible();
    await expect(command).toHaveText('npx shadcn@4.24.1 add @makerkit/' + id);

    await expect(
      page.locator('[data-guide-content] pre code').first(),
    ).toBeVisible();

    await expect(page.locator('[data-guide-content]')).not.toContainText(
      'previews/',
    );

    await expect(
      page.locator('[data-guide-content] a[href^="../../previews/"]'),
    ).toHaveCount(0);

    await expect(page.locator('main')).not.toContainText(
      /private preview|preview access|private registry|private pilot/i,
    );

    await expect(page.locator('#examples a')).toHaveCount(items.length);

    const sections = await page
      .locator('[data-guide-content] h2')
      .evaluateAll((nodes) => nodes.map((n) => '#' + n.id));

    expect(sections.length).toBeGreaterThan(0);

    expect(
      await page
        .locator('#usage-section option:not(:first-child)')
        .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('value'))),
    ).toEqual([
      '#playground',
      '#install',
      ...sections,
      '#package-imports',
      '#examples',
      '#related',
    ]);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
  }

  await page.goto('/examples/shared-inbox');
  await page.getByRole('link', { name: 'Usage', exact: true }).click();
  await expect(page).toHaveURL(/docs\/inbox\/?$/);

  await expect(
    page.getByRole('link', { name: /Stack Shared Inbox/ }),
  ).toHaveAttribute(
    'href',
    'https://makerkit.dev/docs/stack/shared-inbox/react',
  );
});

test('switch guide and jump to a section on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/docs');
  await page.getByRole('button', { name: 'Switch color theme' }).click();

  await page
    .getByLabel('Usage guide', { exact: true })
    .selectOption('/docs/inbox');

  await page
    .getByRole('combobox', { name: 'On this page', exact: true })
    .selectOption('#connect-the-composer');

  await expect(page.locator('#connect-the-composer')).toBeInViewport();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('searchbox').fill('calendar');
  await page.getByRole('link', { name: /Calendar.*Usage docs/ }).click();
  await expect(page).toHaveURL(/docs\/calendar\/?$/);

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test('open the right usage guide from MakerKit and find the server example', async ({
  page,
}) => {
  const origin = process.env.MARKETING_URL;
  test.skip(!origin);
  await page.goto(origin + '/ui#shared-inbox');
  const usage = page.getByRole('link', { name: 'Component usage guide' });
  await expect(usage).toHaveAttribute('href', /\/docs\/inbox$/);

  await page
    .getByRole('button', { name: 'Voice support', exact: true })
    .click();

  const docs = page.getByRole('dialog').getByRole('link', { name: /Docs/ });
  await expect(docs).toHaveAttribute('href', /\/docs\/inbox$/);

  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Close', exact: true })
    .click();

  await page.getByRole('tab', { name: 'CSV import' }).click();
  await expect(usage).toHaveAttribute('href', /\/docs\/importer$/);
  await page.goto(origin + '/docs/stack/shared-inbox');

  await page
    .getByRole('link', { name: 'Connect the React inbox and customer chat' })
    .first()
    .click();

  await expect(
    page.getByRole('heading', {
      name: 'Build a customer support inbox with React',
      level: 1,
    }),
  ).toBeVisible();

  await expect(page.locator('main')).toContainText('createTestSharedInbox');

  await page
    .getByRole('button', { name: 'Copy full example', exact: true })
    .click();

  await expect(
    page.getByText('Copied support-chat.mts', { exact: true }),
  ).toBeVisible();

  const script = await page.evaluate(() => navigator.clipboard.readText());
  expect(script).toContain('createTestSharedInbox');
  expect(script).not.toContain('toThread');
  expect(script).not.toContain('plugins add');
});

test('kit and source installs cover the catalog on a narrow screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });

  const groups: { id: string }[] = await (
    await page.request.get('/api/variants')
  ).json();

  for (const { id } of groups) {
    await page.goto('/docs/' + id + '#with-makerkit');
    const kit = page.locator('#with-makerkit');
    const source = page.locator('#without-makerkit');

    const plugins =
      {
        inbox: 'editor inbox',
        'logic-engine': 'filters logic-engine',
        approvals: 'data-table properties approvals',
        forms: 'editor forms',
        'form-studio': 'editor forms workflow-builder properties form-studio',
        'form-review':
          'editor forms data-table filters properties timeline metrics form-review',
      }[id] ?? id;

    await expect(kit.locator('pre').last()).toBeVisible();

    await expect(kit.locator('pre').last()).toHaveText(
      'npx @makerkit/cli plugins add ' + plugins,
    );

    await expect(kit).toContainText('packages/ui/src/plugins/' + id);
    await expect(kit).toContainText('@kit/ui/plugins/' + id);

    expect(
      await page.evaluate(() => document.body.scrollWidth),
      id,
    ).toBeLessThanOrEqual(360);

    await source.locator('summary').click();
    await expect(kit.locator('pre').last()).toBeHidden();
    const config = source.locator('pre').last();
    await expect(config).toBeVisible();
    const paths = JSON.parse(await config.innerText()).compilerOptions.paths;
    expect(paths['@kit/' + id]).toEqual(['./src/vendor/' + id + '/index.ts']);
    expect(paths['@kit/ui/*']).toEqual(['./src/components/ui/*']);
    await expect(source).not.toContainText(/catalog:|workspace:\*|undefined/);

    if (id === 'inbox') {
      expect(paths['@kit/editor/render']).toEqual([
        './src/vendor/editor/render.ts',
      ]);

      await expect(source).toContainText('lexical@0.54.0');
    }

    if (id === 'properties') {
      expect(paths['@kit/money-input/model']).toEqual([
        './src/vendor/money-input/model.ts',
      ]);

      await expect(source).toContainText('@tanstack/react-form@');
    }

    expect(
      await page.evaluate(() => document.body.scrollWidth),
      id,
    ).toBeLessThanOrEqual(360);
  }
});

test('the explorer links to the manual steps and the aliases can be copied', async ({
  page,
}) => {
  await page.goto('/examples/entity-picker-account');

  await page.getByRole('link', { name: 'Manual installation' }).click();

  await expect(page).toHaveURL(/docs\/entity-picker\/?#without-makerkit$/);
  const source = page.locator('#without-makerkit');
  await source.getByRole('button', { name: 'Copy', exact: true }).click();

  const config = JSON.parse(
    await page.evaluate(() => navigator.clipboard.readText()),
  );

  expect(config.compilerOptions.paths['@kit/entity-picker']).toEqual([
    './src/vendor/entity-picker/index.ts',
  ]);

  await source
    .getByRole('link', { name: 'Check bundler and theme setup' })
    .click();

  await expect(page.locator('#without-a-starter-kit')).toBeInViewport();
});

test('company selection survives tab switches and resets independently', async ({
  page,
}) => {
  await page.goto('/docs/entity-picker');
  const preview = page.getByRole('tab', { name: 'Preview', exact: true });
  const code = page.getByRole('tab', { name: 'Code', exact: true });
  const company = page.getByRole('button', { name: 'Company', exact: true });
  await company.click();
  await page.getByRole('combobox', { name: 'Search Company' }).fill('oslo');
  await page.getByRole('option', { name: /Fjord Labs/ }).click();
  await expect(company).toContainText('Fjord Labs');
  await preview.press('ArrowRight');
  await expect(code).toBeFocused();
  const panel = page.getByRole('tabpanel', { name: 'Code' });
  await panel.getByRole('button', { name: 'Copy' }).click();
  const snippet = await page.evaluate(() => navigator.clipboard.readText());
  expect(snippet).toContain('CompanyField');
  expect(snippet).toContain('Fjord Labs');
  await code.press('ArrowLeft');
  await expect(company).toContainText('Fjord Labs');
  await page.getByRole('button', { name: 'Reset example' }).click();
  await expect(company).toContainText('Acme Studio');
});

test('picker examples support selection, async search, eligibility, custom rows and native forms', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await page.goto('/docs/entity-picker?theme=dark');

  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });

  const option = (name: RegExp) => page.getByRole('option', { name });
  await button('Multiple').click();
  await button('Participants').click();
  await option(/Jo Ellis/).click();
  await button('Apply').click();
  await expect(button('Participants')).toContainText('2 selected');
  await button('Assignee').click();
  await button('Ticket owner').click();
  await button('Assign to me').click();
  await expect(button('Ticket owner')).toContainText('Alex Chen');
  await button('Async search').click();
  await button('Directory').click();
  await button('Load more').click();
  await option(/Sam Rivera/).click();
  await expect(button('Directory')).toContainText('Sam Rivera');
  await button('Unavailable').click();
  await expect(button('Reviewer')).toContainText('Unavailable reviewer');
  await button('Reviewer').click();
  await expect(option(/Ada Lin/)).toBeDisabled();
  await option(/Sam Rivera/).click();
  await button('Custom display').click();
  await button('Plan').click();
  await option(/Business/).click();
  await expect(button('Plan')).toContainText('$79');
  await button('Form').click();
  await button('Project').click();
  await option(/Website redesign/).click();
  await button('Save project').click();
  await expect(page.locator('#playground output:visible')).toContainText('web');
  await page.getByRole('tab', { name: 'Code', exact: true }).click();

  await expect(page.locator('[data-source]:visible')).toContainText(
    'new FormData',
  );

  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(375);
});

test('expand the desk, switch demos and return to the edited inline draft', async ({
  page,
}) => {
  await page.goto('/docs/inbox?theme=dark');
  const draft = page.getByLabel('Edit suggestion');
  await draft.fill('Draft for the new invite');
  await page.locator('a[data-guide-demo="shared-inbox"]').first().click();
  const dialog = page.getByRole('dialog', { name: 'Inbox examples' });
  const frame = dialog.frameLocator('iframe');
  await expect(frame.locator('[data-ready="shared-inbox"]')).toBeVisible();
  await expect(frame.locator('html')).toHaveClass(/dark/);

  await dialog
    .getByLabel('Example', { exact: true })
    .selectOption('inbox-customer-chat-widget');

  await expect(
    frame.getByRole('button', { name: 'Start a conversation' }),
  ).toBeVisible();

  await expect(dialog.getByRole('link')).toHaveAttribute(
    'href',
    '/examples/inbox-customer-chat-widget',
  );

  await dialog.getByRole('button', { name: 'Close example' }).click();
  await expect(page.locator('#guide-frame iframe')).toHaveCount(0);
  await expect(draft).toHaveValue('Draft for the new invite');
  await page.getByRole('button', { name: 'Approve and send' }).click();

  await expect(page.locator('[data-widget]')).toContainText(
    'Approved reply · Draft for the new invite',
  );
});

test('Logic Engine samples cover grouping, receipt thresholds and renewal windows', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/docs/logic-engine');
  const widget = page.locator('[data-widget]:visible');
  const status = widget.getByRole('status', { name: 'Test result' });

  const choose = async (name: string, option: string) => {
    await widget.getByRole('combobox', { name, exact: true }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
  };

  const open = async (name: string) => {
    await page
      .getByRole('group', { name: 'Example type' })
      .getByRole('button', { name, exact: true })
      .click();

    await expect(status).toBeVisible();

    expect(
      await widget.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  };

  await open('Support triage');
  await expect(status).toContainText('Incident response');
  await widget.getByRole('button', { name: 'Work blocked' }).click();
  await expect(status).toContainText('Billing support');
  await choose('Plan', 'Standard');
  await choose('Issue', 'Service outage');
  await expect(status).toContainText('Incident response');
  await choose('Issue', 'How-to question');
  await expect(status).toContainText('General support');
  await open('Expense approvals');
  const amount = widget.getByLabel('Expense (USD)');
  await amount.fill('74.99');
  await expect(status).toContainText('Manager review');
  await amount.fill('75');
  await expect(status).toContainText('Request receipt');
  await widget.getByRole('button', { name: 'Attach sample receipt' }).click();
  await amount.fill('999.99');
  await expect(status).toContainText('Manager review');
  await amount.fill('1000');
  await expect(status).toContainText('Finance review');
  await amount.fill('1.234');
  await expect(status).toHaveCount(0);
  await expect(widget.getByRole('alert')).toBeVisible();
  await open('Renewal outreach');
  await expect(status).toContainText('Schedule a call');
  await choose('Test date (UTC)', 'April 16');
  await expect(widget.getByText('Also matches')).toBeVisible();
  await widget.getByRole('slider').press('End');
  await expect(status).toContainText('Send a reminder');
  await choose('Test date (UTC)', 'April 21');
  await expect(status).toContainText('No outreach');
  await page.getByRole('tab', { name: 'Code', exact: true }).click();

  await expect(page.locator('[data-source]:visible')).toContainText(
    "zone: 'UTC'",
  );
});
