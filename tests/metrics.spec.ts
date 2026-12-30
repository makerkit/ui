import { readFile } from 'node:fs/promises';

import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
test.use({ trace: 'off', screenshot: 'off', video: 'off' });
const errors = new WeakMap<Page, string[]>();

test.beforeEach(({ page }) => {
  const log: string[] = [];
  errors.set(page, log);
  page.on('pageerror', (e) => log.push(e.message));

  page.on('console', (m) => {
    if (
      m.type() === 'error' ||
      /hydrat|width.*height.*greater than 0/i.test(m.text())
    )
      log.push(m.text().slice(0, 280));
  });
});

test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

async function story(page: Page, name: string) {
  await page.goto('/#/metrics/' + encodeURIComponent(name));
  await expect(page.locator('main').last()).toBeVisible();
}

test('dispatch SLA weights crews by volume and clears ticket details across site and access changes', async ({
  page: p,
}) => {
  await story(p, 'dispatch sla');
  const summary = p.getByRole('table', { name: 'Crew performance' });
  const details = p.getByRole('region', { name: 'Matching tickets' });

  await expect(summary.getByRole('row', { name: /Total/ })).toContainText(
    '62.5%',
  );

  await select(p, 'Dispatch site', 'Harbor');

  await expect(summary.getByRole('row', { name: /Total/ })).toContainText(
    '66.7%',
  );

  await button(p, 'West Late 1').press('Enter');
  await expect(details).toContainText('Harbor-West-1');
  await select(p, 'Dispatch site', 'Hill');
  await expect(details).toHaveCount(0);
  await expect(summary.getByRole('row', { name: /West/ })).toContainText('—');
  await button(p, 'East Rate 50.0%').click();
  await expect(details).toContainText('Hill-East-2');
  await button(p, 'Use summary access').click();
  await expect(details).toHaveCount(0);
  await expect(summary.getByRole('button')).toHaveCount(0);
  await button(p, 'Use supervisor access').click();
  await expect(details).toHaveCount(0);
  await expect(button(p, 'East Late 1')).toBeVisible();
});

async function select(p: Page, name: string, value: string) {
  await p.getByRole('combobox', { name, exact: true }).click();

  await p
    .getByRole('option', { name: new RegExp('^' + value + '$', 'i') })
    .click();
}

async function measured(page: Page) {
  const plots = page.locator(
    'main [data-slot=chart] .recharts-surface:visible',
  );

  await expect(plots.first()).toBeVisible();

  await expect
    .poll(() =>
      plots.evaluateAll((nodes) =>
        nodes.every(
          (n) =>
            n.getBoundingClientRect().width > 20 &&
            n.getBoundingClientRect().height > 15,
        ),
      ),
    )
    .toBeTruthy();
}

async function csv(page: Page, name: string) {
  await button(page, name).click();
  await button(page, 'Create export').click();
  const event = page.waitForEvent('download');
  await button(page, 'Download').click();
  const data = await readFile(await (await event).path(), 'utf8');
  await page.keyboard.press('Escape');
  return data;
}

