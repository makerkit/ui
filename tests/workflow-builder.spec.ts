import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
test.use({ trace: 'off', screenshot: 'off', video: 'off' });

const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });

const node = (p: Page, name: string) =>
  p.locator('.react-flow__node').filter({ hasText: name });

async function story(p: Page, name = 'crm lead qualification') {
  await p.goto('/#/workflow-builder/' + encodeURIComponent(name));
  await expect(button(p, 'Remount story')).toBeVisible();
}

const errors = new WeakMap<Page, string[]>();

test.beforeEach(({ page }) => {
  const log: string[] = [];
  errors.set(page, log);
  page.on('pageerror', (e) => log.push(e.message));

  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('[React Flow]'))
      log.push(m.text().slice(0, 160));
  });
});

test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));

test('refund approval prevents self-review and compares the published threshold with a sample claim', async ({
  page: p,
}) => {
  await story(p, 'refund approval');
  const limit = p.getByRole('textbox', { name: /Manager limit/ });
  const reviewer = p.getByRole('combobox', { name: 'Reviewer', exact: true });
  const review = button(p, 'Review changes');

  await expect(
    p.getByText(/Live v1 requires Bea and a director/),
  ).toBeVisible();

  await limit.fill('1001');
  await expect(review).toBeDisabled();
  await limit.fill('650');
  await expect(review).toBeEnabled();
  await reviewer.click();
  await p.getByRole('option', { name: 'Alex (requester)' }).click();
  await expect(review).toBeDisabled();
  await reviewer.click();
  await p.getByRole('option', { name: 'Cam' }).click();
  await review.click();

  await expect(p.getByRole('dialog')).toContainText(
    'Approval for $650 changes from Bea and a director to Cam alone.',
  );

  await button(p, 'Publish').click();
  await expect(p.getByText(/Live v2 requires Cam alone/)).toBeVisible();
  await button(p, 'Step actions').press('Enter');
  await button(p, 'Remove step').press('Enter');
  await button(p, 'Confirm removal').press('Enter');
  await expect(review).toBeDisabled();
  await expect(p.getByText(/Live v2 requires Cam alone/)).toBeVisible();
  await button(p, 'Undo').press('Enter');
  await expect(review).toBeEnabled();
});

test('a custom variable trigger keeps keyboard selection and focus', async ({
  page: p,
}) => {
  await story(p, 'variable picker');
  const trigger = button(p, 'Choose variable');
  await expect(trigger).toHaveAttribute('data-source', 'upstream');
  await trigger.press('Enter');
  const menu = p.getByRole('dialog');
  await expect(menu.getByRole('option').first()).toBeVisible();
  await menu.getByPlaceholder('Find a field…').press('Enter');
  await expect(trigger).toBeFocused();
  await expect(trigger).toContainText(' / ');
});

test('custom toolbar and palette limit new tasks across duplicate, paste and direct placement', async ({
  page: p,
}) => {
  await story(p, 'minimal');
  await p.getByRole('option', { name: 'Record created' }).click();
  await button(p, 'Add after').click();
  const task = p.getByRole('option', { name: 'Create task', exact: true });
  await expect(task).toContainText('v2');
  await task.click();
  const limit = button(p, 'Limit to one task');
  await limit.press('Control+c');
  await limit.press('Enter');
  await expect(limit).toHaveAttribute('aria-pressed', 'true');
  await limit.press('Control+d');
  await limit.press('Control+v');
  const reason = 'One task per automation';

  await expect(
    p
      .locator('[data-slot=workflow-builder] [role=status]')
      .filter({ hasText: reason }),
  ).toHaveCount(1);

  await expect(node(p, 'Create task')).toHaveCount(1);
  await button(p, 'Step actions').click();
  await expect(button(p, 'Duplicate')).toBeDisabled();
  await p.keyboard.press('Escape');
  await button(p, 'Add step').click();
  const blocked = p.getByRole('option', { name: /Create task.*One task/ });
  await expect(blocked).toHaveAttribute('aria-disabled', 'true');
  await expect(blocked).toContainText(reason);
  await expect(button(p, 'Validation · 0')).toBeVisible();
  await limit.click();
  await task.first().click();
  await expect(node(p, 'Create task')).toHaveCount(2);
  await button(p, 'Undo').press('Enter');
  await expect(node(p, 'Create task')).toHaveCount(1);
});

test('keyboard authoring from empty, undo delete and redo', async ({
  page: p,
}) => {
  await story(p, 'minimal');
  const builder = p.locator('[data-slot="workflow-builder"]');
  await expect(builder.locator('[data-slot="workflow-toolbar"]')).toBeVisible();
  await expect(builder.locator('[data-slot="workflow-canvas"]')).toBeVisible();
  const input = p.getByPlaceholder('Search steps…');
  await input.focus();
  await p.keyboard.type('Record created');
  await p.keyboard.press('Enter');
  await button(p, 'Add after').press('Enter');
  await expect(p.getByRole('option', { name: 'Create task' })).toBeVisible();
  await expect(p.getByRole('option', { name: 'Legacy task' })).toHaveCount(0);
  await input.pressSequentially('Create task');
  await p.keyboard.press('Enter');
  await expect(p.locator('.react-flow__edge')).toHaveCount(1);

  await expect(
    node(p, 'Create task').locator('[data-slot="workflow-step"]'),
  ).toContainText('normal priority');

  await expect(p.locator('[data-slot="workflow-inspector"]')).toBeVisible();
  await expect(button(p, 'Validation · 0')).toBeVisible();
  await p.getByLabel('Step name').fill('Call customer');
  await expect(node(p, 'Call customer')).toHaveCount(1);
  await button(p, 'Step actions').press('Enter');
  await button(p, 'Remove step').press('Enter');
  await button(p, 'Confirm removal').press('Enter');

  await expect(
    p.getByRole('dialog', { name: 'Remove selection?' }),
  ).toBeHidden();

  await expect(node(p, 'Record created')).toBeFocused();
  await expect(node(p, 'Call customer')).toHaveCount(0);
  await button(p, 'Undo').press('Enter');
  await expect(node(p, 'Call customer')).toHaveCount(1);
  await button(p, 'Redo').press('Enter');
  await expect(node(p, 'Call customer')).toHaveCount(0);
});

