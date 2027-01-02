import { expect, test } from '@playwright/test';

const marketing = process.env.MARKETING_URL;

test('app demos share their kit setup with the public source viewer', async ({
  page,
  request,
}) => {
  const response = await request.get('/api/screens');
  expect(response.headers()['access-control-allow-origin']).toBe('*');

  const apps: {
    slug: string;
    components: { id: string }[];
    preview: string;
    prompt: string;
    task: string;
    build: string;
    highlights: string[];
    outcome: string;
  }[] = await response.json();

  const slugs = apps.map((app) => app.slug);
  expect(slugs).toContain('agentic-workspace');
  expect(slugs).toContain('neobank');
  expect(new Set(slugs).size).toBe(apps.length);

  for (const app of apps) {
    const ids = app.components.map(({ id }) => id);

    expect(new Set(app.highlights).size).toBe(3);
    expect(ids).toEqual(expect.arrayContaining(app.highlights));

    for (const detail of [app.task, app.build, app.outcome]) {
      expect(detail, app.slug).toMatch(/\S/);
    }

    for (const theme of ['dark', 'light']) {
      const file = '/screens/' + app.slug + '-' + theme + '.png';
      const thumbnail = await request.get(file);
      expect(thumbnail.headers()['content-type'], file).toContain('image/png');
      await thumbnail.dispose();
    }

    expect(app.prompt).toContain(
      'npx @makerkit/cli plugins add ' + ids.join(' ') + '\n',
    );

    expect(app.preview).toMatch(/^(#[a-z-]+)?$/);

    const embed = await request.get(
      '/embed/screens/' + app.slug + '?theme=dark' + app.preview,
    );

    expect(embed.status(), app.slug).toBe(200);
  }

  await page.goto('/screens/support?setup=kit');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('#command-1')).toBeVisible();

  await expect(
    page.getByRole('button', { name: 'decision-rules.tsx' }),
  ).toBeVisible();

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'AI prompt' }).click();

  await expect(page.getByLabel('Integration prompt')).toHaveValue(
    apps.find((app) => app.slug === 'support')!.prompt,
  );
});

