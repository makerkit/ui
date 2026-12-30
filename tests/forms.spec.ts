import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Locator, type Page } from '@playwright/test';
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });

/** Select a block by the name it has in the outline. */
const layerPick = (p: Page, name: string) =>
  p
    .getByRole('navigation', { name: 'Page outline' })
    .getByRole('button', { name: 'Select ' + name, exact: true })
    .click();

/** An action from the menu of the selected block. */
async function blockAction(p: Page, name: string) {
  await p
    .getByLabel('Editing surface')
    .getByRole('button', { name: /^Actions for / })
    .click();

  await p.getByRole('menuitem', { name }).click();
}

/** The size the inspector edits, which is also the size on the canvas. */
const editSize = (p: Page, size: 'Desktop' | 'Tablet' | 'Mobile') =>
  p
    .getByRole('group', { name: 'Size being edited' })
    .getByRole('button', { name: size })
    .click();

/** Drag a selected block by its grip, stopping before the drop. */
async function dragSelected(p: Page, to: Locator, x: number, y: number) {
  const grip = p.getByLabel('Editing surface').locator('[data-drag-handle]');
  await expect(grip.first()).toBeVisible();
  const from = (await grip.first().boundingBox())!;
  const end = (await to.boundingBox())!;
  await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await p.mouse.down();

  await p.mouse.move(end.x + end.width * x, end.y + end.height * y, {
    steps: 18,
  });

  await expect(p.locator('[data-drag-preview]')).toBeVisible();
}

async function story(p: Page, name: string, id = 'forms') {
  await p.goto('/#/' + id + '/' + encodeURIComponent(name.toLowerCase()));
  await expect(button(p, 'Remount story')).toBeVisible({ timeout: 20000 });
}

async function photo(p: Page, name: string) {
  if (process.env.FORMS_SHOTS)
    await p.screenshot({
      path: process.env.FORMS_SHOTS + '/' + name + '.png',
      caret: 'initial',
    });
}

const dialogs = new WeakMap<Page, string[]>();

test.beforeEach(({ page: p }) => {
  const seen: string[] = [];
  dialogs.set(p, seen);

  p.on('dialog', (d) => {
    // The explorer asks before it replaces an example. The product never does.
    if (d.type() !== 'beforeunload' && !d.message().startsWith('Replace this'))
      seen.push(d.message());

    void d.accept();
  });
});

test.afterEach(async ({ page }) => {
  expect(dialogs.get(page)).toEqual([]);
  expect((await page.pageErrors()).map((e) => e.message)).toEqual([]);
});

/** Open a section of the Design inspector. */
async function section(p: Page, name: string) {
  const heading = button(p, name);

  if ((await heading.getAttribute('aria-expanded')) === 'false')
    await heading.click();
}

test('Studio modes and publication', async ({ page: p }) => {
  await p.goto('/form-studio');
  await expect(button(p, 'Logic')).toBeVisible();
  await p.getByLabel('Question 1', { exact: true }).fill('Contact name');
  await photo(p, 'build');
  await button(p, 'Logic').click();
  await expect(p.locator('.react-flow__node')).toHaveCount(5);
  await button(p, 'Details').click();

  await expect(
    p.locator('.react-flow__node').filter({ hasText: 'Contact name' }),
  ).toBeVisible();

  await p.waitForTimeout(300);
  await photo(p, 'logic');
  await p.locator('[data-wire] button').filter({ hasText: 'budget' }).click();
  await button(p, 'Edit condition').click();
  await p.getByLabel('Condition value').fill('7500.00');
  await button(p, 'Apply rule').click();

  await expect(
    p.locator('[data-wire]').filter({ hasText: '7500' }),
  ).toHaveCount(1);

  await button(p, 'Undo').click();

  await expect(
    p.locator('[data-wire]').filter({ hasText: '5000' }),
  ).toHaveCount(1);

  await button(p, 'Redo').click();
  await button(p, 'Simulate').click();
  await expect(p.getByText('Sample answers')).toBeVisible();
  await button(p, 'Design').click();

  await expect(p.getByLabel('Question 1', { exact: true })).toHaveValue(
    'Contact name',
  );

  await button(p, 'Preview').click();

  await expect(
    p.getByLabel('Contact name', { exact: true }).first(),
  ).toBeVisible();

  await button(p, 'Publish').click();
  await button(p, 'Confirm publication').click();
  await button(p, 'Open v1').click();

  await expect(
    p.getByRole('dialog').getByText('Contact name', { exact: false }).first(),
  ).toBeVisible();

  const live = p.getByRole('dialog');
  await live.getByLabel('Contact name', { exact: true }).first().fill('Jo');
  await live.locator('input[type=email]').fill('jo@example.com');
  const input = live.locator('input[aria-label*="budget"]');
  await input.fill('6000');
  await input.blur();
  await button(p, 'Submit').click();
  await expect(live.getByText('We’ll review your brief')).toBeVisible();
});

test('create, reorder, configure, branch and complete', async ({ page: p }) => {
  await p.goto('/form-studio');
  await button(p, 'New form').click();
  await button(p, 'Blank form').click();
  await expect(button(p, 'Writing')).toHaveAttribute('aria-pressed', 'true');
  await button(p, 'Design').click();

  await p
    .getByRole('textbox', { name: 'heading 1', exact: true })
    .fill('Request access');

  await button(p, 'Insert').click();
  await button(p, 'Short text').click();
  await p.getByLabel('Question 1', { exact: true }).fill('Name');
  await p.getByLabel('Required', { exact: true }).check();
  await blockAction(p, 'Duplicate');
  await p.getByLabel('Question 2', { exact: true }).fill('Company');
  await blockAction(p, 'Move up');

  await expect(p.getByLabel('Question 1', { exact: true })).toHaveValue(
    'Company',
  );

  await p.getByLabel('Question 1', { exact: true }).press('Alt+ArrowDown');
  await expect(p.getByLabel('Question 1', { exact: true })).toHaveValue('Name');
  await section(p, 'Conditions');
  await button(p, 'Show when').click();
  await button(p, 'Apply rule').click();
  await p.getByLabel('Slash command').fill('/email');
  await p.getByLabel('Slash command').press('Enter');
  await button(p, 'Outline').click();
  await button(p, 'Add page').click();
  await button(p, 'Insert').click();
  await button(p, 'Rating').click();
  await button(p, 'Preview').click();
  await expect(p.getByText('Company', { exact: true })).toHaveCount(0);
  await button(p, 'Continue').click();
  await expect(p.getByText('Check your answers')).toBeVisible();
  await p.locator('input[type=text]').first().fill('Jo');
  await p.locator('input[type=text]').nth(1).fill('Studio');
  await button(p, 'Continue').click();
  await button(p, 'Test submission').click();
  await expect(p.getByText('Response received')).toBeVisible();
});

test('drag and drop, keyboard undo', async ({ page: p }) => {
  await p.goto('/form-studio');

  await expect(
    p.locator('[data-editing=true] [contenteditable=true]').nth(1),
  ).toBeVisible();

  await layerPick(p, 'Work email');
  await dragSelected(p, p.locator('[data-stage] [data-block=name]'), 0.5, 0.1);
  await p.mouse.up();

  await expect(p.getByLabel('Question 1', { exact: true })).toHaveValue(
    'Work email',
  );

  await p.getByLabel('Editing surface').focus();
  await p.keyboard.press('ControlOrMeta+z');

  await expect(p.getByLabel('Question 1', { exact: true })).toHaveValue(
    'Your name',
  );
});

test('minimal and accessible errors', async ({ page: p }) => {
  await p.goto('/forms');
  await button(p, 'Submit').click();
  await expect(p.getByText('Check your answers')).toBeVisible();
  const checks = await new AxeBuilder({ page: p }).include('form').analyze();

  expect(
    checks.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);

  await p.getByRole('textbox').fill('a@b.co');
  await p.getByRole('textbox').press('Enter');
  await expect(p.getByText('Response received')).toBeVisible();
});

for (const early of [true, false])
  test(`an answer typed before the page is ready is kept, submitted ${early ? 'early' : 'later'}`, async ({
    page: p,
  }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));

    await p.route('**/_next/static/**/*.js*', async (route) => {
      await held;
      await route.continue();
    });

    await p.goto('/forms', { waitUntil: 'commit' });
    await p.getByRole('textbox').fill('a@b.co');
    if (early) await button(p, 'Submit').click();
    release();

    if (!early) {
      await p.waitForLoadState('networkidle');
      await button(p, 'Submit').click();
    }

    await expect(p.getByText('Response received')).toBeVisible();
    expect(new URL(p.url()).search).toBe('');
  });

test('conversational recall and skipping', async ({ page: p }) => {
  await story(p, 'Conversational survey');
  await button(p, 'Start').click();
  await p.locator('form input[type=text]').fill('Sarah');
  await p.locator('form input[type=text]').press('Enter');
  await expect(p.getByText(/How did we do, Sarah/).first()).toBeVisible();

  await p
    .getByRole('radio', { name: '5 of 5', exact: true })
    .check({ force: true });

  await button(p, 'Continue').click();

  await p
    .getByRole('radio', { name: '9 of 10', exact: true })
    .check({ force: true });

  await button(p, 'Submit').click();
  await expect(p.getByText('Response received')).toBeVisible();
});

test('save and resume onboarding', async ({ page: p }) => {
  await story(p, 'Multi-step onboarding');
  await p.locator('form input[type=text]').fill('Jo');
  await p.locator('form input[type=email]').fill('jo@example.com');
  await button(p, 'Save draft').click();
  await p.locator('form input[type=text]').fill('Changed');
  await button(p, 'Resume saved draft').click();
  await expect(p.locator('form input[type=text]')).toHaveValue('Jo');
  await p.getByRole('radio', { name: 'No', exact: true }).check();
  await button(p, 'Continue').click();
  await expect(p.getByText('Your profile', { exact: true })).toBeVisible();
  await button(p, 'Submit').click();
  await expect(p.getByText('Response received')).toBeVisible();
});