test('real pointer movement, new connection and keyboard reconnection', async ({
  page: p,
}) => {
  await story(p, 'minimal');
  await p.getByRole('option', { name: 'Record created' }).click();
  await button(p, 'Add step').click();
  await p.getByRole('option', { name: 'Create task' }).click();
  await button(p, 'Close panel').click();

  const start = node(p, 'Record created'),
    end = node(p, 'Create task');

  await expect(start).toBeVisible();
  await expect(end).toBeVisible();
  await start.locator('.source').dragTo(end.locator('.target'), { steps: 14 });
  await expect(p.locator('.react-flow__edge')).toHaveCount(1);
  await end.click();
  const initial = await end.getAttribute('style');
  const rect = (await end.boundingBox())!;
  await p.mouse.move(rect.x + 50, rect.y + 30);
  await p.mouse.down();
  await p.mouse.move(rect.x + 170, rect.y + 60, { steps: 12 });
  await p.mouse.up();
  await expect(end).not.toHaveAttribute('style', initial!);
  await button(p, 'Undo').click();
  await expect(p.locator('.react-flow__edge')).toHaveCount(1);
  await button(p, 'Add step').click();
  await p.getByRole('option', { name: 'Finish' }).click();
  await p.locator('.react-flow__edge').first().press('Enter');
  await p.getByRole('combobox', { name: 'Reconnect to' }).click();
  await p.getByRole('option', { name: 'Finish' }).click();

  await expect(p.locator('.react-flow__edge')).toHaveAttribute(
    'aria-label',
    /to Finish/,
  );
});

test('insert on a branch and revert in one operation', async ({ page: p }) => {
  await story(p);

  await button(
    p,
    'Insert between Qualify lead and Create qualified deal',
  ).click();

  await p.getByRole('option', { name: /Create follow-up task/ }).click();
  await expect(p.locator('.react-flow__node')).toHaveCount(10);
  await expect(p.locator('.react-flow__edge')).toHaveCount(9);
  await button(p, 'Undo').click();
  await expect(p.locator('.react-flow__node')).toHaveCount(9);
  await expect(p.locator('.react-flow__edge')).toHaveCount(8);
  await button(p, 'Redo').click();
  await expect(p.locator('.react-flow__node')).toHaveCount(10);
});

test('edit filter, remap an upstream field, simulate both outcomes', async ({
  page: p,
}) => {
  await story(p, 'stack forms routing');
  await button(p, 'Map Organization').click();
  await p.getByRole('option', { name: /Project type/ }).click();
  await expect(p.getByText('Preview · Campaign')).toBeVisible();
  await node(p, 'Qualify lead').click();
  await button(p, 'Advanced').click();
  await button(p, 'Edit filters').click();
  await button(p, 'Budget at least 5000').click();
  await p.getByRole('textbox', { name: 'Value' }).fill('9000');
  await button(p, 'Done').click();
  await button(p, 'Apply').click();
  await button(p, 'Test').click();
  await button(p, 'Run simulation').click();
  await expect(p.getByText('Output · Budget at least 9000 → no')).toBeVisible();

  await expect(
    p.getByText(/Output · Mapped 4 fields · Campaign/),
  ).toBeVisible();

  await p.getByLabel('Budget (USD)').fill('10000');
  await button(p, 'Run simulation').click();

  await expect(
    p.getByText('Output · Budget at least 9000 → yes'),
  ).toBeVisible();
});

test('recover missing owner then publish, keep edits during save', async ({
  page: p,
}) => {
  await story(p, 'validation and recovery');
  await expect(p.getByText('Unsaved', { exact: true })).toBeVisible();
  await expect(button(p, 'Review changes')).toBeDisabled();
  await button(p, 'Select an eligible owner').click();
  await button(p, 'Sales owner').click();
  await p.getByText('Mei Lin', { exact: true }).last().click();
  await expect(button(p, 'Review changes')).toBeEnabled();
  await button(p, 'Save draft').click();
  await p.getByLabel('Step name').fill('Assign Mei');
  await expect(p.getByText(/Unsaved/)).toBeVisible();
  await button(p, 'Review changes').click();
  await button(p, 'Publish').click();
  await expect(p.getByText(/Live v3 · Published/)).toBeVisible();
});