test('the booking time zone stays inside the summary padding', async ({
  page,
}) => {
  await page.goto('/embed/screens/booking?theme=light#new-booking');
  const summary = page.locator('[data-slot="booking-summary"]');
  const zone = summary.getByRole('button', { name: /^Time zone / });

  async function checkFit() {
    await expect(zone).toBeVisible();

    const fits = await zone.evaluate((trigger) => {
      const panel = trigger.closest('aside')!;
      const padding = getComputedStyle(panel);
      const bounds = panel.getBoundingClientRect();
      const control = trigger.getBoundingClientRect();

      return (
        control.left >= bounds.left + parseFloat(padding.paddingLeft) - 1 &&
        control.right <= bounds.right - parseFloat(padding.paddingRight) + 1 &&
        trigger.scrollWidth <= trigger.clientWidth &&
        trigger.scrollHeight <= trigger.clientHeight
      );
    });

    expect(fits).toBe(true);
  }

  await page.setViewportSize({ width: 1214, height: 800 });
  await expect(zone).toHaveAccessibleName(/Europe\/London · UTC\+01:00/);
  await checkFit();
  await zone.click();
  await page.getByLabel('Find time zone').fill('Buenos Aires');

  await page
    .getByRole('button', { name: /Buenos Aires/ })
    .first()
    .click();

  await expect(zone).toHaveAccessibleName(/Buenos Aires · UTC-03:00/);

  for (const width of [1214, 1152, 768, 375, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await checkFit();
  }
});

test.describe('marketing app demos', () => {
  test.skip(!marketing, 'Set MARKETING_URL to exercise both local sites');

  for (const width of [1366, 390]) {
    test(
      'keep the approval when expanding and continue to pricing at ' + width,
      async ({ page }) => {
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 768,
        });

        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.goto(marketing + '/?utm_source=example');
        const section = page.locator('#apps');
        await section.scrollIntoViewIfNeeded();
        await expect(section.locator('iframe[tabindex="0"]')).toBeVisible();

        if (
          !(await section
            .locator('iframe[src*="/screens/client-portal"]')
            .count())
        ) {
          const portal = section.getByRole('button', {
            name: 'Client portal',
            exact: true,
          });

          if (await portal.isVisible()) {
            await portal.click();
          } else {
            await section.getByRole('button', { name: /More apps/ }).click();
            await page.getByRole('menuitem', { name: 'Client portal' }).click();
          }
        }

        const app = section.frameLocator(
          'iframe[src*="/embed/screens/client-portal"]',
        );

        const review = app.getByRole('button', { name: 'Review artwork' });
        await expect(review).toBeVisible();

        await expect(
          section.getByText(/UI demo · Sample data · Resets on reload/),
        ).toBeVisible();

        await review.click();
        await app.getByRole('button', { name: 'Approve artwork' }).click();
        await app.getByRole('button', { name: 'Confirm decision' }).click();

        const build = section.getByRole('button', {
          name: 'Build this portal',
        });

        await expect(build).toBeVisible();
        const expand = section.getByRole('button', { name: 'Expand demo' });
        await expand.click();

        const exit = section.getByRole('button', {
          name: 'Exit expanded view',
        });

        await exit.click();

        await expect(
          app.getByRole('button', { name: 'Continue to handoff' }),
        ).toBeVisible();

        await expand.click();

        await app
          .getByRole('button', { name: 'Continue to handoff' })
          .press('Escape');

        await expect(expand).toBeVisible();
        await expand.click();
        const kit = 'Get the starter kit';

        if (width === 390) {
          await build.click();
          const guide = page.getByRole('dialog');

          await expect(
            guide.locator('[href$="/docs/approvals"]'),
          ).toBeVisible();

          await guide.getByRole('button', { name: kit }).click();
        } else {
          await section.getByRole('button', { name: kit }).click();
        }

        await expect(page).toHaveURL(
          marketing + '/?demo=client-portal&utm_source=example#pricing',
        );

        await expect(page.locator('[data-demo-expanded]')).toHaveCount(0);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        const pricing = page.locator('#pricing');

        await expect(
          pricing.getByText('Build on the Client portal example'),
        ).toBeInViewport();

        await expect(
          pricing.getByRole('link', { name: 'Back to UI demo' }),
        ).toHaveAttribute('href', '/demos/client-portal');

        await expect
          .poll(() =>
            page.evaluate(() =>
              [document.body, document.documentElement].every(
                (el) => getComputedStyle(el).overflowY !== 'hidden',
              ),
            ),
          )
          .toBe(true);

        expect(errors).toEqual([]);
      },
    );
  }

  test('search the gallery, try the app, inspect its components and adapt the prompt', async ({
    page,
  }) => {
    await page.goto(marketing + '/demos');
    const cards = page.locator('article');

    const apps: { slug: string }[] = await (
      await page.request.get('/api/screens')
    ).json();

    await expect(cards).toHaveCount(apps.length);

    const hrefs = await cards
      .locator('a')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));

    expect(new Set(hrefs)).toEqual(
      new Set(apps.map(({ slug }) => '/demos/' + slug)),
    );

    await expect(cards.first()).toContainText('Business banking');
    await expect(cards.nth(1)).toContainText('Sales pipeline');
    await page.getByRole('button', { name: 'Finance', exact: true }).click();
    await expect(cards.locator('a[href="/demos/neobank"]')).toBeVisible();
    await expect(cards.locator('a[href="/demos/pipeline"]')).toHaveCount(0);
    await page.getByRole('button', { name: 'All', exact: true }).click();

    for (const card of await cards.all()) {
      const image = card.locator('img:visible');
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((img: HTMLImageElement) => img.decode());
    }

    await page
      .getByRole('searchbox', { name: /Find an app/ })
      .fill('calendar kanban');

    await expect(cards).toHaveCount(1);
    await cards.getByRole('link', { name: /Summit CRM/ }).click();
    await expect(page).toHaveURL(marketing + '/demos/pipeline');
    const app = page.frameLocator('iframe[src*="/embed/screens/pipeline"]');
    await app.getByRole('button', { name: 'Table', exact: true }).click();
    const theme = page.getByRole('button', { name: /Switch app to .* mode/ });
    const dark = (await theme.getAttribute('aria-label'))?.includes('dark');
    const expected = dark ? /\bdark\b/ : /^(?!.*\bdark\b)/;
    await theme.click();
    await expect(app.locator('html')).toHaveClass(expected);
    await expect(app.locator('[data-row]').first()).toBeVisible();
    await page.getByRole('button', { name: 'Reset app' }).click();
    await expect(app.locator('[data-column=Won]')).toBeVisible();
    await expect(app.locator('html')).toHaveClass(expected);

    await page.getByRole('button', { name: 'How it’s built' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('a[href$="/docs/kanban"]')).toBeVisible();
    await expect(dialog.locator('a[href="/stack"]')).toBeVisible();
    await page.keyboard.press('Escape');

    await expect(
      page.getByRole('button', { name: 'View code' }),
    ).toHaveAttribute('href', /\/screens\/pipeline\?setup=kit$/);

    await page.getByRole('button', { name: 'AI prompt' }).click();
    const draft = dialog.getByRole('textbox');
    await expect(draft).toHaveValue(/npx @makerkit\/cli plugins add .*kanban/);
    await draft.fill('Use my existing deal stages.');
    await dialog.getByRole('button', { name: 'Copy prompt' }).click();
    await expect(dialog.getByText('Copied')).toBeVisible();

    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'Use my existing deal stages.',
    );

    await page.keyboard.press('Escape');

    await expect(
      page.getByRole('button', { name: 'Get the starter kit' }),
    ).toHaveAttribute('href', '/?demo=pipeline#pricing');

    await page.setViewportSize({ width: 375, height: 810 });

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
  });

  for (const [route, width] of [
    ['/ui', 1440],
    ['/', 375],
  ] as const) {
    test('all apps are selectable on ' + route, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(marketing + route);
      const section = page.locator('#apps');
      await section.scrollIntoViewIfNeeded();
      await expect(section.locator('iframe[tabindex="0"]')).toBeVisible();
      const buttons = section.locator('button[aria-pressed]');
      const count = width === 375 ? 1 : await buttons.count();
      if (width === 1440) expect(count).toBeGreaterThan(5);
      const trigger = section.getByRole('button', { name: /More apps/ });
      if (width === 375) await expect(trigger).toHaveText('Business banking');
      await trigger.click();
      const menu = page.getByRole('menu');

      const apps: { slug: string }[] = await (
        await page.request.get('/api/screens')
      ).json();

      await expect(menu.getByRole('menuitem')).toHaveCount(apps.length - count);
      await menu.getByText('Budget requests').click();
      await expect(menu).toBeHidden();
      if (width === 375) await expect(trigger).toHaveText('Budget requests');

      await expect(
        section.locator('iframe[tabindex="0"][src*="/embed/screens/budgets"]'),
      ).toBeVisible();

      await expect(
        section.getByRole('link', { name: 'Open full demo' }),
      ).toHaveAttribute('href', '/demos/budgets');

      expect(
        await section.evaluate((e) => e.scrollWidth <= e.clientWidth),
      ).toBe(true);

      if (route === '/ui') {
        const examples = page.locator('#examples');

        await expect(
          examples.getByRole('heading', {
            name: 'Try the components behind the apps',
          }),
        ).toBeVisible();

        await expect(examples.locator('a[href="#components"]')).toBeVisible();
      }
    });
  }
});
