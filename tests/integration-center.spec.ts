import { test, expect } from '@playwright/test';
test('repair a connection, sync and review disconnect on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 810 });
  await page.goto('/#/integration-center/workspace%20apps');

  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click();

  await page.getByLabel('Search integrations').fill('hubspot');
  await click('View HubSpot');
  await click('Reconnect');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('status')).toHaveText('Working…');
  await expect(dialog).toBeHidden();
  await click('View HubSpot');
  await click('Sync now');
  await expect(dialog).toBeHidden();
  await click('View HubSpot');
  await expect(dialog).toContainText('Last sync');
  await click('Disconnect');
  await click('Confirm disconnect');
  await expect(dialog).toBeHidden();
  await click('View HubSpot');

  await expect(
    dialog.getByRole('button', { name: 'Connect', exact: true }),
  ).toBeVisible();
});

test('enterprise operators retry a provider action and sync without disconnect privileges', async ({
  page,
}) => {
  await page.goto('/#/integration-center/enterprise%20marketplace');

  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });

  await button('Fail next request').click();
  await button('View HubSpot').press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(button('Disconnect')).toHaveCount(0);
  await button('Test connection').click();
  await expect(dialog.getByRole('status')).toHaveText('Working…');
  await expect(dialog.getByRole('alert')).toContainText('Could not confirm');
  await button('Test connection').click();
  await expect(page.getByText('Retried safely · test')).toBeVisible();
  await button('Fail next request').click();
  await button('View HubSpot').click();
  await dialog.getByLabel('Company source field').fill('account_name');
  await button('Sync now').click();
  await expect(dialog.getByRole('alert')).toContainText('Could not confirm');
  await expect(dialog.getByLabel('Company source field')).toBeDisabled();
  await expect(button('Test connection')).toHaveCount(0);
  await button('Sync now').click();
  await expect(dialog).toBeHidden();
  await button('View HubSpot').click();
  await expect(dialog).toContainText('Synced · account_name');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await button('IT managed').click();
  await expect(button('View HubSpot')).toHaveCount(0);
  await button('Español').click();
  await button('Ver Stripe').click();
  await expect(dialog).toContainText('Permisos');
  await expect(button('Sincronizar')).toHaveCount(0);
  await button('Cerrar').click();
});

test('a revoked connection hides stale details and loses its bound actions', async ({
  page,
}) => {
  await page.goto('/#/integration-center/shared%20mailboxes');

  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });

  const dialog = page.getByRole('dialog');
  await button('View Support mailbox').click();
  await expect(dialog).toContainText('support@example.com');
  await button('Simulate access change').click();
  await expect(dialog).toContainText('This connection changed');
  await expect(dialog).not.toContainText('support@example.com');
  await expect(button('Disconnect')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(button('View Support mailbox')).toBeFocused();
  await button('View Support mailbox').press('Enter');
  await expect(dialog).toContainText('Restricted');
  await expect(button('Sync now')).toHaveCount(0);
});