for (const operation of ['save', 'publication'])
  test(
    'uncertain ' +
      operation +
      ' blocks new writes and reconciles the captured snapshot',
    async ({ page: p }) => {
      await story(p, 'version history');
      await p.getByLabel('Lose response and first receipt check').check();
      await node(p, 'Qualify lead').click();
      const name = p.getByLabel('Step name');
      await name.fill('Submitted name');

      if (operation === 'save') await button(p, 'Save draft').click();
      else {
        await button(p, 'Review changes').click();
        await button(p, 'Publish').click();
      }

      const check = button(p, 'Check ' + operation);
      await check.click();
      await expect(p.getByText(/Receipt check failed/)).toBeVisible();
      await name.fill('Later local edit');
      await p.getByLabel('Enable autosave').check();
      await expect(button(p, 'Save draft')).toBeDisabled();
      await expect(button(p, 'Review changes')).toBeDisabled();
      await button(p, 'Undo').press('Control+s');
      await p.waitForTimeout(550);
      await expect(p.getByText('Write requests · 1')).toBeVisible();
      await p.getByLabel('Enable autosave').uncheck();
      await check.click();
      await expect(name).toHaveValue('Later local edit');

      await expect(
        p.getByText(
          operation === 'save' ? 'Live v1 · Unsaved' : 'Live v2 · Unsaved',
        ),
      ).toBeVisible();

      await button(p, 'Save draft').click();
      await expect(button(p, 'Check save')).toBeEnabled();
      await button(p, 'Switch to South workspace').click();

      await expect(
        p.getByRole('group', { name: 'Workflow toolbar' }),
      ).toContainText('South enquiries');

      await expect(button(p, 'Check save')).toHaveCount(0);
      await expect(p.getByText('Write requests · 0')).toBeVisible();
    },
  );

test('an unresolved write survives closing and reopening the editing session', async ({
  page: p,
}) => {
  await story(p, 'version history');
  await p.getByLabel('Lose response and first receipt check').check();
  await node(p, 'Qualify lead').click();
  await p.getByLabel('Step name').fill('Captured name');
  await button(p, 'Save draft').click();
  await button(p, 'Leave editor').click();
  await expect(p.getByText('Loading workflow…')).toBeVisible();
  await button(p, 'Reopen editor').click();
  await expect(button(p, 'Save draft')).toBeDisabled();
  await expect(button(p, 'Review changes')).toBeDisabled();
  await expect(p.getByText('Write requests · 1')).toBeVisible();
  await node(p, 'Validate & map').click();
  await node(p, 'Captured name').click();
  await expect(p.getByLabel('Step name')).toHaveValue('Captured name');
  await p.getByLabel('Step name').fill('Later draft');
  await button(p, 'Check save').click();
  await expect(p.getByText(/Receipt check failed/)).toBeVisible();
  await button(p, 'Check save').click();
  await expect(button(p, 'Leave editor')).toHaveCount(0);
  await expect(p.getByLabel('Step name')).toHaveValue('Later draft');
  await expect(button(p, 'Save draft')).toBeEnabled();
  await p.getByLabel('Lose response and first receipt check').uncheck();
  await button(p, 'Save draft').click();
  await expect(p.getByText('Live v1 · Draft saved')).toBeVisible();
  await expect(p.getByText('Write requests · 2')).toBeVisible();
});

test('draft conflict and local recovery', async ({ page: p }) => {
  await story(p, 'version history');
  await p.getByLabel('Simulate save conflict').check();
  await node(p, 'Qualify lead').click();
  await p.getByLabel('Step name').fill('Preserve me');
  await button(p, 'Save draft').click();
  await button(p, 'Recover draft').click();
  await expect(node(p, 'Preserve me')).toBeVisible();

  await expect(
    p
      .getByRole('group', { name: 'Workflow toolbar' })
      .getByText('Qualify inbound leads copy'),
  ).toBeVisible();
});

test('historical snapshot, retry and repeated attempts', async ({
  page: p,
}) => {
  await story(p, 'run history');
  await button(p, 'Inspect Run 103').click();
  await expect(button(p, 'Add step')).toHaveCount(0);
  await expect(p.getByText('Delivery unavailable')).toBeVisible();
  await button(p, 'Retry notification').click();
  await expect(p.getByText('completed · attempt 2')).toBeVisible();
  await expect(p.getByText('failed · attempt 1')).toBeVisible();
});

