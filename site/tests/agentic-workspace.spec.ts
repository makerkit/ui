import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const nav = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Workspace' })
    .getByRole('link', { name });

test('the Orders reply keeps the activity label and citations intact', async ({
  page,
}) => {
  await page.goto('/embed/screens/agentic-workspace');
  await button(page, 'Conversation history').click();

  await page.getByRole('dialog').getByText('Orders by channel').first().click();

  const log = page.getByRole('log');
  const label = log.getByText('Analyzed 39 weekly records', { exact: true });

  const citations = log
    .getByRole('group', { name: 'Sources', exact: true })
    .getByRole('button');

  await expect(log).toContainText('Partners led growth with 411 more orders.');
  await expect(citations).toHaveCount(3);

  for (const width of [1440, 1214, 375, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await expect(label).toBeVisible();

    expect(
      await label.evaluate(
        (el) =>
          el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1,
      ),
    ).toBe(true);

    const tops = await citations.evaluateAll((buttons) =>
      buttons.map((b) => b.getBoundingClientRect().top),
    );

    expect(new Set(tops).size).toBe(1);

    await expect
      .poll(() => log.evaluate((el) => el.scrollWidth <= el.clientWidth))
      .toBe(true);
  }

  await citations.last().click();
  await expect(page.locator('mark')).toContainText('Orders went from');
});

test('trace a quarterly result to its records and save the chart for export', async ({
  page,
}) => {
  await page.goto('/screens/agentic-workspace');
  await expect(page.getByRole('log')).toContainText('$351,020');

  await page
    .getByRole('log')
    .getByRole('button', { name: 'Partners sales' })
    .click();

  await expect(page.locator('mark')).toContainText('Revenue went from');
  await button(page, 'View ledger records').click();
  await expect(page.locator('[data-row]').first()).toContainText('Partners');
  await button(page, 'Partners · Show all channels').click();
  await expect(page.locator('[data-row]').first()).toContainText('Organic');
  await nav(page, 'Analyst').click();
  await button(page, 'Show bar chart').click();
  await expect(button(page, 'Show area chart')).toBeVisible();
  await button(page, 'Save report').click();
  await page.getByLabel('Report name').fill('Board update');
  await button(page, 'Confirm save').click();
  await button(page, 'View reports').click();

  await expect(
    page.getByRole('heading', { name: 'Board update' }),
  ).toBeVisible();

  const download = page.waitForEvent('download');
  await button(page, 'Download CSV').click();
  const csv = await (await download).createReadStream();
  const parts = [];
  for await (const chunk of csv) parts.push(chunk);
  const lines = Buffer.concat(parts).toString().split('\r\n');
  expect(lines).toHaveLength(14);

  expect(
    lines.slice(1).reduce((sum, line) => sum + Number(line.split(',')[2]), 0),
  ).toBe(351020);

  await button(page, 'Open conversation').click();
  await expect(button(page, 'View reports')).toBeVisible();
});

test('runs and drafts stay with each conversation through cancellation and navigation', async ({
  page,
}) => {
  await page.goto('/screens/agentic-workspace');
  const input = page.getByLabel('Ask Prism');
  await input.pressSequentially('/ord');
  await page.getByRole('option', { name: /Count paid orders/ }).click();
  await input.pressSequentially('@Org');
  await page.getByRole('option', { name: /Organic/ }).click();
  await expect(input).toHaveValue(/orders.*Organic/);
  await input.fill('Show orders for organic');
  await button(page, 'Explore Partners').click();
  await button(page, 'Stop').click();
  await expect(page.getByText('Stopped', { exact: true })).toBeVisible();
  await expect(input).toHaveValue('Show orders for organic');
  await input.press('Enter');
  await expect(button(page, 'Stop')).toBeVisible();
  await nav(page, 'Settings').click();

  await expect(
    page.getByRole('heading', { name: 'Workspace settings' }),
  ).toBeVisible();

  await page.waitForTimeout(1700);
  await nav(page, 'Analyst').click();

  await expect(page.getByText('Orders · Organic', { exact: true })).toBeVisible(
    { timeout: 850 },
  );

  await input.fill('Paid search');
  await button(page, 'New analysis').click();
  await expect(input).toHaveValue('');
  await button(page, 'Show average order value for partners').click();
  await button(page, 'Conversation history').click();

  await expect(button(page, 'Q2 revenue growth')).toContainText('Draft');
  await page.getByRole('dialog').getByText('Q2 revenue growth').click();

  await expect(input).toHaveValue('Paid search');

  await expect(
    page.getByText('Orders · Organic', { exact: true }),
  ).toBeVisible();

  await expect(nav(page, 'Conversations')).toHaveCount(0);
  await button(page, 'Conversation history').click();
  await button(page, 'Search conversations').click();
  const search = page.getByRole('searchbox', { name: 'Search conversations' });
  await search.fill('average order');
  await search.press('ArrowDown');
  await page.keyboard.press('Enter');

  await expect(button(page, 'Conversation history')).toHaveText(
    'Show average order value for partners',
  );

  await expect(
    page.getByText('Average order · Partners', { exact: true }),
  ).toBeVisible();
});

test('the phone embed keeps the composer visible while inspecting sources', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 670 });
  await page.goto('/embed/screens/agentic-workspace?theme=dark');
  await expect(button(page, 'Send')).toBeInViewport({ ratio: 1 });
  await button(page, 'Open run details').click();

  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Paid search sales/ })
    .click();

  await expect(page.locator('mark')).toContainText('Revenue');
  await page.keyboard.press('Escape');
  await button(page, 'Close run details').click();
  await page.getByLabel('Ask Prism').fill('Weather tomorrow');
  await button(page, 'Send').click();
  await expect(page.getByRole('log')).toContainText('I can compare');
  await expect(button(page, 'Send')).toBeInViewport({ ratio: 1 });

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test('the marketing switcher opens Prism and its source files', async ({
  page,
}) => {
  const marketing = process.env.MARKETING_URL;
  test.skip(!marketing, 'Set MARKETING_URL for both local sites');
  await page.goto(marketing + '/ui#apps');
  const showcase = page.locator('#apps');

  await showcase
    .getByRole('button', { name: /^(AI sales analyst|Agentic workspace)$/ })
    .click();

  const frame = showcase.frameLocator(
    'iframe[src*="/screens/agentic-workspace"]',
  );

  await expect(frame.getByLabel('Ask Prism')).toBeVisible();
  await showcase.getByRole('link', { name: 'Open full demo' }).click();
  await expect(page).toHaveURL(marketing + '/demos/agentic-workspace');

  await expect(
    page
      .frameLocator('iframe[src*="/screens/agentic-workspace"]')
      .getByRole('log'),
  ).toContainText('$351,020');

  await page.goto('/screens/agentic-workspace?setup=kit');
  await expect(page.locator('#command-1')).toContainText('agentic');
  await button(page, 'agentic-workspace/analysis.tsx').click();
  await button(page, 'Copy code').click();
  await expect(button(page, 'Copied')).toBeVisible();

  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    '@kit/ui/plugins/metrics/charts',
  );
});

