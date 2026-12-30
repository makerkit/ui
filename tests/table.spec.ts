import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
async function choose(page: Page, name: string, value: string) {
  await page.getByRole('combobox', { name, exact: true }).click();
  await page.getByRole('option', { name: value, exact: true }).click();
}

const issues = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const problems: string[] = [];
  issues.set(page, problems);
  page.on('pageerror', (e) => problems.push(e.message));

  page.on('console', (m) => {
    if (
      /invalid hook|hydration failed|unique "key"|cannot update a component|unstable value/i.test(
        m.text(),
      )
    )
      problems.push(m.text());
  });

  expect(
    (
      await page.goto('/data-table', { waitUntil: 'domcontentloaded' })
    )?.status(),
  ).toBe(200);

  await expect(page.locator('[data-table-ready=true]')).toBeVisible();
  await expect(page.locator('thead')).toHaveCSS('position', 'sticky');
});

test.afterEach(({ page }) => expect(issues.get(page)).toEqual([]));

const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });

test('typed edits, multi-sort and shared CRM state', async ({ page }) => {
  await button(page, 'Sort Company').click();
  await button(page, 'Sort Value').click({ modifiers: ['Shift'] });
  await expect(page.locator('thead')).toContainText('2');
  await page.getByLabel('Search deals').fill('Fjord');
  await button(page, 'Edit Deal value 18000').click();
  const input = page.getByRole('spinbutton');
  await input.fill('2000000');
  await input.press('Enter');

  await expect(page.locator('section').getByRole('alert')).toHaveText(
    'Approval required',
  );

  await expect(input).toHaveValue('2000000');
  await input.fill('24500');
  await input.press('Enter');
  await expect(button(page, 'Edit Deal value 24500')).toBeFocused();
  await button(page, 'Edit Stage Lead').click();
  await choose(page, 'Stage', 'Proposal');
  await button(page, 'Save').click();
  await button(page, 'Board').click();

  await expect(page.locator('[data-column="Proposal"]')).toContainText(
    '$24,500',
  );

  await page.locator('[data-handle="0"]').press('Enter');
  await page.getByRole('combobox', { name: 'Column', exact: true }).click();
  await page.getByRole('option', { name: 'Qualified' }).click();
  await button(page, 'Move').click();
  await button(page, 'Table').click();
  await expect(button(page, 'Edit Stage Qualified')).toBeVisible();
  await expect(page.locator('[data-row]')).toHaveCount(1);
  await button(page, 'Group by owner').click();
  await expect(page.locator('tbody')).toContainText('Ada Lin (1)');
  await expect(page.locator('tbody')).toContainText('$24,500');
});

test('measured pins, keyboard resize, hiding, order and persistence', async ({
  page,
}) => {
  await page.setViewportSize({ width: 970, height: 800 });
  const first = page.locator('tbody tr').first().locator('td').nth(1);
  const start = (await first.boundingBox())!;
  await page.getByLabel('Resize Company').press('ArrowRight');

  await expect
    .poll(async () => (await first.boundingBox())!.width)
    .toBeGreaterThan(start.width);

  await page.locator('table').evaluate((t) => {
    t.parentElement!.scrollTo(260, 200);
  });

  await expect
    .poll(async () => (await first.boundingBox())!.x)
    .toBeCloseTo(start.x, 0);

  await page.locator('table').evaluate((t) => t.parentElement!.scrollTo(0, 0));
  await page.getByRole('button', { name: /Columns/ }).click();
  await page.getByLabel('Search columns').fill('Opportunity');
  await page.getByRole('checkbox', { name: 'Opportunity' }).uncheck();
  await page.getByLabel('Search columns').fill('');
  await page.getByLabel('Move Stage earlier').click();
  await choose(page, 'Pin Owner', 'Right');
  await button(page, 'Done').click();
  await page.reload();

  await expect(
    page.getByRole('button', { name: 'Sort Opportunity' }),
  ).toHaveCount(0);

  await expect(page.locator('thead th').nth(2)).toContainText('Stage');

  await expect(
    page.locator('tbody tr').first().locator('td').nth(-2),
  ).toHaveCSS('position', 'sticky');
});