test('keyboard selection and read-only dark and light canvas', async ({
  page: p,
}) => {
  await story(p, 'read-only viewer');
  const first = node(p, 'Form submitted');
  await first.press('Enter');
  await expect(p.getByLabel('Step name')).toHaveAttribute('readonly', '');
  await expect(button(p, 'Remove step')).toHaveCount(0);
  await button(p, 'Close panel').click();

  for (const dark of [false, true]) {
    await p.evaluate(
      (enabled) => document.documentElement.classList.toggle('dark', enabled),
      dark,
    );

    const result = await new AxeBuilder({ page: p })
      .include('[data-workflow-builder]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();

    expect(
      result.violations.map((v) => [
        v.id,
        v.nodes.slice(0, 2).map((n) => n.target),
      ]),
    ).toEqual([]);
  }
});

test('touch sheet and outline', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  const p = await context.newPage();

  try {
    await story(p);
    await button(p, 'Assign sales owner').tap();

    await expect(
      p.getByRole('heading', { name: 'Step details' }),
    ).toBeFocused();

    const sheetScan = await new AxeBuilder({ page: p })
      .include('[role="dialog"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();

    expect(sheetScan.violations.map((v) => [v.id, v.nodes[0]?.target])).toEqual(
      [],
    );

    await p.getByLabel('Step name').fill('On mobile');
    await p.setViewportSize({ width: 390, height: 492 });
    await expect(button(p, 'Back to outline')).toBeInViewport();
    await p.setViewportSize({ width: 390, height: 844 });
    await button(p, 'Back to outline').tap();
    await expect(button(p, 'On mobile')).toBeFocused();
    await button(p, 'Canvas').tap();
    await expect(node(p, 'On mobile')).toBeVisible();
    await node(p, 'On mobile').tap();
    await expect(p.getByLabel('Step name')).toHaveValue('On mobile');
    await p.keyboard.press('Escape');
    await expect(p.getByRole('dialog')).toHaveCount(0);

    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  } finally {
    await context.close();
  }
});

test('state machine actions and authorized denial', async ({ page: p }) => {
  await story(p, 'state machine');
  await expect(button(p, 'Validation · 0')).toBeVisible();
  await node(p, 'Qualified').click();
  await p.getByLabel('Initial state').check();
  await expect(button(p, 'Review changes')).toBeDisabled();
  await button(p, 'Undo').click();
  await expect(button(p, 'Review changes')).toBeEnabled();
  await story(p, 'kanban transitions');
  await button(p, 'Attempt restricted close').click();
  await expect(p.getByText(/Denied · manager/)).toBeVisible();
});

test('large canvas measurements', async ({ page: p }) => {
  await story(p, 'large workflows');

  for (const n of [10, 50, 100, 250]) {
    const started = Date.now();
    await button(p, n + ' steps').click();
    await expect(p.locator('.react-flow__node')).toHaveCount(n);
    await expect(p.locator('.react-flow__edge')).toHaveCount(n - 1);

    console.log(
      n + ' steps and paths mounted in ' + (Date.now() - started) + ' ms',
    );
  }
});

test('switching workspace discards pending editor state and selections', async ({
  page: p,
}) => {
  await story(p, 'version history');
  await node(p, 'Qualify lead').click();
  await p.getByLabel('Step name').fill('North private step');
  await button(p, 'Review changes').click();
  await button(p, 'Publish').click();
  await button(p, 'Switch to South workspace').click();

  await expect(
    p
      .getByRole('group', { name: 'Workflow toolbar' })
      .getByText('South enquiries'),
  ).toBeVisible();

  await expect(button(p, 'Undo')).toBeDisabled();
  await expect(p.getByLabel('Step name')).toHaveCount(0);
  await expect(button(p, 'Review changes')).toBeDisabled();
  await p.waitForTimeout(325);
  await expect(p.getByText('Published', { exact: true })).toHaveCount(0);
  await expect(p.getByText('North private step')).toHaveCount(0);
});

test('Kanban collects proposal details and permits returning to qualified', async ({
  page: p,
}) => {
  await story(p, 'kanban transitions');

  async function move(stage: string) {
    await button(p, 'Move Juniper campaign').press('Enter');
    await p.getByRole('combobox', { name: 'Column' }).click();
    await p.getByRole('option', { name: stage, exact: true }).click();
    await button(p, 'Move').click();
  }

  await move('Qualified');

  await expect(
    p.getByText('Moved to qualified', { exact: true }),
  ).toBeVisible();

  await move('Proposal');
  await button(p, 'Schedule and move').click();
  await expect(p.getByText(/Moved to proposal · Follow up/)).toBeVisible();
  await move('Qualified');

  await expect(
    p.getByText('Moved to qualified', { exact: true }),
  ).toBeVisible();
});

test('cloned booking keeps example inputs and resets stale results', async ({
  page: p,
}) => {
  await story(p, 'template gallery');

  await p
    .getByRole('article')
    .filter({ hasText: 'Send a booking reminder' })
    .getByRole('button')
    .click();

  await button(p, 'Test').click();
  await p.getByLabel('Active', { exact: true }).uncheck();
  await button(p, 'Run simulation').click();
  await expect(p.getByText('Input · Cancelled', { exact: true })).toBeVisible();
  await p.getByLabel('Active', { exact: true }).check();

  await expect(p.getByText('Input · Cancelled', { exact: true })).toHaveCount(
    0,
  );

  await p.getByLabel('Rescheduled').check();
  await button(p, 'Run simulation').click();
  await expect(p.getByText(/Output · Rescheduled/)).toBeVisible();
});

test('support priority can be edited without changing the outcome IDs', async ({
  page: p,
}) => {
  await story(p, 'support routing');
  await node(p, 'Route by category').click();
  await button(p, 'Reverse priority').click();
  await expect(p.getByText('1. technical', { exact: true })).toBeVisible();
  await expect(button(p, 'Validation · 0')).toBeVisible();
  await button(p, 'Test').click();
  await button(p, 'Run simulation').click();

  await expect(
    p.getByText('Output · Would notify Billing', { exact: true }),
  ).toBeVisible();
});

test('transition guards follow the route across reconnect and undo', async ({
  page: p,
}) => {
  await story(p, 'state machine');
  await node(p, 'Lead').click();
  await p.getByRole('combobox', { name: 'Connect to', exact: true }).click();

  await expect(
    p.getByRole('option', { name: 'Proposal', exact: true }),
  ).toBeVisible();

  await expect(p.getByRole('option', { name: 'Won', exact: true })).toHaveCount(
    0,
  );

  await p.keyboard.press('Escape');

  const choose = async (label: string, option: string) => {
    await p.getByRole('combobox', { name: label, exact: true }).click();
    await p.getByRole('option', { name: option, exact: true }).click();
  };

  await node(p, 'Qualified').click();
  await choose('Connect to', 'Won');
  await button(p, '2 errors').click();
  await button(p, 'Choose a transition guard').click();
  await choose('Permission', 'Close deal');
  await expect(button(p, 'Review changes')).toBeDisabled();
  await choose('Guard reference', 'Manager approval');
  await expect(button(p, 'Review changes')).toBeEnabled();
  await choose('Reconnect to', 'Lead');

  await expect(
    p.getByText('Replace unavailable transition permission'),
  ).toBeVisible();

  await expect(
    p.getByText('Replace unavailable transition guard'),
  ).toBeVisible();

  await expect(button(p, 'Review changes')).toBeDisabled();
  await button(p, 'Undo').click();
  await expect(button(p, 'Review changes')).toBeEnabled();
  await node(p, 'Qualified').click();
  await p.getByRole('button', { name: /→ Won$/ }).click();

  await expect(
    p.getByRole('combobox', { name: 'Guard reference' }),
  ).toContainText('Manager approval');
});

test('new resource transitions require an explicit permission', async ({
  page: p,
}) => {
  await story(p, 'state machine');
  await node(p, 'Qualified').click();
  await p.getByRole('combobox', { name: 'Connect to', exact: true }).click();
  await p.getByRole('option', { name: 'Lead', exact: true }).click();
  await expect(button(p, 'Review changes')).toBeDisabled();
  await button(p, '1 error').click();
  await button(p, 'Choose a transition permission').click();
  await p.getByRole('combobox', { name: 'Permission' }).click();
  await p.getByRole('option', { name: 'update', exact: true }).click();
  await expect(button(p, 'Review changes')).toBeEnabled();
});

test('changing the threshold updates the visible route, boundary examples and release review', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1366, height: 768 });
  await story(p);
  await node(p, 'Qualify lead').click();

  await expect(
    p.getByText('Yes → Create qualified deal', { exact: true }).first(),
  ).toBeInViewport();

  const amount = p.getByLabel('Threshold (USD)');
  await amount.clear();
  await expect(button(p, 'Review changes')).toBeDisabled();
  await amount.fill('9000');

  await expect(
    p.getByRole('status').filter({ hasText: 'No → Add to review queue' }),
  ).toBeInViewport();

  await p.getByText('Test both routes').click();

  await expect(
    p.locator('details').filter({ hasText: 'Test both routes' }),
  ).toContainText('$8,999No → Add to review queue');

  await p.getByLabel('Sample budget (USD)').clear();
  await expect(p.getByText('Enter a sample budget.')).toBeVisible();
  await expect(p.getByRole('img', { name: 'completed' })).toHaveCount(0);
  await p.getByLabel('Sample budget (USD)').fill('9000');

  await expect(
    p.getByRole('status').filter({ hasText: 'Yes → Create qualified deal' }),
  ).toBeVisible();

  await button(p, 'Review changes').click();
  const dialog = p.getByRole('dialog');
  await expect(dialog).toContainText('$5,000');
  await expect(dialog).toContainText('$9,000');
  await button(p, 'Publish').click();
  await expect(p.getByText('Live v2 · Published')).toBeVisible();
  await button(p, 'Review changes').click();
  await expect(button(p, 'Publish')).toBeDisabled();
});

