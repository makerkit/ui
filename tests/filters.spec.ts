import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
const start = process.env.KIT?.startsWith('tanstack-');

const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });

const click = (p: Page, name: string) => button(p, name).click();
const dialog = (p: Page) => p.getByRole('dialog');

async function choose(p: Page, name: string, value: string) {
  await p.getByRole('combobox', { name, exact: true }).click();
  await p.getByRole('option', { name: value, exact: true }).click();
}

async function add(p: Page, field: string) {
  if (!(await button(p, 'Add filter').isVisible()))
    await click(p, 'Search and filter');

  await click(p, 'Add filter');
  await dialog(p).getByRole('button', { name: field, exact: true }).click();
}

async function save(p: Page, name: string) {
  await click(p, 'Save as');
  await dialog(p).getByLabel('Name', { exact: true }).fill(name);
  await dialog(p).getByRole('button', { name: 'Create view' }).click();
}

const issues = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  issues.set(page, errors);
  page.on('pageerror', (e) => errors.push(e.message));

  page.on('console', (m) => {
    if (
      /hydration failed|invalid hook|cannot update a component|unique "key"|maximum update depth/i.test(
        m.text(),
      )
    )
      errors.push(m.text());
  });

  expect((await page.goto('/filters'))?.status()).toBe(200);
  await expect(page.locator('main[data-filters-ready=true]')).toBeVisible();
  await expect(button(page, 'Search and filter')).toBeVisible();
});

test.afterEach(({ page }) => expect(issues.get(page)).toEqual([]));

test('standalone search, validation and persisted personal copy', async ({
  page: p,
}) => {
  await click(p, 'Minimal');
  await click(p, 'Filter');
  await p.getByLabel('Search properties').fill('cit');
  await p.keyboard.press('Enter');
  await click(p, 'London');
  await click(p, 'Apply');
  await expect(p.getByRole('listitem')).toHaveCount(2);
  await expect(p.getByText('Fjord Labs')).toHaveCount(0);
  await save(p, 'My London accounts');
  await expect(dialog(p)).toHaveCount(0);
  await p.reload();
  await expect(p.locator('main[data-filters-ready=true]')).toBeVisible();
  await click(p, 'Minimal');

  await expect(
    p
      .getByText('My London accounts', { exact: true })
      .filter({ visible: true })
      .first(),
  ).toBeVisible();

  await expect(p.getByRole('listitem')).toHaveCount(2);
});

test('filtered delivery move, rollback and disappearing records', async ({
  page: p,
}) => {
  if (!start) await click(p, 'Projects');
  await add(p, 'Status');
  await dialog(p).getByRole('button', { name: 'Backlog', exact: true }).click();
  await click(p, 'Apply');
  await expect(p.getByText(/4 tasks/)).toBeVisible();
  const handle = p.locator('[data-handle="0"]');

  async function move() {
    await handle.press('Enter');
    await choose(p, 'Column', 'Planned');
    await click(p, 'Move');
  }

  await p.getByLabel('Reject next move').check();
  await move();
  await expect(p.getByText(/Move declined/)).toBeVisible();
  await expect(handle).toBeVisible();
  await move();
  await expect(handle).toHaveCount(0);
  await expect(p.getByText(/3 tasks.*no longer/)).toBeVisible();
});

test('host visual baseline', async ({ page: p }) => {
  await p.evaluate(() => document.fonts.ready);
  await p.addStyleTag({ content: 'nextjs-portal {display:none !important}' });
  await expect(p.locator('main')).toHaveScreenshot('filters-default.png');
});

