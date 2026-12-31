import { expect, test, type Page } from '@playwright/test';

const path = '/#/agentic/trip%20planner';
const trip = (page: Page) => page.getByTestId('trip-planner');

const saved = (page: Page) =>
  trip(page).getByRole('region', { name: 'Saved itinerary' });

const review = (page: Page) =>
  trip(page).getByRole('region', { name: 'Review your changes' });

const button = (page: Page, name: string) =>
  trip(page).getByRole('button', { name, exact: true });

const evidence = (page: Page) =>
  page.getByRole('dialog', { name: 'Trip evidence' });

const budget = (page: Page) =>
  trip(page).getByRole('spinbutton', { name: 'Ticket limit for two (€)' });

test('trip planner reviews cited stops, handles a sellout and restores the original day', async ({
  page,
}) => {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await trip(page).waitFor();
  await button(page, 'Check forecast').press('Enter');

  await expect(evidence(page).locator('mark')).toContainText(
    'Heavy showers from 10:00 to 16:00',
  );

  await page.keyboard.press('Escape');
  await button(page, 'Find indoor stops').click();

  await expect(review(page)).toContainText('€36 of €40 · 13 min walking');
  await expect(review(page)).toContainText('River gallery');
  await expect(saved(page)).toContainText('Cathedral viewpoint');
  await button(page, 'Check Tile painting').click();

  await expect(evidence(page).locator('mark')).toHaveText(
    '10:30 entry for two · €28 total.',
  );

  await evidence(page).getByRole('button', { name: 'Close evidence' }).click();

  await button(page, 'Simulate a sellout').click();
  await expect(button(page, 'Save itinerary')).toBeDisabled();

  await expect(review(page).getByRole('alert')).toContainText(
    'Tile painting sold out',
  );

  await button(page, 'Check Tile painting').click();
  await expect(evidence(page)).toContainText('This quote no longer appears');
  await expect(evidence(page).locator('mark')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await button(page, 'Find alternatives').click();

  await expect(review(page)).toContainText('€36 of €40 · 15 min walking');
  await button(page, 'Save itinerary').click();
  await expect(saved(page)).toContainText('Ceramics museum');
  await expect(saved(page)).toContainText('Print workshop');
  await expect(saved(page)).toContainText('Lunch reservation');
  await expect(saved(page)).toContainText('Train to Lisbon');
  await button(page, 'Undo last change').click();
  await button(page, 'Cancel').click();
  await expect(saved(page)).toContainText('Day plan 2');
  await button(page, 'Undo last change').click();
  await button(page, 'Confirm restore').click();
  await expect(saved(page)).toContainText('Day plan 3');
  await expect(saved(page)).toContainText('Cathedral viewpoint');
  await expect(saved(page)).toContainText('Douro river walk');
  await expect(saved(page)).toContainText('Activity tickets €0');
});

test('mobile traveler scopes changes, validates a shared ticket limit and prioritizes walking', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await trip(page).waitFor();
  await button(page, 'Morning').click();
  await budget(page).fill('-1');
  await expect(button(page, 'Find indoor stops')).toBeDisabled();
  await expect(trip(page).getByRole('alert')).toContainText('whole number');
  await budget(page).fill('30');
  await button(page, 'Find indoor stops').click();
  await expect(review(page)).toContainText('Tile painting');
  await expect(review(page)).not.toContainText('Douro river walk');
  await button(page, 'Edit preferences').click();
  await expect(button(page, 'Morning')).toHaveAttribute('aria-pressed', 'true');
  await expect(budget(page)).toHaveValue('30');
  await button(page, 'Find indoor stops').click();
  await button(page, 'Save itinerary').click();
  await expect(saved(page)).toContainText('Tile painting');
  await expect(saved(page)).toContainText('Douro river walk');

  await button(page, 'Plan again').click();
  await button(page, 'Afternoon').click();
  await budget(page).fill('20');
  await expect(button(page, 'Find indoor stops')).toBeDisabled();

  await expect(trip(page).getByRole('alert')).toContainText(
    'No pair fits this budget',
  );

  await button(page, 'Both').click();
  await button(page, 'Shortest walks').click();
  await budget(page).fill('60');
  await button(page, 'Find indoor stops').click();
  await expect(review(page)).toContainText('€18 of €60 · 7 min walking');
  await expect(review(page)).toContainText('Ceramics museum');
  await expect(review(page)).toContainText('River gallery');

  expect(
    await trip(page).evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
});