test('unobstructed insertion targets and keyboard insertion into the No branch', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1366, height: 768 });
  await story(p);
  await node(p, 'Qualify lead').click();
  await expect(p.getByLabel('Threshold (USD)')).toBeVisible();

  const hits = () =>
    p.locator('[data-insert]').evaluateAll((els) =>
      els.map((el) => {
        const rect = el.getBoundingClientRect();

        return (
          rect.width >= 23.99 &&
          document
            .elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
            ?.closest('button') === el
        );
      }),
    );

  await expect.poll(hits).toEqual(Array(8).fill(true));

  const scan = await new AxeBuilder({ page: p })
    .include('[data-workflow-builder]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();

  expect(scan.violations.map((v) => [v.id, v.nodes[0]?.target])).toEqual([]);
  const insert = button(p, 'Insert before Add to review queue');
  await insert.press('Enter');
  await p.getByPlaceholder('Search steps…').press('Escape');
  await expect(insert).toBeFocused();
  await insert.press('Enter');

  await expect(
    p.getByText('Qualify lead → No → Add to review queue'),
  ).toBeVisible();

  await p.getByPlaceholder('Search steps…').fill('Create follow-up task');
  await p.keyboard.press('Enter');
  await expect(node(p, 'Create follow-up task')).toHaveCount(2);

  await expect(
    p.locator(
      '.react-flow__edge[aria-label^="Qualify lead to Create qualified deal"]',
    ),
  ).toHaveCount(1);

  await expect(
    p.locator(
      '.react-flow__edge[aria-label^="Qualify lead to Create follow-up task"]',
    ),
  ).toHaveCount(1);

  await button(p, 'Undo').click();

  await expect(
    p.locator(
      '.react-flow__edge[aria-label^="Qualify lead to Add to review queue"]',
    ),
  ).toHaveCount(1);
});

