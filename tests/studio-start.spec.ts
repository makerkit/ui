import { expect, test, type Page } from '@playwright/test';

const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });

const writing = (p: Page) => p.getByRole('region', { name: 'Writing surface' });
const shots = process.env.STUDIO_SHOTS;

const shot = async (p: Page, name: string) => {
  if (shots) await p.screenshot({ path: `${shots}/${name}.png` });
};

async function blank(p: Page) {
  await p.goto('/form-studio?template=Blank%20form&view=writing');
  await expect(writing(p).getByRole('heading').first()).toBeVisible();
}

test('a new form is ready to type in, and is still there after a reload', async ({
  page: p,
}) => {
  await p.goto('/form-studio');
  await button(p, 'New form').click();
  await p.getByRole('button', { name: /^Blank form/ }).click();
  await expect(p).toHaveURL(/draft=.*view=writing/);
  const title = writing(p).getByRole('heading').first();
  await expect(title).toHaveText('Untitled form');

  // Nothing was edited yet.
  await p.reload();
  await expect(title).toHaveText('Untitled form');
  await expect(button(p, 'Writing')).toHaveAttribute('aria-pressed', 'true');
  await shot(p, 'new-form');

  await p.keyboard.type('Allotment day');
  await expect(title).toHaveText('Allotment day');
  await expect(p.locator('header').first()).toContainText('Allotment day');
});

test('a questionnaire pasted into a new form replaces its title', async ({
  page: p,
}) => {
  await blank(p);

  await expect
    .poll(() => p.evaluate(() => String(getSelection())))
    .toBe('Untitled form');

  await p.evaluate(() => {
    const data = new DataTransfer();

    data.setData(
      'text/plain',
      'Garden day\n\nWhat is your name?\n\nYour email?',
    );

    document.activeElement!.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  });

  // Plain text has no headings, so its first line names the form.
  await expect(writing(p).getByRole('heading').first()).toHaveText(
    'Garden day',
  );

  await expect(p.locator('header').first()).toContainText('Garden day');
  await expect(writing(p)).not.toContainText('Untitled form');
  await shot(p, 'pasted');
});

test('publishing names the words nobody has written yet', async ({
  page: p,
}) => {
  await blank(p);
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('Enter');
  await p.keyboard.type('/single');
  await p.keyboard.press('Enter');
  await button(p, 'Publish').click();
  const dialog = p.getByRole('dialog');

  await expect(dialog).toContainText(
    'A question is still called “Single choice”.',
  );

  await p.keyboard.press('Escape');
  await writing(p).locator('[data-question-label]').first().fill('Which day?');
  await button(p, 'Publish').click();
  await expect(dialog).toContainText('“Untitled form” is still a title.');

  await expect(dialog).toContainText(
    '“Which day?” still has the option “Option one”.',
  );

  await expect(dialog).not.toContainText('still called');
  await shot(p, 'publish');
});

test('Enter after the title of a choice continues in its options', async ({
  page: p,
}) => {
  await blank(p);
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('Enter');
  await p.keyboard.type('/single');
  await p.keyboard.press('Enter');

  for (const text of ['Which day?', 'Friday', 'Saturday', 'Sunday']) {
    await p.keyboard.type(text);
    await p.keyboard.press('Enter');
  }

  const options = writing(p).locator('textarea[data-part^="choice:"]');

  await expect
    .poll(() =>
      options.evaluateAll((all) =>
        all.map((el) => (el as HTMLTextAreaElement).value).filter(Boolean),
      ),
    )
    .toEqual(['Friday', 'Saturday', 'Sunday']);
});

test('leaving the plus menu leaves nothing behind', async ({ page: p }) => {
  await p.goto('/form-studio?example=dinner&view=writing');
  const before = writing(p).getByText('We’re a small kitchen');
  await before.hover();
  await button(p, 'Add below').click();
  await expect(p.getByRole('listbox')).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(p.getByRole('listbox')).toHaveCount(0);
  const slashes = writing(p).locator('p', { hasText: /^\/$/ });
  await expect(slashes).toHaveCount(0);

  // The new line stays, with the caret in it.
  await p.keyboard.type('Hello');
  await expect(writing(p).locator('p', { hasText: /^Hello$/ })).toBeVisible();

  await before.hover();
  await button(p, 'Add below').click();
  await expect(p.getByRole('listbox')).toBeVisible();
  await writing(p).getByText('We’re a small kitchen').click();
  await expect(slashes).toHaveCount(0);

  // A slash the author typed is theirs.
  await p.keyboard.press('ControlOrMeta+ArrowRight');
  await p.keyboard.type(' /');
  await p.keyboard.press('Escape');
  await expect(before).toContainText('/');
});

