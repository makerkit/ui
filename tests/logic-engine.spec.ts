import { test, expect } from '@playwright/test';

test('route overlapping leads, edit the fallback and recover an unfinished rule on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/logic-engine/lead%20routing');
  const engine = page.getByRole('region', { name: 'Logic engine' });
  const status = engine.getByRole('status', { name: 'Test result' });

  const button = (name: string) =>
    engine.getByRole('button', { name, exact: true });

  await expect(status).toContainText('Sales team');
  await expect(engine.getByText('Also matches')).toBeVisible();
  await button('Move Enterprise up').press('Enter');
  await expect(status).toContainText('Enterprise team');
  await button('Pause Enterprise').click();
  await expect(status).toContainText('Sales team');
  await engine.getByLabel('Budget (USD)', { exact: true }).fill('500');
  await expect(status).toContainText('Self-service');
  await engine.getByRole('combobox', { name: 'Fallback outcome' }).click();
  await page.getByRole('option', { name: 'Enterprise team' }).click();
  await expect(status).toContainText('Enterprise team');
  await button('Add rule').click();
  await expect(engine.getByRole('alert')).toContainText('Add a condition');
  await button('Add condition').last().click();
  const dialog = page.getByRole('dialog').last();
  await dialog.getByRole('button', { name: 'Seats', exact: true }).click();
  await dialog.getByLabel('Value', { exact: true }).fill('110');
  await dialog.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(engine.getByRole('alert')).toHaveCount(0);
  await engine.getByRole('combobox', { name: 'Outcome for Rule 3' }).click();
  await page.getByRole('option', { name: 'Sales team' }).click();
  await expect(status).toContainText('Sales team');
  await button('Remove Rule 3').click();
  await expect(status).toContainText('Enterprise team');

  expect(
    await engine.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
});

for (const device of ['mouse', 'touch', 'keyboard']) {
  test(
    'reorder rules by ' + device + ' without changing their conditions',
    async ({ page }) => {
      if (device === 'touch')
        await page.setViewportSize({ width: 390, height: 844 });

      await page.goto('/#/logic-engine/lead%20routing');
      const engine = page.getByRole('region', { name: 'Logic engine' });
      const status = engine.getByRole('status', { name: 'Test result' });

      const grip = (name: string) =>
        engine.getByRole('button', { name: 'Drag ' + name, exact: true });

      const source = grip('Enterprise');
      const target = grip('High budget');
      await expect(status).toContainText('Sales team');

      if (device === 'keyboard') {
        await source.focus();
        await page.keyboard.press('Enter');
        await page.keyboard.press('ArrowUp');
        await page.keyboard.press('Escape');
        await expect(source).toHaveAttribute('aria-pressed', 'false');
        await expect(status).toContainText('Sales team');
        await page.keyboard.press('Space');
        await expect(source).toHaveAttribute('aria-pressed', 'true');
        await page.keyboard.press('ArrowUp');

        await expect(
          engine.getByText('Position 1 of 2.', { exact: true }),
        ).toHaveCount(1);

        await expect(status).toContainText('Sales team');
        await page.keyboard.press('Space');

        await expect(
          engine.getByText('Dropped Enterprise at position 1.', {
            exact: true,
          }),
        ).toHaveCount(1);

        await expect(source).toBeFocused();
      } else {
        await target.scrollIntoViewIfNeeded();
        const a = (await source.boundingBox())!;
        const b = (await target.boundingBox())!;
        const x = a.x + a.width / 2;
        const y = a.y + a.height / 2;
        const end = b.y + b.height / 2;

        if (device === 'mouse') {
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(x, end, { steps: 12 });
          await expect(status).toContainText('Sales team');
          await page.keyboard.press('Escape');
          await page.mouse.up();

          await expect(engine.getByLabel('Rule 1 name')).toHaveValue(
            'High budget',
          );

          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(x, end, { steps: 12 });
          await page.mouse.up();
        } else {
          const session = await page.context().newCDPSession(page);

          await session.send('Emulation.setTouchEmulationEnabled', {
            enabled: true,
            maxTouchPoints: 1,
          });

          await session.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [{ x, y }],
          });

          for (let i = 1; i <= 12; i++) {
            await session.send('Input.dispatchTouchEvent', {
              type: 'touchMove',
              touchPoints: [{ x, y: y + ((end - y) * i) / 12 }],
            });
          }

          await session.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
          });
        }
      }

      await expect(status).toContainText('Enterprise team');
      await expect(engine.getByLabel('Rule 1 name')).toHaveValue('Enterprise');
      await engine.getByLabel('Seats', { exact: true }).fill('1');
      await expect(status).toContainText('Sales team');
    },
  );
}
