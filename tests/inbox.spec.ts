import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });

const box = (p: Page, name = 'Send reply') =>
  p.getByRole('textbox', { name, exact: true });

const row = (p: Page, id: string) =>
  p.locator('[data-conversation="' + id + '"]');

const visit = async (p: Page, view: string) => {
  expect((await p.goto('/inbox?view=' + view))?.ok()).toBe(true);
};

test('parcel claim gates shipping templates and inserts into the current draft', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await visit(page, 'shipping');
  await expect(box(page)).toBeVisible({ timeout: 30_000 });
  const trigger = button(page, 'Shipping templates');
  await trigger.press('Enter');

  await expect(button(page, 'Close templates')).toHaveAttribute(
    'aria-expanded',
    'true',
  );

  await expect(
    page.getByText('Verify the address before offering a replacement.'),
  ).toBeVisible();

  await expect(page.getByText('Missing tracking')).toBeVisible();
  await expect(button(page, 'Insert')).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Search replies' }).press('Escape');
  await expect(trigger).toBeFocused();
  await page.getByLabel('Shipping address verified').check();
  await trigger.press('Space');
  await page.getByRole('textbox', { name: 'Search replies' }).fill('Damage');
  await expect(page.getByText('Missing tracking')).toHaveCount(0);
  await button(page, 'Insert').press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  await expect(box(page)).toHaveText(
    'Hi Mina, we can send a replacement for order 482.',
  );

  await box(page).press('Control+Enter');
  await expect(page.getByText(/Sent to Mina · Hi Mina/)).toBeVisible();
  await expect(box(page)).toHaveText('');
});

test('bilingual widget launchers keep scoped messages, drafts and focus', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 360, height: 740 });
  await visit(p, 'bilingual');
  const fr = button(p, 'Écrire à l’équipe · 2 non lus');
  const en = button(p, 'Chat with us · 1 unread');
  await fr.focus();
  await fr.press('Enter');
  const dialog = p.getByRole('dialog', { name: 'Assistance clientèle' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('lang', 'fr');
  await expect(dialog.getByText(/déplacer votre rendez-vous/)).toBeVisible();
  await expect(dialog.getByLabel('Messages de la conversation')).toBeVisible();
  await expect(button(p, 'Fermer la discussion')).toBeVisible();

  await expect(box(p, 'Envoyer')).toHaveAttribute(
    'aria-placeholder',
    'Écrivez votre réponse…',
  );

  await box(p, 'Envoyer').fill('Jeudi matin');

  expect(await dialog.evaluate((n) => n.scrollWidth <= n.clientWidth + 1)).toBe(
    true,
  );

  await p.keyboard.press('Escape');
  await expect(fr).toBeFocused();
  await en.press('Space');

  await expect(
    p.getByRole('dialog', { name: 'Customer support' }),
  ).toBeVisible();

  await expect(box(p)).toHaveText('');
  await button(p, 'Send a copy').press('Enter');
  await expect(p.getByText('Copy requested')).toBeVisible();
  await expect(button(p, 'No thanks')).toHaveCount(0);
  await expect(p.getByText(/déplacer votre rendez-vous/)).toHaveCount(0);
  await button(p, 'Close chat').click();
  await expect(en).toBeFocused();
  await fr.click();
  await expect(box(p, 'Envoyer')).toContainText('Jeudi matin');
  await expect(button(p, 'Envoyer')).toBeEnabled();
  await button(p, 'Envoyer').press('Enter');

  await expect(
    dialog.getByRole('article').filter({ hasText: 'Jeudi matin' }),
  ).toHaveCount(1);

  await expect(dialog.getByText('Vous', { exact: true })).toBeVisible();
});

test('quick assignment keeps the queue unread, unselected and keyboard navigable across pages', async ({
  page: p,
}) => {
  await visit(p, 'desk');
  await box(p).fill('Unsent reply');
  await button(p, 'Select multiple').click();
  const assign = button(p, 'Assign to me · Ethan Brooks');
  await assign.click();
  await expect(button(p, 'Unassign Ethan Brooks')).toBeFocused();
  await expect(row(p, '0')).toHaveAttribute('aria-current', 'true');
  await expect(row(p, '1').getByLabel('Unread')).toBeVisible();
  const check = p.getByLabel('Select Ethan Brooks');
  await expect(check).not.toBeChecked();
  await check.check();
  await expect(button(p, 'Unassign Ethan Brooks')).toBeDisabled();
  await row(p, '0').press('ArrowDown');
  await expect(row(p, '1')).toBeFocused();
  await p.keyboard.press('End');
  await expect(row(p, '3')).toBeFocused();
  await button(p, 'Load more').click();
  await row(p, '3').press('End');
  await expect(row(p, '5')).toBeFocused();
  await p.keyboard.press('Home');
  await expect(row(p, '0')).toBeFocused();
  await expect(check).toBeChecked();
  await expect(box(p)).toHaveText('Unsent reply');
});