test('nested repeat rows keep their validation', async ({ page: p }) => {
  await story(p, 'Repeatable fields');
  await button(p, 'Add Contact').click();
  await button(p, 'Add Location').click();
  await p.locator('form input').first().fill('Sam');
  await button(p, 'Add Contact').click();
  await button(p, 'Submit').click();
  await button(p, 'Move Contact down').first().click();
  await expect(p.locator('form input').nth(1)).toHaveValue('Sam');

  await expect(p.locator('form input').nth(2)).toHaveAttribute(
    'aria-invalid',
    'true',
  );

  await photo(p, 'repeat');
});

test('review and analytics', async ({ page: p }) => {
  await story(p, 'Submission management', 'form-review');
  await button(p, 'Approve').click();
  await expect(p.getByText('Approved', { exact: true }).last()).toBeVisible();
  await photo(p, 'review');
  await story(p, 'Response analytics', 'form-review');
  await expect(p.getByText('Response overview')).toBeVisible();
  await photo(p, 'analytics');
});

test('lost response retries the original request', async ({ page: p }) => {
  await story(p, 'Failure and recovery');
  await p.locator('form input[type=email]').fill('a@b.co');
  await button(p, 'Submit').click();
  await button(p, 'Retry same request').click();
  await expect(p.getByText('Response received')).toBeVisible();
});

test('mobile dark studio and logic', async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto('/form-studio');
  await expect(button(p, 'Logic')).toBeVisible();
  await p.locator('html').evaluate((el) => el.classList.add('dark'));

  await expect(
    p.locator('[data-board=Mobile] [contenteditable=true]').first(),
  ).toBeVisible();

  await photo(p, 'mobile');

  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  await button(p, 'Logic').click();
  await expect(p.locator('.react-flow__node').first()).toBeVisible();

  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test('move nodes without editing routes and simulate both outcomes', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  await button(p, 'Logic').click();

  const card = p
    .locator('.react-flow__node')
    .filter({ hasText: 'Tell us about your project' });

  await expect(card).toBeVisible();
  await p.waitForTimeout(400);
  const start = await card.boundingBox();
  await p.mouse.move(start!.x + 12, start!.y + 12);
  await p.mouse.down();
  await p.mouse.move(start!.x + 90, start!.y + 18, { steps: 16 });
  await p.mouse.up();

  await expect
    .poll(async () => (await card.boundingBox())!.x)
    .toBeGreaterThan(start!.x + 30);

  await expect(button(p, 'Undo')).toBeDisabled();
  await button(p, 'Simulate').click();
  const pane = p.locator('aside').filter({ hasText: 'Sample answers' });
  await pane.locator('input[type=email]').fill('jo@example.com');
  await pane.getByLabel('Your name', { exact: true }).first().fill('Jo');
  const budget = pane.locator('input[aria-label*="budget"]');
  await budget.fill('1000');
  await budget.blur();

  await expect(
    pane.getByText('Ending · We’ll review your brief'),
  ).toBeVisible();

  await expect(pane.getByText(/Production details · Skipped/)).toBeVisible();
  await budget.fill('9000');
  await budget.blur();

  await expect(
    pane.getByText('Ending · Let’s plan your production'),
  ).toBeVisible();

  await button(p, 'Reset').click();
  await expect(pane.locator('input[type=email]')).toHaveValue('');
});

test('validate custom SKU and correct input', async ({ page: p }) => {
  await story(p, 'Custom field');
  const control = p.getByPlaceholder('SKU-1234');
  await control.fill('invalid');
  await button(p, 'Submit').click();
  await expect(p.getByText('Check your answers')).toBeVisible();
  await control.fill('SKU-1234');
  await button(p, 'Submit').click();
  await expect(p.getByText('Response received')).toBeVisible();
});

test('studio authoring accessibility', async ({ page: p }) => {
  await p.goto('/form-studio');
  await expect(button(p, 'Logic')).toBeVisible();

  const results = await new AxeBuilder({ page: p })
    .include('section[aria-label="Form Studio"]')
    .analyze();

  expect(
    results.violations.map((v) => [
      v.id,
      v.nodes.slice(0, 2).map((n) => n.target),
    ]),
  ).toEqual([]);
});

test('merge a concurrent draft without overwriting the chosen answer', async ({
  page: p,
}) => {
  await story(p, 'Failure and recovery');
  await p.getByLabel('Simulate failure').selectOption('Concurrent edit');
  const email = p.locator('form input[type=email]');
  await email.fill('old@example.com');
  await button(p, 'Save draft').click();
  await email.fill('new@example.com');
  await button(p, 'Save draft').click();
  await button(p, 'Compare edits').click();
  await p.getByLabel(/Keep my edit for email/).check();
  await button(p, 'Merge edits').click();
  await expect(email).toHaveValue('new@example.com');
  await button(p, 'Save draft').click();
  await button(p, 'Resume saved draft').click();
  await expect(email).toHaveValue('new@example.com');
});

test('review suggestions before applying and editing outcomes', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  await button(p, 'Suggest').click();
  await p.getByLabel('Describe the change').fill('Backup email');
  await button(p, 'Generate proposal').click();
  await button(p, 'Apply proposal').click();

  await expect(p.getByLabel('Question 6', { exact: true })).toHaveValue(
    'Backup email',
  );

  await button(p, 'Undo').click();
  await expect(p.getByLabel('Question 6', { exact: true })).toHaveCount(0);
  await button(p, 'Manage endings').click();
  await p.getByLabel('Ending 1', { exact: true }).fill('Check with sales');
  await button(p, 'Save endings').click();
  await button(p, 'Logic').click();

  await expect(
    p.locator('.react-flow__node').filter({ hasText: 'Check with sales' }),
  ).toBeVisible();
});

test('sample leads open the workflow simulator', async ({ page: p }) => {
  await story(p, 'Forms to Workflows', 'form-studio');
  await p.locator('form input[type=text]').first().fill('Alex');
  await p.locator('form input[type=email]').fill('alex@example.com');

  await p
    .getByLabel('Estimated budget (USD)', { exact: true })
    .first()
    .fill('3200.00');

  await button(p, 'Submit').click();
  await expect(p.locator('.react-flow__node').first()).toBeVisible();
});

test('vendor tax, nested contacts and a simulated upload', async ({
  page: p,
}) => {
  await story(p, 'Vendor onboarding');
  await p.getByRole('radio', { name: 'International' }).check();
  await button(p, 'Continue').click();
  await expect(p.getByText('Check your answers')).toBeVisible();
  await p.getByLabel('Tax registration', { exact: true }).first().fill('12345');
  await button(p, 'Continue').click();
  await button(p, 'Add Contact').click();
  await button(p, 'Add Location').click();
  await p.locator('form input').first().fill('Taylor');
  await p.locator('form input').nth(1).fill('Main');
  await button(p, 'Continue').click();
  const upload = p.locator('form input[type=file]');

  await upload.setInputFiles({
    name: 'example.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('sample'),
  });

  await expect(button(p, 'Retry upload')).toBeVisible();

  await upload.setInputFiles({
    name: 'proof.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('sample'),
  });

  await expect(p.getByRole('button', { name: /Remove file_/ })).toBeVisible();
  await button(p, 'Submit').click();
  await expect(p.getByText('Response received')).toBeVisible();
});

test('mobile wizard keeps the budget caret when correcting dollars and cents', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await story(p, 'North Studio leads');

  const budget = p.getByRole('textbox', {
    name: 'Estimated budget (USD)',
    exact: true,
  });

  await budget.click();
  await p.keyboard.type('124.05');
  await p.keyboard.press('Home');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.type('3');
  await expect(budget).toHaveValue('1234.05');
  await p.keyboard.press('Backspace');
  await expect(budget).toHaveValue('124.05');
  await budget.blur();
  await expect(budget).toHaveValue('$124.05');
});

test('quote uses an exact decimal calculation', async ({ page: p }) => {
  await story(p, 'Quote calculator');
  const budget = p.locator('form input[aria-label*="Day rate"]');
  await budget.click();
  await p.keyboard.type('1000.01');
  await expect(budget).toHaveValue('1000.01');
  await expect(budget).toBeFocused();
  await budget.blur();
  await expect(budget).toHaveValue('$1,000.01');
  await p.getByLabel('Shoot days', { exact: true }).first().fill('3');
  await expect(p.locator('form output')).toHaveText('3000.03');
});

test('conversational money input keeps the typed decimal through journey refresh', async ({
  page: p,
}) => {
  await story(p, 'Estimate designer', 'form-studio');
  await button(p, 'Preview').click();
  await p.getByRole('combobox', { name: 'Preview presentation' }).click();
  await p.getByRole('option', { name: 'Conversational' }).click();
  const rate = p.locator('form input[aria-label*="Day rate"]');
  await rate.click();
  await p.keyboard.type('5432.');
  await expect(rate).toHaveValue('5432.');
  await p.keyboard.type('10');
  await expect(rate).toHaveValue('5432.10');
  await button(p, 'Continue').click();

  await expect(
    p.getByLabel('Shoot days', { exact: true }).first(),
  ).toBeVisible();

  // Going back continues in the answer, which reads as typed until it is left.
  await button(p, 'Back').click();
  await expect(rate).toBeFocused();
  await expect(rate).toHaveValue('5432.10');
  await rate.blur();
  await expect(rate).toHaveValue('$5,432.10');
});

test('withdraw access and switch workspace without leaking answers', async ({
  page: p,
}) => {
  await story(p, 'Failure and recovery');

  await p
    .getByLabel('Simulate failure')
    .selectOption('Access and revision changes');

  const email = p.locator('form input[type=email]');
  await email.fill('private@example.org');
  await button(p, 'Revoke access').click();
  await expect(email).toHaveCount(0);
  await button(p, 'Switch workspace').click();
  await expect(email).toHaveValue('');
  await button(p, 'Erase response').click();
  await expect(email).toHaveCount(0);
});

