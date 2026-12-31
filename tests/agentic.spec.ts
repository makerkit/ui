import { expect, test, type Page } from '@playwright/test';

const coding = '/#/agentic/coding%20agent';
const newsletter = '/#/agentic/newsletter%20edits';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const menuAction = (page: Page, name: string) =>
  page.getByRole('menuitem', { name, exact: true });

const input = (page: Page) =>
  page.getByRole('textbox', { name: 'Coding prompt' });

const chat = (page: Page) => page.getByRole('log', { name: 'Session' });
const summary = (page: Page) => page.locator('[data-slot=agent-summary]');

test('agentic workspace inspects tools, workers and changes, applies once, verifies and reverts', async ({
  page,
}) => {
  await page.goto(coding, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('coding-agent').waitFor();
  await expect(button(page, 'Allow once')).toBeVisible();

  await chat(page)
    .getByRole('button', { name: /pnpm test cart/ })
    .click();

  await expect(chat(page).getByText(/Expected 36, received 12/)).toBeVisible();

  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (text: string) => {
          document.body.dataset.copied = text;
          return Promise.resolve();
        },
      },
    }),
  );

  await button(page, 'Copy command').click();

  await expect(page.locator('body')).toHaveAttribute(
    'data-copied',
    'pnpm test cart',
  );

  await chat(page)
    .getByRole('button', { name: /pnpm test cart/ })
    .click();

  await button(page, '3 done').click();

  await summary(page)
    .getByRole('button', { name: 'Tests', exact: true })
    .click();

  await expect(summary(page)).toContainText('Expected 36');
  await button(page, 'fix/cart-total').click();

  await expect(
    summary(page)
      .locator('[data-slot=change-summary]')
      .getByText('src/cart.ts'),
  ).toBeVisible();

  await expect(chat(page).locator('[data-line=added]')).toContainText(
    'item.qty',
  );

  await button(page, 'Allow once').click();
  await expect(chat(page)).toContainText('1 test passed');
  await expect(chat(page)).toContainText('The regression test now passes.');
  await button(page, 'Revert changes').click();
  await expect(chat(page)).toContainText('Revert this edit?');
  await button(page, 'Allow once').click();
  await expect(chat(page)).toContainText('Restored the original file.');
  await expect(summary(page)).toContainText('No changes');
});