test('sales · compare, hover, select, inspect, update and export', async ({
  page: p,
}) => {
  await story(p, 'sales overview');

  await expect(button(p, 'Closed revenue')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await measured(p);
  await button(p, 'AI prompt').click();
  const prompt = p.getByLabel('Integration prompt');

  const commands = (await prompt.inputValue())
    .split('\n')
    .filter((line) => line.startsWith('npx @makerkit/cli plugins add '));

  expect(commands).toHaveLength(1);

  expect(commands[0]!.split(' ')).toEqual(
    expect.arrayContaining([
      'metrics',
      'calendar',
      'filters',
      'entity-picker',
      'properties',
      'money-input',
      'timeline',
      'data-table',
      'importer',
    ]),
  );

  await prompt.fill('Use selected sales dates');
  await expect(prompt).toHaveValue('Use selected sales dates');
  await p.keyboard.press('Escape');
  await button(p, 'Deals won').click();
  await expect(button(p, 'Deals won')).toHaveAttribute('aria-pressed', 'true');
  await select(p, 'Granularity', 'week');
  await select(p, 'Chart type', 'bar');
  await button(p, 'Previous period').click();

  await expect(button(p, 'Previous period')).toHaveAttribute(
    'aria-pressed',
    'false',
  );

  await select(p, 'Compare with', 'No comparison');
  await select(p, 'Compare with', 'Previous period');
  await button(p, 'Closed revenue').click();
  const bar = p.locator('.recharts-bar-rectangle').first();
  await bar.hover();

  await expect(
    p.locator('.recharts-tooltip-wrapper:visible').first(),
  ).toBeVisible();

  const amount = p
    .locator('section')
    .filter({ has: button(p, 'Closed revenue') })
    .locator('strong')
    .first();

  const before = await amount.textContent();
  await bar.click();
  const sheet = p.getByRole('dialog');
  await expect(sheet.getByRole('table')).toBeVisible();
  await expect(sheet.locator('[data-slot=chart]')).toBeVisible();

  await sheet
    .getByRole('button', { name: /^Edit / })
    .first()
    .click();

  await p.getByLabel('Deal amount').fill('12345');
  await button(p, 'Save amount').click();
  await expect(p.getByText('Deal updated')).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(amount).not.toHaveText(before!);
  await button(p, 'Noor Patel').click();

  await expect(
    sheet.getByRole('button', { name: 'Filter', exact: true }),
  ).toBeVisible();

  await expect(sheet.getByRole('table')).toContainText('Noor Patel');
  await p.keyboard.press('Escape');
  await button(p, 'Expand').click();
  await expect(sheet.locator('.recharts-surface').first()).toBeVisible();
  await p.keyboard.press('Escape');
  await button(p, 'View data').first().focus();
  await p.keyboard.press('Enter');

  await p
    .getByRole('table', { name: 'Closed revenue' })
    .getByRole('button')
    .first()
    .press('Enter');

  await expect(sheet).toBeVisible();
  await p.keyboard.press('Escape');
  await button(p, 'Show chart').click();
  await p.getByRole('button', { name: /Dec 17, 2026/ }).click();
  await button(p, 'Last 7 days').click();
  await button(p, 'Apply').click();
  await expect(p.getByRole('button', { name: /Jan 9, 2027/ })).toBeVisible();
  await p.getByText('All owners', { exact: true }).first().click();
  await p.getByText('Ada Lin', { exact: true }).last().click();
  const data = await csv(p, 'Export deals');
  expect(data).toContain('USD cents');
  expect(data).not.toContain('Otis Cole');
  expect(await csv(p, 'Export report')).toContain('Prior bucket');
});

test('builder · metric intervals follow the catalog and preserve compatible choices', async ({
  page: p,
}) => {
  await story(p, 'report builder');
  const interval = p.getByRole('combobox', { name: 'Interval', exact: true });
  await expect(interval).toHaveClass(/font-medium/);
  await expect(interval).toHaveText(/week/i);
  const metric = button(p, 'Metric');
  await expect(metric).toHaveAttribute('data-report-metric', '');
  await expect(button(p, 'Group by')).toHaveAttribute('data-report-group', '');
  await metric.press('Enter');
  await expect(p.getByText('Calendar months only')).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(metric).toBeFocused();
  await metric.press('Enter');
  await p.getByRole('button', { name: /Monthly revenue/ }).click();
  await expect(interval).toHaveText(/month/i);
  const actions = p.getByRole('group', { name: 'Report actions' });
  await actions.getByRole('button', { name: 'Reset' }).press('Enter');
  await expect(interval).toHaveText(/week/i);
  await metric.press('Enter');
  await p.getByRole('button', { name: /Monthly revenue/ }).click();
  await interval.click();
  await expect(p.getByRole('option', { name: /month/i })).toBeVisible();
  await expect(p.getByRole('option', { name: /month/i })).toBeFocused();
  await expect(p.getByRole('option', { name: /day|week/i })).toHaveCount(0);
  await p.keyboard.press('Escape');
  await expect(interval).toHaveAttribute('aria-expanded', 'false');
  await button(p, 'Run report').click();
  await expect(p.getByText('Report updated', { exact: true })).toBeVisible();
  await button(p, 'Metric').click();
  await p.getByRole('button', { name: /Closed revenue/ }).click();
  await expect(interval).toHaveText(/month/i);
  await select(p, 'Interval', 'day');
  await expect(interval).toHaveText(/day/i);
});

test('builder reaches a grouping that requires a different chart and bucket', async ({
  page,
}) => {
  await story(page, 'report builder');
  await button(page, 'Group by').click();
  await button(page, 'Region').click();
  await button(page, 'Metric').click();
  await page.getByRole('button', { name: /Monthly revenue/ }).click();
  const chart = page.getByRole('combobox', { name: 'Chart type' });
  await expect(button(page, 'Group by')).toContainText('Region');
  await expect(chart).toHaveText(/line/i);

  await expect(page.getByRole('combobox', { name: 'Interval' })).toHaveText(
    /month/i,
  );

  await button(page, 'Group by').click();
  await button(page, 'Sales representative').click();
  await expect(chart).toHaveText(/bar/i);
  await select(page, 'Chart type', 'line');
  await expect(button(page, 'Group by')).toContainText('Region');
  await button(page, 'Run report').click();
  await expect(page.getByText('Report updated', { exact: true })).toBeVisible();
});

test('builder · filters, catalog, save, reopen, subscribe and revoke', async ({
  page: p,
}) => {
  await story(p, 'report builder');
  await button(p, 'Metric').click();
  await p.getByText('Deal count', { exact: false }).first().click();
  const chart = p.getByRole('combobox', { name: 'Chart type' });
  await chart.click();
  await expect(p.getByRole('option', { name: /area/i })).toHaveCount(0);
  await expect(p.getByRole('option', { name: /line/i })).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(p.getByText(/Results and exports still use/)).toBeVisible();
  await button(p, 'Filter').click();
  await p.getByText('Region', { exact: true }).last().click();
  await p.getByText('Europe', { exact: true }).last().click();
  if (await button(p, 'Apply').isVisible()) await button(p, 'Apply').click();
  await button(p, 'Run report').click();

  await expect(
    p.getByText('1 active condition', { exact: true }),
  ).toBeVisible();

  await button(p, 'Table view').click();
  await expect(p.getByRole('table')).toBeVisible();
  await button(p, 'Save as').click();
  await p.getByRole('dialog').getByRole('textbox').fill('Monthly sales');

  await p
    .getByRole('dialog')
    .getByRole('button', { name: 'Create view' })
    .click();

  await expect(p.getByText('Report saved')).toBeVisible();
  await p.reload();

  await expect(
    p.getByText('Monthly sales', { exact: true }).first(),
  ).toBeVisible();

  await expect(
    p.getByText('1 active condition', { exact: true }),
  ).toBeVisible();

  expect(await csv(p, 'Export report')).toContain('Bucket');
  await p.getByText('Test delivery', { exact: true }).click();
  await button(p, 'Simulate delivery settings error').click();
  await button(p, 'Subscribe').click();
  await expect(p.locator('main').getByRole('alert')).toContainText('retry');
  await button(p, 'Subscribe').click();
  await button(p, 'Unsubscribe').click();
  await expect(button(p, 'Subscribe')).toBeEnabled();
  await button(p, 'Revoke access').click();
  await expect(p.getByText('Access restricted')).toBeVisible();
  await expect(p.locator('main [data-slot=chart]')).toHaveCount(0);
  await expect(button(p, 'Export report')).toHaveCount(0);
});

test('live Stack · record, replay, correct, refuse, override and download', async ({
  page: p,
}) => {
  await story(p, 'usage and plan');

  await expect(p.getByText('8,250', { exact: true }).first()).toBeVisible({
    timeout: 25000,
  });

  await p.getByText('Test usage events', { exact: true }).click();
  await button(p, 'New event +250').click();
  await expect(p.getByText('8,500', { exact: true }).first()).toBeVisible();
  await button(p, 'Replay event').click();
  await expect(p.getByText(/duplicate ·/)).toBeVisible();
  await button(p, 'Correct −50').click();
  await expect(p.getByText('8,450', { exact: true })).toBeVisible();
  await button(p, 'Test refusal').click();
  await expect(p.getByText(/LIMIT_REACHED/)).toBeVisible();
  await button(p, 'Change allowance').click();
  await expect(p.getByText('Tenant override')).toBeVisible();
  const data = await csv(p, 'Export usage');
  expect(data.trim().split('\n')).toHaveLength(15);
  expect(data).toContain('"705"');
});

test('custom layout · resize, reorder, hide, restore and reload', async ({
  page: p,
}) => {
  await story(p, 'custom dashboard');
  const options = (name: string) => button(p, name + ' options');

  const command = (name: string) =>
    p.getByRole('menuitem', { name, exact: true });

  const accounts = p.locator('main ol').filter({ hasText: 'Atelier Studio' });
  await expect(accounts.getByRole('listitem')).toHaveCount(3);

  await expect(accounts.getByRole('listitem').first()).toContainText(
    'Atelier Studio$869',
  );

  await expect(accounts.getByRole('listitem').last()).toContainText(
    'Fjord$509',
  );

  await expect(options('Top accounts')).toHaveCount(0);
  await button(p, 'Edit layout').click();
  await options('Revenue').press('Enter');
  await expect(command('Move earlier')).toBeDisabled();
  await command('Move later').press('Enter');
  await expect(p.locator('main h3').first()).toContainText('Top accounts');
  await options('Top accounts').click();
  await command('Widen').click();
  await expect(p.getByRole('menu')).toHaveCount(0);
  await options('Top accounts').click();
  await expect(command('Narrow')).toBeVisible();

  await expect(options('Top accounts')).toHaveAttribute(
    'aria-expanded',
    'true',
  );

  await p.keyboard.press('Escape');
  await expect(p.getByRole('menu')).toHaveCount(0);
  await options('Revenue mix').click();
  await command('Hide widget').click();
  await options('Monthly recurring revenue').click();
  await command('Move earlier').click();
  await expect(p.locator('main h3').last()).toHaveText('Capacity');
  await button(p, 'Save layout').click();
  await p.reload();
  await button(p, 'Edit layout').click();
  await options('Top accounts').click();
  await expect(command('Narrow')).toBeVisible();

  await expect(options('Top accounts')).toHaveAttribute(
    'aria-expanded',
    'true',
  );

  await p.keyboard.press('Escape');
  await expect(p.getByRole('menu')).toHaveCount(0);
  await button(p, 'Show Revenue mix').click();
  await measured(p);
  await button(p, 'Restore defaults').click();
  await button(p, 'Cancel').click();
  await expect(p.locator('main h3').first()).toContainText('Top accounts');

  await expect(
    p.locator('main h3').filter({ hasText: 'Revenue mix' }),
  ).toHaveCount(0);

  await button(p, 'Edit layout').click();
  await button(p, 'Restore defaults').click();
  await button(p, 'Save layout').click();
  await expect(p.locator('main h3').first()).toContainText('Revenue');
  await p.setViewportSize({ width: 360, height: 800 });
  await button(p, 'Edit layout').click();
  await options('Top accounts').click();
  await expect(command('Hide widget')).toBeInViewport();

  await expect(options('Top accounts')).toHaveAttribute(
    'aria-expanded',
    'true',
  );

  await p.keyboard.press('Escape');
  await expect(p.getByRole('menu')).toHaveCount(0);
  await expect(options('Top accounts')).toBeFocused();

  await expect
    .poll(() => accounts.evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBe(0);
});

test('playground · metric and dimension arrows stay centered with their labels', async ({
  page: p,
}) => {
  await story(p, 'playground');

  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 900 });

    for (const name of ['Metric', 'Group by']) {
      const trigger = button(p, name);
      await expect(trigger).toBeVisible();

      const offset = await trigger.evaluate((el) => {
        const center = (node: Element) => {
          const { top, height } = node.getBoundingClientRect();
          return top + height / 2;
        };

        const label = center(el.querySelector('span')!);
        const arrow = center(el.querySelector('svg path')!);
        return Math.max(Math.abs(arrow - label), Math.abs(arrow - center(el)));
      });

      expect(offset).toBeLessThanOrEqual(0.5);
    }
  }

  await button(p, 'Metric').click();
  await button(p, 'Deal count').click();
  await button(p, 'Group by').click();
  await button(p, 'Representative').click();

  await expect(
    p.getByRole('heading', { name: 'Deal count by representative' }),
  ).toBeVisible();

  await button(p, 'View data').first().click();
  const table = p.getByRole('table', { name: 'Deal count' });
  await expect(table).toContainText('Noor Patel');
  await expect(table).not.toContainText('$');
});

