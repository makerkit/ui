import assert from 'node:assert/strict';

import { chromium, expect } from '@playwright/test';

import { components } from '../../tools/component.mjs';
import { json } from '../../tools/shared.mjs';

const count = components.reduce(
  (sum, { source }) =>
    sum + Object.keys(json(source + '/package.json').exports).length,
  0,
);

const browser = await chromium.launch();

try {
  for (const width of [1200, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      hasTouch: width === 390,
    });

    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.setDefaultTimeout(4000);
    await page.goto(process.argv[2] ?? 'http://127.0.0.1:41790');

    if (process.argv.includes('--all')) {
      await expect(page.locator('html')).toHaveAttribute(
        'data-entrypoints',
        String(count),
        { timeout: 20000 },
      );
    }

    const input = page.getByLabel('Invoice amount', { exact: true });
    await input.click();
    await input.selectText();
    await input.pressSequentially('123.45');
    await input.blur();
    await expect(input).toHaveValue('$123.45');
    await input.focus();
    await expect(input).toHaveValue('123.45');
    await expect(page.locator('input[name=amount]')).toHaveValue('12345');
    await input.blur();
    const handle = page.locator('[data-handle="1042"]');

    if (width === 390) await handle.tap();
    else await handle.press('Enter');

    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Move', exact: true })
      .click();

    await expect(page.getByText('Invoice #1042 · Sent')).toBeVisible();

    if (width > 600) {
      await page
        .getByRole('button', { name: 'Sort Customer', exact: true })
        .click();

      await expect(page.locator('tbody tr').first()).toContainText(
        'Atlas Press',
      );
    }

    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );

    assert.deepEqual(errors, []);
    console.log('Passed at', width);
    await page.close();
  }
} finally {
  await browser.close();
}
