import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const option = (page: Page, name: string) =>
  page.getByRole('option').filter({ hasText: name });

test.beforeEach(async ({ page }) => {
  await page.goto('/#/entity-picker/field%20dispatch');

  await expect(
    page.getByRole('region', { name: 'Field dispatch' }),
  ).toBeVisible({ timeout: 30000 });
});

test('dispatch keeps one emergency query across a grouped table and shift board', async ({
  page,
}) => {
  await button(page, 'Emergencies').press('Enter');
  await expect(page.getByText('Visible visits · 1 of 4')).toBeVisible();
  const north = page.getByRole('button', { name: /North \(1\)/ });
  await north.press('Enter');
  await expect(north).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Echo Clinic', { exact: true })).toBeVisible();
  await expect(button(page, 'Plan South')).toHaveCount(0);
  await button(page, 'Plan North').press('Enter');

  await expect(button(page, 'Emergencies')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  // Kai's morning appointment in the other district is outside this query.
  await expect(page.getByText('Park Lodge')).toHaveCount(0);
  await button(page, 'Schedule Echo Clinic').press('Enter');
  const shift = page.getByRole('combobox', { name: 'Shift' });
  await expect(shift).toContainText('Afternoon');
  await shift.click();
  await expect(option(page, 'Afternoon')).toBeVisible();
  await expect(option(page, 'Morning')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await button(page, 'Schedule').click();

  await expect(page.locator('[data-column="Afternoon"]')).toContainText(
    'Echo Clinic',
  );

  await button(page, 'All districts').click();
  await north.click();
  await expect(page.locator('tbody')).toContainText('Afternoon');

  await expect(button(page, 'Emergencies')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('dispatch swaps an exact pair only after qualification checks and keeps cancellation local', async ({
  page,
}) => {
  await button(page, 'Plan North').click();
  const crew = button(page, 'Crew for Echo Clinic');
  await crew.click();
  await button(page, 'Remove Kai Patel').click();
  await expect(button(page, 'Apply')).toBeDisabled();
  await option(page, 'Sam Reed').click();
  await expect(page.getByText('Include a certified technician.')).toBeVisible();
  await expect(button(page, 'Apply')).toBeDisabled();
  await button(page, 'Cancel').click();
  await expect(crew).toContainText('Kai Patel + Jo Lee');
  await crew.press('Enter');
  await option(page, 'Kai Patel').click();
  await expect(button(page, 'Apply')).toBeDisabled();
  await option(page, 'Nia Bell').click();
  await button(page, 'Apply').click();
  await expect(crew).toContainText('Nia Bell + Jo Lee');

  await expect(
    page.getByText('Available · Morning or Afternoon'),
  ).toBeVisible();

  await button(page, 'Schedule Echo Clinic').press('Enter');

  await expect(page.getByRole('combobox', { name: 'Shift' })).toContainText(
    'Morning',
  );

  await button(page, 'Schedule').click();
  const morning = page.locator('[data-column="Morning"]');
  await expect(morning).toContainText('Echo Clinic');
  await expect(morning).toContainText('Nia Bell + Jo Lee');
});

test('dispatch reevaluates the missing crew filter after assigning a pair on a narrow screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await button(page, 'Needs crew').click();
  await button(page, 'Plan North').click();
  await expect(button(page, 'Schedule Birch Mill')).toHaveCount(0);
  await button(page, 'Crew for Birch Mill').click();
  await option(page, 'Nia Bell').click();
  await expect(button(page, 'Apply')).toBeDisabled();
  await option(page, 'Sam Reed').click();
  await button(page, 'Apply').click();
  await expect(page.getByText('Visible visits · 0 of 4')).toBeVisible();
  await expect(button(page, 'Crew for Birch Mill')).toHaveCount(0);
  await button(page, 'Reset filters').click();

  await expect(button(page, 'Crew for Birch Mill')).toContainText(
    'Nia Bell + Sam Reed',
  );

  await expect(button(page, 'Schedule Birch Mill')).toBeVisible();
  await expect(page.getByText('Visible visits · 2 of 4')).toBeVisible();

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
});
