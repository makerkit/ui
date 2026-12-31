import { expect, test, type Page } from '@playwright/test';

test('the embedded coding agent keeps the composer inside the frame', async ({
  page,
}) => {
  await page.goto('/embed/agentic-coding-agent');
  const composer = page.locator('[data-slot="agent-composer"]');

  for (const size of [
    { width: 1214, height: 553 },
    { width: 356, height: 608 },
  ]) {
    await page.setViewportSize(size);
    await expect(composer).toBeInViewport({ ratio: 1 });

    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBe(size.height);
  }
});

test('agentic workspace and individual parts are available in the public gallery', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Build a coding agent/ }).click();
  await expect(page).toHaveURL(/examples\/agentic-coding-agent/);
  const example = page.getByTestId('coding-agent');
  await expect(example).toBeVisible();
  await expect(page.locator('#integration')).toContainText('@makerkit/agentic');
  await page.setViewportSize({ width: 390, height: 844 });
  await example.getByRole('button', { name: 'Open summary' }).click();
  const panel = page.getByRole('dialog');
  await panel.getByRole('button', { name: 'fix/cart-total' }).click();

  await expect(
    panel.locator('[data-slot=change-summary]').getByText('src/cart.ts'),
  ).toBeVisible();

  await panel.getByRole('button', { name: 'Close summary' }).click();
  await example.getByRole('button', { name: 'Allow once' }).click();
  await expect(example).toContainText('The regression test now passes.');
  await page.goto('/docs/agentic');
  const choices = page.getByRole('group', { name: 'Example type' });

  expect(
    await choices.evaluate((node) => node.scrollWidth - node.clientWidth),
  ).toBeLessThanOrEqual(1);

  for (const [name, value, component] of [
    ['Composer', 'Research brief', 'AgentComposer'],
    ['Sessions', 'Handoffs', 'SessionNavigation'],
    ['Tool activity', 'Documentation checks', 'ToolCall'],
    ['Queue', 'Photo desk', 'AgentQueue'],
    ['Plan', 'Venue opening plan', 'AgentPlan'],
    ['Question', 'Which workshops should I schedule?', 'AgentQuestion'],
    ['Tasks', 'Media exports', 'AgentTasks'],
    ['Edit review', 'Review newsletter edits', 'FileDiff'],
    ['Citations', 'How do returns work?', 'EvidencePanel'],
    ['Versions', 'Invitation history', 'CheckpointAction'],
  ] as const) {
    await choices.getByRole('button', { name, exact: true }).click();
    await expect(page.locator('[data-widget]:visible')).toContainText(value);
    await page.getByRole('tab', { name: 'Code', exact: true }).click();

    await expect(page.locator('[data-source]:visible code')).toContainText(
      "from '@kit/agentic'",
    );

    await expect(page.locator('[data-source]:visible code')).toContainText(
      component,
    );

    await page.getByRole('tab', { name: 'Preview', exact: true }).click();

    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(390);
  }
});

async function openExamples(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/docs/agentic');
  const choices = page.getByRole('group', { name: 'Example type' });
  const widget = page.locator('[data-widget]:visible');

  return {
    widget,
    example: (name: string) =>
      choices.getByRole('button', { name, exact: true }),
    button: (name: string) => widget.getByRole('button', { name, exact: true }),
  };
}