test('other dashboards, tabs, retry, keyboard and narrow dark layout', async ({
  page: p,
}) => {
  for (const name of [
    'booking analytics',
    'subscription business',
    'internal tools',
    'playground',
    'sales overview',
  ]) {
    await story(p, name);
    await measured(p);

    if (name === 'internal tools') {
      await expect(p.locator('main .recharts-line-dot').last()).toBeVisible();
      await expect(p.getByRole('rowheader', { name: 'Average' })).toBeVisible();
      await expect(button(p, 'View data')).toHaveCount(0);
    }

    if (name === 'booking analytics') {
      await button(p, 'Studio B').click();
      await expect(p.getByText('Studio B · confirmed sessions')).toBeVisible();
    }

    if (name === 'playground') {
      await expect(p.getByLabel('Loading')).toBeVisible();
      await button(p, 'Retry').click();
      await expect(p.getByText('Unable to load data')).toHaveCount(0);
      await p.getByRole('tab', { name: 'Scatter' }).click();
      await expect(p.locator('.recharts-scatter-symbol').first()).toBeVisible();
    }

    await p.setViewportSize({ width: 390, height: 844 });

    if (name === 'sales overview') {
      const cards = p
        .locator('section')
        .filter({ has: button(p, 'Closed revenue') })
        .last();

      const first = await button(p, 'Closed revenue').boundingBox();
      const second = await button(p, 'Deals won').boundingBox();
      expect(first?.y).toBe(second?.y);
      await expect(cards.locator('strong')).toContainText('$1,110,000.00');

      const spark = await cards
        .locator('[data-slot=chart]')
        .first()
        .boundingBox();

      expect(spark?.width).toBeGreaterThan(40);
    }

    await p.locator('html').evaluate((el) => el.classList.add('dark'));
    await measured(p);

    await expect
      .poll(() =>
        p
          .locator('main')
          .last()
          .evaluate((el) => el.scrollWidth - el.clientWidth),
      )
      .toBeLessThanOrEqual(2);

    await p.setViewportSize({ width: 1440, height: 900 });
  }

  const result = await new AxeBuilder({ page: p })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();

  expect(result.violations.map((v) => [v.id, v.nodes[0]?.target])).toEqual([]);
});

