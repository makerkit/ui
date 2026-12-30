import { test, expect } from '@playwright/test';
test('project assignment and participant changes survive a keyboard move', async ({
  page: p,
}) => {
  await p.goto('/entity-picker');
  const button = (name: string) => p.getByRole('button', { name, exact: true });
  await expect(button('Account owner')).toContainText('Sarah Mitchell');
  await button('Projects').click();
  const card = p.locator('[data-card="0"]');
  await card.getByRole('button', { name: /^Assign / }).click();
  await p.getByRole('option').filter({ hasText: 'Otis Cole' }).click();

  await expect(card.getByRole('button', { name: /^Assign / })).toContainText(
    'Otis Cole',
  );

  const participants = card.getByRole('button', { name: /^Participants for / });
  await expect(participants).toHaveCSS('border-top-width', '0px');

  await expect(participants.getByTitle('Sara Bell')).toHaveCSS(
    'box-shadow',
    'none',
  );

  const first = await participants.getByTitle('Ada Lin').boundingBox();
  const second = await participants.getByTitle('Sara Bell').boundingBox();
  expect(second!.x).toBeGreaterThan(first!.x);
  expect(second!.x).toBeLessThan(first!.x + first!.width);
  await participants.click();
  await p.getByRole('option').filter({ hasText: 'Noor Patel' }).click();
  await button('Apply').click();
  await p.locator('[data-handle="0"]').press('Enter');
  await p.getByRole('combobox', { name: 'Column' }).click();
  await p.getByRole('option', { name: 'Planned', exact: true }).click();
  await button('Move').click();

  await expect(
    p.locator('[data-column="Planned"] [data-card="0"]'),
  ).toContainText('Otis Cole');

  await expect(
    card.getByRole('button', { name: /^Participants for / }),
  ).toContainText('+1');
});