test('resolve a stale author draft and save retained edits', async ({
  page: p,
}) => {
  await story(p, 'Conflicting author edits', 'form-studio');
  const question = p.getByLabel('Question 1', { exact: true });
  await question.fill('New name');
  await button(p, 'Save').click();
  await button(p, 'Keep my edits').click();
  await expect(question).toHaveValue('New name');
  await button(p, 'Save').click();
  await expect(p.getByText(/Draft saved/).first()).toBeVisible();
});

test('editable integration prompts contain one combined kit command', async ({
  page: p,
}) => {
  for (const [component, name, plugins] of [
    ['forms', 'Minimal renderer', ['forms', 'editor']],
    [
      'form-studio',
      'Form Studio',
      ['form-studio', 'editor', 'forms', 'workflow-builder', 'properties'],
    ],
    [
      'form-review',
      'Submission management',
      [
        'form-review',
        'forms',
        'editor',
        'data-table',
        'filters',
        'properties',
        'timeline',
        'metrics',
        'entity-picker',
        'notification-center',
        'importer',
      ],
    ],
  ] as const) {
    await story(p, name, component);
    await button(p, 'AI prompt').click();
    const prompt = p.getByLabel('Integration prompt');

    const commands = (await prompt.inputValue())
      .split('\n')
      .filter((line) => line.startsWith('npx @makerkit/cli plugins add '));

    expect(commands).toHaveLength(1);
    expect(new Set(commands[0]!.split(' ').slice(4))).toEqual(new Set(plugins));
    await prompt.fill('Integrate this form in my workspace.');
    await expect(button(p, 'Copy prompt')).toBeEnabled();
    await p.keyboard.press('Escape');
  }
});

test('design controls carry through to a device preview and precise insertion', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  await button(p, 'coast cover').click();
  await button(p, 'forest accent').click();
  await button(p, 'Serif').click();
  await button(p, 'Preview').click();
  await button(p, 'Mobile').click();
  const form = p.locator('form').first();
  await expect(form).toHaveClass(/font-serif/);
  await expect(form).toHaveCSS('--primary', '#047857');
  expect((await form.boundingBox())!.width).toBeLessThanOrEqual(375);
  await button(p, 'Design').click();

  await expect(button(p, 'coast cover')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await layerPick(p, 'Your name');
  await button(p, 'Add after Your name').click();
  const search = p.getByLabel('Find a block');
  await search.fill('rating');
  await search.press('ArrowDown');
  await p.keyboard.press('Enter');

  await expect(p.getByLabel('Question 3', { exact: true })).toHaveValue(
    'Work email',
  );

  await button(p, 'Undo').click();

  await expect(p.getByLabel('Question 2', { exact: true })).toHaveValue(
    'Work email',
  );
});

test('phone inspector edits the selected question and returns to the document', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto('/form-studio');
  await p.getByLabel('Question 2', { exact: true }).click();
  await button(p, 'Open inspector').click();

  await p
    .getByRole('dialog')
    .getByLabel('Placeholder')
    .fill('you@work.example');

  await p.keyboard.press('Escape');
  await expect(p.getByRole('dialog')).toHaveCount(0);
  await button(p, 'Preview').click();
  await expect(p.getByPlaceholder('you@work.example')).toBeVisible();
});

test('review on mobile keeps the queue and notes scoped to the selected response', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto('/form-review');
  await p.getByRole('button', { name: /Needs review/ }).click();
  await p.getByText('Liv Bennett', { exact: true }).first().click();
  await p.getByLabel('Review note').fill('Follow up');
  await button(p, 'Next submission').click();
  await expect(p.getByLabel('Review note')).toHaveValue('');
  await expect(p.getByRole('article')).toContainText('Tyler Li');
  await button(p, 'Changes').click();
  await expect(p.getByRole('article')).toContainText('9000.00');
  await button(p, 'Activity').click();
  await button(p, 'Queue').click();
  await expect(p.getByText('Jo Davis', { exact: true })).toHaveCount(0);

  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test('review queue and graph are accessible', async ({ page: p }) => {
  await p.goto('/form-review');
  await expect(button(p, 'Approve')).toBeVisible();

  const scan = async (selector: string) => {
    const { violations } = await new AxeBuilder({ page: p })
      .include(selector)
      .analyze();

    expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual(
      [],
    );
  };

  await scan('[aria-label="Submission management"]');
  await p.goto('/form-studio');
  await button(p, 'Logic').click();
  await expect(p.locator('.react-flow__node')).toHaveCount(5);
  await scan('section[aria-label="Form Studio"]');
});

test('choice display and the graph inspector use the host selectors', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  await p.getByLabel('Question 4', { exact: true }).click();
  await p.getByRole('combobox', { name: 'Presentation', exact: true }).click();
  await p.getByRole('option', { name: 'Dropdown' }).click();
  await button(p, 'Preview').click();
  await p.getByRole('combobox', { name: 'What are you making?' }).click();
  await p.getByRole('option', { name: 'Product launch' }).click();
  await button(p, 'Logic').click();
  await p.getByRole('combobox', { name: 'Inspect page' }).click();
  await p.getByRole('option', { name: 'Production details' }).click();
  await button(p, 'Edit page').click();

  await expect(p.getByLabel('Question 1', { exact: true })).toHaveValue(
    'Preferred date',
  );
});

test('artboards share content and support zoom, selection and mobile style overrides', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  const desktop = p.locator('[data-board=Desktop]');
  const mobile = p.locator('[data-board=Mobile]');
  await button(p, 'Compare canvas').click();
  await expect(mobile).toBeVisible();
  await button(p, 'Zoom in').click();
  await button(p, 'Fit canvas').click();
  await mobile.locator('[data-question-label]').first().click();
  await expect(mobile).toHaveAttribute('data-editing', 'true');
  await p.getByLabel('Question 1', { exact: true }).fill('Full legal name');

  await expect(desktop.locator('[data-question-label]').first()).toHaveValue(
    'Full legal name',
  );

  await button(p, 'Expand Work email').click();
  await button(p, 'Input for Work email').click();
  const input = '[data-address*=email] [data-answer-control]';

  const radius = await desktop
    .locator(input)
    .evaluate((el) => getComputedStyle(el).borderRadius);

  await editSize(p, 'Mobile');
  await p.getByLabel('Corner radius', { exact: true }).press('End');
  // A phone setting leaves the larger sizes exactly as they were.
  await expect(desktop.locator(input)).toHaveCSS('border-radius', radius);
  await expect(mobile.locator(input)).toHaveCSS('border-radius', '40px');
  await button(p, 'Label for Work email').click();
  await p.getByLabel('Text size', { exact: true }).press('End');
  await button(p, 'Preview').click();
  await button(p, 'Mobile').click();

  await expect(p.locator('form input[type=email]')).toHaveCSS(
    'border-radius',
    '40px',
  );

  await expect(p.locator('form legend').nth(1)).toHaveCSS('font-size', '72px');
  await button(p, 'Desktop').click();
  await expect(p.locator('form legend').nth(1)).toHaveCSS('font-size', '14px');
});

test('outline insertion targets another page and action labels follow the draft', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  await button(p, 'Add to page 2').click();
  await p.getByLabel('Find a block').fill('rating');
  await button(p, 'Rating').click();

  await expect(p.getByLabel('Question 3', { exact: true })).toHaveValue(
    'Rating',
  );

  await button(p, 'Previous page').click();
  await button(p, 'Continue · Edit action button').click();
  await p.getByLabel('Next page label').fill('Project details');
  await p.getByLabel('Full width').check();
  await button(p, 'Preview').click();
  await expect(button(p, 'Project details')).toBeVisible();
});

test('nested workshop layout resizes and pins a published design', async ({
  page: p,
}) => {
  await p.goto('/form-studio', { waitUntil: 'domcontentloaded' });
  await button(p, 'New form').click();
  await button(p, 'Workshop registration').click();
  await button(p, 'Design').click();
  await button(p, 'Compare canvas').click();
  await layerPick(p, 'Workshop intro');
  const desktop = p.locator('[data-board=Desktop] [data-layout=opening]');
  const mobile = p.locator('[data-board=Mobile] [data-layout=opening]');

  const tracks = (el: typeof desktop) =>
    el.evaluate(
      (n) => getComputedStyle(n).gridTemplateColumns.split(' ').length,
    );

  await expect(desktop).toBeVisible();
  expect(await tracks(desktop)).toBe(2);
  expect(await tracks(mobile)).toBe(1);
  await photo(p, 'workshop');
  const bar = p.getByRole('slider', { name: 'Column widths' });
  await bar.press('ArrowRight');

  await expect(p.getByLabel('Width of column 1', { exact: true })).toHaveValue(
    '57',
  );

  await button(p, 'Undo').click();
  await expect(bar).toHaveAttribute('aria-valuenow', '56');
  await button(p, 'Redo').click();
  await expect(bar).toHaveAttribute('aria-valuenow', '57');

  const axe = await new AxeBuilder({ page: p })
    .include('section[aria-label="Form Studio"]')
    .analyze();

  expect(
    axe.violations.map((v) => [v.id, v.nodes.slice(0, 2).map((n) => n.target)]),
  ).toEqual([]);

  await button(p, 'Save').click();
  await expect(button(p, 'Save')).toBeDisabled();
  await button(p, 'Publish').click();
  await button(p, 'Confirm publication').click();
  await expect(button(p, 'Open v1')).toBeVisible();
  await layerPick(p, 'Workshop intro');
  await blockAction(p, 'Ungroup');
  await expect(desktop).toHaveCount(0);
  await button(p, 'Open v1').click();
  const dialog = p.getByRole('dialog');

  await expect(
    dialog.locator('[data-layout=opening] [data-layout=copy] h2'),
  ).toHaveText('Landscape in watercolor');

  await dialog.getByLabel('Your name', { exact: true }).first().fill('Ayana');
  await dialog.locator('input[type=email]').fill('ayana@example.org');
  await dialog.getByText('2 pm – 4 pm', { exact: true }).click();

  await dialog
    .getByRole('button', { name: 'Reserve my seat', exact: true })
    .click();

  await expect(dialog.getByText('Response received')).toBeVisible();
});

