import { expect, test } from '@playwright/test';

test('browse the mounted stories, filter by example and reopen a deep link', async ({
  page,
}) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Component explorer' });
  const gallery = page.getByRole('main');

  const stories = gallery
    .locator('article a[href^="#/"]')
    .filter({ hasNot: page.locator('h2') });

  await expect(stories.first()).toBeVisible();

  const links = await stories.evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute('href')),
  );

  expect(
    await nav
      .locator('a[href^="#/"]:not([href="#/"])')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href'))),
  ).toEqual(links);

  const name = await stories.last().innerText();

  const search = page.getByRole('textbox', {
    name: 'Search components and stories',
  });

  await search.fill('no such component');
  await expect(gallery.getByRole('article')).toHaveCount(0);
  await search.fill(name);
  await nav.getByRole('link', { name, exact: true }).click();
  await expect(page.getByLabel('Remount story')).toBeVisible();
  await page.reload();

  await expect(nav.getByRole('link', { name, exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );

  await page.setViewportSize({ width: 390, height: 820 });
  await page.getByLabel('Toggle navigation').click();
  await nav.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(stories.first()).toBeVisible();
  await expect(nav).toBeHidden();
});

test('copy an adapted prompt and switch to another example', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Component explorer' });
  await expect(nav).toBeVisible();

  const withPicker = await nav
    .locator('a[href="#/entity-picker/deals"]')
    .count();

  const quick = nav.getByRole('link', { name: 'Quick filters', exact: true });

  test.skip(
    !(await quick.count()),
    'Requires the combined table and filters explorer',
  );

  await nav.locator('a[href="#/data-table/deals"]').click();
  const trigger = page.getByRole('button', { name: 'AI prompt', exact: true });
  await trigger.click();
  const editor = page.getByLabel('Integration prompt');
  const text = await editor.inputValue();

  const commands = (value: string) =>
    value.split('\n').filter((line) => line.startsWith('npx '));

  expect(commands(text)).toEqual([
    'npx @makerkit/cli plugins add kanban data-table filters' +
      (withPicker ? ' entity-picker' : ''),
  ]);

  await editor.fill(text + '\nUse our renewals page.');
  await page.getByRole('button', { name: 'Copy prompt' }).click();
  await expect(page.getByText('Copied to clipboard')).toBeVisible();

  expect(await page.evaluate(() => navigator.clipboard.readText())).toEqual(
    text + '\nUse our renewals page.',
  );

  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await page.getByRole('link', { name: 'Quick filters', exact: true }).click();
  await trigger.click();
  await expect(editor).toHaveValue(/TableSelect/);

  expect(commands(await editor.inputValue())).toEqual([
    'npx @makerkit/cli plugins add kanban data-table',
  ]);

  expect(await editor.inputValue()).not.toContain('@kit/filters');
  expect(await editor.inputValue()).not.toContain('renewals page');
});

test('mobile prompt supports manual copy when clipboard access is unavailable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });

  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined }),
  );

  await page.goto('/');
  await expect(page.getByRole('main')).toBeVisible();

  const recruiting = page
    .getByRole('main')
    .locator('a[href="#/kanban/recruiting"]');

  test.skip(!(await recruiting.count()), 'Requires the Kanban explorer');
  await recruiting.click();
  await page.getByRole('button', { name: 'AI prompt' }).click();
  const editor = page.getByLabel('Integration prompt');
  await expect(editor).toHaveValue(/offer before hiring/);

  expect((await editor.inputValue()).match(/^npx .+$/gm)).toEqual([
    'npx @makerkit/cli plugins add kanban',
  ]);

  await page.getByRole('button', { name: 'Copy prompt' }).click();

  await expect(page.getByRole('dialog').getByRole('status')).toContainText(
    'Text selected',
  );

  expect(
    await editor.evaluate(
      (node: HTMLTextAreaElement) =>
        node.selectionEnd - node.selectionStart === node.value.length,
    ),
  ).toBe(true);

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('open a deal company directly in the shared explorer', async ({
  page,
}) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Component explorer' });
  await expect(nav).toBeVisible();
  const link = nav.locator('a[href="#/entity-picker/deals"]');
  test.skip(!(await link.count()), 'Requires the combined Picker explorer');
  await link.click();
  const company = page.getByRole('button', { name: /^Edit Company / }).first();
  const row = company.locator('xpath=ancestor::tr');
  await row.hover();
  await expect(company).toHaveCSS('box-shadow', /inset/);
  await expect(company.locator('svg').last()).toHaveCSS('opacity', '1');

  await expect(
    row
      .getByRole('button', { name: /^Edit Owner / })
      .locator('svg')
      .last(),
  ).toHaveCSS('opacity', '1');

  const height = (await row.boundingBox())!.height;

  for (const label of ['Deal value', 'Stage', 'Owner']) {
    const trigger = row.getByRole('button', {
      name: new RegExp('^Edit ' + label + ' '),
    });

    await trigger.click();
    const editor = page.getByRole('dialog', { name: 'Edit ' + label });
    await expect(editor).toBeVisible();
    expect((await row.boundingBox())!.height).toBe(height);
    await editor.getByRole('button', { name: 'Cancel' }).click();
    await expect(trigger).toBeFocused();
  }

  await company.click();
  const panel = page.getByRole('dialog', { name: 'Edit Company' });
  await expect(panel.getByRole('combobox')).toBeFocused();
  expect((await panel.boundingBox())!.width).toBeGreaterThan(340);
  await panel.getByRole('option').filter({ hasText: 'Northstar' }).click();
  await panel.getByRole('button', { name: 'Cancel' }).click();
  await expect(company).toBeFocused();
  await expect(company).toContainText('Fjord Labs');
});