test('scope, exclusions, partial failure and permission recovery', async ({
  page,
}) => {
  await button(page, 'Customers').click();
  await page.getByLabel('Select page').click();
  await button(page, 'Select all 12,450 matching').click();
  await page.getByLabel('Select 0', { exact: true }).uncheck();
  await page.getByLabel('Select 1', { exact: true }).uncheck();

  await expect(page.getByLabel('Select page')).toHaveJSProperty(
    'indeterminate',
    true,
  );

  await expect(page.getByText('12,448 selected')).toBeVisible();
  await button(page, 'Next').click();
  await expect(page.getByLabel('Select 50', { exact: true })).toBeChecked();
  await button(page, 'Archive').click();
  await button(page, 'Confirm archive').click();
  await expect(page.getByLabel('Select page')).toBeDisabled();
  await expect(page.getByText(/Partial failure/)).toBeVisible();
  await expect(page.getByLabel('Select 50', { exact: true })).toBeDisabled();
  await choose(page, 'Dataset', '100,000 customers');
  await button(page, 'Last').click();
  await expect(page.getByLabel('Select 99999')).toBeDisabled();
  await expect(page.locator('[data-row]')).toHaveCount(50);
});

test('custom multiline input keeps Enter and discards drafts across access changes', async ({
  page,
}) => {
  await button(page, 'Scenarios').click();
  await choose(page, 'Scenario', 'Multiline edit');
  const first = page.locator('tbody tr').first();
  const second = page.locator('tbody tr').nth(1);
  const trigger = first.getByRole('button', { name: /^Edit Company/ });
  await trigger.click();
  const area = first.getByRole('textbox', { name: 'Company' });
  await area.fill('Private');
  await area.press('Enter');
  await area.pressSequentially('draft');
  await expect(area).toHaveValue('Private\ndraft');
  await second.getByRole('button', { name: /^Edit Company/ }).click();
  await second.getByRole('textbox', { name: 'Company' }).fill('Other row');
  await second.getByRole('button', { name: 'Cancel' }).click();
  await expect(area).toHaveValue('Private\ndraft');
  await choose(page, 'Scenario', 'Read only');
  await expect(area).toHaveCount(0);
  await choose(page, 'Scenario', 'Multiline edit');
  await expect(trigger).toBeVisible();
  await trigger.click();
  await expect(area).not.toHaveValue(/Private|Other row/);
  await area.fill('Saved company');
  await first.getByRole('button', { name: 'Save' }).click();
  await expect(trigger).toContainText('Saved company');
});

test('cursor, server sort and expansion', async ({ page }) => {
  await button(page, 'Transactions').click();
  const info = button(page, 'About amounts');
  const sort = button(page, 'Sort Amount');
  await sort.focus();
  await page.keyboard.press('Tab');
  await expect(info).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(
    page.getByRole('dialog', { name: 'About amounts' }),
  ).toBeVisible();

  await expect(page.locator('th[aria-sort]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(info).toBeFocused();
  await button(page, 'Next').click();
  await expect(page.getByRole('status')).toContainText('Refreshing');
  await expect(page.locator('tbody tr').first()).toContainText('TRX-89239');
  await sort.press('Enter');
  await expect(page.locator('tbody tr').first()).toContainText('$2,50');

  await page
    .getByRole('button', { name: /Details TRX/ })
    .first()
    .click();

  await expect(page.getByText(/^Receipt TRX/)).toBeVisible();
});

test('stacked and full table layouts', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('table')).toHaveCSS('display', 'block');

  await expect(
    page
      .locator('main')
      .first()
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).resolves.toBe(true);

  await page.getByLabel('Select Fjord Labs').check();

  await page
    .locator('section')
    .getByRole('button', { name: 'Table', exact: true })
    .click();

  await expect(page.locator('table')).toHaveCSS('display', 'table');
  await expect(page.getByLabel('Select Fjord Labs')).toBeChecked();
});