test('side drop creates a row with stable field identities across undo and preview', async ({
  page: p,
}) => {
  await p.goto('/form-studio', { waitUntil: 'domcontentloaded' });
  const board = p.locator('[data-editing=true]');
  const company = board.locator('[data-block=company]');
  await expect(board.locator('[contenteditable=true]').nth(1)).toBeVisible();
  await layerPick(p, 'Estimated budget (USD)');
  await dragSelected(p, company, 0.97, 0.5);
  await p.mouse.up();

  // The new columns are the only layout that holds exactly these two.
  const holding = (root: Locator) =>
    root
      .locator('[data-layout]')
      .filter({ has: p.locator('[data-layout=company]') })
      .filter({ has: p.locator('[data-layout=budget]') });

  const pair = holding(board);
  await expect(pair.locator('[data-question]')).toHaveCount(2);

  await expect(p.getByLabel('Question 4', { exact: true })).toHaveValue(
    'Estimated budget (USD)',
  );

  await button(p, 'Undo').click();
  await expect(pair).toHaveCount(0);

  await expect(p.getByLabel('Question 5', { exact: true })).toHaveValue(
    'Estimated budget (USD)',
  );

  await button(p, 'Redo').click();
  await button(p, 'Preview').click();
  await expect(holding(p.locator('form')).locator('input')).toHaveCount(2);
  await button(p, 'Mobile').click();
  const row = holding(p.locator('form'));

  expect(
    await row.evaluate(
      (n) => getComputedStyle(n).gridTemplateColumns.split(' ').length,
    ),
  ).toBe(1);
});

test('palette drag, nested field creation and moving out of a group', async ({
  page: p,
}) => {
  await p.goto('/form-studio', { waitUntil: 'domcontentloaded' });
  await button(p, 'Insert').click();
  const board = p.locator('[data-editing=true]');
  const company = board.locator('[data-block=company]');
  const end = await company.boundingBox();
  const start = await button(p, 'Section').boundingBox();
  await p.mouse.move(start!.x + 18, start!.y + 18);
  await p.mouse.down();

  await p.mouse.move(end!.x + end!.width / 2, end!.y + end!.height * 0.8, {
    steps: 18,
  });

  await p.mouse.up();
  await button(p, 'Outline').click();
  await layerPick(p, 'Section');
  await button(p, 'Insert').click();
  await button(p, 'Callout').click();
  await button(p, 'Outline').click();
  await layerPick(p, 'Callout');
  await button(p, 'Insert').click();
  await button(p, 'Rating').click();
  await button(p, 'Outline').click();

  // The section, the callout and the question each have a block of their own.
  const nested = board.locator(
    '[data-layout^=block_] [data-layout^=block_] [data-layout^=block_] [data-question]',
  );

  await expect(nested).toHaveCount(1);
  await layerPick(p, 'Rating');
  await blockAction(p, 'Move out of section');
  await expect(nested).toHaveCount(0);
  await button(p, 'Undo').click();
  await expect(nested).toHaveCount(1);
  await button(p, 'Preview').click();

  await expect(
    p.locator(
      'form [data-layout^=block_] [data-layout^=block_] input[type=radio]',
    ),
  ).toHaveCount(5);

  // Words the editor made up never reach respondents.
  await expect(p.locator('form')).not.toContainText('Before you start');
});

test('document writing, slash at the cursor, pasted questions and recalled answers', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  const board = p.locator('[data-editing=true]');
  const heading = board.locator('[contenteditable=true]').first();
  await heading.fill('Join the waitlist');

  await expect(p.locator('[data-editing=false]')).toContainText(
    'Join the waitlist',
  );

  await heading.press('Enter');
  const inline = p.getByLabel('Insert here', { exact: true });
  await expect(inline).toBeFocused();
  await inline.fill('/rating');
  await inline.press('Enter');

  await expect(p.getByLabel('Question 1', { exact: true })).toHaveValue(
    'Rating',
  );

  await button(p, 'Undo').click();
  const writer = p.getByLabel('Slash command');
  await writer.focus();

  await writer.evaluate((n) => {
    const clipboardData = new DataTransfer();

    clipboardData.setData(
      'text/plain',
      '# Your team\nHow many people?\nemail: Team contact\nThanks',
    );

    n.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  });

  await expect(p.getByLabel('Question 7', { exact: true })).toHaveValue(
    'Team contact',
  );

  const para = board.locator('[contenteditable=true]').last();
  await para.fill('Thanks to ');
  await p.keyboard.type('@Your');
  await expect(p.getByRole('option', { name: 'Your name' })).toBeVisible();
  await p.keyboard.press('Enter');
  await expect(para).toContainText('@Your name');
  await button(p, 'Preview').click();
  await p.locator('form input[type=text]').first().fill('Felix');
  await expect(p.locator('form')).toContainText('Thanks to Felix');
  await expect(p.locator('form')).toContainText('Join the waitlist');
});

test('multi-select nested blocks, group and duplicate as one undoable edit', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  const board = p.locator('[data-editing=true]');
  const questions = board.locator('[data-question]');
  await questions.first().click({ modifiers: ['Meta'] });
  await questions.nth(2).click({ modifiers: ['Meta'] });

  await expect(
    p.getByRole('toolbar', { name: 'Selected blocks' }),
  ).toContainText('2 selected');

  await p
    .getByRole('toolbar', { name: 'Selected blocks' })
    .getByRole('button', { name: 'Make columns' })
    .click();

  const row = board.locator('[data-layout^=columns_]').first();
  await expect(row.locator('[data-question]')).toHaveCount(2);
  await p.getByLabel('Editing surface').focus();
  await p.keyboard.press('ControlOrMeta+d');
  await expect(questions).toHaveCount(7);

  const ids = await questions.evaluateAll((ns) =>
    ns.map((n) => n.getAttribute('data-question')),
  );

  expect(new Set(ids).size).toBe(7);
  await button(p, 'Undo').click();
  await expect(questions).toHaveCount(5);
  await expect(row.locator('[data-question]')).toHaveCount(2);
});

test('tablet overrides, linked styles and input states reach the same live controls', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  await layerPick(p, 'Contact details');
  await editSize(p, 'Tablet');

  await section(p, 'Spacing');

  await p.getByLabel('Padding top', { exact: true }).fill('64');

  const group = p
    .locator('[data-editing=true] [data-layout]')
    .filter({ has: p.locator('[data-question=name]') })
    .first();

  await expect(group).toHaveCSS('padding-top', '64px');
  await section(p, 'Advanced');
  await p.getByLabel('Style name', { exact: true }).fill('Contact row');

  await p
    .getByLabel('Style name', { exact: true })
    .locator('..')
    .getByRole('button', { name: 'Save' })
    .click();

  await expect(button(p, 'Detach')).toBeVisible();
  await button(p, 'Expand Work email').click();
  await button(p, 'Input for Work email').click();
  await p.getByRole('combobox', { name: 'State', exact: true }).click();
  await p.getByRole('option', { name: 'Focus', exact: true }).click();
  await p.getByLabel('Border color', { exact: true }).fill('#0e7490');
  await button(p, 'Preview').click();
  await button(p, 'Tablet').click();
  const input = p.locator('form input[type=email]');
  await input.focus();
  await expect(input).toHaveCSS('border-color', 'rgb(14, 116, 144)');
  await expect(p.locator('form [data-form-size=tablet]')).toBeVisible();
  await p.getByRole('combobox', { name: 'Preview presentation' }).click();
  await p.getByRole('option', { name: 'Conversational' }).click();

  await expect(
    p
      .locator('form [data-layout]')
      .filter({ has: p.locator('input[type=text]') })
      .first(),
  ).toHaveCSS('padding-top', '64px');
});

test('formatting, inline option creation and block clipboard reach preview', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  const board = p.locator('[data-editing=true]');
  const title = board.getByRole('textbox', { name: 'heading 1' });
  await title.fill('Creative project');

  await expect(p.locator('[data-editing=false]')).toContainText(
    'Creative project',
  );

  await title.press('ControlOrMeta+a');
  await p.getByRole('button', { name: /^Bold/ }).click();
  await expect(title.locator('strong')).toHaveText('Creative project');
  await board.getByLabel('Option Brand film').press('Enter');
  const choice = board.getByLabel('Option New option');
  await expect(choice).toBeFocused();
  await choice.fill('Press kit');
  const company = board.locator('[data-block=company]');
  await company.focus();
  await p.keyboard.press('ControlOrMeta+c');
  await p.keyboard.press('ControlOrMeta+v');
  await expect(board.locator('[data-question]')).toHaveCount(6);
  await button(p, 'Preview').click();
  await expect(p.locator('form strong')).toHaveText('Creative project');
  await expect(p.getByText('Press kit', { exact: true })).toBeVisible();
});

test('split and merge at the caret and continue writing in place', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  const rich = p.locator('[data-editing=true] [contenteditable=true]');
  const el = rich.nth(1);
  await el.fill('Hello world');
  await expect(p.locator('[data-editing=false]')).toContainText('Hello world');

  await el.evaluate((n) =>
    window
      .getSelection()!
      .collapse(n.querySelector('[data-lexical-text]')!.firstChild!, 5),
  );

  await p.keyboard.press('Enter');
  await expect(rich.nth(2)).toBeFocused();
  await expect(el).toHaveText('Hello');
  await p.keyboard.press('Backspace');
  await expect(el).toHaveText('Hello world');
  await expect(el).toBeFocused();

  await el.evaluate((n) => {
    const range = document.createRange();
    range.selectNodeContents(n);
    range.collapse(false);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
  });

  await p.keyboard.press('Enter');
  const inline = p.getByLabel('Insert here', { exact: true });
  await inline.fill('Before we begin');
  await inline.press('Enter');
  await expect(inline).toBeFocused();
  await inline.fill('A second line');
  await inline.press('Enter');
  await expect(rich.nth(3)).toHaveText('A second line');
  await inline.fill('/page');
  await inline.press('Enter');
  await expect(p.locator('[data-editing=true] [data-question]')).toHaveCount(5);
  await expect(rich).toHaveCount(0);
  await button(p, 'Undo').click();
  await expect(rich.nth(3)).toHaveText('A second line');
});

