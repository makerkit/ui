import { expect, test, type Page } from '@playwright/test';

const marketing = process.env.MARKETING_URL;

async function collect(page: Page) {
  const events: { name: string; data: Record<string, string> }[] = [];

  await page.exposeFunction(
    'recordDemoEvent',
    (name: string, data: Record<string, string>) => {
      events.push({ name, data });
    },
  );

  // Intercept the tracker client without sending any browser test data to Umami.
  await page.route('**/script.js*', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: 'window.umami = {track(name,data){ if(typeof name === "string") window.recordDemoEvent(name,data); }}',
    }),
  );

  return events;
}

test('direct UI visits count each interaction and completion only once until reset', async ({
  page,
}) => {
  const events = await collect(page);
  await page.goto('/screens/client-portal');
  const review = page.getByRole('button', { name: 'Review artwork' });
  await review.click();
  await page.getByRole('button', { name: 'Approve artwork' }).click();
  await page.getByRole('button', { name: 'Confirm decision' }).click();
  await page.getByRole('button', { name: 'Continue to handoff' }).click();
  await page.getByRole('button', { name: 'Reset screen' }).click();
  await review.click();

  await expect
    .poll(() => events.map((e) => e.name))
    .toEqual([
      'demo-viewed',
      'demo-interacted',
      'demo-completed',
      'demo-reset',
      'demo-viewed',
      'demo-interacted',
    ]);

  for (const { data } of events) {
    expect(data).toEqual({ app: 'client-portal', source: 'explorer' });
  }
});

test('Umami captures the gallery, task, price and checkout intent without sample input', async ({
  page,
}) => {
  test.skip(!marketing, 'Set MARKETING_URL for the cross-site tracking test');
  const events = await collect(page);
  const named = (name: string) => events.filter((e) => e.name === name);
  await page.goto(marketing + '/demos');
  const search = page.getByRole('searchbox', { name: /Find an app/ });
  await search.fill('private-example-filter');
  await search.fill('client portal');
  await page.locator('article a[href="/demos/client-portal"]').click();

  const frame = page.frameLocator(
    'iframe[src*="/embed/screens/client-portal"]',
  );

  await frame.getByRole('button', { name: 'Review artwork' }).click();
  await expect(frame.locator('script[data-website-id]')).toHaveCount(0);
  await frame.getByRole('button', { name: 'Approve artwork' }).click();
  await frame.getByRole('button', { name: 'Confirm decision' }).click();
  await page.getByRole('button', { name: 'Build this portal' }).click();

  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Get the starter kit' })
    .click();

  await expect(
    page.locator('[data-pricing-demo="client-portal"]'),
  ).toBeInViewport();

  // The production buy button delegates navigation to window.open. Keep it local.
  await page.evaluate(() => {
    const open = window.open.bind(window);
    window.open = () => open('about:blank', '_blank');
  });

  const popup = page.waitForEvent('popup');

  await page
    .locator('#pricing a[href^="https://buy.stripe.com/"]:visible')
    .first()
    .click();

  const tab = await popup;

  expect(
    await tab.evaluate(() => sessionStorage.getItem('mk-demo-checkout-v1')),
  ).toContain('client-portal');

  await tab.close();

  expect(
    await page.evaluate(() => sessionStorage.getItem('mk-demo-checkout-v1')),
  ).toBeNull();

  await expect.poll(() => named('checkout-started').length).toBe(1);

  for (const name of [
    'demo-gallery-viewed',
    'demo-searched',
    'demo-opened',
    'demo-viewed',
    'demo-interacted',
    'demo-completed',
    'demo-components-opened',
    'demo-kit-click',
    'demo-pricing-viewed',
    'checkout-started',
  ]) {
    expect(named(name), name).toHaveLength(1);

    if (!['demo-gallery-viewed', 'demo-searched'].includes(name)) {
      expect(named(name)[0]!.data.app, name).toBe('client-portal');
    }
  }

  expect(JSON.stringify(events)).not.toMatch(
    /private-example-filter|Sola Coffee|packaging|session_id|license_key/i,
  );
});
