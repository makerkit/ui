import { expect, test } from '@playwright/test';

test('the public support desk separates notes from replies and lets staff take over', async ({
  page,
}) => {
  await page.goto('/examples/shared-inbox');
  const tree = page.getByRole('navigation', { name: 'Component variants' });

  const group = tree.locator('details[data-package="@kit/inbox"]');
  await expect(group.locator('summary')).toHaveText(/Inbox\s*17/);
  await expect(group.getByRole('link')).toHaveCount(17);

  await expect(
    page.getByRole('button', { name: 'Toggle theme', exact: true }),
  ).toHaveCount(0);

  const btn = (name: string) => page.getByRole('button', { name, exact: true });
  await btn('AI prompt').click();

  await expect(page.getByLabel('Integration prompt')).toHaveValue(
    /plugins add filters entity-picker properties editor inbox timeline/,
  );

  await page.keyboard.press('Escape');
  await btn('Take over').click();
  await expect(page.getByText('Automation paused')).toBeVisible();
  const reply = page.getByRole('textbox', { name: 'Send reply', exact: true });
  await reply.fill('I will confirm your renewal date.');
  await btn('Internal note').click();

  await page
    .getByRole('textbox', { name: 'Add internal note' })
    .fill('Staff only. Check billing.');

  await btn('Add internal note').click();

  await expect(
    page.getByRole('article').filter({ hasText: 'Staff only. Check billing.' }),
  ).toBeVisible();

  await btn('Reply').click();
  await expect(reply).toHaveText('I will confirm your renewal date.');
  await btn('Assign conversation').click();
  await page.getByText('Jo Ellis', { exact: true }).first().click();
  await expect(btn('Assign conversation')).toContainText('Jo Ellis');
  await btn('Customer view').click();
  const chat = page.getByRole('dialog', { name: 'Chat as Maya Patel' });
  await expect(chat.getByText('Staff only. Check billing.')).toHaveCount(0);
  await expect(chat.getByText(/North Studio has a renewal/)).toHaveCount(0);

  await expect(chat.getByText(/I will confirm your renewal date/)).toHaveCount(
    0,
  );

  await expect(chat.getByText(/Are you keeping the same number/)).toBeVisible();
  await page.keyboard.press('Escape');
  await btn('Send reply').click();

  await expect(
    page.getByText('Awaiting customer', { exact: true }).last(),
  ).toBeVisible();

  await btn('Customer view').click();

  await expect(
    chat.getByText(/I will confirm your renewal date/),
  ).toBeVisible();

  await chat
    .getByRole('textbox', { name: 'Customer message' })
    .fill('What about the next invoice?');

  await chat.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(chat.getByText('What about the next invoice?')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await expect(
    page
      .getByRole('article')
      .filter({ hasText: 'What about the next invoice?' }),
  ).toBeVisible();

  await expect(btn('Assign conversation')).toContainText('Jo Ellis');
  await reply.fill('I will check your invoice now.');
  await btn('Send reply').click();

  await expect(
    page
      .getByRole('article')
      .filter({ hasText: 'I will check your invoice now.' }),
  ).toBeVisible();

  const times = await page
    .getByRole('article')
    .locator('time')
    .evaluateAll((nodes) =>
      nodes.map((node) => Date.parse(node.getAttribute('datetime')!)),
    );

  expect(times.at(-1)).toBeGreaterThan(times.at(-2)!);
  await group.getByRole('link', { name: 'Customer chat widget' }).click();
  await expect(btn('Start a conversation')).toBeVisible();
  await expect(page.getByText('Staff only. Check billing.')).toHaveCount(0);
});

test('mobile inbox opens a conversation and returns to its queue', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/embed/shared-inbox?theme=dark');
  const row = page.locator('[data-conversation="0"]');
  await row.click();

  await expect(
    page.getByRole('textbox', { name: 'Send reply', exact: true }),
  ).toBeVisible();

  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Resolve', exact: true }).click();
  await page.getByRole('button', { name: 'Customer view' }).click();
  const message = page.getByRole('textbox', { name: 'Customer message' });
  await message.fill('One more question');
  await message.press('Enter');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await expect(
    page.getByRole('article').filter({ hasText: 'One more question' }),
  ).toBeVisible();

  await expect(
    page.getByRole('textbox', { name: 'Send reply', exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Back to inbox' }).click();
  await expect(row).toBeFocused();

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test('open the shared inbox from Stack and inspect the walkthrough and project prompt', async ({
  page,
}) => {
  test.skip(!process.env.MARKETING_URL);
  await page.goto(process.env.MARKETING_URL + '/stack');
  await page.getByRole('tab', { name: 'Support', exact: true }).click();
  await page.getByRole('link', { name: 'Try the shared inbox' }).click();
  await expect(page).toHaveURL(/ui#shared-inbox$/);

  await expect(
    page.getByRole('heading', { name: 'Build a customer support inbox' }),
  ).toBeVisible();

  const frame = page.frameLocator('iframe[title^="Shared inbox"]');
  await frame.getByRole('button', { name: 'Take over' }).click();
  await expect(frame.getByText('Automation paused')).toBeVisible();

  await page
    .getByRole('button', { name: 'Switch preview to dark mode' })
    .click();

  await expect(frame.locator('html')).toHaveClass(/dark/);
  await frame.getByRole('button', { name: 'Customer view' }).click();

  await expect(
    frame.getByRole('dialog', { name: 'Chat as Maya Patel' }),
  ).toBeVisible();

  await page.keyboard.press('Escape');

  for (const [name, slug] of [
    ['Customer chat widget', 'inbox-customer-chat-widget'],
    ['Voice support', 'inbox-voice-support'],
    ['Delivery recovery', 'inbox-delivery-recovery'],
  ] as const) {
    await page.getByRole('button', { name, exact: true }).click();
    const preview = page.getByRole('dialog').frameLocator('iframe');
    await expect(preview.locator('[data-ready="' + slug + '"]')).toBeVisible();

    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Close', exact: true })
      .click();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/ui#shared-inbox$/);
    await expect(frame.getByText('Automation paused')).toBeVisible();
  }

  await page.getByRole('button', { name: 'Walkthrough', exact: true }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByText(/The agent adds a note/)).toBeVisible();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByText(/Maya sees Alex’s reply/)).toBeVisible();
  await page.getByRole('button', { name: 'Edit AI prompt' }).click();

  await expect(page.getByRole('dialog').getByRole('textbox')).toHaveValue(
    /plugins add filters entity-picker properties editor inbox timeline/,
  );

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await expect(
    page.getByRole('link', { name: 'Read the Shared Inbox guide' }).first(),
  ).toHaveAttribute('href', '/docs/stack/shared-inbox');

  await page.getByRole('tab', { name: 'CSV import' }).click();
  await expect(page).toHaveURL(/ui#contact-import$/);
});

test('a visitor can share the selected example from the UI landing page', async ({
  page,
}) => {
  test.skip(!process.env.MARKETING_URL);
  await page.goto(process.env.MARKETING_URL + '/ui');
  const inbox = page.getByRole('tab', { name: 'Shared inbox' });
  await inbox.click();
  await expect(page).toHaveURL(/ui#shared-inbox$/);
  await page.reload();
  await expect(inbox).toHaveAttribute('aria-selected', 'true');

  await expect(
    page
      .frameLocator('iframe[title^="Shared inbox"]')
      .getByRole('button', { name: 'Customer view' }),
  ).toBeVisible();
});

test('review an email suggestion and keep the manual reply separate', async ({
  page,
}) => {
  await page.goto('/embed/shared-inbox');
  await page.locator('[data-conversation="1"]').click();
  const reviewer = page.getByRole('button', { name: 'Reviewer' });
  const approve = page.getByRole('button', { name: 'Approve and send' });
  const suggestion = page.getByLabel('Edit suggestion');
  const original = await suggestion.inputValue();
  const manual = page.getByRole('textbox', { name: 'Send reply', exact: true });
  await manual.fill('Separate email draft');
  await reviewer.click();
  const search = page.getByRole('combobox', { name: 'Search Reviewer' });

  await expect(
    page.getByRole('option', { name: 'Alex Chen', selected: true }),
  ).toBeVisible();

  await search.fill('Ellis');
  await expect(page.getByRole('option', { name: 'Alex Chen' })).toHaveCount(0);
  await search.press('ArrowDown');
  await search.press('Enter');
  await expect(reviewer).toContainText('Jo Ellis');
  await expect(reviewer).toBeFocused();
  await suggestion.fill('Could you confirm the new email address?');
  await page.getByText('View original suggestion').click();
  await expect(page.getByText(original, { exact: true })).toBeVisible();
  await expect(manual).toHaveText('Separate email draft');
  await approve.click();

  const sent = page
    .getByRole('article')
    .filter({ hasText: 'Could you confirm the new email address?' });

  await expect(sent).toContainText('Jo Ellis');
  await expect(sent).not.toContainText('Website chat');
  await expect(suggestion).toHaveCount(0);
  await expect(manual).toHaveText('Separate email draft');
});

test('a narrow email reply keeps the address and optional recipients accessible', async ({
  page,
}) => {
  await page.setViewportSize({ width: 340, height: 790 });
  await page.goto('/embed/shared-inbox?theme=dark');
  await page.locator('[data-conversation="1"]').click();
  const picker = page.getByRole('button', { name: 'Reviewer' });
  await picker.click();
  await page.getByRole('option', { name: 'Jo Ellis' }).click();
  await expect(picker).toContainText('Jo Ellis');
  await page.getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(page.getByLabel('Edit suggestion')).toHaveCount(0);
  const to = page.getByRole('textbox', { name: 'Reply to', exact: true });
  await expect(to).toHaveValue('ethan@example.org');

  expect(await to.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );

  const fields = page.getByRole('button', { name: 'Sender, CC and BCC' });
  await fields.click();

  await page
    .getByRole('combobox', { name: 'From', exact: true })
    .selectOption('billing@example.org');

  await page.getByLabel('CC', { exact: true }).fill('team@example.org');
  await page.getByLabel('BCC', { exact: true }).fill('me@example.org');
  await fields.click();
  await expect(page.getByLabel('BCC', { exact: true })).toHaveCount(0);
  await fields.click();

  await expect(
    page.getByRole('combobox', { name: 'From', exact: true }),
  ).toHaveValue('billing@example.org');

  await expect(page.getByLabel('CC', { exact: true })).toHaveValue(
    'team@example.org',
  );

  await expect(page.getByLabel('BCC', { exact: true })).toHaveValue(
    'me@example.org',
  );

  await expect(page.getByLabel('Subject', { exact: true })).toHaveValue(
    'Invite link expired',
  );

  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(340);
});
