import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const goto = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Workspace' })
    .getByRole('link', { name })
    .click();

test('book, move and cancel a visit without losing the patient', async ({
  page,
}) => {
  await page.goto('/screens/clinic');
  await button(page, 'New appointment').click();
  await button(page, 'New patient').click();
  await page.getByLabel('Patient name').fill('Robin Vale');
  await page.getByLabel('Patient email').fill('robin@example.com');
  await page.getByRole('combobox', { name: 'Visit type' }).click();
  await page.getByRole('option', { name: /Consultation/ }).click();
  await expect(button(page, '12:00')).toHaveCount(0);
  await expect(button(page, '14:30')).toHaveCount(0);
  await button(page, '14:00').click();
  await button(page, 'Review appointment').click();
  await expect(page.getByRole('dialog')).toContainText('14:00 – 15:00');
  await button(page, 'Confirm appointment').click();
  await button(page, 'Reschedule').click();
  await expect(button(page, '14:00')).toHaveCount(0);
  await button(page, '15:30').click();
  await button(page, 'Review appointment').click();
  await button(page, 'Confirm reschedule').click();
  await expect(page.getByRole('dialog')).toContainText('15:30 – 16:30');
  await button(page, 'Cancel appointment').click();
  await button(page, 'Confirm cancellation').click();
  await button(page, 'New appointment').click();
  await expect(button(page, '15:30')).toBeVisible();
  await button(page, 'Cancel').click();
  await goto(page, 'Patients');
  await page.getByPlaceholder('Search patients…').fill('Robin');
  await button(page, 'Robin Vale').click();
  await expect(page.getByRole('dialog')).toContainText('Cancelled');
  await expect(page.getByRole('dialog')).toContainText('rescheduled');
});

test('front desk checks in, starts and completes a visit', async ({ page }) => {
  await page.goto('/screens/clinic');
  const calendar = page.locator('[data-slot=calendar]');
  await calendar.getByRole('button', { name: /Eli Mason/ }).click();
  await button(page, 'Check in').click();

  const checked = page
    .locator('[data-slot=metric-card]')
    .filter({ hasText: 'Checked in' });

  await expect(checked).toContainText('3');
  await calendar.getByRole('button', { name: /Eli Mason/ }).click();
  await expect(button(page, 'Start visit')).toBeDisabled();
  await page.keyboard.press('Escape');
  await calendar.getByRole('button', { name: /Ravi Shah/ }).click();
  await button(page, 'Complete visit').click();
  await calendar.getByRole('button', { name: /Eli Mason/ }).click();
  await button(page, 'Start visit').click();
  await calendar.getByRole('button', { name: /Eli Mason/ }).click();
  await button(page, 'Complete visit').click();
  await goto(page, 'Appointments');
  await page.getByPlaceholder('Search appointments…').fill('Eli Mason');
  await expect(page.locator('[data-row]')).toHaveCount(1);
  await expect(page.locator('[data-row]')).toContainText('Completed');
});

test('confirm a waitlist booking on a phone and return to the right clinician', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/screens/clinic#waitlist');
  await button(page, 'Book visit').first().click();
  await expect(page.getByRole('dialog')).toContainText('Sam Carter');
  await page.getByRole('combobox', { name: 'Clinician' }).click();
  await page.getByRole('option', { name: 'Dr Ben Ellis' }).click();
  await button(page, '14:00').click();
  await button(page, 'Review appointment').click();
  await button(page, 'Confirm appointment').click();
  await expect(page.getByRole('dialog')).toContainText('Booked');
  await page.keyboard.press('Escape');

  await expect(
    page.getByRole('combobox', { name: 'Schedule clinician' }),
  ).toContainText('Dr Ben Ellis');

  await expect(page.locator('[data-slot=calendar]')).toContainText(
    'Sam Carter',
  );

  await expect(button(page, 'Waitlist · 2')).toBeVisible();

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});

test('source viewer includes the booking form and calendar helpers', async ({
  page,
}) => {
  await page.goto('/screens/clinic?setup=kit');
  await expect(page.locator('#command-1')).toContainText('calendar');

  for (const file of [
    'clinic/visits.tsx',
    'clinic/schedule.tsx',
    'clinic/records.tsx',
    'record-views.tsx',
  ]) {
    await expect(button(page, file)).toBeVisible();
  }
});

test('an open calendar cell is rechecked for the selected patient and visit duration', async ({
  page,
}) => {
  await page.goto('/embed/screens/clinic');
  await page.getByRole('button', { name: /Dr Ben Ellis.*13:00/ }).click();
  const dialog = page.getByRole('dialog').first();

  await expect(
    dialog.getByRole('combobox', { name: 'Clinician' }),
  ).toContainText('Dr Ben Ellis');

  await expect(button(page, 'Review appointment')).toBeEnabled();
  await button(page, 'Patient').click();
  await page.getByRole('combobox', { name: 'Search Patient' }).fill('Isla');
  await page.getByRole('option', { name: /Isla King/ }).click();
  await expect(button(page, '13:00')).toHaveCount(0);
  await expect(dialog).toContainText('13:00 is unavailable');
  await expect(button(page, 'Review appointment')).toBeDisabled();
  await page.getByLabel('Appointment date').fill('2027-06-19');
  await expect(dialog).toContainText('No available times');
  await page.getByLabel('Appointment date').fill('2027-06-21');
  await expect(button(page, '13:00')).toBeVisible();
  await expect(button(page, '12:30')).toHaveCount(0);
});

test('an abandoned booking keeps the waitlist entry and a duplicate is rejected', async ({
  page,
}) => {
  await page.goto('/screens/clinic#waitlist');
  await button(page, 'Add to waitlist').click();
  await button(page, 'Patient').click();

  await page
    .getByRole('combobox', { name: 'Search Patient' })
    .fill('Sam Carter');

  await page.getByRole('option', { name: /Sam Carter/ }).click();
  await button(page, 'Join waitlist').click();

  await expect(page.getByRole('alert')).toContainText(
    'already on the waitlist',
  );

  await button(page, 'Cancel').click();
  await button(page, 'Book visit').first().click();
  await button(page, '14:00').click();
  await button(page, 'Review appointment').click();
  await button(page, 'Back').click();
  await button(page, 'Cancel').click();
  await expect(page.locator('[data-row]')).toHaveCount(3);
  await expect(page.locator('[data-row]').first()).toContainText('Sam Carter');
});
