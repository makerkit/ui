import { expect, test } from '@playwright/test';

test('repeated activation keeps the creative brief in the requested mode', async ({
  page,
}) => {
  await page.goto('/screens/studio#creative-brief');
  const builder = page.getByRole('region', { name: 'Document builder' });
  const heading = builder.getByLabel('Heading 1', { exact: true });
  const preview = builder.getByRole('article', { name: 'Document preview' });
  await heading.fill('Direction for {{client}}');

  for (const name of ['Preview', 'Back to editor']) {
    await builder.getByRole('button', { name, exact: true }).focus();
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');

    if (name === 'Preview') {
      await expect(preview).toContainText('Direction for Coast Athletics');
      await expect(heading).toBeHidden();
    } else {
      await expect(heading).toHaveValue('Direction for {{client}}');
      await expect(preview).toBeHidden();
    }
  }

  await builder.getByRole('button', { name: 'Preview' }).dblclick();
  await expect(preview).toContainText('Direction for Coast Athletics');
  await builder.getByRole('button', { name: 'Back to editor' }).dblclick();
  await expect(heading).toHaveValue('Direction for {{client}}');
});