test('keyboard, scoped drafts, internal note, assignment, reply and takeover', async ({
  page: p,
}) => {
  await visit(p, 'desk');
  await box(p).fill('Annual plan confirmed');
  await button(p, 'Internal note').click();
  await box(p, 'Add internal note').fill('Staff only');
  await row(p, '0').focus();
  await p.keyboard.press('ArrowDown');
  await expect(row(p, '1')).toBeFocused();
  await p.keyboard.press('Enter');
  await expect(box(p)).toHaveText('');
  await row(p, '0').click();
  await expect(box(p)).toContainText('Annual plan confirmed');
  await button(p, 'Internal note').click();
  await expect(box(p, 'Add internal note')).toContainText('Staff only');
  await button(p, 'Add internal note').click();

  await expect(
    p.getByRole('article').filter({ hasText: 'Staff only' }),
  ).toHaveCount(1);

  await button(p, 'Assign conversation').click();
  await p.getByText('Jo Ellis', { exact: true }).first().click();
  await expect(button(p, 'Assign conversation')).toContainText('Jo Ellis');
  await button(p, 'Take over').click();
  await expect(p.getByText('Automation paused')).toBeVisible();
  await button(p, 'Reply').click();
  await box(p).press('Control+Enter');

  await expect(
    p.getByRole('article').filter({ hasText: 'Annual plan confirmed' }),
  ).toHaveCount(1);

  await button(p, 'Resume automation').click();
  await button(p, 'Resolve').click();
  await expect(p.getByText(/Resolved ·/)).toBeVisible();
  await button(p, 'Simulate incoming message').click();
  await expect(box(p)).toBeVisible();
});

test('Stack review preserves text across a stale decision', async ({
  page: p,
}) => {
  await visit(p, 'review');
  const edit = box(p, 'Edit suggestion');
  await edit.fill('My edited reply');
  await button(p, 'Customer replies').click();
  await expect(p.getByText(/there are two seats/)).toBeVisible();
  await expect(edit).toHaveValue('My edited reply');
  await expect(button(p, 'Approve and send')).toHaveCount(0);
  await p.getByRole('checkbox').check();
  await button(p, 'Propose updated draft').click();

  await expect(
    p.getByText('Another reviewer must decide this draft.'),
  ).toBeVisible();

  await button(p, 'Reviewer').click();
  await p.getByRole('option', { name: 'Jo Ellis' }).click();
  await button(p, 'Approve and send').click();

  await expect(
    p.getByRole('article').filter({ hasText: 'My edited reply' }),
  ).toHaveCount(1);

  await button(p, 'Generate suggestion').click();
  await button(p, 'Reject').click();
  await expect(p.getByText(/^reject ·/)).toBeVisible();
});

test('Stack Forms opens a routed conversation', async ({ page: p }) => {
  await visit(p, 'intake');
  await p.locator('textarea').fill('Invoice question');
  await button(p, 'Submit request').click();
  await expect(p.getByText('Routed to Billing')).toBeVisible();
  await expect(p.getByText(/Thanks for contacting/)).toBeVisible();
});

test('record, retry upload, real playback and disposal', async ({
  page: p,
}) => {
  await visit(p, 'support');
  await button(p, 'Play recording').click();

  await expect
    .poll(() =>
      p.locator('audio').evaluate((n) => (n as HTMLAudioElement).currentTime),
    )
    .toBeGreaterThan(0);

  await button(p, 'Pause recording').click();
  const speed = p.getByRole('combobox', { name: 'Playback speed' });
  await speed.press('Enter');
  await p.getByRole('option', { name: '1.25×' }).waitFor();
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter');
  await expect(speed).toContainText('1.25×');
  await expect(p.locator('audio')).toHaveJSProperty('playbackRate', 1.25);
  await p.getByLabel('Fail next upload').check();
  await button(p, 'Record voice').click();
  await button(p, 'Pause').click();
  await button(p, 'Resume').click();
  await button(p, 'Stop').click();
  await button(p, 'Send recording').click();
  await button(p, 'Retry upload').click();
  await expect(p.locator('audio')).toHaveCount(1);
  await button(p, 'Retry transcription').click();
  await p.getByText('Transcript', { exact: true }).click();
  await button(p, 'Translate').click();
  await expect(p.getByText(/Can we move my booking/).first()).toBeVisible();
  await p.getByLabel('Deny microphone').check();
  await button(p, 'Record voice').click();

  await expect(p.locator('main').getByRole('alert')).toHaveText(
    'Microphone permission denied',
  );
});