test('daily year · exact dates, hidden comparison and 365 drill targets', async ({
  page: p,
}) => {
  await story(p, 'sales overview');
  await p.getByRole('button', { name: /Dec 17, 2026/ }).click();
  await button(p, 'Last year').click();
  await button(p, 'Apply').click();
  await measured(p);
  await button(p, 'Previous period').click();
  await button(p, 'View data').first().click();
  const table = p.getByRole('table', { name: 'Closed revenue' });
  await expect(table.getByRole('button')).toHaveCount(365);

  await expect(
    table.getByRole('columnheader', { name: 'Previous period' }),
  ).toHaveCount(0);

  await expect(table.getByRole('rowheader').last()).toContainText('2026-12-31');
});

test('builder · aligned controls and advanced options across widths', async ({
  page: p,
}) => {
  await story(p, 'report builder');
  const form = p.getByRole('group', { name: 'Report settings' });
  await expect(form).toBeVisible();

  const field = (name: string) =>
    form.getByRole('combobox', { name, exact: true });

  const options = button(p, 'Options');
  const limit = form.getByRole('spinbutton', { name: 'Top groups' });
  await expect(limit).toBeHidden();
  await expect(button(p, 'View data')).toHaveCount(0);

  for (const width of [1440, 1100, 390, 360]) {
    await p.setViewportSize({ width, height: width < 500 ? 800 : 900 });

    await expect
      .poll(async () => {
        const boxes = await Promise.all(
          [
            button(p, 'Metric'),
            field('Aggregation'),
            button(p, 'Group by'),
            field('Interval'),
            field('Compare with'),
            field('Chart type'),
          ].map((l) => l.boundingBox()),
        );

        return boxes.every(
          (b, i) =>
            b &&
            b.height === boxes[0]?.height &&
            b.y === boxes[i - (i % 2)]?.y &&
            b.x + b.width <= width,
        );
      })
      .toBe(true);
  }

  await options.press('Enter');
  await expect(field('Sort by value')).toBeFocused();
  await select(p, 'Sort by value', 'Lowest first');
  await limit.fill('0');
  await expect(form.getByRole('alert')).toContainText('Top groups');
  await expect(button(p, 'Run report')).toBeDisabled();
  await limit.fill('2');
  await select(p, 'Number format', 'Compact numbers');
  await options.click();
  await expect(limit).toBeHidden();
  await select(p, 'Compare with', 'Custom dates');

  await expect(form.getByRole('alert')).toContainText(
    'Select comparison dates',
  );

  await button(p, 'Comparison dates').click();
  await button(p, 'Last 7 days').click();
  await button(p, 'Apply').click();
  await button(p, 'Run report').click();
  await expect(p.getByText(/Additional groups omitted/)).toBeVisible();
  await expect(p.locator('main').last()).toContainText(/Jan 9\s*–\s*15, 2027/);

  await expect
    .poll(() =>
      p
        .locator('main')
        .last()
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    )
    .toBeLessThanOrEqual(2);

  await options.click();
  await expect(limit).toHaveValue('2');
  await expect(field('Sort by value')).toContainText('Lowest first');
  await expect(field('Number format')).toContainText('Compact numbers');
});

