import { chromium } from '@playwright/test';
const browser = await chromium.launch();

try {
  const p = await browser.newPage({
    viewport: { width: 1280, height: 820 },
    reducedMotion: 'reduce',
  });

  p.setDefaultTimeout(9000);

  const button = (name, root = p) =>
    root.getByRole('button', { name, exact: true });

  const click = (name, root) => button(name, root).click();
  const escape = () => p.keyboard.press('Escape');
  const search = p.getByRole('combobox');

  async function shot(name, delay = 280) {
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(delay);

    await p.screenshot({
      path: 'docs/entity-picker/' + name + '.png',
      animations: 'disabled',
    });

    console.log(name);
  }

  await p.goto(
    new URL('/entity-picker', process.env.BOARD_URL ?? 'http://localhost:3100')
      .href,
  );

  await button('Account owner').filter({ hasText: 'Sarah Mitchell' }).waitFor();
  await p.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
  await shot('account');
  await click('Company');
  await shot('company');
  await escape();
  await click('Participants');
  await shot('participants');
  await escape();
  await click('Account owner');
  await p.getByRole('option').first().waitFor();
  await shot('owner');
  await search.fill('slow');
  await shot('loading');
  await search.fill('fail');
  await button('Retry').waitFor();
  await shot('failure');
  await search.fill('unlisted');
  await p.getByText('0 results').waitFor();
  await shot('empty');
  await escape();
  await click('3 more entities');
  await shot('overflow');
  await escape();
  await click('Link Contacts');
  await shot('link');
  await escape();
  await p.getByLabel('Comment', { exact: true }).fill('Can @sa');
  await shot('mentions');
  await click('Deals');
  await click('Open Fjord Labs');
  await shot('inspector');
  await click('Deal owner');
  await p.getByRole('option').first().waitFor();
  await shot('nested');
  await escape();
  await escape();

  await p
    .getByRole('button', { name: /Edit Owner/ })
    .first()
    .click();

  await p.getByRole('combobox', { name: 'Search owner' }).waitFor();
  await p.getByRole('option').first().waitFor();
  await shot('inline');
  await click('Cancel');
  await click('Board');
  await click('Assign Fjord Labs');
  await shot('board');
  await escape();
  await click('Search and filter');
  await click('Add filter');
  await click('Owner', p.getByRole('dialog'));
  await click('Owner', p.getByRole('dialog'));
  await shot('filter');
  await escape();
  await escape();
  await click('Projects');
  await shot('project');
  await click('Scenarios');
  await click('Assignment');
  await button('Reviewer').waitFor();
  await click('Reviewer');
  await shot('reviewer');
  await escape();
  await click('Contract');
  await click('Contract company');
  await search.fill('Mosaic Group');
  await click('Create “Mosaic Group”');
  await shot('create');
  await escape();
  await escape();
  await click('Account');
  await click('Dark');
  await shot('dark');
  await p.setViewportSize({ width: 390, height: 844 });
  await click('Participants');
  await shot('mobile-dark');
  await escape();
  await click('Light');
  await shot('mobile');
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto(new URL('/#/entity-picker/deals', p.url()).href);
  await p.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
  await p.getByRole('button', { name: 'Edit Company Fjord Labs' }).hover();
  await shot('row-hover');
  await p.getByRole('button', { name: 'Edit Company Fjord Labs' }).click();
  await p.getByRole('combobox', { name: 'Search company' }).waitFor();
  await shot('shared-editor');
} finally {
  await browser.close();
}