test('agentic denial, plan mode, attachments, slash and file completion, interruption and history', async ({
  page,
}) => {
  await page.goto(coding, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('coding-agent').waitFor();
  await button(page, 'Deny').click();
  await expect(chat(page)).toContainText('No files changed.');
  await expect(summary(page)).toContainText('No changes');
  const field = input(page);
  await expect(field).toBeEditable();
  await button(page, 'Attach files').click();

  await page
    .getByRole('menuitemcheckbox', { name: 'tests/cart.test.ts' })
    .click();

  await button(page, 'Remove tests/cart.test.ts').click();
  await page.getByLabel('Mode', { exact: true }).click();
  await page.getByRole('option', { name: 'Plan', exact: true }).click();
  await page.getByLabel('Effort', { exact: true }).click();
  await page.getByRole('option', { name: 'Fast', exact: true }).click();
  await field.pressSequentially('/fi');
  await expect(page.getByRole('option', { name: /fix/ })).toBeVisible();
  await field.press('Tab');
  await field.pressSequentially('@src');
  await field.press('Enter');
  await expect(field).toHaveValue(/\/fix @src\/cart\.ts/);
  await field.press('Enter');
  await button(page, 'Stop').click();
  await expect(chat(page)).toContainText('Stopped');
  await button(page, 'Retry').click();
  await expect(button(page, 'Implement plan')).toBeVisible();
  await expect(button(page, 'Allow once')).toHaveCount(0);
  await button(page, 'Implement plan').click();
  await expect(button(page, 'Allow once')).toBeVisible();
  await button(page, 'Deny').click();
  await expect(field).toBeEditable();
  await field.fill('draft');
  await field.press('ArrowUp');
  await expect(field).toHaveValue('/fix');
  await field.press('ArrowDown');
  await expect(field).toHaveValue('draft');

  await chat(page).evaluate((node) => {
    node.scrollTop = 0;
  });

  await button(page, 'Jump to latest').click();
  await expect(button(page, 'Jump to latest')).toHaveCount(0);
});

test('agentic mobile panels preserve a scoped draft and the pending request', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(coding, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('coding-agent').waitFor();
  const box = page.getByTestId('coding-agent');
  await expect(button(page, 'Allow once')).toBeVisible();
  await expect(button(page, 'Open summary')).toBeVisible();
  await button(page, 'Open summary').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Proposed');
  await dialog.getByRole('button', { name: '3 done' }).click();
  await expect(dialog.getByRole('button', { name: 'Review' })).toBeVisible();
  await button(page, 'Include tests/cart.test.ts').click();
  await page.keyboard.press('Escape');
  await button(page, 'Queue message').click();
  const queue = box.locator('[data-slot=agent-queue]');
  await expect(queue).toContainText('@tests/cart.test.ts');
  await expect(queue).not.toContainText('+1 file');
  await button(page, 'Actions for @tests/cart.test.ts').click();
  await menuAction(page, 'Remove').click();
  await expect(queue).toHaveCount(0);
  await button(page, 'Open sessions').click();
  await button(page, 'Search sessions').click();
  const filter = page.getByRole('searchbox');
  await filter.fill('installation');
  await button(page, 'Check installation links').click();
  await expect(dialog).toHaveCount(0);
  await expect(chat(page)).toContainText('pnpm test links');
  await input(page).fill('Docs draft');
  await button(page, 'Open sessions').click();
  await button(page, 'Fix cart totals').click();
  await expect(button(page, 'Allow once')).toBeVisible();
  await expect(input(page)).toHaveValue('');
  await button(page, 'Open sessions').click();
  await button(page, 'Check installation links').click();
  await expect(input(page)).toHaveValue('Docs draft');
  await button(page, 'Open sessions').click();
  await button(page, 'New chat').click();
  await expect(chat(page)).toContainText('Work on docs-site');
  await expect(input(page)).toHaveValue('');

  expect(await box.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );

  expect(
    await chat(page).evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
});

test('agentic newsletter applies only selected hunks and invalidates a stale draft', async ({
  page,
}) => {
  await page.goto(newsletter, { waitUntil: 'domcontentloaded' });
  await button(page, 'Apply selected').waitFor();
  await expect(button(page, 'Apply selected')).toBeDisabled();
  await button(page, 'Hunk 1').click();
  await button(page, 'Apply selected').click();

  await expect(page.getByRole('article')).toContainText(
    'Inside the spring issue',
  );

  await expect(page.getByRole('article')).toContainText('Learn more');
  await button(page, 'Start over').click();
  await button(page, 'Hunk 2').click();
  await button(page, 'Simulate edit').click();
  await expect(button(page, 'Apply selected')).toBeDisabled();
  await button(page, 'Review latest').click();
  await expect(button(page, 'Apply selected')).toBeDisabled();
  await button(page, 'Hunk 2').click();
  await button(page, 'Apply selected').click();
  await expect(page.getByRole('article')).toContainText('Tuesday');
  await expect(page.getByRole('article')).toContainText('Read the field guide');
});

test('agentic components work independently of the coding session', async ({
  page,
}) => {
  await page.goto('/#/agentic/prompt%20composer', {
    waitUntil: 'domcontentloaded',
  });

  await button(page, 'Preview').click();
  const preview = page.getByRole('log', { name: 'Request preview' });
  await expect(preview).toContainText('reviews');
  const draft = page.getByLabel('Research prompt');
  await draft.fill('Compare interviews');
  await expect(page.getByText('2 words · 1 of 2 sources')).toBeVisible();
  await draft.press('Enter');
  await expect(preview.locator('pre')).toHaveCount(2);

  await expect(preview.locator('pre').last()).toContainText(
    'Compare interviews',
  );

  await page.goto('/#/agentic/session%20navigation', {
    waitUntil: 'domcontentloaded',
  });

  await button(page, 'Pin handoff').click();
  await expect(button(page, 'Pinned')).toBeVisible();
  await button(page, 'Unpin handoff').click();

  await page.goto('/#/agentic/tool%20activity', {
    waitUntil: 'domcontentloaded',
  });

  await button(page, 'Show full output').click();
  await expect(page.getByText(/Reading index/)).toBeVisible();
  await button(page, 'Check proposed changes').click();
  await expect(page.getByText(/All links valid/)).toBeVisible();
});

test('coding agent queues follow-ups, continues in the background and forks an isolated checkpoint', async ({
  page,
}) => {
  await page.goto(coding, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('coding-agent').waitFor();
  const workspace = page.getByTestId('coding-agent');
  await expect(button(page, 'Use dark theme')).toBeVisible();
  await expect(workspace).not.toHaveClass(/\bdark\b/);
  await button(page, 'Use dark theme').click();
  await expect(workspace).toHaveClass(/\bdark\b/);
  await button(page, 'Use light theme').click();

  for (const message of ['Explain the fix', 'Run checks']) {
    await input(page).fill(message);
    await button(page, 'Queue message').click();
  }

  await button(page, 'Actions for Run checks').click();
  await menuAction(page, 'Move up').click();
  await button(page, 'Actions for Run checks').click();
  await expect(menuAction(page, 'Move up')).toBeDisabled();
  await menuAction(page, 'Edit').click();
  await page.getByLabel('Edit queued message').fill('Run tests');
  await button(page, 'Save message').click();
  await button(page, 'Actions for Explain the fix').click();
  await menuAction(page, 'Remove').click();
  await button(page, 'Hold queue').click();
  await button(page, 'Allow once').click();
  await expect(chat(page)).toContainText('The regression test now passes.');
  await expect(button(page, 'Actions for Run tests')).toBeVisible();
  await button(page, 'Check installation links').click();
  await button(page, 'Fix cart totals').click();
  await button(page, 'Resume queue').click();
  await expect(chat(page)).toContainText('Run tests');
  await button(page, 'Check installation links').click();

  await expect(button(page, 'Fix cart totals')).toHaveAttribute(
    'data-activity',
    'idle',
  );

  await button(page, 'Fix cart totals').click();
  await expect(chat(page)).toContainText('The regression test passed.');
  await button(page, 'Checkpoints').click();
  await button(page, 'Original').click();
  await button(page, 'Restore version').click();
  await button(page, 'Confirm restore').click();

  await expect(button(page, 'Restore 2')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await button(page, 'Edit 1').click();
  await button(page, 'Fork from checkpoint').click();
  await expect(chat(page)).toContainText('Work on storefront');
  await expect(button(page, 'Revert changes')).toBeVisible();
  await button(page, 'Fix cart totals').click();
  await expect(summary(page)).toContainText('No changes');
});

test('coding agent turns custom plan steps into operator questions and can interrupt a pending decision', async ({
  page,
}) => {
  await page.goto(coding, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('coding-agent').waitFor();
  await button(page, 'Investigate failing test').click();
  await button(page, 'Add step').click();
  await page.getByLabel('Step title').fill('Check the receipt');
  await button(page, 'Save step').click();
  await button(page, 'Implement plan').click();
  await button(page, 'Background tasks').click();
  const tasks = page.getByRole('dialog');
  await tasks.getByRole('button', { name: 'Pause', exact: true }).click();
  await tasks.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.keyboard.press('Escape');
  await button(page, 'Allow once').click();
  await expect(chat(page)).toContainText('Manual checkpoint from your plan');
  await page.getByRole('radio', { name: 'Mark complete' }).check();
  await button(page, 'Continue').click();
  await expect(chat(page)).toContainText('The regression test now passes.');
  await button(page, 'Fix cart totals').click();
  await input(page).fill('Investigate the cart');
  await button(page, 'Queue message').click();
  await button(page, 'Actions for Investigate the cart').click();
  await menuAction(page, 'Interrupt and run').click();
  await expect(chat(page)).toContainText('Stopped');
  await page.getByRole('radio', { name: 'Run tests only' }).check();
  await button(page, 'Continue').click();
  await expect(chat(page)).toContainText('The regression test failed.');
  await expect(summary(page)).toContainText('No changes');
});

test('long queues leave the prompt and approval visible and let operators promote distant items', async ({
  page,
}) => {
  await page.goto(coding, { waitUntil: 'domcontentloaded' });
  const queue = page.locator('[data-slot=agent-queue]');
  const list = queue.locator('[data-slot=queue-list]');
  const composer = page.locator('[data-slot=agent-composer]');
  const prompt = input(page);
  const last = 'Review the cart totals on mobile ' + 'a'.repeat(100);

  for (let index = 1; index <= 12; index++) {
    await prompt.fill(index === 12 ? last : 'Check item ' + index);
    await prompt.press('Enter');
  }

  await expect(list.getByRole('listitem')).toHaveCount(12);

  for (const [width, height] of [
    [1280, 720],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(button(page, 'Allow once')).toBeInViewport({ ratio: 1 });
    await expect(composer).toBeInViewport({ ratio: 1 });
    const bounds = await queue.boundingBox();
    expect(bounds!.height).toBeLessThanOrEqual(156);

    expect(
      (await composer.boundingBox())!.y - bounds!.y - bounds!.height,
    ).toBeGreaterThanOrEqual(10);

    expect(
      await list.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth && el.scrollHeight > el.clientHeight,
      ),
    ).toBe(true);
  }

  await chat(page).evaluate((node) => {
    node.scrollTop = 0;
  });

  await expect(button(page, 'Jump to latest')).toBeVisible();
  await button(page, 'Collapse queue').click();
  await expect(list).toBeHidden();
  await expect(queue).toContainText('12');
  await prompt.fill('One more check');
  await prompt.press('Enter');
  await expect(queue).toContainText('13');
  await button(page, 'Expand queue').click();
  await expect(chat(page)).toHaveJSProperty('scrollTop', 0);
  await button(page, 'Jump to latest').click();
  const actions = button(page, 'Actions for ' + last);
  await actions.press('Enter');
  await menuAction(page, 'Move to front').click();
  await expect(list.getByRole('listitem').first()).toContainText(last);
  await expect(actions).toBeInViewport();
  await actions.click();
  await menuAction(page, 'Edit').click();
  await expect(page.getByLabel('Edit queued message')).toBeFocused();
  await expect(button(page, 'Collapse queue')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(actions).toBeVisible();
});

test('scroll shadows follow each viewport and clear when its content fits', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(coding, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('coding-agent').waitFor();
  const transcript = page.locator('[data-slot=transcript]');
  const top = transcript.locator('[data-slot=scroll-shadow-top]');
  const bottom = transcript.locator('[data-slot=scroll-shadow-bottom]');
  await expect(top).toHaveCSS('opacity', '1');
  await expect(bottom).toHaveCSS('opacity', '0');
  await expect(bottom).toHaveCSS('pointer-events', 'none');

  await chat(page).evaluate((node) => {
    node.scrollTop = 0;
  });

  await expect(top).toHaveCSS('opacity', '0');
  await expect(bottom).toHaveCSS('opacity', '1');
  await expect(bottom).not.toHaveCSS('background-image', 'none');
  await button(page, 'Jump to latest').click();
  await expect(bottom).toHaveCSS('opacity', '0');
  const queue = page.locator('[data-slot=agent-queue]');
  const list = queue.locator('[data-slot=queue-list]');
  const start = queue.locator('[data-slot=scroll-shadow-top]');
  const end = queue.locator('[data-slot=scroll-shadow-bottom]');

  for (let n = 1; n <= 5; n++) {
    await input(page).fill('Review ' + n);
    await input(page).press('Enter');

    if (n === 1) {
      await expect(start).toHaveCSS('opacity', '0');
      await expect(end).toHaveCSS('opacity', '0');
    }
  }

  await expect(end).toHaveCSS('opacity', '1');

  await list.evaluate((node) => {
    node.scrollTop = (node.scrollHeight - node.clientHeight) / 2;
  });

  await expect(start).toHaveCSS('opacity', '1');
  await expect(end).toHaveCSS('opacity', '1');
  await expect(bottom).toHaveCSS('opacity', '0');

  await list.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
  });

  await expect(end).toHaveCSS('opacity', '0');
  await button(page, 'Use dark theme').click();
  await expect(start).toHaveCSS('opacity', '1');

  for (const n of [5, 4]) {
    await button(page, 'Actions for Review ' + n).click();
    await menuAction(page, 'Remove').click();
  }

  await expect(start).toHaveCSS('opacity', '0');
  await expect(end).toHaveCSS('opacity', '0');
  await page.setViewportSize({ width: 1440, height: 1350 });
  await expect(top).toHaveCSS('opacity', '0');
  await expect(bottom).toHaveCSS('opacity', '0');
});

test('coding questions preserve drafts, accept guidance and skip without approving edits', async ({
  page,
}) => {
  await page.goto(coding, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('coding-agent').waitFor();
  await expect(button(page, 'Skip')).toHaveCount(0);
  await button(page, 'New chat').click();
  await input(page).fill('Investigate the cart');
  await input(page).press('Enter');
  const radio = page.getByRole('radio', { name: 'Propose a patch' });
  await radio.check();
  await button(page, 'Enter custom text').click();
  const answer = page.getByRole('textbox', { name: 'Custom answer' });
  await expect(answer).toBeFocused();
  await answer.fill('    ');
  await expect(button(page, 'Draft plan')).toBeDisabled();
  const note = 'Keep the public API unchanged';
  await answer.fill(note);
  await answer.press('Escape');
  await expect(radio).toBeChecked();
  await button(page, 'Enter custom text').click();
  await button(page, 'Check installation links').click();
  await button(page, 'Investigate the cart').click();
  await expect(answer).toHaveValue(note);
  await answer.press('Control+Enter');

  await expect(chat(page).locator('[data-slot=agent-plan]')).toContainText(
    note,
  );

  await expect(button(page, 'Allow once')).toHaveCount(0);
  await expect(summary(page)).toContainText('No changes');
  await input(page).fill('Investigate again');
  await input(page).press('Enter');
  await radio.check();
  await button(page, 'Skip').click();
  await expect(chat(page)).toContainText('Skipped');
  await expect(chat(page)).toContainText('I left the task unchanged.');
  await expect(button(page, 'Allow once')).toHaveCount(0);
  await expect(summary(page)).toContainText('No changes');
});

test('mobile workshop questions let a custom request or skip replace an invalid selection', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto('/#/agentic/structured%20question', {
    waitUntil: 'domcontentloaded',
  });

  const question = page.locator('[data-slot=agent-question]');
  await question.getByRole('checkbox', { name: 'Studio photography' }).check();
  await question.getByRole('checkbox', { name: 'Screen printing' }).check();
  await expect(question).toContainText('Over budget');
  await button(page, 'Enter custom text').click();
  await expect(question).not.toContainText('Over budget');
  await page.getByLabel('Custom answer').fill('An evening class, please');
  await button(page, 'Save request').click();
  await expect(page.getByText('An evening class, please')).toBeVisible();
  await button(page, 'Edit choices').click();
  await button(page, 'Back to choices').click();
  await expect(question).toContainText('Over budget');
  await button(page, 'Skip').click();

  await expect(
    page.getByText('Skipped. No workshops scheduled.'),
  ).toBeVisible();
});

test('skipping a checkpoint advances and a custom note leaves the check unverified', async ({
  page,
}) => {
  await page.goto(coding, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('coding-agent').waitFor();
  await button(page, 'Investigate failing test').click();

  for (const title of ['Check the receipt', 'Verify the invoice']) {
    await button(page, 'Add step').click();
    await page.getByLabel('Step title').fill(title);
    await button(page, 'Save step').click();
  }

  await button(page, 'Implement plan').click();
  await button(page, 'Allow once').click();
  const question = page.locator('[data-slot=agent-question]');
  await expect(question).toContainText('Check the receipt');
  await button(page, 'Skip').click();
  await expect(chat(page)).toContainText('Check the receipt · Skipped');
  await expect(question).toContainText('Verify the invoice');
  await button(page, 'Enter custom text').click();
  await page.getByLabel('Custom answer').fill('Waiting for the invoice');
  await button(page, 'Save note').click();

  await expect(chat(page)).toContainText(
    'Verify the invoice · Waiting for the invoice',
  );

  await expect(chat(page)).toContainText('The regression test now passes.');

  await expect(
    chat(page).locator('[data-slot=agent-plan] [data-status=skipped]'),
  ).toHaveCount(2);
});
