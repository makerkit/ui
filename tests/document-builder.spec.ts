import { test, expect } from '@playwright/test';
test('compose a proposal and preview merged values without losing the draft', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 810 });
  await page.goto('/#/document-builder/client%20proposal');

  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click();

  await click('Paragraph');

  await page
    .getByLabel('Paragraph 4', { exact: true })
    .fill('Prepared for {{client}}');

  await click('Move Paragraph 4 up');
  await click('Preview');
  const article = page.getByRole('article', { name: 'Document preview' });
  await expect(article).toContainText('Prepared for Atlas Studio');
  await click('Back to editor');

  await expect(page.getByLabel('Paragraph 3', { exact: true })).toHaveValue(
    'Prepared for {{client}}',
  );

  await click('Duplicate Paragraph 3');
  await click('Remove Paragraph 4');
  await expect(page.getByLabel('Quote 4', { exact: true })).toBeVisible();
});

test('commercial blocks keep the approved clause in place and share a branded preview', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 810 });
  await page.goto('/#/document-builder/commercial%20proposal');

  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });

  await expect(page.getByLabel('Quote 3', { exact: true })).toBeDisabled();

  for (const name of [
    'Remove Quote 3',
    'Duplicate Quote 3',
    'Move Pricing 2 down',
    'Move Signature 4 up',
    'Signature',
    'Duplicate Signature 4',
  ])
    await expect(button(name)).toBeDisabled();

  await page.getByLabel('Days', { exact: true }).fill('7');
  await page.getByLabel('Signer', { exact: true }).fill('Maria Silva');
  await button('Preview').press('Enter');
  const article = page.getByRole('article', { name: 'Document preview' });

  for (const text of [
    'FIELDWORK / STUDIO',
    'Northstar',
    'May 10, 2027',
    '$5,950.00',
    'Maria Silva',
    'Payment is due',
  ])
    await expect(article).toContainText(text);

  await button('Letterhead').click();
  await expect(article).not.toContainText('FIELDWORK / STUDIO');
  await button('Back to editor').click();
  await expect(page.getByLabel('Days', { exact: true })).toHaveValue('7');
  await button('Remove Signature 4').click();
  await button('Signature').click();
  await expect(page.getByLabel('Signer', { exact: true })).toHaveValue('');
  await expect(button('Signature')).toBeDisabled();
  await button('Add estimate').click();
  await expect(page.getByLabel('Days', { exact: true })).toHaveCount(2);
  await button('Preview').click();
  await expect(button('Add estimate')).toHaveCount(0);
  await expect(article.getByRole('table')).toHaveCount(2);
});

test('recover an unavailable definition without losing the original payload or other edits', async ({
  page,
}) => {
  await page.goto('/#/document-builder/spanish%20notice');

  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });

  await expect(page.getByText('Bloque no disponible: reference')).toBeVisible();
  await expect(button('Eliminar reference 1')).toBeDisabled();
  await expect(button('Subir Párrafo 2')).toBeDisabled();
  await button('Añadir despedida').click();
  await button('Activar referencia').click();
  await expect(page.getByLabel('Código')).toHaveValue('AC-1024');
  await page.getByLabel('Código').fill('Z-19');
  await button('Desactivar referencia').click();
  await button('Activar referencia').click();
  await button('Vista previa').click();
  const article = page.getByRole('article', { name: 'Vista del documento' });
  await expect(article).toContainText('Z-19');
  await expect(article).toContainText('Atentamente');
  await expect(article).toContainText('María');
});