test('outline reveals a distant step and returns focus at the user zoom', async ({
  page: p,
}) => {
  await story(p, 'large workflows');
  await button(p, '250 steps').click();
  const first = node(p, 'Update record 201');

  await expect
    .poll(async () => (await first.boundingBox())?.width ?? 0)
    .toBeGreaterThan(210);

  await button(p, 'Zoom In').click();
  const width = (await first.boundingBox())!.width;
  await button(p, 'Outline').click();
  await p.getByLabel('Find step').fill('201');
  await button(p, 'Update record 201').press('Enter');
  await expect(first).toBeInViewport();
  await p.getByLabel('Step name').fill('Distant step');
  await button(p, 'Close panel').press('Enter');
  const changed = node(p, 'Distant step');
  await expect(changed).toBeFocused();
  await expect(changed).toBeInViewport();
  expect((await changed.boundingBox())!.width).toBeCloseTo(width, 0);
});

test('restore preserves undo, offers a recovery copy and isolates conflict forks', async ({
  page: p,
}) => {
  await story(p, 'version history');
  await node(p, 'Qualify lead').click();
  await p.getByLabel('Step name').fill('Unpublished idea');
  await button(p, 'Versions').click();
  await p.locator('summary').filter({ hasText: 'Revision 0' }).click();
  await button(p, 'Restore into draft').click();
  await button(p, 'Keep a copy and restore').click();
  await expect(node(p, 'Unpublished idea')).toHaveCount(0);
  await button(p, 'Undo').click();
  await expect(node(p, 'Unpublished idea')).toHaveCount(1);
  await button(p, 'Versions').click();
  await expect(button(p, 'Restore local copy')).toBeVisible();
  await p.getByLabel('Simulate save conflict').check();
  await button(p, 'Save draft').click();
  await button(p, 'Recover draft').click();
  await button(p, 'Versions').click();

  await expect(
    p.getByText('No published versions for this copy.'),
  ).toBeVisible();

  await expect(button(p, 'Restore local copy')).toHaveCount(0);
  await button(p, 'Save draft').click();
  await expect(p.getByText('Saved', { exact: true })).toBeVisible();
});

test('triage opens directly from the first column and distinguishes pending steps', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1366, height: 768 });
  await story(p, 'run history');
  await expect(button(p, 'Inspect Run 102')).toBeInViewport();
  await expect(p.getByText(/Recovered · 2 attempts/)).toBeVisible();
  await button(p, 'Needs attention').click();
  await expect(button(p, 'Inspect Run 104')).toHaveCount(0);
  await button(p, 'Inspect Run 102').click();
  await expect(p.getByText('waiting · attempt 1')).toBeVisible();
  await expect(p.getByRole('img', { name: 'skipped' })).toHaveCount(0);
  await button(p, 'Resume').click();
  await expect(p.getByText('completed · attempt 2')).toBeVisible();
});

test('mapping preserves the field and transform when switching to a literal', async ({
  page: p,
}) => {
  await story(p, 'stack forms routing');
  await expect(p.getByText('4 of 4 required mapped')).toBeVisible();
  await expect(p.getByText('Preview · $7,500.00')).toBeVisible();
  await button(p, 'Options for Organization').click();
  await p.getByRole('combobox', { name: 'Transform Organization' }).click();
  await p.getByRole('option', { name: 'Uppercase' }).click();
  await expect(p.getByText('Preview · JUNIPER')).toBeVisible();
  await button(p, 'Set value').click();
  await p.getByLabel('Organization', { exact: true }).fill('Local');
  await button(p, 'Use field').click();
  await expect(p.getByText('Preview · JUNIPER')).toBeVisible();
  await button(p, 'Review changes').click();
  await expect(p.getByRole('dialog')).toContainText('Company · Uppercase');
});

test('Fit View offers keyboard navigation back to editing scale', async ({
  page: p,
}) => {
  await story(p, 'large workflows');
  await button(p, '250 steps').click();
  await expect(p.locator('.react-flow__node')).toHaveCount(250);
  await button(p, 'Fit View').click();
  const overview = p.getByRole('navigation', { name: 'Workflow overview' });
  await expect(overview).toBeVisible();
  const card = p.locator('[data-step-card]').first();
  await expect(card.locator('button')).toBeHidden();
  await expect(card.locator('[data-step-text]')).toBeHidden();
  await expect(p.locator('[data-insert]').first()).toBeHidden();
  await overview.getByRole('button', { name: /201–225/ }).press('Enter');
  await expect(overview).toHaveCount(0);
  await expect(p.getByLabel('Step name')).toHaveValue('Update record 200');
  const target = node(p, 'Update record 200');
  await expect(target).toBeInViewport();

  await expect
    .poll(async () => (await target.boundingBox())?.width ?? 0)
    .toBeGreaterThan(218);
});

test('folding a branch keeps the draft intact and search reveals hidden steps', async ({
  page: p,
}) => {
  await story(p);
  await node(p, 'Qualify lead').click();
  await button(p, 'Collapse route to Add to review queue').click();
  await expect(button(p, 'Show 2 hidden steps')).toBeVisible();
  await expect(node(p, 'Notify reviewer')).toBeHidden();
  await expect(button(p, 'Undo')).toBeDisabled();
  await button(p, 'Outline').click();
  await p.getByLabel('Find step').fill('Notify reviewer');
  await button(p, 'Notify reviewer').press('Enter');
  await expect(node(p, 'Notify reviewer')).toBeInViewport();
  await expect(button(p, 'Undo')).toBeDisabled();
});

