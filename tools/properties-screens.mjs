import { mkdirSync } from 'node:fs';

import { chromium } from '@playwright/test';
const browser = await chromium.launch();

try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    reducedMotion: 'reduce',
  });

  page.on('pageerror', (error) => console.error(error.message));

  page.on('console', (message) => {
    if (message.type() === 'error') console.error(message.text().slice(0, 450));
  });

  await page.goto((process.env.BOARD_URL ?? 'http://localhost:3100') + '/');
  await page.addStyleTag({ content: 'nextjs-portal {display:none!important}' });
  mkdirSync('docs/properties', { recursive: true });

  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click();

  const navigation = page.getByRole('navigation', {
    name: 'Component explorer',
  });

  async function open(name) {
    const link = navigation.getByRole('link', { name, exact: true });
    await link.click();

    await navigation
      .locator('[aria-current="page"]')
      .filter({ hasText: name })
      .waitFor();
  }

  const capture = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/properties/' + name + '.png' });
  };

  await page
    .getByRole('textbox', { name: 'Search components and stories' })
    .fill('@kit/properties');

  await open('Pipeline inspector');
  await page.getByText('Deal name', { exact: true }).first().waitFor();
  await capture('deals');
  await open('Task sidebar');
  await capture('task');
  await open('Invoice review');

  await page
    .getByRole('textbox', { name: 'Amount', exact: true })
    .fill('5250.50');

  await capture('invoice');
  await click('Review changes');
  await page.getByRole('dialog', { name: 'Review invoice' }).waitFor();
  await capture('review');
  await click('Back');
  await open('Editing scenarios');
  await click('Edit Name');
  await click('External update');
  await capture('playground');
  await open('Pipeline inspector');
  await page.emulateMedia({ colorScheme: 'dark' });

  await page.evaluate(() => {
    document.documentElement.classList.remove('light');
    document.documentElement.classList.add('dark');
  });

  await page.setViewportSize({ width: 360, height: 820 });
  await capture('mobile');
} finally {
  await browser.close();
}