test('mobile list to detail and chat feedback', async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await visit(p, 'desk');
  await row(p, '0').click();
  await expect(box(p)).toBeVisible();
  await button(p, 'Customer details').click();
  await expect(p.getByText('Account', { exact: true })).toBeVisible();
  await button(p, 'Back to inbox').click();
  await button(p, 'Back to inbox').click();
  await expect(row(p, '0')).toBeFocused();
  await visit(p, 'chat');
  await button(p, 'Start a conversation').click();
  await p.getByLabel('Your name').fill('Alex');
  await button(p, 'Continue').click();
  await button(p, 'Speak to a person').click();
  await expect(p.getByText(/passed your conversation/)).toBeVisible();
  await button(p, 'Simulate resolution').click();
  await button(p, 'Rate 4 of 5').click();
  await button(p, 'Send feedback').click();
  await expect(p.getByText(/Thank you for your feedback/)).toBeVisible();

  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test('failure, recovery, attachment and access revocation', async ({
  page: p,
}) => {
  await visit(p, 'failure');
  const fault = p.getByLabel('Failure scenario');
  await fault.selectOption('Failed message');
  await box(p).fill('Single send');
  await button(p, 'Send reply').click();
  await expect(p.getByText(/Could not send/)).toBeVisible();
  await fault.selectOption('Lost acknowledgement');
  await button(p, 'Send reply').click();
  await expect(button(p, 'Emoji')).toHaveCount(0);
  await expect(button(p, 'Check status')).toBeVisible();
  await expect(button(p, 'Saved replies')).toHaveCount(0);
  await button(p, 'Check status').click();
  await expect(button(p, 'Emoji')).toBeVisible();

  await expect(
    p.getByRole('article').filter({ hasText: 'Single send' }),
  ).toHaveCount(1);

  await fault.selectOption('Online');

  await p
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'test.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('demo'),
    });

  await button(p, 'Send reply').click();
  await expect(p.getByText('Download')).toBeVisible();
  await fault.selectOption('Access revoked');
  await expect(p.getByText(/Contact your workspace/)).toBeVisible();
  await expect(p.getByText('Single send')).toHaveCount(0);
});

test('unknown receipt recovery survives paused replies and failed lookups', async ({
  page: p,
}) => {
  await visit(p, 'failure');
  const fault = p.getByLabel('Failure scenario');
  await fault.selectOption('Lost acknowledgement');
  await box(p).fill('Deliver only once');
  await button(p, 'Send reply').press('Enter');
  await expect(button(p, 'Check status')).toBeVisible();
  await fault.selectOption('Offline');
  await button(p, 'Check status').press('Enter');
  await expect(button(p, 'Checking…')).toHaveAttribute('aria-disabled', 'true');
  await button(p, 'Checking…').press('Enter');
  await expect(p.getByText(/Status unavailable/)).toBeVisible();
  await fault.selectOption('Channel paused');
  await expect(p.getByText('Replies paused')).toBeVisible();
  await expect(box(p)).toHaveCount(0);
  await button(p, 'Check status').press('Enter');
  await expect(p.getByText(/Confirmation missing/)).toHaveCount(0);
  await fault.selectOption('Online');
  await expect(box(p)).toHaveText('');
  await expect(button(p, 'Send reply')).toBeDisabled();

  await expect(
    p.getByRole('article').filter({ hasText: 'Deliver only once' }),
  ).toHaveCount(1);
});

test('light and dark accessibility', async ({ page: p }) => {
  await visit(p, 'desk');
  await expect(box(p)).toBeVisible();

  for (const dark of [false, true]) {
    if (dark) await button(p, 'Toggle theme').click();
    await p.waitForTimeout(300);

    const results = await new AxeBuilder({ page: p })
      .include('main')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();

    expect
      .soft(
        results.violations.map((v) => [
          v.id,
          v.nodes
            .slice(0, 3)
            .map((n) => n.failureSummary + ' ' + n.html.slice(0, 110)),
        ]),
      )
      .toEqual([]);
  }
});