test('manual simulation clears on reset and stays separate from the inline decision', async ({
  page: p,
}) => {
  await story(p);
  await node(p, 'Qualify lead').click();
  const check = p.getByRole('img', { name: 'completed' }).first();
  await expect(check).toBeVisible();
  await button(p, 'Test').click();
  await expect(check).toBeHidden();
  await button(p, 'Run simulation').click();
  await expect(check).toBeVisible();
  await node(p, 'Assign sales owner').click();
  await button(p, 'Test').click();
  await expect(p.getByText(/completed · 7 steps/)).toBeVisible();
  await button(p, 'Reset').click();
  await expect(check).toBeHidden();
});

test('horizontal layout anchors each route between its source and target', async ({
  page: p,
}) => {
  await story(p);
  await node(p, 'Qualify lead').click();
  await button(p, 'Canvas settings').click();
  await button(p, 'Arrange horizontally').click();
  await expect(button(p, 'Arrange horizontally')).toBeHidden();

  for (const [caption, name] of [
    ['Yes · Qualified', 'Create qualified deal'],
    ['No · Review', 'Add to review queue'],
  ] as const) {
    const tag = p.locator('[data-wire]').filter({ hasText: caption });

    await expect
      .poll(async () => {
        const a = await node(p, 'Qualify lead').boundingBox();
        const b = await node(p, name).boundingBox();
        const c = await tag.boundingBox();
        return !!(a && b && c && c.x > a.x + a.width && c.x + c.width < b.x);
      })
      .toBeTruthy();
  }
});

test('vendor insertion keeps the route and search separate from scrolling results', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1366, height: 768 });
  await story(p, 'vendor onboarding');
  await node(p, 'International vendor?').click();
  await button(p, 'Insert before Compliance review').click();
  const input = p.getByPlaceholder('Search steps…');
  const list = p.getByRole('listbox');
  const route = p.getByText('International vendor? → Yes → Compliance review');
  await expect(route).toBeVisible();
  const enabled = list.locator('[role="option"]:not([aria-disabled="true"])');
  await expect(enabled).toHaveCount(8);

  for (const option of await enabled.all())
    await expect(option).toBeInViewport({ ratio: 1 });

  const panel = p.locator('[data-workflow-builder] aside');
  const bottom = await list.evaluate((el) => el.getBoundingClientRect().bottom);

  expect(
    Math.abs(
      bottom -
        (await panel.evaluate((el) => el.getBoundingClientRect().bottom)),
    ),
  ).toBeLessThan(2);

  await p.setViewportSize({ width: 1130, height: 606 });
  await list.hover();

  const searchOffset = async () =>
    (await input.boundingBox())!.y - (await panel.boundingBox())!.y;

  const initialOffset = await searchOffset();
  await p.mouse.wheel(0, 110);
  await expect.poll(() => list.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
  await expect(route).toBeInViewport({ ratio: 1 });
  expect(await searchOffset()).toEqual(initialOffset);
  expect(await panel.evaluate((e) => e.scrollTop)).toBe(0);

  for (const key of ['End', 'Home']) {
    await input.press(key);
    const selected = list.getByRole('option', { selected: true });

    await expect(selected).toContainText(
      key === 'End' ? 'Wait until reminder' : 'Validate & map',
    );

    await expect(selected).toBeInViewport({ ratio: 1 });
    const searchBounds = await input.boundingBox();

    expect((await selected.boundingBox())!.y).toBeGreaterThan(
      searchBounds!.y + searchBounds!.height,
    );
  }

  await input.fill('Request approval');
  await expect(list.getByRole('option')).toBeDisabled();
  await expect(list).toContainText('Requires one output');
  await input.fill('Update record');
  await expect(list.getByRole('option')).toBeInViewport({ ratio: 1 });
  await input.press('Enter');
  await expect(node(p, 'Update record')).toHaveCount(1);
});

test('Stack automation publishes edited JSON to the local Cloudflare interpreter', async ({
  page: p,
}) => {
  await story(p, 'stack automations');

  const rows = p
    .getByRole('list', { name: 'Recent runs' })
    .getByRole('listitem');

  await button(p, 'Submit form · v1').click();

  await expect(rows.first()).toContainText('Juniper · sarah · 1 task', {
    timeout: 25000,
  });

  await button(p, 'Map Organization').click();
  await p.getByRole('option', { name: /Project type/ }).click();
  await node(p, 'Qualify lead').click();
  await button(p, 'Advanced').click();
  await button(p, 'Edit filters').click();
  await button(p, 'Budget at least 5000').click();
  await p.getByRole('textbox', { name: 'Value' }).fill('9000');
  await button(p, 'Done').click();
  await button(p, 'Apply').click();
  await button(p, 'Save draft').click();
  await expect(button(p, 'Save draft')).toBeDisabled();
  await button(p, 'Review changes').click();
  await button(p, 'Publish').click();
  await button(p, 'Submit form · v3').click();
  await expect(rows.first()).toContainText('approval', { timeout: 20000 });
  // Simulate a committed decision whose HTTP response raced the provider wake.
  await p.route('**/api/workflows-demo', async (route) => {
    if (route.request().postDataJSON().op !== 'approved')
      return route.continue();

    const response = await route.fetch();
    const body = await response.json();

    Object.assign(body.runs[0], {
      status: 'waiting',
      reason: 'approval',
      node: 'approve-10',
    });

    await route.fulfill({ json: body });
  });

  await button(p, 'Approve').click();

  await expect(rows.first()).toContainText('v3 · completed', {
    timeout: 20000,
  });

  await expect(rows.first()).toContainText('2 tasks');
  await p.getByLabel('Budget ($)', { exact: true }).fill('11500');
  await button(p, 'Submit form · v3').click();

  await expect(rows.first()).toContainText('Campaign · sarah · 1 task', {
    timeout: 20000,
  });

  await button(p, 'Inspect run 3').click();
  await expect(p.getByText('Published revision 1 · completed')).toBeVisible();
  await expect(node(p, 'Qualify lead')).toBeVisible();
  await button(p, 'Back to studio').click();
  await button(p, 'New local workspace').click();
  await expect(button(p, 'Submit form · v1')).toBeEnabled();
  await expect(rows).toHaveCount(0);
});