test('the link box opens at the words it links', async ({ page: p }) => {
  await p.goto('/form-studio?example=dinner&view=writing');
  const text = writing(p).getByText('We’re a small kitchen');
  await text.dblclick({ position: { x: 60, y: 12 } });
  await p.keyboard.press('ControlOrMeta+k');
  const url = p.getByLabel('Link URL');
  await expect(url).toBeFocused();
  await shot(p, 'link');

  const line = (await text.boundingBox())!;

  await expect
    .poll(async () => (await url.boundingBox())!.y - (line.y + line.height))
    .toBeLessThan(40);

  // The box owns the keyboard before the next key arrives.
  await p.keyboard.press('Escape');

  expect(
    await p.evaluate(async () => {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'k',
          metaKey: true,
          bubbles: true,
          cancelable: true,
        }),
      );

      await Promise.resolve();
      return document.activeElement?.getAttribute('aria-label');
    }),
  ).toBe('Link URL');

  // The other field keeps the focus while it is typed in.
  const words = p.getByLabel('Display text');
  await words.press('End');
  await p.keyboard.type('!');
  await expect(words).toBeFocused();
  await words.press('Backspace');
  await url.focus();

  // Nobody types the part in front of an address.
  const link = text.locator('a');
  await p.keyboard.type('example.com/studio');
  await p.keyboard.press('Enter');
  await expect(link).toHaveAttribute('href', 'https://example.com/studio');
  await link.click();
  await p.keyboard.press('ControlOrMeta+k');
  await url.fill('not an address');
  await p.keyboard.press('Enter');
  await expect(p.getByText('Invalid link')).toBeVisible();
  await url.fill('hello@example.com');
  await p.keyboard.press('Enter');
  await expect(link).toHaveAttribute('href', 'mailto:hello@example.com');
});

test('a callout and an image with text wait for the author’s words', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=dinner&view=writing');
  await writing(p).getByText('We’re a small kitchen').click();
  await p.keyboard.press('ControlOrMeta+ArrowRight');
  await p.keyboard.press('Enter');
  await p.keyboard.type('/callout');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Allergies');
  await shot(p, 'callout-writing');

  await expect(
    writing(p).getByRole('heading', { name: 'Allergies', exact: true }),
  ).toBeVisible();

  await button(p, 'Design').click();
  await button(p, 'Insert').click();
  await button(p, 'Image & text').click();
  await expect(p.getByText('In the studio')).toHaveCount(0);
  await shot(p, 'feature-design');
});

test('Design takes a picture from a file or the library', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=dinner&view=design');
  await button(p, 'Insert').click();
  await button(p, 'Image').click();

  await p.getByLabel('Image file').setInputFiles({
    name: 'plot.png',
    mimeType: 'image/png',
    buffer: Buffer.from('png'),
  });

  await expect(p.getByLabel('Image address')).toHaveValue(
    '/images/posts/brainstorming.webp',
  );

  await button(p, 'Library').click();

  await expect(p.getByLabel('Image address')).toHaveValue(
    '/images/posts/indie-hacker.webp',
  );

  await shot(p, 'picture');

  await p.getByLabel('Image file').setInputFiles({
    name: 'plot.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('txt'),
  });

  await expect(p.getByText('Choose an image.')).toBeVisible();
});

test('select all in Journey selects screens and never the whole app', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=interview&view=journey');
  const rows = p.locator('[data-screen] > button');
  await rows.nth(1).click();
  await p.keyboard.press('ControlOrMeta+a');
  expect(await p.evaluate(() => String(getSelection()))).toBe('');
  await shot(p, 'journey-all');
});

test('the endings dialog says which ending people see', async ({ page: p }) => {
  await p.goto('/form-studio?example=dinner&view=writing');
  await writing(p).getByRole('heading').first().click();
  await p.keyboard.type('!');
  // Right after an edit, before it was saved.
  await button(p, 'Design').click();
  await button(p, 'Manage endings').click();
  const dialog = p.getByRole('dialog');
  await button(p, 'Add ending').click();
  await expect(dialog).toContainText('Shown unless a branch chooses another');
  await shot(p, 'endings');
});

test('two tabs editing one form get a clear choice', async ({ page: p }) => {
  await p.goto('/form-studio?example=dinner&view=writing');
  const tab = await p.context().newPage();
  await tab.goto('/form-studio?example=dinner&view=writing');

  for (const [page, word] of [
    [p, ' One'],
    [tab, ' Two'],
  ] as const) {
    await page.bringToFront();
    await writing(page).getByText('We’re a small kitchen').click();
    await page.keyboard.press('ControlOrMeta+ArrowRight');
    await page.keyboard.type(word);
    if (page === p) await expect(button(p, 'Save')).toBeDisabled();
  }

  const notice = tab.getByRole('alert').filter({ hasText: 'somewhere else' });
  await expect(notice).toBeVisible();
  await shot(tab, 'conflict');
  await button(tab, 'Keep my edits').click();
  await expect(notice).toHaveCount(0);
  // Kept edits save themselves again.
  await expect(button(tab, 'Save')).toBeDisabled();
  await tab.reload();
  await expect(writing(tab)).toContainText('a minute. Two');
});