test('explorer prompt and voice takeover', async ({ page: p }) => {
  await p.goto('/#/inbox/ai%20voice%20agent');
  await button(p, 'Answer').click();
  await button(p, 'Take over').click();
  await button(p, 'End').click();
  await button(p, 'Create follow-up').click();
  await button(p, 'AI prompt').click();

  await expect(p.getByRole('dialog').getByRole('textbox')).toHaveValue(
    /plugins add [^\n]*\binbox\b/,
  );
});

test('channel and template capabilities preserve independent text', async ({
  page: p,
}) => {
  await visit(p, 'omni');
  await box(p).fill('Keep this draft');
  await button(p, 'Emoji').press('Enter');
  await p.keyboard.press('Escape');
  await expect(button(p, 'Emoji')).toBeFocused();
  await p.getByLabel('Reply channel').selectOption('SMS');
  await expect(box(p)).toHaveText('');
  await expect(button(p, 'Emoji')).toHaveCount(0);
  await expect(button(p, 'AI assistant')).toHaveCount(0);
  await button(p, 'Saved replies').click();
  await expect(p.getByText('Missing renewal')).toBeVisible();
  await button(p, 'Insert').click();
  await expect(box(p)).toContainText('Hi Maya');
  await p.getByLabel('Reply channel').selectOption('Website chat');
  await expect(button(p, 'Emoji')).toBeVisible();
  await expect(box(p)).toContainText('Keep this draft');
  await button(p, 'AI assistant').click();
  await button(p, 'Suggest reply').click();
  await button(p, 'Insert').click();
  await expect(box(p)).toContainText('Keep this draft');
  await expect(box(p)).toContainText('existing projects');
});

test('takeover interrupts streaming and explicit resume is required', async ({
  page: p,
}) => {
  await visit(p, 'takeover');
  await button(p, 'Start generation').click();
  await button(p, 'Take over').click();
  await expect(p.getByText(/passed your conversation/)).toBeVisible();
  await expect(button(p, 'Start generation')).toBeDisabled();
  await p.waitForTimeout(1900);
  await expect(p.getByText(/Select a teammate/)).toHaveCount(0);
  await button(p, 'Resolve').click();
  await button(p, 'Resume automation').click();
  await expect(button(p, 'Start generation')).toBeEnabled();
});

test('recover delivery without retrying unknown outcomes', async ({
  page: p,
}) => {
  await visit(p, 'recovery');
  await expect(button(p, 'Retry delivery')).toHaveCount(1);
  await button(p, 'Check receipt').click();
  await expect(p.getByText('delivered', { exact: true })).toBeVisible();
  await button(p, 'Retry delivery').click();
  await expect(p.getByText('queued', { exact: true })).toBeVisible();
});

