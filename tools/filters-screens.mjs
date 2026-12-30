import { chromium } from '@playwright/test';
const browser = await chromium.launch();

try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });

  p.setDefaultTimeout(8000);

  const button = (name, root = p) =>
    root.getByRole('button', { name, exact: true });

  const click = (name, root) => button(name, root).click();
  const dialog = p.getByRole('dialog');

  async function shot(name) {
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(350);

    await p.screenshot({
      animations: 'disabled',
      path: 'docs/filters/' + name + '.png',
    });

    console.log(name);
  }

  async function start() {
    await p.goto(
      new URL('/filters', process.env.BOARD_URL ?? 'http://localhost:3100')
        .href,
    );

    await p.locator('main[data-filters-ready=true]').waitFor();
    await p.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
  }

  await start();
  await shot('deals');
  await click('Search and filter');
  await click('Add filter');
  await shot('fields');
  await click('Stage', dialog);
  await p.getByRole('combobox', { name: 'Operator' }).click();
  await shot('operators');
  await p.getByRole('option', { name: 'is any of' }).click();
  await click('Lead');
  await click('Won');
  await shot('multiple');
  await p.keyboard.press('Escape');
  await click('Add filter');
  await click('Expected close', dialog);
  await click('This month');
  await shot('relative');
  await p.keyboard.press('Escape');
  await click('Add filter');
  await click('Over $40k');
  await shot('modified');

  for (const width of [1280, 980]) {
    await p.setViewportSize({ width, height: 850 });
    await p.waitForTimeout(300);

    await p.screenshot({
      animations: 'disabled',
      path: 'docs/filters/toolbar-' + width + '.png',
      clip: { x: 0, y: 60, width, height: 300 },
    });
  }

  await p.setViewportSize({ width: 1440, height: 900 });
  await click('Save as');
  await dialog.getByLabel('Name', { exact: true }).fill('Strategic accounts');
  await shot('save');
  await click('Create view', dialog);
  await dialog.waitFor({ state: 'hidden' });
  await click('Manage views');
  await p.mouse.move(0, 0);
  await p.waitForTimeout(350);

  await dialog.screenshot({
    path: 'docs/filters/views.png',
    animations: 'disabled',
  });

  await p.keyboard.press('Escape');
  await click('Board');
  await shot('board');
  await click('Table');
  await click('Toggle dark mode');
  await shot('dark');
  await click('Toggle dark mode');
  await p.setViewportSize({ width: 390, height: 844 });
  await shot('phone');
  await p.setViewportSize({ width: 1440, height: 900 });
  await click('Add filter');
  await click('Advanced filter', dialog);
  await click('+ Group');
  const group = p.getByRole('region', { name: 'Group 2' });

  for (const field of ['Stage', 'Company']) {
    await click('+ Condition', group);
    await click(field, dialog);

    if (field === 'Stage') await click('Lead', dialog);
    else await dialog.getByLabel('Value', { exact: true }).fill('Northstar');

    await click('Done', dialog);
  }

  await shot('advanced');
  await click('Apply');
  await shot('chips');
  await click('Customers');
  await p.getByText('100,000 accounts').waitFor();
  await shot('customers');
  await click('Projects');
  await shot('projects');
  await click('Minimal');
  await shot('minimal');
  await click('Scenarios');
  await shot('lab');
} finally {
  await browser.close();
}