if (!start) {
  test('one value filter survives save, layout switch, move, reload and reset', async ({
    page: p,
  }) => {
    await add(p, 'Value');
    const amount = dialog(p).getByLabel('Value', { exact: true });
    await amount.fill('40000');
    await amount.press('Enter');

    await expect(
      p.getByText('11 opportunities · $670,000 total value'),
    ).toBeVisible();

    await expect(p.locator('tbody tr')).toHaveCount(11);
    await expect(p.locator('tbody tr').first()).toContainText('Northstar');
    await save(p, 'Strategic accounts');
    await expect(dialog(p)).toHaveCount(0);
    await click(p, 'Board');
    await p.locator('[data-handle="1"]').press('Enter');
    await choose(p, 'Column', 'Won');
    await click(p, 'Move');
    await expect(p.locator('[data-column="Won"]')).toContainText('Northstar');
    await click(p, 'Table');

    await expect(
      p.locator('tbody tr').filter({ hasText: 'Northstar' }),
    ).toContainText('Won');

    await expect(
      p.getByText('11 opportunities · $670,000 total value'),
    ).toBeVisible();

    await p.reload();
    await expect(p.locator('tbody tr')).toHaveCount(11);

    await expect(
      p.locator('tbody tr').filter({ hasText: 'Northstar' }),
    ).toContainText('Won');

    await click(p, 'Remove Value');
    await expect(p.locator('tbody tr')).toHaveCount(24);
    await click(p, 'Reset');
    await expect(p.locator('tbody tr')).toHaveCount(11);
    await p.goBack();
    await expect(p.locator('tbody tr')).toHaveCount(24);
    await p.goForward();
    await expect(p.locator('tbody tr')).toHaveCount(11);
  });

  test('draft cancellation, grouped OR and multi choice', async ({
    page: p,
  }) => {
    await add(p, 'Value');
    await choose(p, 'Operator', 'between');
    await p.getByLabel('Minimum').fill('9');
    await p.getByLabel('Maximum').fill('1');
    await click(p, 'Apply');
    await expect(dialog(p).getByRole('alert')).toContainText('Range');
    await p.keyboard.press('Escape');
    await expect(p.locator('tbody tr')).toHaveCount(24);
    await add(p, 'Advanced filter');
    await click(p, '+ Group');
    const group = p.getByRole('region', { name: 'Group 1' });
    await group.getByRole('button', { name: '+ Condition' }).click();
    await dialog(p).getByRole('button', { name: 'Stage', exact: true }).click();
    await choose(p, 'Operator', 'is any of');
    await click(p, 'Lead');
    await click(p, 'Won');
    await click(p, 'Done');
    await group.getByRole('button', { name: '+ Condition' }).click();
    await click(p, 'Company');
    await dialog(p).getByLabel('Value', { exact: true }).fill('Northstar');
    await click(p, 'Done');
    await click(p, 'Apply');
    const table = p.locator('tbody');
    await expect(table).toContainText('Northstar');
    await expect(table).toContainText('Fjord Labs');
    await expect(table).not.toContainText('Arcadia Health');
  });

  test('supports per-scope names and keeps the draft after a conflict', async ({
    page: p,
  }) => {
    await click(p, 'Customers');
    await expect(p.getByText('100,000 accounts')).toBeVisible();
    const name = dialog(p).getByLabel('Name', { exact: true });
    const submit = dialog(p).getByRole('button', { name: 'Create view' });
    await click(p, 'Create view');
    await name.fill('Follow up');
    await submit.click();
    await expect(dialog(p)).toHaveCount(0);
    await click(p, 'Create view');
    await name.fill('Follow up');
    await submit.click();
    await expect(dialog(p).getByRole('alert')).toContainText('already in use');
    await dialog(p).getByLabel('Share with my team').check();
    await submit.click();
    await expect(dialog(p)).toHaveCount(0);
    await click(p, 'Manage views');

    for (const heading of ['My views', 'Shared with team']) {
      await expect(
        dialog(p)
          .getByRole('region', { name: heading })
          .getByText('Follow up', { exact: true }),
      ).toBeVisible();
    }

    await p.keyboard.press('Escape');
    await choose(p, 'Save simulation', 'Revision conflict');
    await click(p, 'Create view');
    await name.fill('Next steps');
    await submit.click();
    await expect(dialog(p).getByRole('alert')).toContainText('Another editor');
    await expect(name).toHaveValue('Next steps');
    await expect(submit).toBeEnabled();
  });

  test('server pages, matching selection and failed save', async ({
    page: p,
  }) => {
    await click(p, 'Customers');
    await expect(p.getByText('100,000 accounts')).toBeVisible();
    await click(p, 'Next');
    await expect(p.locator('tbody tr').first()).toContainText('team26@');
    await p.getByLabel('Select page').check();
    await click(p, 'Select all 99,600 matching');
    await click(p, 'Preview export');
    await click(p, 'Confirm');
    await expect(p.getByText(/99,600 eligible/)).toBeVisible();
    await p.getByLabel('Select page').check();
    await click(p, 'Enterprise customers');
    await expect(p.getByText('25,000 accounts')).toBeVisible();
    await expect(p.locator('tbody tr').first()).toContainText('team4@');
    await expect(button(p, 'Preview export')).toHaveCount(0);
    await add(p, 'Seats');
    await dialog(p).getByLabel('Value', { exact: true }).fill('6');
    await click(p, 'Apply');
    await choose(p, 'Save simulation', 'Failed save');
    await save(p, 'My enterprise');
    await expect(dialog(p).getByRole('alert')).toContainText('Could not save');
    await expect(dialog(p).getByLabel('Name')).toHaveValue('My enterprise');
  });

  test('accessibility and compact toolbar', async ({ page: p }) => {
    await add(p, 'Over $40k');

    await expect(
      p.getByText('11 opportunities · $670,000 total value'),
    ).toBeVisible();

    await expect(p.getByLabel('Modified', { exact: true })).toBeVisible();

    for (const dark of [false, true]) {
      if (dark) {
        await click(p, 'Toggle dark mode');
        await expect(p.locator('html')).toHaveClass(/dark/);

        await p.evaluate(async () => {
          await Promise.allSettled(
            document
              .getAnimations()
              .filter((a) => a instanceof CSSTransition)
              .map((a) => a.finished),
          );
        });
      }

      const result = await new AxeBuilder({ page: p })
        .include('main')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();

      expect(
        result.violations.map((v) => [
          v.id,
          v.nodes.slice(0, 2).map((n) => n.target),
        ]),
      ).toEqual([]);
    }

    await p.setViewportSize({ width: 360, height: 740 });

    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
  });
}
