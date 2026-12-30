import { expect, test, type Page } from '@playwright/test';

const mode = async (page: Page, name: string) => {
  const button = page
    .getByRole('navigation', { name: 'Studio mode' })
    .getByRole('button', { name, exact: true });

  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
};

const caret = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement;

    return el instanceof HTMLTextAreaElement
      ? { text: el.value, at: el.selectionStart }
      : undefined;
  });

test('a nested question keeps its caret through every mode', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/form-studio?example=reader&view=writing');

  const label = page
    .locator('[data-writing]')
    .getByRole('textbox', { name: 'Question', exact: true })
    .filter({ hasText: 'How do you read?' });

  await label.click();
  await label.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(7, 7));
  const place = await label.boundingBox();

  await mode(page, 'Design');

  await expect(
    page.getByRole('toolbar', { name: 'Selected: How do you read?' }),
  ).toBeVisible();

  await mode(page, 'Journey');

  await expect(
    page.getByLabel('Conversation screens').locator('[aria-current=true]'),
  ).toContainText('How do you read?');

  await mode(page, 'Logic');
  await mode(page, 'Preview');
  await mode(page, 'Writing');

  await expect
    .poll(() => caret(page))
    .toEqual({ text: 'How do you read?', at: 7 });

  expect(await label.boundingBox()).toEqual(place);
  await page.keyboard.type('often ');
  await expect.poll(() => caret(page)).toMatchObject({ at: 13 });
  expect(errors).toEqual([]);
});

test('the header keeps its controls apart at every width', async ({ page }) => {
  await page.goto('/form-studio?example=trip&view=journey');
  const header = page.locator('header').filter({ hasText: 'Publish' });
  await expect(header).toBeVisible();

  for (const width of [390, 768, 1024, 1152, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });

    await expect
      .poll(() =>
        header.evaluate((el) => {
          const found = [...el.querySelectorAll<HTMLElement>('button, a')]
            .filter((x) => x.offsetWidth)
            .map((x) => ({
              name: x.getAttribute('aria-label') ?? x.textContent,
              box: x.getBoundingClientRect(),
            }));

          return found.flatMap((a, i) =>
            found
              .slice(i + 1)
              .filter(
                (b) =>
                  a.box.left < b.box.right - 1 &&
                  b.box.left < a.box.right - 1 &&
                  a.box.top < b.box.bottom - 1 &&
                  b.box.top < a.box.bottom - 1,
              )
              .map((b) => a.name + ' × ' + b.name),
          );
        }),
      )
      .toEqual([]);
  }
});

test('a form is renamed in the header and keeps its name', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=class&view=writing');
  await p.getByRole('button', { name: 'Rename Watercolor class' }).click();
  const name = p.getByLabel('Form name');
  await expect(name).toBeFocused();
  await p.keyboard.type('Draft');
  await p.keyboard.press('Escape');

  await p.getByRole('button', { name: 'Rename Watercolor class' }).click();
  await p.keyboard.type('Autumn studio class');
  await p.keyboard.press('Enter');
  const renamed = p.getByRole('button', { name: 'Rename Autumn studio class' });
  await expect(renamed).toBeVisible();
  await p.reload();
  await expect(renamed).toBeVisible();
  await p.getByRole('button', { name: 'Publish', exact: true }).click();

  await expect(
    p.getByRole('dialog').getByRole('heading', { name: 'Autumn studio class' }),
  ).toBeVisible();
});

test('Logic names pages, endings and rules, and keeps labels off the cards', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=trip&view=logic');
  const cards = p.locator('.react-flow__node');
  await expect(cards.filter({ hasText: 'How many days' })).toBeVisible();
  await expect(cards.filter({ hasText: 'Let’s talk' })).toBeVisible();

  const text = (await cards.allInnerTexts()).join('\n');
  expect(text).not.toMatch(/^(trip|details|contact|Outcome|Complete)$/m);

  const covered = await p.evaluate(() => {
    const boxes = (selector: string) =>
      Array.from(document.querySelectorAll(selector), (el) =>
        el.getBoundingClientRect(),
      );

    const cards = boxes('.react-flow__node');

    return boxes('[data-wire] > span').filter((label) =>
      cards.some(
        (card) =>
          label.left < card.right - 1 &&
          label.right > card.left + 1 &&
          label.top < card.bottom - 1 &&
          label.bottom > card.top + 1,
      ),
    ).length;
  });

  expect(covered).toBe(0);
  await p.getByRole('button', { name: 'Simulate', exact: true }).click();
  await expect(p.getByText('Not answered yet').first()).toBeVisible();
  await expect(p.getByText('not_matched')).toHaveCount(0);
});

test('the error list says which question each problem belongs to', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=residency&view=preview');
  const form = p.locator('form');
  const submit = form.getByRole('button', { name: /Submit|Send|Apply/ });

  const list = form
    .getByRole('alert')
    .filter({ hasText: 'Check your answers' });

  await submit.click();

  await expect(
    list.getByRole('button', { name: 'First name · This field is required.' }),
  ).toBeVisible();

  await form.getByLabel('Email').fill('ada');
  await submit.click();

  await list
    .getByRole('button', {
      name: 'Email · Enter an email address, like name@example.com.',
    })
    .click();

  await expect(form.getByLabel('Email')).toBeFocused();
});

test('typing just before leaving the page is not lost without a word', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=dinner&view=writing');

  await p
    .locator('[data-writing]')
    .getByRole('heading', { name: 'Thanks for dinner' })
    .click();

  const asked = p.waitForEvent('dialog');
  await p.keyboard.type('X');
  void p.reload().catch(() => {});
  const dialog = await asked;
  expect(dialog.type()).toBe('beforeunload');
  await dialog.dismiss();
  await expect(p.locator('[data-writing]')).toContainText('X');
});

test('a question moved within its page is asked in its new place', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=grant&view=journey');
  const screens = p.getByRole('navigation', { name: 'Conversation screens' });
  await screens.getByText('Who owns the land?', { exact: true }).hover();

  await p
    .getByRole('button', { name: 'Actions for Who owns the land?' })
    .click();

  await p.getByRole('button', { name: 'Move down' }).click();

  // How you have permission depends on who owns the land.
  await expect(
    p.getByText('“Who owns the land?” has to come before'),
  ).toBeVisible();

  const titles = await screens.locator('[data-screen]').allInnerTexts();
  const at = (text: string) => titles.findIndex((t) => t.includes(text));
  expect(at('Who owns')).toBeLessThan(at('How do you have permission'));
});