test('support operations, analytics, email and standalone integration', async ({
  page: p,
}) => {
  const errors: string[] = [];
  p.on('pageerror', (error) => errors.push(error.message));
  await visit(p, 'crm');
  await button(p, 'Create deal').click();
  await expect(button(p, 'Deal created')).toBeDisabled();
  await visit(p, 'email');
  await button(p, 'Reply all').click();
  await expect(p.getByLabel('Reply all to')).toHaveValue(/billing@example.org/);
  await visit(p, 'saas');
  await expect(box(p, 'Edit suggestion')).toBeVisible();
  await visit(p, 'automation');
  await button(p, 'Simulate 16 minutes').click();
  await expect(p.getByText(/Handoff requested/)).toBeVisible();
  await visit(p, 'analytics');
  await p.getByLabel('Channel breakdown').selectOption('Email');
  await expect(p.getByRole('cell', { name: 'Email' })).toBeVisible();
  await visit(p, 'minimal');
  await expect(p.getByText(/Can we review/)).toBeVisible();
  await visit(p, 'ai');
  await button(p, 'Transfer a seat').click();
  await expect(p.getByText(/Would you like a specialist/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('voice action respects channels and plays a sent recording', async ({
  page: p,
}) => {
  await visit(p, 'desk');
  const via = p.getByLabel('Reply channel');
  await via.selectOption('SMS');
  await expect(button(p, 'Voice reply')).toHaveCount(0);
  await via.selectOption('Voice message');
  await button(p, 'Voice reply').click();
  await button(p, 'Record voice').click();
  await button(p, 'Stop').click();
  await button(p, 'Send recording').click();
  await button(p, 'Play recording').click();
  await expect(button(p, 'Pause recording')).toBeVisible();
});

test('assistant failure never replaces a draft', async ({ page: p }) => {
  await visit(p, 'failure');
  await box(p).fill('Keep me');
  await p.getByLabel('Failure scenario').selectOption('Failed generation');
  await button(p, 'AI assistant').click();
  await button(p, 'Suggest reply').click();
  await expect(p.getByText(/Generation failed/)).toBeVisible();
  await expect(box(p)).toContainText('Keep me');
});

test('bulk actions only affect visible selections and expired files recover', async ({
  page: p,
}) => {
  await visit(p, 'failure');
  await button(p, 'Select multiple').click();
  await p.getByLabel('Select Ethan Brooks').check();
  await p.getByLabel('Search conversations').fill('Maya');
  await expect(button(p, 'Assign 0 to me')).toBeDisabled();
  await p.getByLabel('Failure scenario').selectOption('Expired attachment');
  await button(p, 'Simulate incoming message').click();
  await button(p, 'Refresh').click();
  await expect(p.getByText('Download')).toBeVisible();
});

test('customer history is read only and offline intake does not start a bot', async ({
  page: p,
}) => {
  await visit(p, 'chat');
  await button(p, 'Continue your conversation').click();
  await button(p, 'Speak to a person').click();
  await button(p, 'Chat home').click();
  await p.getByLabel('Simulate offline team').check();
  await button(p, 'Start a conversation').click();
  await p.getByLabel('Your name').fill('Maya');
  await button(p, 'Continue').click();
  await expect(p.getByText(/Leave your question here/)).toBeVisible();
  await expect(button(p, 'Transfer a seat')).toHaveCount(0);
  await button(p, 'Chat home').click();
  await p.getByRole('button', { name: /Previous chat/ }).click();
  await expect(p.getByText(/passed your conversation/)).toBeVisible();
  await expect(box(p)).toHaveCount(0);
});

test('switching cases does not silently rebase an old proposal', async ({
  page: p,
}) => {
  await visit(p, 'saas');
  await button(p, 'Simulate incoming message').click();
  await row(p, '1').click();
  await row(p, '0').click();
  await expect(button(p, 'Propose updated draft')).toBeDisabled();
  await p.getByLabel(/I reviewed revision/).check();
  await button(p, 'Propose updated draft').click();
  await row(p, '1').click();
  await row(p, '0').click();

  await expect(
    p.getByText('Another reviewer must decide this draft.'),
  ).toBeVisible();

  await button(p, 'Reviewer').click();
  await p.getByRole('option', { name: 'Jo Ellis' }).click();
  await button(p, 'Approve and send').click();

  await expect(
    p
      .getByRole('article')
      .filter({ hasText: 'Could you confirm your workspace?' }),
  ).toHaveCount(1);
});

test('compose a new conversation and return to it from search', async ({
  page: p,
}) => {
  await visit(p, 'desk');
  await button(p, 'New conversation').click();
  const dialog = p.getByRole('dialog');
  await dialog.getByLabel('Customer name').fill('Anita Green');
  await dialog.getByLabel('Subject').fill('Invoice review');
  await button(p, 'Start chat').click();
  await expect(p.getByRole('heading', { name: 'Anita Green' })).toBeVisible();
  await expect(p.getByText('No messages yet')).toBeVisible();
  await box(p).fill('Checking your invoice');
  await button(p, 'Send reply').click();
  await button(p, 'Awaiting customer 2').click();
  const search = p.getByLabel('Search conversations');
  await search.fill('Missing customer');

  await expect(
    p.getByText('No conversations match this search.'),
  ).toBeVisible();

  await button(p, 'Clear search').click();
  await expect(search).toBeFocused();

  await p
    .getByRole('button', { name: /^Anita Green .*Invoice review/ })
    .click();

  await expect(
    p.getByRole('article').filter({ hasText: 'Checking your invoice' }),
  ).toHaveCount(1);
});

test('view controls and customer details preserve the reply', async ({
  page: p,
}) => {
  await visit(p, 'desk');
  await box(p).fill('Keep my draft');
  await button(p, 'Customer details').click();
  await expect(p.getByText('Account', { exact: true })).toBeVisible();
  await button(p, 'Customer details').click();
  await button(p, 'View options').click();
  await button(p, 'Hide list').click();
  await expect(row(p, '0')).not.toBeVisible();
  await button(p, 'View options').click();
  await button(p, 'Show list').click();
  await expect(row(p, '0')).toBeVisible();
  await expect(box(p)).toHaveText('Keep my draft');
});

test('resuming automation keeps earlier assistant messages', async ({
  page: p,
}) => {
  await visit(p, 'takeover');

  const answers = p
    .getByRole('article')
    .filter({ hasText: 'Would you like a specialist' });

  await expect(answers).toHaveCount(1);
  await button(p, 'Take over').click();
  await button(p, 'Resume automation').click();
  await button(p, 'Start generation').click();
  await expect(answers).toHaveCount(2);
});

test('a quoted email draft keeps its envelope and reference across navigation', async ({
  page: p,
}) => {
  await visit(p, 'email');
  await button(p, 'Reply all').click();
  await button(p, 'Reply to Maya Patel').first().click();
  await box(p).fill('Both seats confirmed');
  await row(p, '1').click();
  await row(p, '0').click();
  await expect(p.getByLabel('Reply all to')).toHaveValue(/billing@example.org/);
  await expect(box(p)).toHaveText('Both seats confirmed');
  await expect(button(p, 'Remove quote')).toBeVisible();
  await button(p, 'Send reply').click();

  await expect(
    p
      .getByRole('article')
      .filter({ hasText: 'Both seats confirmed' })
      .getByRole('button', { name: /↩ Maya/ }),
  ).toBeVisible();
});

test('edits during attachment preparation survive a successful send', async ({
  page: p,
}) => {
  await visit(p, 'desk');
  await box(p).fill('First reply');

  await p
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'example.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Example'),
    });

  await box(p).press('Control+Enter');
  await box(p).fill('Follow up');
  await expect(p.getByText('Download')).toBeVisible();

  await expect(
    p.getByRole('article').filter({ hasText: 'First reply' }),
  ).toHaveCount(1);

  await expect(box(p)).toHaveText('Follow up');
});

test('narrow drawers restore keyboard focus and closed cases cannot be quoted', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 360, height: 720 });
  await visit(p, 'desk');
  await button(p, 'Toggle queues').click();
  await expect(button(p, 'Back to inbox')).toBeFocused();
  await p.keyboard.press('Escape');
  await expect(button(p, 'Toggle queues')).toBeFocused();
  await row(p, '0').click();
  await button(p, 'Customer details').click();
  await expect(button(p, 'Back to inbox')).toBeFocused();
  await p.keyboard.press('Escape');
  await expect(button(p, 'Customer details')).toBeFocused();
  await button(p, 'Resolve').click();
  await expect(button(p, 'Reply to Maya Patel')).toHaveCount(0);
});