test('browse editor stories, remount, follow deep links and keep link shortcuts inside the editor', async ({
  page,
}) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Component explorer' });

  const search = page.getByRole('textbox', {
    name: 'Search components and stories',
  });

  await expect(search).toBeEnabled();

  test.skip(
    !(await nav.locator('a[href="#/editor/deal%20activity"]').count()),
    'Requires the combined Editor catalog',
  );

  await search.fill('@kit/editor');
  await expect(nav.locator('a[href^="#/editor/"]')).toHaveCount(7);

  await page
    .getByRole('main')
    .getByRole('heading', { name: 'Editor', exact: true })
    .click();

  const box = page.getByRole('textbox', { name: 'Comment', exact: true });
  await box.click();
  await page.keyboard.type('Read this');
  await page.keyboard.press('ControlOrMeta+k');
  await expect(page.getByRole('textbox', { name: 'Link URL' })).toBeFocused();
  await page.keyboard.press('Escape');
  await page.getByLabel('Remount story').click();
  await expect(box).toHaveText('');
  await nav.getByRole('link', { name: 'Knowledge base' }).click();
  await page.reload();

  await expect(page.getByRole('textbox', { name: 'Article' })).toContainText(
    'Invite your team',
  );

  await expect(page.getByLabel('Open standalone playground')).toHaveAttribute(
    'href',
    '/editor?view=3',
  );

  await expect(
    nav.getByRole('link', { name: 'Knowledge base' }),
  ).toHaveAttribute('aria-current', 'page');
});

test('a pending description save cannot overwrite a new deal revision', async ({
  page,
}) => {
  await page.goto('/#/editor/deal%20activity');

  await expect(
    page.getByRole('textbox', { name: 'Search components and stories' }),
  ).toBeEnabled();

  test.skip(
    !(await page.locator('nav a[href="#/editor/deal%20activity"]').count()),
    'Requires the combined Editor catalog',
  );

  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });

  await page.getByText('Simulate record changes').click();
  await button('Slow').click();
  await button('Edit Description').click();
  const field = page.getByRole('textbox', { name: 'Description', exact: true });
  await field.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Unsaved local change');
  await button('Save').click();

  await expect(
    page.locator('[aria-busy=true]').filter({ has: field }),
  ).toBeVisible();

  await button('Remote update').click();
  await expect(button('Reload')).toBeEnabled();
  await expect(field).toHaveText('Unsaved local change');
  await button('Reload').click();
  await expect(page.getByText('Revised by Sales · revision 2')).toBeVisible();
});

test('Deals uses the fixed USD field and retains the whole-dollar contract', async ({
  page,
}) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Component explorer' });
  await expect(nav).toBeVisible();
  const deals = nav.locator('a[href="#/entity-picker/deals"]');

  test.skip(
    !(await deals.count()) ||
      !(await nav.locator('a[href="#/money-input/amounts"]').count()),
    'Requires the combined Deals and Money Input examples',
  );

  await deals.click();

  const trigger = page
    .getByRole('button', { name: 'Edit Deal value 18000', exact: true })
    .first();

  const row = trigger.locator('xpath=ancestor::tr');
  const height = (await row.boundingBox())!.height;
  await trigger.click();
  const panel = page.getByRole('dialog', { name: 'Edit Deal value' });
  const input = panel.getByRole('textbox', { name: 'Deal value' });
  await expect(input).toBeFocused();
  await expect(panel.getByText('USD', { exact: true })).toBeVisible();
  await input.fill('24,500.75');
  await panel.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(panel.getByRole('alert')).toContainText('whole dollar');
  await input.fill('$24,500.00');
  await input.press('Enter');
  await expect(panel).toBeHidden();

  const saved = page
    .getByRole('button', { name: 'Edit Deal value 24500', exact: true })
    .first();

  await expect(saved).toContainText('$24,500');

  expect(
    (await saved.locator('xpath=ancestor::tr').boundingBox())!.height,
  ).toBe(height);
});