test('explain growth, model a change, and save an edited team update', async ({
  page,
}) => {
  await page.goto('/embed/screens/agentic-workspace');
  const log = page.getByRole('log');
  await log.getByText('Analyzed 39 weekly records').click();
  await expect(log).toContainText('Plot the weekly comparison');
  await log.getByText('Analyzed 39 weekly records').click();
  await button(page, 'Explain growth').click();

  await expect(log).toContainText(
    'Partners accounted for 71.5% of the $71,810 increase.',
  );

  await expect(log).toContainText('Revenue growth by channel');
  await button(page, 'What if…').click();
  const percent = page.getByRole('spinbutton', { name: 'Order change (%)' });
  await percent.fill('101');
  await expect(button(page, 'Run scenario')).toBeDisabled();
  await button(page, '-20%').click();
  await expect(log).toContainText('Partners would go from 966 to 773 orders');
  await button(page, 'Conversation history').click();
  await page.getByRole('dialog').getByText('Orders by channel').first().click();
  await expect(percent).toHaveCount(0);
  await button(page, 'Conversation history').click();
  await page.getByRole('dialog').getByText('Q2 revenue growth').first().click();
  await expect(percent).toHaveValue('-20');
  await button(page, 'Run scenario').click();

  await expect(log).toContainText(
    '$326,895, $24,125 below the recorded $351,020',
  );

  await button(page, 'Draft update').click();
  await button(page, 'Edit').click();
  const draft = page.getByRole('textbox', { name: 'Team update' });
  await expect(draft).toHaveValue(/Scenario only.*326,895/);

  const text =
    (await draft.inputValue()) + '\n\nReview partner volume on Friday.';

  await draft.fill(text);
  await button(page, 'Done').click();
  await button(page, 'Copy update').click();

  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(text);

  await button(page, 'Save report').last().click();
  await button(page, 'Confirm save').click();
  await button(page, 'Reset draft').click();
  await expect(log).not.toContainText('Review partner volume on Friday.');
  await nav(page, 'Saved reports').click();

  await expect(page.getByRole('article')).toContainText(
    'Review partner volume on Friday.',
  );
});

test('phone scenario uses the prompt, supports cancellation and changing channel', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/embed/screens/agentic-workspace?theme=dark');
  const input = page.getByLabel('Ask Prism');

  for (const action of [
    'Explore Partners',
    'Explain growth',
    'What if…',
    'Draft update',
  ]) {
    const chip = button(page, action);
    await expect(chip).toBeInViewport({ ratio: 1 });

    expect(await chip.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
  }

  await input.fill('What if organic orders dropped by 15%?');
  await input.press('Enter');
  await expect(button(page, 'Organic')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('spinbutton')).toHaveValue('-15');
  await expect(input).toBeDisabled();
  const log = page.getByRole('log');

  expect(await log.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );

  await button(page, 'Cancel').click();
  await expect(input).toBeEnabled();
  await input.fill('/scenario');
  await button(page, 'Send').click();
  await button(page, 'Paid search').click();
  await button(page, '+10%').click();
  await button(page, 'Run scenario').click();
  await expect(log).toContainText('10% more Paid search orders');
  await button(page, 'Edit assumptions').click();

  await expect(button(page, 'Paid search')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await expect(page.getByRole('spinbutton')).toHaveValue('10');
  await expect(button(page, 'Run scenario')).toBeInViewport();
});
