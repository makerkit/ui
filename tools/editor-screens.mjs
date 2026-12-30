import { mkdirSync } from 'node:fs';

import { chromium } from '@playwright/test';
const browser = await chromium.launch();
const folder = 'docs/editor/' + (process.env.KIT ?? 'next-supabase');
mkdirSync(folder, { recursive: true });

try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 850 },
    reducedMotion: 'reduce',
  });

  page.on('pageerror', (err) => console.error(err.message));

  await page.goto(
    (process.env.BOARD_URL ?? 'http://localhost:3100') +
      '/#/editor/deal%20activity',
    {
      waitUntil: 'domcontentloaded',
      timeout: 120_000,
    },
  );

  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });

  const capture = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(350);

    await page.screenshot({
      path: folder + '/' + name + '.png',
      fullPage: true,
    });
  };

  const nav = page.getByRole('navigation', { name: 'Component explorer' });
  const click = (name) => nav.getByRole('link', { name, exact: true }).click();

  await nav
    .getByRole('link', { name: 'Deal activity' })
    .scrollIntoViewIfNeeded();

  await page.getByRole('textbox', { name: 'Comment', exact: true }).click();
  await page.keyboard.type('Could you check the new quote, @sa');
  await page.getByRole('option').first().waitFor();
  await capture('deal');
  await click('Issue');
  await page.getByRole('textbox', { name: 'Issue', exact: true }).waitFor();
  await capture('project');
  await click('Support');
  await page.getByRole('button', { name: 'Quick reply' }).click();
  await capture('support');
  await click('Knowledge base');
  await page.getByRole('textbox', { name: 'Article', exact: true }).waitFor();
  await capture('document');
  await click('Playground');
  await page.getByRole('textbox', { name: 'Draft', exact: true }).waitFor();
  await capture('playground');
  await click('AI prompt');
  await page.setViewportSize({ width: 390, height: 800 });
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.getByRole('textbox', { name: 'Prompt', exact: true }).click();
  await page.keyboard.type('Summarize our last renewal call');

  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'Call notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Preview'),
    });

  await page.getByText('1 KB').waitFor();
  await capture('prompt');
} finally {
  await browser.close();
}
