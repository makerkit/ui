import { expect, test, type Page, type Locator } from '@playwright/test';

async function drag(page: Page, handle: Locator, x: number, y: number) {
  const box = (await handle.boundingBox())!;

  const left = box.x + box.width / 2,
    top = box.y + box.height / 2;

  await page.mouse.move(left, top);
  await page.mouse.down();
  await page.mouse.move(left + x, top + y, { steps: 16 });
  await page.mouse.up();
}

const sales = '/#/custom-dashboard/sales%20workspace';

test('drag and resize track the pointer between grid lines', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(sales);
  await page.getByRole('button', { name: 'Customize', exact: true }).click();
  const tile = page.getByRole('region', { name: 'Revenue', exact: true });

  for (const resize of [false, true]) {
    const handle = resize
      ? tile.locator('..').locator('.react-resizable-handle')
      : tile.getByRole('button', { name: 'Move Revenue' });

    const box = (await handle.boundingBox())!;

    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;

    const key = resize ? 'width' : 'x';
    const start = (await tile.boundingBox())![key];
    await page.mouse.move(x, y);
    await page.mouse.down();

    for (const distance of [12, 24, 36]) {
      await page.mouse.move(x + distance, y);

      await expect
        .poll(async () =>
          Math.abs((await tile.boundingBox())![key] - start - distance),
        )
        .toBeLessThan(2);
    }

    await page.mouse.up();
    await expect.poll(async () => (await tile.boundingBox())![key]).toBe(start);
  }
});

test('drag into another tile, resize with reflow, save and discard', async ({
  page,
}) => {
  await page.goto(sales);

  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });

  await button('Customize').click();
  const revenue = page.getByRole('region', { name: 'Revenue', exact: true });
  const customers = page.getByRole('region', { name: 'New customers' });
  const start = (await revenue.boundingBox())!;
  await drag(page, button('Move Revenue'), start.width + 12, 0);

  await expect
    .poll(async () => (await revenue.boundingBox())!.x)
    .toBeGreaterThan(start.x + 100);

  await expect
    .poll(async () => (await customers.boundingBox())!.y)
    .toBeGreaterThan(start.y + 100);

  await drag(
    page,
    revenue.locator('..').locator('.react-resizable-handle'),
    90,
    96,
  );

  await expect
    .poll(async () => (await revenue.boundingBox())!.width)
    .toBeGreaterThan(start.width + 20);

  await expect
    .poll(async () => (await customers.boundingBox())!.y)
    .toBeGreaterThan(start.y + 250);

  await button('Save changes').click();
  await expect(button('Discard')).toBeDisabled();
  await button('Customize').click();
  const size = (await revenue.boundingBox())!;
  await button('Resize Revenue').press('ArrowDown');

  await expect
    .poll(async () => (await revenue.boundingBox())!.height)
    .toBeGreaterThan(size.height);

  await button('Discard').click();

  await expect
    .poll(async () => (await revenue.boundingBox())!.height)
    .toBe(size.height);
});

test('mobile edits preserve desktop positions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 840 });
  await page.goto(sales);

  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });

  await button('Customize').click();
  await expect(button('Move Revenue')).toHaveCount(0);
  await button('Configure Sales by week').click();
  await button('Line').click();
  await page.getByLabel('Widget title').fill('Weekly trend');
  await button('Apply').click();
  await button('Save changes').click();
  await expect(button('Customize')).toBeVisible();

  await expect(
    page.getByRole('region', { name: 'Weekly trend' }).locator('svg'),
  ).toBeVisible();

  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);

  await page.setViewportSize({ width: 1440, height: 900 });
  await button('Customize').click();
  await button('Configure Conversion').click();
  await expect(page.getByLabel('Column', { exact: true })).toHaveValue('9');
});

test('retry the same request and block stale edits', async ({ page }) => {
  await page.goto('/#/custom-dashboard/support%20shift');

  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });

  await button('Customize').click();
  await button('Add widget').click();
  await button('Shift notes').click();
  await button('Save changes').click();
  await expect(button('Add widget')).toBeDisabled();
  await button('Retry save').click();
  await button('Customize').click();
  await button('Configure Shift notes').click();
  await button('Remove').click();
  await button('Simulate team update').click();
  await expect(button('Save changes')).toBeDisabled();
  await button('Load latest').click();
  await expect(button('Customize')).toBeVisible();
});

test.describe('touch editing', () => {
  test.use({ hasTouch: true });

  test('touch drag reflows the grid on a wide tablet', async ({ page }) => {
    await page.goto(sales);
    await page.getByRole('button', { name: 'Customize', exact: true }).tap();
    const handle = page.getByRole('button', { name: 'Move Revenue' });
    const box = (await handle.boundingBox())!;

    const width = (await page
      .getByRole('region', { name: 'Revenue', exact: true })
      .boundingBox())!.width;

    const session = await page.context().newCDPSession(page);
    const point = (dx: number) => [{ x: box.x + 16 + dx, y: box.y + 16 }];

    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: point(0),
    });

    for (let i = 1; i <= 10; i++)
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: point(((width + 12) * i) / 10),
      });

    await session.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });

    await expect
      .poll(async () => (await handle.boundingBox())!.x)
      .toBeGreaterThan(box.x + 100);
  });
});