test('follow-ups and plans protect drafts and prerequisite order', async ({
  page,
}) => {
  const { widget, example, button } = await openExamples(page);
  await example('Queue').click();
  await button('Move up Balance the lighting').click();
  await button('Edit Balance the lighting').click();
  await expect(button('Send next')).toBeDisabled();

  await widget
    .getByRole('textbox', { name: 'Edit queued message' })
    .fill('Adjust shadows');

  await button('Save message').click();
  await button('Send next').click();

  await expect(widget.getByRole('status')).toContainText(
    'Bar.jpg · Adjust shadows',
  );

  await example('Queue').press('ArrowRight');
  await expect(example('Plan')).toBeFocused();
  await expect(button('Move up Test the microphones')).toBeDisabled();
  await button('Edit Hang the posters').click();
  await expect(button('Approve checklist')).toBeDisabled();

  await widget
    .getByRole('textbox', { name: 'Step title' })
    .fill('Hang the signs');

  await button('Save step').click();
  await button('Approve checklist').click();
  await expect(widget).toContainText('Hang the signs');
  await button('Complete next step').click();
  await expect(widget.getByRole('status')).toContainText('1 / 4 completed');

  await example('Queue').click();
  await expect(widget).toContainText('Bar.jpg · Adjust shadows');
  await page.getByRole('button', { name: 'Reset example' }).click();
  await expect(widget.getByRole('status')).toContainText('Work list · 0');
});

test('workshop choices respect credits and exports run independently', async ({
  page,
}) => {
  const { widget, example, button } = await openExamples(page);
  await example('Question').click();
  const option = (name: string) => widget.getByRole('checkbox', { name });
  await option('Studio photography').check();
  await option('Screen printing').check();
  await expect(widget.getByRole('alert')).toContainText('Over budget');
  await expect(button('Build my schedule')).toBeDisabled();
  await option('Screen printing').uncheck();
  await option('Paper collage').check();
  await button('Build my schedule').click();
  await expect(widget).toContainText('Your workshop plan');
  await expect(widget).not.toContainText('Screen printing');
  await button('Edit choices').click();
  await expect(option('Paper collage')).toBeChecked();

  await example('Tasks').click();
  await button('Pause').click();
  await button('Needs attention').click();
  await expect(button('Opening titles')).toHaveCount(0);
  await button('Retry').click();
  await expect(button('Product tour')).toHaveCount(0);
  await button('All').click();
  await button('Advance 10 frames').click();
  await expect(button('Product tour')).toContainText('16 / 30');
  await expect(button('Launch reel')).toContainText('12 / 30');
});

test('citations and checkpoints surface changed evidence and stale restores', async ({
  page,
}) => {
  const { widget, example, button } = await openExamples(page);
  await example('Citations').click();
  await button('Inspect Shipping fees').click();

  await expect(widget.locator('mark')).toHaveText(
    'Return labels are free for domestic orders.',
  );

  await button('Exclude Shipping fees').click();
  await expect(widget).not.toContainText('Domestic returns ship free.');
  await button('Update returns guide').click();
  await expect(widget).toContainText('The return window needs review.');

  await expect(widget).toContainText(
    'This quote no longer appears in the source.',
  );

  await expect(widget.locator('mark')).toHaveCount(0);

  await example('Citations').press('End');
  await expect(example('Versions')).toBeFocused();
  await button('Restore version').click();
  await button('Simulate later edit').click();

  await expect(widget.getByRole('alert')).toContainText(
    'latest version changed',
  );

  await expect(button('Confirm restore')).toBeDisabled();
  await button('Cancel').click();
  await button('Restore version').click();
  await button('Confirm restore').click();
  await expect(widget.getByRole('status')).toContainText('Version 4 · 5 pm');
  await button('Version 3').click();

  await expect(widget.locator('[data-slot=revision-comparison]')).toContainText(
    '8 pm',
  );
});

test('agentic workflows share the coding agent gallery and fit on phones', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/examples/agentic-coding-agent');
  const picker = page.getByLabel('Choose example');

  for (const [slug, name] of [
    ['deep-research', 'Run investigation'],
    ['agent-operations', 'Rebalance stock'],
    ['trip-planner', 'Find indoor stops'],
  ] as const) {
    await picker.selectOption('/examples/agentic-' + slug);
    const view = page.getByTestId(slug);
    await expect(view.getByRole('button', { name, exact: true })).toBeVisible();

    await expect(page.locator('#integration')).toContainText(
      '@makerkit/agentic',
    );

    expect(
      await view.evaluate(
        (element) => element.scrollWidth - element.clientWidth,
      ),
    ).toBeLessThanOrEqual(1);
  }
});