test('write hints and the action directly and check responsive input paint', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  const board = p.locator('[data-editing=true]');
  const hint = board.locator('[data-question=email] [data-answer-control]');

  await expect(board.locator('[contenteditable=true]').nth(1)).toBeVisible();
  const box = (await hint.boundingBox())!;
  await p.mouse.click(box.x + 15, box.y + box.height / 2);

  const placeholder = board.getByLabel('Placeholder for Work email');
  await placeholder.fill('mail@studio.example');
  await placeholder.press('Enter');
  const description = board.getByLabel('Description for Work email');
  await expect(description).toHaveCount(0);
  await placeholder.waitFor({ state: 'detached' });
  await blockAction(p, 'Add description');
  await expect(description).toBeFocused();

  // Left empty, the line goes away again.
  await p.keyboard.press('Escape');
  await expect(description).toHaveCount(0);
  await blockAction(p, 'Add description');
  await p.keyboard.type('Use your business address.');
  await button(p, 'Continue · Edit action button').click();
  await p.getByLabel('Action text', { exact: true }).fill('Tell us more');
  await p.getByLabel('Action text', { exact: true }).press('Enter');
  await button(p, 'Expand Work email').click();
  await button(p, 'Input for Work email').click();
  await editSize(p, 'Mobile');
  await p.getByLabel('Text color', { exact: true }).fill('#aa0044');
  await button(p, 'Preview').click();
  await expect(button(p, 'Tell us more')).toBeVisible();
  await expect(p.locator('form')).toContainText('Use your business address.');
  const answer = p.getByPlaceholder('mail@studio.example');
  await expect(answer).toBeVisible();
  await expect(answer).not.toHaveCSS('color', 'rgb(170, 0, 68)');
  await button(p, 'Mobile').click();
  await expect(answer).toHaveCSS('color', 'rgb(170, 0, 68)');
});

test('duplicate and move a styled section across pages with undo', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  await button(p, 'New form').click();
  await button(p, 'Workshop registration').click();
  const board = p.locator('[data-editing=true]');
  const layers = board.locator('[data-layout]');
  // Nine blocks in three columns.
  await expect(layers).toHaveCount(12);
  await p.getByRole('tab', { name: 'Page' }).or(button(p, 'Page')).click();
  await button(p, 'Duplicate page').click();
  await expect(layers).toHaveCount(12);

  await expect(board.locator('[data-layout=opening]')).toHaveCSS(
    'background-color',
    'rgb(16, 62, 57)',
  );

  await expect(
    board.locator('[data-layout=attendee] [data-question]'),
  ).toHaveCount(2);

  // The outline lists both pages; the copy is on the second.
  await p
    .getByRole('navigation', { name: 'Page outline' })
    .getByRole('button', { name: 'Select Workshop intro', exact: true })
    .last()
    .click();

  await blockAction(p, 'Move to page');
  await p.getByRole('menuitem', { name: /^1/ }).click();
  await expect(layers).toHaveCount(18);
  await button(p, 'Undo').click();
  await expect(layers).toHaveCount(12);
  await button(p, 'Undo').click();
  await expect(layers).toHaveCount(12);
  await expect(board.locator('[data-question=name]')).toHaveCount(1);
});

test('resize weighted tracks, drag an inset and hide artwork on phones', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  await button(p, 'New form').click();
  await button(p, 'Workshop registration').click();
  await layerPick(p, 'Workshop intro');

  await p.getByLabel('Number of columns', { exact: true }).press('ArrowRight');

  const board = p.locator('[data-editing=true]');
  const opening = board.locator('[data-layout=opening]');

  const tracks = () =>
    opening.evaluate((n) =>
      getComputedStyle(n)
        .gridTemplateColumns.split(' ')
        .map((x) => parseFloat(x)),
    );

  const bar = p.getByRole('slider', { name: 'Width of columns 1 and 2' });
  await bar.press('Shift+ArrowRight');
  const widths = await tracks();
  expect(widths[0]!).toBeGreaterThan(widths[1]!);
  const top = p.getByRole('slider', { name: 'Top padding' });
  const b = (await top.boundingBox())!;
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x, y + 19, { steps: 6 });
  await p.mouse.up();
  await expect(opening).not.toHaveCSS('padding-top', '12px');
  await button(p, 'Undo').click();
  await expect(opening).toHaveCSS('padding-top', '12px');
  await button(p, 'Compare canvas').click();
  await layerPick(p, 'Coastal study');
  await editSize(p, 'Mobile');
  await p.getByLabel('Hidden on mobile', { exact: true }).check();

  await expect(
    p.locator('[data-board=Desktop] [data-layout=art]'),
  ).toBeVisible();

  await expect(p.locator('[data-board=Mobile] [data-layout=art]')).toHaveCount(
    0,
  );

  await button(p, 'Preview').click();
  await button(p, 'Mobile').click();
  await expect(p.locator('form [data-layout=art]')).toHaveCount(0);
});

test('drag from text across questions and cut into a different form', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  const board = p.locator('[data-editing=true]');
  const copy = board.locator('[contenteditable=true]').nth(1);
  const start = (await copy.boundingBox())!;
  const end = (await board.locator('[data-question=name]').boundingBox())!;
  await p.mouse.move(start.x + 5, start.y + 6);
  await p.mouse.down();
  await p.mouse.move(end.x + 15, end.y + 10, { steps: 12 });
  await p.mouse.up();

  await expect(
    p.getByRole('toolbar', { name: 'Selected blocks' }),
  ).toContainText('2 selected');

  const html = await board.evaluate((n) => {
    const clipboardData = new DataTransfer();

    n.dispatchEvent(
      new ClipboardEvent('cut', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );

    return clipboardData.getData('text/html');
  });

  expect(html).toContain('data-makerkit-blocks');
  await expect(board.locator('[data-question]')).toHaveCount(4);
  await button(p, 'New form').click();
  await button(p, 'Workshop registration').click();
  await expect(board.locator('[data-question]')).toHaveCount(3);

  await p.getByLabel('Slash command').evaluate((n, html) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/html', html);

    n.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, html);

  await expect(board.locator('[data-question]')).toHaveCount(4);
  await expect(board).toContainText('North Studio');
  await button(p, 'Undo').click();
  await expect(board.locator('[data-question]')).toHaveCount(3);
});

test('writing examples open as editable documents and keep the chosen view through preview', async ({
  page: p,
}) => {
  await story(p, 'Example · Product interview', 'form-studio');
  const paper = editorOf(p);
  await expect(paper.locator('[data-page]')).toHaveCount(2);
  await expect(paper).toContainText('Thanks, @First name');

  await expect(p.getByLabel('Open standalone playground')).toHaveAttribute(
    'href',
    '/form-studio?example=interview',
  );

  const first = paper.locator('[data-question-label]').first();
  await first.fill('Preferred name');
  await button(p, 'Preview').click();
  await expect(p.locator('form')).toContainText('Preferred name');
  await button(p, 'Writing').click();
  await expect(first).toHaveValue('Preferred name');
  await button(p, 'Examples').click();
  const confirmation = p.waitForEvent('dialog');
  await button(p, 'Watercolor class').click();

  expect((await confirmation).message()).toContain(
    'Replace this local example',
  );

  await expect(paper).toContainText('Landscape in watercolor');
  await button(p, 'Design').click();
  await expect(button(p, 'Select Introduction')).toBeVisible();
});

test('examples open in their own mode and reload on mobile', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto('/form-studio');
  await button(p, 'Examples').click();
  await button(p, 'Reader survey').click();
  const paper = editorOf(p);
  await expect(paper).toContainText('On reading');
  await expect(p).toHaveURL(/example=reader$/);
  await p.reload();
  await expect(paper).toContainText('On reading');

  for (const mode of ['Writing', 'Design', 'Journey', 'Logic', 'Preview'])
    await expect(button(p, mode)).toBeInViewport();

  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test('writing mode keeps all pages on one surface and follows the active page into design', async ({
  page: p,
}) => {
  await p.goto('/form-studio');

  await expect(
    p.locator('[data-editing=true] [contenteditable=true]').first(),
  ).toBeVisible();

  await button(p, 'Writing').click();
  const paper = editorOf(p);
  await expect(paper).toBeVisible();
  await expect(paper.locator('[data-page]')).toHaveCount(2);
  await expect(paper.locator('[data-leaf=question]')).toHaveCount(7);
  await expect(p.locator('[contenteditable=true]')).toHaveCount(1);
  const second = paper.getByText('Production details', { exact: true }).first();
  await second.click();
  await second.evaluate((n) => window.getSelection()!.selectAllChildren(n));
  await p.keyboard.insertText('Your project timeline');
  await expect(paper).toContainText('Your project timeline');
  await button(p, 'Design').click();

  await expect(p.locator('[data-editing=true]')).toContainText(
    'Your project timeline',
  );
});

test('large questionnaire retains fast edits through a nine-level section and immediate preview', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  const board = p.locator('[data-editing=true]');
  await expect(board.locator('[contenteditable=true]').nth(1)).toBeVisible();
  const writer = p.getByLabel('Slash command');

  await writer.evaluate((n) => {
    type Chunk = {
      id: string;
      kind: 'slot' | 'group';
      children?: Chunk[];
      field?: string;
    };

    const blocks: Chunk[] = [];
    let list = blocks;

    for (let i = 0; i < 9; i++) {
      const children: Chunk[] = [];
      list.push({ id: 'group' + i, kind: 'group', children });
      list = children;
    }

    const fields = Array.from({ length: 75 }, (_, i) => ({
      type: 'text',
      label: 'Test question ' + (i + 1),
      id: 'q' + i,
    }));

    const copy = Object.fromEntries(
      fields.map(({ id }) => {
        list.push({ kind: 'slot', id, field: id });
        return [id, { type: 'field', field: id }];
      }),
    );

    const data = {
      version: 1,
      origin: 'bench',
      blocks,
      fields,
      copy,
      styles: {},
      links: [],
      appearance: {},
    };

    const clipboardData = new DataTransfer();

    clipboardData.setData(
      'application/x-makerkit-form-blocks',
      JSON.stringify(data),
    );

    n.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  });

  const labels = board.locator('[data-question-label]');
  await expect(labels).toHaveCount(80);
  const last = labels.last();
  await last.focus();
  await last.selectText();
  await p.keyboard.type('Almost done');
  await button(p, 'Preview').click();

  await expect(
    p.locator('form').getByText('Almost done', { exact: true }).first(),
  ).toBeVisible();
});