test('light and dark accessibility', async ({ page }) => {
  for (const dark of [false, true]) {
    if (dark) {
      await button(page, 'Toggle dark mode').click();
      await expect(page.locator('html')).toHaveClass(/dark/);

      await page.evaluate(async () => {
        await Promise.allSettled(
          document
            .getAnimations()
            .filter((a) => a instanceof CSSTransition)
            .map((a) => a.finished),
        );
      });
    }

    const report = await new AxeBuilder({ page })
      .include('[data-table-ready]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();

    expect(
      report.violations.map((v) => [
        v.id,
        v.nodes[0]?.failureSummary,
        v.nodes[0]?.target,
      ]),
    ).toEqual([]);
  }
});

test('visual tables', async ({ page }) => {
  await page.evaluate(() => document.fonts.ready);

  await page.addStyleTag({
    content: 'nextjs-portal { display:none !important }',
  });

  for (const view of ['Deals', 'Transactions', 'Customers']) {
    await button(page, view).click();

    await expect(page.locator('[data-table-ready]')).toHaveScreenshot(
      'table-' + view + '.png',
    );
  }

  await button(page, 'Toggle dark mode').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('table')).toHaveCSS('display', 'block');

  await expect(page.locator('[data-table-ready]')).toHaveScreenshot(
    'table-mobile-dark.png',
  );
});

test('stale edits keep the draft and Escape restores focus', async ({
  page,
}) => {
  await button(page, 'Scenarios').click();
  await choose(page, 'Scenario', 'Stale edit');
  const edit = button(page, 'Edit Company Fjord Labs').first();
  await edit.click();
  const editor = page.getByRole('textbox', { name: 'Company', exact: true });
  await editor.fill('Draft');
  await button(page, 'Simulate newer revision').click();
  await expect(editor).toHaveValue('Draft');
  await expect(button(page, 'Save')).toBeDisabled();
  await editor.press('Escape');
  await expect(edit).toBeFocused();
});

test('translucent pins on both edges, hover and selection', async ({
  page,
}) => {
  await page.setViewportSize({ width: 940, height: 720 });
  await page.getByRole('button', { name: /Columns/ }).click();
  await choose(page, 'Pin Owner', 'Right');
  await button(page, 'Done').click();
  const row = page.locator('tbody tr').first();
  const left = row.locator('td').nth(1);
  const right = row.locator('td').nth(-2);
  const header = page.locator('thead th').nth(1);
  await expect(left).toHaveCSS('box-shadow', 'none');
  await expect(right).toHaveCSS('box-shadow', 'none');
  const before = await right.boundingBox();

  await page.locator('table').evaluate((table) => {
    table.parentElement!.scrollLeft = 240;
  });

  await expect
    .poll(async () => (await right.boundingBox())!.x)
    .toBeCloseTo(before!.x, 0);

  await expect(left).not.toHaveCSS('box-shadow', 'none');
  await expect(header).not.toHaveCSS('box-shadow', 'none');
  await expect(right).not.toHaveCSS('box-shadow', 'none');
  await expect(row.locator('td').first()).toHaveCSS('box-shadow', 'none');

  for (const dark of [false, true]) {
    if (dark) {
      await button(page, 'Toggle dark mode').click();
      await expect(page.locator('html')).toHaveClass(/dark/);
    }

    await left.hover();

    for (const cell of [
      left,
      right,
      row.locator('td').first(),
      page.locator('thead th').nth(1),
    ]) {
      await expect(cell).toHaveCSS('backdrop-filter', /blur/);

      expect(
        await cell.evaluate((node) => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d')!;
          ctx.fillStyle = getComputedStyle(node).backgroundColor;
          ctx.fillRect(0, 0, 1, 1);
          return ctx.getImageData(0, 0, 1, 1).data[3];
        }),
      ).toBeLessThan(255);
    }

    await row.getByRole('checkbox').click();
    await expect(left).toHaveCSS('backdrop-filter', /blur/);
  }

  await page.locator('table').evaluate((table) => {
    table.parentElement!.scrollLeft = table.scrollWidth;
  });

  await expect(right).toHaveCSS('box-shadow', 'none');
  await expect(left).not.toHaveCSS('box-shadow', 'none');

  await page.locator('table').evaluate((table) => {
    table.parentElement!.scrollLeft = 0;
  });

  await expect(left).toHaveCSS('box-shadow', 'none');
  await expect(header).toHaveCSS('box-shadow', 'none');
});