test('Stack automation recovers a lost response and rejects stale or cross-workspace requests', async ({
  page: p,
}) => {
  let token = '',
    other = '',
    id = '',
    lost = false;

  const workspaces: string[] = [];

  await p.route('**/api/workflows-demo', async (route) => {
    const { op } = route.request().postDataJSON();
    const response = await route.fetch();
    const body = await response.json();

    if (op === 'init') {
      workspaces.push(body.token);
      if (!route.request().postDataJSON().cloud) other = body.token;
    }

    if (op === 'submit') {
      id = body.runs[0].id;
    }

    if (op === 'save' && !lost) {
      token = route.request().postDataJSON().token;
      lost = true;
      await route.fulfill({ json: { message: 'Lost response' } });
    } else await route.fulfill({ response });
  });

  await story(p, 'stack automations');
  await p.getByLabel('Step name').fill('Verified answers');
  await button(p, 'Save draft').click();

  await expect(
    p.getByRole('status', { name: 'Live v1 · Draft saved' }),
  ).toBeVisible();

  expect(lost).toBe(true);

  const send = (body: object) =>
    p.evaluate(
      async (body) =>
        (
          await fetch('/api/workflows-demo', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          })
        ).json(),
      body,
    );

  expect(workspaces).toEqual([token]);
  const { draft } = await send({ token, op: 'refresh' });
  expect(draft.definition.revision).toBe('2');

  await send({
    token,
    op: 'save',
    request: { draft, requestId: 'concurrent', expectedRevision: '2' },
  });

  await p.getByLabel('Step name').fill('Local edits');
  await button(p, 'Save draft').click();
  await button(p, 'Recover draft').click();
  await button(p, 'Apply local edits').click();
  await expect(node(p, 'Local edits')).toBeVisible();
  await p.getByLabel('Budget ($)', { exact: true }).fill('3000');
  await button(p, 'Submit form · v1').click();
  await expect(button(p, 'Reject')).toBeVisible();

  expect(
    (await send({ op: 'approved', token, runId: id, node: 'wrong' })).message,
  ).toBeTruthy();

  await button(p, 'Reject').click();
  await expect(p.getByText('v1 · completed')).toBeVisible();
  await button(p, 'New local workspace').click();
  await expect(p.getByText(/Local Stack runner/)).toBeVisible();
  expect(workspaces).toEqual([token, other]);
  expect(token).not.toBe(other);

  expect(
    (await send({ op: 'inspect', token: other, runId: id })).message,
  ).toBeTruthy();
});

test('Stack automation on mobile keeps submission and inspection available', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await story(p, 'stack automations');
  await button(p, 'Submit form · v1').click();
  await expect(p.getByText('v1 · completed')).toBeVisible({ timeout: 20000 });
  await button(p, 'Inspect run 1').click();
  await expect(p.getByText('Published revision 1 · completed')).toBeVisible();

  expect(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  await button(p, 'Back to studio').click();
});

test('Stack automation replays a lost Forms receipt once and cancels a pending review', async ({
  page: p,
}) => {
  let lost = false;
  const keys = new Set<string>();

  await p.route('**/api/workflows-demo', async (route) => {
    const { op, key } = route.request().postDataJSON();
    if (op !== 'submit') return route.continue();
    keys.add(key);
    const result = await route.fetch();
    if (lost) return route.fulfill({ response: result });
    lost = true;
    await route.fulfill({ json: { message: 'Response lost' } });
  });

  await story(p, 'stack automations');
  await p.getByLabel('Budget ($)', { exact: true }).fill('2000');
  await button(p, 'Submit form · v1').click();
  await button(p, 'Retry submission').click();
  await expect(button(p, 'Approve')).toBeVisible({ timeout: 20000 });
  expect(keys.size).toBe(1);

  await expect(
    p.getByRole('list', { name: 'Recent runs' }).getByRole('listitem'),
  ).toHaveCount(1);

  await button(p, 'Cancel run').click();
  await expect(p.getByText('v1 · cancelled')).toBeVisible();
  await expect(button(p, 'Approve')).toHaveCount(0);

  const result = await new AxeBuilder({ page: p })
    .include('[data-studio]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();

  expect(result.violations.map((v) => [v.id, v.nodes[0]?.target])).toEqual([]);
});