test('Lexical ranges edit and insert questions without replacing the page design', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  await button(p, 'Writing').click();
  const root = editorOf(p);
  const para = root.locator('[data-page] > p').first();
  await para.click();
  await placeCaret(para, 5);
  await p.keyboard.press('Enter');
  await expect(para).toHaveText('North');
  await p.keyboard.press('Backspace');
  await expect(para).toHaveText('North Studio · Video production');
  await p.keyboard.type('ABC');
  await expect(para).toContainText('NorthABC');
  await p.keyboard.press('ControlOrMeta+z');
  await expect(para).toHaveText('North Studio · Video production');
  await expect(button(p, 'Redo')).toBeEnabled();
  await button(p, 'Redo').click();
  await expect(para).toContainText('NorthABC');
  await button(p, 'Undo').click();
  await expect(para).toHaveText('North Studio · Video production');
  await root.locator('[data-question-label]').first().fill('Contact person');
  await para.click();
  await placeCaret(para);
  await p.keyboard.press('Enter');
  await p.keyboard.type('/email');

  await expect(
    p.getByRole('option', { name: 'Email', exact: true }),
  ).toBeVisible();

  await p.keyboard.press('Enter');
  await expect(root.locator('[data-leaf=question]')).toHaveCount(8);

  const text = await root.evaluate((n) => {
    const r = document.createRange();
    r.setStartBefore(n.querySelector('p')!);
    r.setEndAfter(n.querySelector('[data-block=name]')!);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(r);
    const data = new DataTransfer();

    n.dispatchEvent(
      new ClipboardEvent('copy', {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );

    return data.getData('text/plain');
  });

  expect(text).toContain('Contact person');
  expect(text).toContain('North Studio');
  await button(p, 'Design').click();
  const board = p.locator('[data-editing=true]');

  await expect(
    board.locator('[data-layout=contact] [data-question]'),
  ).toHaveCount(2);

  await expect(board.locator('[data-question-label]').first()).toHaveValue(
    'Email',
  );
});

async function openDocument(p: Page, example = '') {
  await p.goto('/form-studio' + example, { waitUntil: 'domcontentloaded' });
  // The shared development host may still be compiling the lazy editor.
  await button(p, 'Writing').click({ timeout: 45000 });
  const doc = p.getByRole('region', { name: 'Writing surface', exact: true });
  await expect(doc.locator('[data-question-label]').first()).toBeVisible();
  return doc;
}

test('writing choices edit in place and keep question actions behind the handle', async ({
  page: p,
}) => {
  const doc = await openDocument(p, '?example=interview');

  const question = doc
    .locator('[data-leaf=question]')
    .filter({ hasText: 'How do you plan your week?' });

  const next = doc
    .locator('[data-leaf=question]')
    .filter({ hasText: 'What gets in the way?' });

  const options = question.locator('textarea[data-part^="choice:"]');
  const option = options.first();
  const description = question.locator('textarea[data-part=help]');

  const geometry = () =>
    next.evaluate((n) => [
      n.getBoundingClientRect().top,
      n.closest('[data-writing-scroll]')!.scrollHeight,
    ]);

  await option.scrollIntoViewIfNeeded();
  const before = await geometry();
  await option.click();
  await expect(option).toBeFocused();
  await expect(option).toHaveValue('A calendar app');
  await expect(description).toHaveCount(0);
  await expect(question.locator('input:checked')).toHaveCount(0);
  await option.press('Tab');
  await expect(options.nth(1)).toBeFocused();
  await expect(options.nth(1)).toHaveValue('A paper planner');
  await option.click();
  await option.press('ControlOrMeta+a');
  await option.press('ArrowLeft');
  await option.press('Shift+ArrowRight');
  await p.keyboard.type('My');
  await expect(option).toHaveValue('My calendar app');
  await expect(option).toBeFocused();
  await question.locator('[data-question-label]').click();
  expect(await geometry()).toEqual(before);
  await button(p, 'Required').click();
  await expect(button(p, 'Required')).toHaveAttribute('aria-pressed', 'true');
  await expect(question.locator('[data-question-label]')).toBeFocused();
  expect(await geometry()).toEqual(before);
  await button(p, 'Add description').click();
  await expect(description).toBeFocused();
  await p.keyboard.type('Choose the closest match.');
  await p.keyboard.press('Escape');
  await expect(question).toHaveAttribute('data-selected', '');
  await next.locator('[data-question-label]').click();
  await expect(question).not.toHaveAttribute('data-selected', '');
  await expect(description).toHaveValue('Choose the closest match.');
  await button(p, 'Preview').click();
  await expect(p.getByRole('radio', { name: 'My calendar app' })).toBeVisible();
  await expect(p.locator('form')).toContainText('Choose the closest match.');
});

test('writing question handles support nested dragging without opening actions', async ({
  page: p,
}) => {
  const doc = await workshopDocument(p);
  const labels = doc.locator('[data-block=attendee] [data-question-label]');
  await expect(labels.first()).toHaveValue('Your name');
  const source = doc.locator('[data-block=email]');
  await source.evaluate((n) => n.scrollIntoView({ block: 'center' }));
  await source.hover();
  const grip = p.getByRole('button', { name: /^Move or change / });
  const a = (await grip.boundingBox())!;
  const b = (await doc.locator('[data-block=name]').boundingBox())!;
  await p.mouse.move(a.x + 10, a.y + 12);
  await p.mouse.down();
  await p.mouse.move(a.x + 10, a.y - 6, { steps: 4 });
  await p.mouse.move(b.x + 65, b.y + 4, { steps: 10 });
  await p.mouse.up();
  await expect(labels.first()).toHaveValue('Email address');
  await expect(p.getByRole('menu')).toHaveCount(0);
  await button(p, 'Undo').click();
  await expect(labels.first()).toHaveValue('Your name');
  await p.setViewportSize({ width: 390, height: 844 });
  const menu = await blockMenu(p, source);
  await menu.getByRole('menuitem', { name: /^Duplicate/ }).click();
  await expect(labels).toHaveCount(3);
});

test('document arrows cross the section edge, Enter writes between questions and slash stays nested', async ({
  page: p,
}) => {
  const doc = await openDocument(p);
  const editor = editorOf(p);
  const first = doc.locator('[data-question-label]').first();
  await first.focus();
  await first.evaluate((n: HTMLTextAreaElement) => n.setSelectionRange(0, 0));
  await p.keyboard.press('ArrowUp');
  await expect(editor).toBeFocused();

  expect(
    await doc.evaluate(() => getSelection()?.anchorNode?.textContent),
  ).toContain('Video production');

  await p.keyboard.press('ArrowDown');
  await expect(first).toBeFocused();
  await first.press('ControlOrMeta+ArrowRight');
  await p.keyboard.press('Enter');
  await expect(editor).toBeFocused();
  await p.keyboard.type('Where can we reach you?');
  const contact = doc.locator('[data-block=contact]');
  const note = contact.locator('p[data-block]').first();
  await expect(note).toHaveText('Where can we reach you?');
  await p.keyboard.press('Enter');
  await p.keyboard.type('/email');
  await p.keyboard.press('Enter');
  await expect(contact.locator('[data-question-label]')).toHaveCount(3);
  await expect(contact.locator('p[data-block]')).toHaveCount(1);
  await button(p, 'Design').click();
  const group = p.locator('[data-editing=true] [data-layout=contact]');
  await expect(group).toContainText('Where can we reach you?');
  await expect(group.locator('[data-question-label]')).toHaveCount(3);
});

test('document mixed cut preserves unselected prose, structured paste and undo', async ({
  page: p,
}) => {
  const doc = await openDocument(p);
  const editor = editorOf(p);
  const para = doc.locator('[data-page] > p').first();
  await para.click();

  const text = await editor.evaluate((n) => {
    const r = document.createRange();
    r.setStart(n.querySelector('p [data-lexical-text]')!.firstChild!, 15);
    r.setEndAfter(n.querySelector('[data-block=name]')!);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(r);
    const clipboardData = new DataTransfer();

    n.dispatchEvent(
      new ClipboardEvent('cut', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );

    return clipboardData.getData('text/plain');
  });

  expect(text).toBe('Video production\nShort text: Your name *');
  await expect(para).toHaveText('North Studio ·');
  await expect(doc.locator('[data-question-label]')).toHaveCount(6);
  await button(p, 'Undo').click();
  await expect(para).toHaveText('North Studio · Video production');
  await expect(doc.locator('[data-question-label]')).toHaveCount(7);
  await para.click();
  await placeCaret(para);
  await p.keyboard.press('Enter');

  await pasteText(
    editor,
    '# Your team\nHow many people?\nemail: Team contact\nThanks',
  );

  await expect(doc.locator('[data-question-label]')).toHaveCount(9);

  await expect(doc.locator('[data-question-label]').nth(1)).toHaveValue(
    'Team contact',
  );

  await expect(doc.locator('h2').nth(1)).toHaveText('Your team');
  await button(p, 'Undo').click();
  await expect(doc.locator('[data-question-label]')).toHaveCount(7);
});

test('document edits across pages preserve both boundaries and undo together', async ({
  page: p,
}) => {
  const doc = await openDocument(p, '?example=interview');
  const start = doc.getByText(/Think about the last time/).last();
  await start.click();

  const copied = await editorOf(p).evaluate((n) => {
    const find = (tag: string, text: string) =>
      [...n.querySelectorAll(tag + ' [data-lexical-text]')].find((el) =>
        el.textContent!.includes(text),
      )!.firstChild!;

    const r = document.createRange();
    r.setStart(find('p', 'Think about the last time'), 11);
    r.setEnd(find('h2', 'Join the interview'), 9);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(r);
    const clipboardData = new DataTransfer();

    n.dispatchEvent(
      new ClipboardEvent('cut', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );

    return clipboardData.getData('text/plain');
  });

  expect(copied).toContain('What gets in the way?');
  expect(copied).not.toContain('Think about');
  await expect(doc.locator('[data-page]')).toHaveCount(2);
  await expect(doc.locator('h2').nth(1)).toHaveText('interview');
  await expect(doc.locator('[data-question-label]')).toHaveCount(4);
  await button(p, 'Undo').click();
  await expect(doc.locator('h2').nth(1)).toHaveText('Join the interview');
  await expect(doc.locator('[data-question-label]')).toHaveCount(5);
  await expect(start).toBeVisible();
});

test('document blanks and explicit exits survive nested workshop editing', async ({
  page: p,
}) => {
  const doc = await workshopDocument(p);
  const lines = doc.locator('[data-block=copy] > p');
  await lines.first().click();
  await placeCaret(lines.first());
  await p.keyboard.press('Enter');
  await p.keyboard.press('Shift+Enter');
  await p.keyboard.type('Bring a sketchbook');
  await expect(lines).toHaveCount(2);
  await button(p, 'Design').click();

  await expect(
    p.locator('[data-editing=true] [data-layout=copy]'),
  ).toContainText('Bring a sketchbook');

  await button(p, 'Writing').click();
  await expect(lines).toHaveCount(2);
  await expect(lines.last()).toHaveText('Bring a sketchbook');
  await expect(lines.last().locator('br')).not.toHaveCount(0);

  // Enter on an empty last line leaves the column.
  await lines.last().click();
  await placeCaret(lines.last());
  await p.keyboard.press('Enter');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Outside the column');
  await expect(lines).toHaveCount(2);

  await expect(
    doc.locator('p').filter({ hasText: 'Outside the column' }),
  ).toHaveCount(1);
});

test('nested canvas controls resize a child, set grid span, nudge and undo', async ({
  page: p,
}) => {
  await p.goto('/form-studio?template=Workshop registration&view=writing', {
    waitUntil: 'domcontentloaded',
  });

  await button(p, 'Design').click();
  await layerPick(p, 'Coastal study');
  // Alone in its column, the picture stands for that column in the row.
  const art = p.locator(
    '[data-editing=true] [data-layout]:has(> [data-layout=art])',
  );

  await p.getByLabel('Columns wide', { exact: true }).press('ArrowRight');
  await expect(art).toHaveCSS('grid-column-end', 'span 2');
  await button(p, 'Undo').click();
  await expect(art).toHaveCSS('grid-column-end', 'span 1');
  await p.getByLabel('Starts at column', { exact: true }).press('ArrowRight');
  await expect(art).toHaveCSS('grid-column-start', '1');

  const picture = art.locator('[data-layout=art]');

  const width = p
    .getByLabel('Editing surface')
    .getByRole('slider', { name: 'Width', exact: true });

  const old = Number(await width.getAttribute('aria-valuenow'));
  await width.press('Shift+ArrowLeft');

  await expect
    .poll(() =>
      picture.evaluate((el) =>
        Math.round(parseFloat(getComputedStyle(el).width)),
      ),
    )
    .toBe(old - 10);

  await section(p, 'Advanced');

  await p.getByLabel('Nudge down value', { exact: true }).fill('10');

  await expect(picture).toHaveCSS('top', '10px');
  await button(p, 'Undo').click();
  await expect(picture).not.toHaveCSS('top', '10px');
});

test('drag prose from a nested column to another section in Writing mode', async ({
  page: p,
}) => {
  const doc = await workshopDocument(p);
  const line = doc.locator('[data-block=copy] > p').first();
  await line.hover();
  const grip = p.getByRole('button', { name: /^Move or change / });
  await expect(grip).toBeVisible();
  const a = (await grip.boundingBox())!;
  const b = (await doc.locator('[data-block=name]').boundingBox())!;
  await p.mouse.move(a.x + 10, a.y + 12);
  await p.mouse.down();
  await p.mouse.move(a.x + 10, a.y + 35, { steps: 4 });
  await p.mouse.move(b.x + 90, b.y + 4, { steps: 14 });
  await p.mouse.up();

  await expect(
    doc.locator('[data-block=attendee] p[data-block]'),
  ).toContainText('All materials included.');

  await button(p, 'Undo').click();
  await expect(line).toContainText('All materials included.');
});

test('mobile drag respects the visible order and leaves desktop untouched', async ({
  page: p,
}) => {
  await openDocument(p, '?template=Workshop registration&view=writing');
  await button(p, 'Design').click();
  const mobile = p.locator('[data-board=Mobile]');
  const desktop = p.locator('[data-board=Desktop]');
  // The picture sits in a column of its own, next to the text.
  const order = '[data-layout=opening] > [data-layout]';
  const art = 'column:art';
  await button(p, 'Compare canvas').click();
  await mobile.locator('[data-layout=art]').click();
  await p.getByLabel('Order on mobile', { exact: true }).fill('-2');

  await expect(mobile.locator(order).first()).toHaveAttribute(
    'data-layout',
    art,
  );

  await expect(desktop.locator(order).first()).toHaveAttribute(
    'data-layout',
    'copy',
  );

  await dragSelected(p, mobile.locator('[data-layout=copy]'), 0.5, 0.97);
  await p.mouse.up();

  await expect(mobile.locator(order).first()).toHaveAttribute(
    'data-layout',
    'copy',
  );

  await expect(desktop.locator(order).first()).toHaveAttribute(
    'data-layout',
    'copy',
  );

  await button(p, 'Undo').click();

  await expect(mobile.locator(order).first()).toHaveAttribute(
    'data-layout',
    art,
  );
});

test('new columns accept typing immediately and keep the next question in its column', async ({
  page: p,
}) => {
  const doc = await workshopDocument(p);
  const copy = doc.locator('[data-block=copy]');
  const line = copy.locator('> p').first();
  await line.click();
  await placeCaret(line);
  await p.keyboard.press('Enter');
  await p.keyboard.type('/columns');
  await p.keyboard.press('Enter');
  const columns = copy.locator('[data-grid] > [data-section]');
  await expect(columns).toHaveCount(2);
  const id = await columns.first().getAttribute('data-block');
  await p.keyboard.type('Your second guest');
  await p.keyboard.press('Enter');
  await p.keyboard.type('/email');
  await p.keyboard.press('Enter');
  const column = doc.locator('[data-block="' + id + '"]');
  await expect(column).toContainText('Your second guest');
  await expect(column.locator('[data-question-label]')).toHaveValue('Email');
  await expect(columns.last().locator('[data-question-label]')).toHaveCount(0);
  await button(p, 'Design').click();

  const target = p.locator(
    '[data-editing=true] [data-layout=copy] [data-layout="' + id + '"]',
  );

  await expect(target).toContainText('Your second guest');
  await expect(target.locator('[data-question-label]')).toHaveCount(1);
});

test('nested writing converts a field in place and edits its rules', async ({
  page: p,
}) => {
  const doc = await workshopDocument(p);
  const email = doc.locator('[data-block=attendee] [data-block=email]');
  const menu = await blockMenu(p, email);
  await menu.getByRole('menuitem', { name: 'Turn into…' }).click();

  await p
    .getByRole('dialog', { name: 'Turn into' })
    .getByRole('button', { name: 'Short text', exact: true })
    .click();

  await expect(email).toHaveCount(1);
  await email.locator('[data-question-label]').click();
  await expect(button(p, 'Required')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(p, 'Question type, Short text')).toBeVisible();
  await button(p, 'Show only when').click();
  await button(p, 'Show when').click();
  await button(p, 'Apply rule').click();
  await p.keyboard.press('Escape');

  await expect(
    email.getByRole('button', { name: /Shows when Your name/ }),
  ).toBeVisible();

  await button(p, 'Preview').click();
  await expect(p.locator('form')).not.toContainText('Email address');
  await p.locator('form input').first().fill('Ana');
  await expect(p.locator('form')).toContainText('Email address');
  await expect(p.locator('form input[type=email]')).toHaveCount(0);
});

test('linked attendee copies keep distinct answers and undo together', async ({
  page: p,
}) => {
  await workshopDocument(p);
  await button(p, 'Design').click();
  await layerAction(p, 'Attendee', 'Duplicate and keep linked');
  await button(p, 'Writing').click();
  const labels = editorOf(p).locator('[data-question-label]');
  await expect(labels).toHaveCount(5);
  await labels.first().fill('Guest name');
  await expect(labels.nth(2)).toHaveValue('Guest name');
  await button(p, 'Undo').click();
  await expect(labels.first()).toHaveValue('Your name');
  await expect(labels.nth(2)).toHaveValue('Your name');
  await button(p, 'Preview').click();
  const inputs = p.locator('form input[type=text]');
  await inputs.first().fill('Ada');
  await expect(inputs.nth(1)).toHaveValue('');
});

const writtenLabel = (p: Page) =>
  p.locator('[data-writing] textarea[data-part=label]').first();

const workshopDocument = (p: Page) =>
  openDocument(p, '?template=Workshop registration&view=writing');

/** The one editor that holds every page. */
const editorOf = (p: Page) =>
  p.getByRole('textbox', { name: 'Form', exact: true });

const placeCaret = (line: Locator, offset = 9999) =>
  line.evaluate((n, offset) => {
    const text = n.querySelector('[data-lexical-text]')!.firstChild!;
    getSelection()!.collapse(text, Math.min(offset, text.textContent!.length));
  }, offset);

const pasteText = (root: Locator, text: string) =>
  root.evaluate((n, text) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', text);

    n.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, text);

/** Opens the menu of the handle beside a block. */
async function blockMenu(p: Page, block: Locator) {
  await block.hover();
  await p.getByRole('button', { name: /^Move or change / }).click();
  const menu = p.getByRole('menu', { name: 'Block actions' });
  await expect(menu).toBeVisible();
  return menu;
}

/** An entry of the menu that a layer has in Design. */
async function layerAction(p: Page, layer: string, action: string) {
  await button(p, 'Select ' + layer).click({ button: 'right' });
  await p.getByRole('menuitem', { name: new RegExp('^' + action) }).click();
}

test('journey design and revision history survive a reload and restore together', async ({
  page: p,
}) => {
  await openDocument(p, '?example=interview');
  await button(p, 'Journey').click();
  await button(p, 'Use conversational layout').click();
  await button(p, 'Add screen').click();
  await button(p, 'Welcome screen').click();
  const greeting = p.getByRole('textbox', { name: 'Welcome title' });
  await greeting.fill('Welcome to the panel');
  await button(p, 'Screen coast').click();
  await p.locator('[data-screen=firstName] > button').first().click();
  await button(p, 'Screen ember').click();
  await p.getByLabel('Media position').click();
  await p.getByRole('option', { name: 'Right' }).click();
  await p.locator('[data-screen=welcome] > button').first().click();
  await button(p, 'Play journey').click();
  const play = p.getByRole('dialog', { name: 'Play journey' });

  await expect(
    play.getByRole('heading', { name: 'Welcome to the panel' }),
  ).toBeVisible();

  await play.getByRole('button', { name: 'Start', exact: true }).click();

  await expect(
    play.locator('[data-conversation-screen=firstName] svg').first(),
  ).toBeVisible();

  await play.getByRole('button', { name: 'Close' }).click();
  await button(p, 'Publish').click();
  await button(p, 'Confirm publication').click();
  await p.locator('[data-screen=firstName] > button').first().click();
  const question = p.getByRole('textbox', { name: 'Question' });
  await question.fill('Later name');
  await p.locator('[data-screen=welcome] > button').first().click();
  await greeting.fill('Changed greeting');
  await expect(button(p, 'Save')).toBeDisabled();
  await p.reload();
  await button(p, 'Journey').click();
  await expect(greeting).toHaveText('Changed greeting', { timeout: 45000 });
  await button(p, 'Writing').click();
  await expect(writtenLabel(p)).toHaveValue('Later name');
  await button(p, 'Journey').click();
  await p.locator('[data-screen=welcome] > button').first().click();
  await button(p, 'Form actions').click();
  await button(p, 'Version history').click();
  await button(p, 'Compare designs').click();
  await expect(p.getByRole('dialog').locator('form')).toHaveCount(2);

  await expect(
    p.getByRole('dialog').getByText('Welcome to the panel', { exact: true }),
  ).toBeVisible();

  await expect(
    p.getByRole('dialog').getByText('Changed greeting', { exact: true }),
  ).toBeVisible();

  await button(p, 'Restore to draft').click();
  await expect(greeting).toHaveText('Welcome to the panel');
  await p.locator('[data-screen=firstName] > button').first().click();
  await expect(question).toHaveText('First name');
  await button(p, 'Writing').click();
  await expect(writtenLabel(p)).toHaveValue('First name');
  await button(p, 'Preview').click();

  await expect(
    p.getByRole('heading', { name: 'Welcome to the panel' }),
  ).toBeVisible();
});

test('nested layer overrides can be reset independently and locked from writing', async ({
  page: p,
}) => {
  const doc = await workshopDocument(p);
  await button(p, 'Design').click();
  await layerAction(p, 'Attendee', 'Lock');
  await button(p, 'Writing').click();
  await doc.locator('[data-question-label]').first().fill('Prevented');
  await expect(p.getByText(/Unlock/).first()).toBeVisible();

  await expect(doc.locator('[data-question-label]').first()).toHaveValue(
    'Your name',
  );
});

test('writing grid keeps the caret and nested questionnaire across reading order and phone', async ({
  page: p,
}) => {
  const doc = await workshopDocument(p);
  const editor = editorOf(p);

  const coords = () =>
    doc
      .locator('[data-block=attendee] [data-leaf=question]')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));

  const view = async (name: string) => {
    await button(p, 'Search this form').click();
    await p.getByPlaceholder('Search questions, pages and blocks').fill(name);
    await p.keyboard.press('Enter');
  };

  const positions = await coords();
  expect(positions[1]!).toBeGreaterThan(positions[0]! + 150);
  await view('Show as one column');
  await expect.poll(async () => new Set(await coords()).size).toBe(1);
  await view('Show columns');
  await expect.poll(coords).toEqual(positions);
  const copy = doc.locator('[data-block=copy]');
  await copy.locator('> p').first().hover();
  await button(p, 'Add below').click();
  await expect(p.getByRole('listbox', { name: 'Add a block' })).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(p.getByRole('listbox')).toHaveCount(0);
  await expect(editor).toBeFocused();

  await pasteText(
    editor,
    '**Materials** for you\n1. Which colors? *\n- [ ] Blue\n- [ ] Green\nEmail: Contact',
  );

  const options = copy.locator('textarea[data-part^="choice:"]');
  await expect(copy.locator('strong')).toHaveText('Materials');
  await expect(options).toHaveCount(2);

  await expect(copy.locator('[data-question-label]').last()).toHaveValue(
    'Contact',
  );

  await p.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => new Set(await coords()).size).toBe(1);
  await expect(options).toHaveCount(2);

  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test('a concurrent design save requires explicit reconciliation', async ({
  page: p,
}) => {
  await openDocument(p, '?example=interview');
  const tab = await p.context().newPage();
  await openDocument(tab, '?example=interview');
  await button(p, 'Journey').click();
  await p.locator('[data-screen=firstName] > button').first().click();
  await p.getByRole('textbox', { name: 'Question' }).fill('From this tab');
  await expect(button(p, 'Save')).toBeDisabled();
  await button(tab, 'Journey').click();
  await button(tab, 'Add screen').click();
  await button(tab, 'Welcome screen').click();
  const greeting = tab.getByRole('textbox', { name: 'Welcome title' });
  await greeting.fill('My greeting');
  await expect(button(tab, 'Keep my edits')).toBeVisible();
  await button(tab, 'Use the other version').click();
  await button(tab, 'Cancel').click();
  await expect(greeting).toHaveText('My greeting');
  await button(tab, 'Use the other version').click();
  await button(tab, 'Replace my edits').click();
  await expect(greeting).toHaveCount(0);

  await expect(tab.getByRole('textbox', { name: 'Question' })).toHaveText(
    'From this tab',
  );

  await button(tab, 'Writing').click();
  await expect(writtenLabel(tab)).toHaveValue('From this tab');
  await tab.close();
});

test('linked nested prose keeps the insertion point inside a sentence', async ({
  page: p,
}) => {
  const doc = await workshopDocument(p);
  await button(p, 'Design').click();
  await layerAction(p, 'Workshop intro', 'Duplicate and keep linked');
  await button(p, 'Writing').click();
  const line = doc.locator('p[data-block]').first();
  const original = (await line.textContent())!;
  await line.click();
  await placeCaret(line, 4);
  await p.keyboard.type('one two ', { delay: 45 });

  await expect(
    doc.getByText(original.slice(0, 4) + 'one two ' + original.slice(4), {
      exact: true,
    }),
  ).toHaveCount(2);

  expect(await p.evaluate(() => getSelection()!.anchorOffset)).toBe(12);
});

test('writing selection toolbar and duplicate shortcut respect nested parents', async ({
  page: p,
}) => {
  const doc = await workshopDocument(p);
  const copy = doc.locator('[data-block=copy]');
  const line = copy.locator('> p').first();
  await line.click();

  await line.evaluate((n) => {
    const text = n.querySelector('[data-lexical-text]')!.firstChild!;
    getSelection()!.setBaseAndExtent(text, 0, text, 5);
  });

  const tools = p.getByRole('group', { name: 'Formatting tools' });
  await expect(tools.getByLabel('Show an answer')).toBeVisible();
  await tools.getByLabel('Turn into').click();

  await p
    .getByRole('dialog', { name: 'Turn into' })
    .getByRole('button', { name: 'Heading', exact: true })
    .click();

  await expect(copy.locator('h2')).toHaveCount(2);
  await copy.locator('h2').last().click();
  await p.keyboard.press('ControlOrMeta+d');
  await expect(copy.locator('h2')).toHaveCount(3);
  const labels = doc.locator('[data-block=attendee] [data-question-label]');
  await labels.first().click();
  await p.keyboard.press('ControlOrMeta+d');
  await expect(labels).toHaveCount(3);
});

test('the error list fills in an earlier answer, as the title does', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=residency&view=writing');

  await p
    .getByRole('textbox', { name: 'Question', exact: true })
    .filter({ hasText: 'Last name' })
    .click();

  await p.keyboard.press('ControlOrMeta+ArrowRight');
  await p.keyboard.type(', @First');
  await p.getByRole('option', { name: 'First name' }).click();
  await expect(p.locator('[data-writing]')).not.toContainText('{{');
  await button(p, 'Preview').click();
  const form = p.locator('form');
  await form.getByLabel('First name', { exact: true }).fill('Ada');
  await form.getByRole('button', { name: /Submit|Send|Apply/ }).click();

  await form
    .getByRole('button', { name: 'Last name, Ada · This field is required.' })
    .click();

  await expect(form.getByLabel('Last name, Ada')).toBeFocused();
});