test('builder · a focused group scopes the chart, table and both exports', async ({
  page: p,
}) => {
  await story(p, 'report builder');

  const result = p
    .locator('main section')
    .filter({ has: button(p, 'Table view') })
    .last();

  await expect(result).toContainText('$1,110,000.00');
  await expect(result.locator('.recharts-bar-rectangles')).toHaveCount(2);

  const axe = await new AxeBuilder({ page: p })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();

  expect(axe.violations.map((v) => [v.id, v.nodes[0]?.target])).toEqual([]);
  const group = p.getByRole('button', { name: /Focus Noor Patel/ });
  await group.press('Enter');
  await expect(group).toHaveAttribute('aria-pressed', 'true');

  await expect(
    p.getByRole('heading', { name: 'Closed revenue · Noor Patel' }),
  ).toBeVisible();

  await expect(result.getByRole('status')).toContainText('$336,000.00');
  await button(p, 'Table view').click();
  await expect(p.getByRole('table')).not.toContainText('Otis Cole');

  for (const action of ['Export report', 'Export deals']) {
    const data = await csv(p, action);
    expect(data).toContain('Noor Patel');
    expect(data).not.toContain('Otis Cole');
  }

  await button(p, 'Show all').click();
  await expect(p.getByRole('table')).toContainText('Otis Cole');
  await button(p, 'Chart view').click();
  await select(p, 'Chart type', 'line');
  await button(p, 'Group by').click();
  await button(p, 'Region').click();
  await button(p, 'Metric').click();
  await p.getByText('Deal count', { exact: false }).first().click();
  await expect(button(p, 'Group by')).toContainText('Region');

  await expect(p.getByRole('combobox', { name: 'Chart type' })).toContainText(
    'line',
  );

  await button(p, 'Run report').click();
  await expect(p.getByRole('button', { name: /Focus Europe/ })).toBeVisible();
  await expect(p.getByText(/Results and exports still use/)).toHaveCount(0);
});

test('report builder enforces group-dependent intervals and explicit week starts', async ({
  page,
}) => {
  await story(page, 'report builder');
  await button(page, 'Group by').click();
  await button(page, 'Region').click();
  await button(page, 'Metric').click();
  await page.getByRole('button', { name: /Deal count/ }).click();
  await select(page, 'Interval', 'day');
  await button(page, 'Group by').click();
  await button(page, 'Sales representative').click();

  const interval = page.getByRole('combobox', {
    name: 'Interval',
    exact: true,
  });

  await expect(interval).toHaveText(/month/i);
  await interval.click();
  await expect(page.getByRole('option', { name: /month/i })).toBeFocused();
  await expect(page.getByRole('option', { name: /day|week/i })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(interval).toHaveAttribute('aria-expanded', 'false');
  await button(page, 'Group by').click();
  await button(page, 'Region').click();
  await select(page, 'Interval', 'week');
  await page.getByRole('checkbox', { name: 'Sunday-first weeks' }).check();
  await button(page, 'Run report').click();
  await expect(page.getByText('Report updated', { exact: true })).toBeVisible();
});