test('interrupted approvals keep the edit and check for an existing decision before retry', async ({
  page: p,
}) => {
  await visit(p, 'review');
  const edit = box(p, 'Edit suggestion');
  await edit.fill('Confirm transfer on Friday');

  const attempts = await p.evaluateHandle(() => {
    // Preserve the browser request and its same-origin checks. Lose the first
    // request before dispatch, then lose the next response after persistence.
    const keys: string[] = [];
    const send = window.fetch.bind(window);

    window.fetch = async (url, init) => {
      if (url === '/api/inbox-demo' && typeof init?.body === 'string') {
        const data = JSON.parse(init.body) as { action: string; key: string };

        if (data.action === 'approve') {
          keys.push(data.key);

          if (keys.length > 1) {
            const response = await send(url, init);
            if (!response.ok) return response;
          }

          throw new TypeError('Simulated interruption');
        }
      }

      return send(url, init);
    };

    return keys;
  });

  await button(p, 'Approve and send').click();
  await expect(button(p, 'Approve and send')).toBeDisabled();
  await button(p, 'Check decision').click();
  await expect(edit).toHaveValue('Confirm transfer on Friday');
  await button(p, 'Approve and send').click();
  await button(p, 'Check decision').click();

  await expect(
    p.getByRole('article').filter({ hasText: 'Confirm transfer on Friday' }),
  ).toHaveCount(1);

  await expect(button(p, 'Approve and send')).toHaveCount(0);
  const keys = await attempts.jsonValue();
  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);
});

test('voice takeover stops the simulated assistant and keeps the human transcript', async ({
  page: p,
}) => {
  await visit(p, 'agent');
  await button(p, 'Answer').click();
  await button(p, 'Take over').click();
  await expect(p.getByText(/I’ll handle the change/)).toBeVisible();

  await expect(
    p.getByText(/Check Friday availability · cancelled/),
  ).toBeVisible();

  await p.waitForTimeout(2350);
  await expect(p.getByText('Let me check Friday.')).toHaveCount(0);
});
