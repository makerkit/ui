import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });

const writing = (p: Page) => p.getByRole('region', { name: 'Writing surface' });

const question = (p: Page, label: string) =>
  writing(p)
    .getByRole('textbox', { name: 'Question', exact: true })
    .filter({ hasText: label });

const line = (p: Page, text: string) =>
  writing(p).locator('p,h1,h2,h3,li').filter({ hasText: text }).first();

const block = (p: Page, id: string) =>
  writing(p).locator('[data-block="' + id + '"]');

async function open(p: Page, query: string) {
  await p.goto('/form-studio?' + query + '&view=writing');
  await expect(writing(p).locator('[data-page]').first()).toBeVisible();
}

async function mode(p: Page, name: string) {
  const tab = p
    .getByRole('navigation', { name: 'Studio mode' })
    .getByRole('button', { name, exact: true });

  await tab.click();
  await expect(tab).toHaveAttribute('aria-pressed', 'true');
}

const toEnd = (p: Page) => p.keyboard.press('ControlOrMeta+ArrowRight');
const undo = (p: Page) => p.keyboard.press('ControlOrMeta+z');

/** The text around the caret, with a bar where it stands. */
const caret = (p: Page) =>
  p.evaluate(() => {
    const el = document.activeElement;

    if (el instanceof HTMLTextAreaElement) {
      const { selectionStart: from, selectionEnd: to, value } = el;

      return (
        value.slice(0, from) +
        (from === to ? '|' : '[' + value.slice(from, to) + ']') +
        value.slice(to)
      );
    }

    const s = window.getSelection();
    if (!(el as HTMLElement)?.isContentEditable || !s?.focusNode) return;

    const node =
      s.focusNode instanceof Element ? s.focusNode : s.focusNode.parentElement;

    const row = node?.closest('p,h1,h2,h3,li');
    if (!row || !s.isCollapsed) return s.toString();
    const before = document.createRange();
    before.selectNodeContents(row);
    before.setEnd(s.focusNode, s.focusOffset);
    const at = before.toString().length;
    const text = row.textContent ?? '';
    return text.slice(0, at) + '|' + text.slice(at);
  });

const selected = (p: Page) =>
  writing(p)
    .locator('[data-block][data-selected]')
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.block));

/** Every page as nested lists of its text and questions. */
const outline = (p: Page) =>
  writing(p).evaluate((root) => {
    type Item = string | Item[];

    function read(el: Element): Item[] {
      return [...el.children].flatMap((child): Item[] => {
        const { chrome, leaf, section, page } = (child as HTMLElement).dataset;

        if (chrome !== undefined || child.hasAttribute('data-prompt'))
          return [];

        if (section !== undefined || page) return [read(child)];

        if (leaf) {
          const text = child.querySelector('textarea')?.value;
          return [leaf === 'question' ? '? ' + text : leaf];
        }

        return ['P', 'H1', 'H2', 'H3', 'LI'].includes(child.tagName)
          ? [child.textContent ?? '']
          : [];
      });
    }

    return read(root.querySelector('[contenteditable=true]')!);
  });

/** A click lands between letters that depend on the font. This does not. */
const putCaret = (row: Locator, offset: number) =>
  row.evaluate((el, offset) => {
    const text = el.querySelector('[data-lexical-text]')!.firstChild!;
    window.getSelection()!.collapse(text, offset);
  }, offset);

const paste = (p: Page, text: string, html = '') =>
  p.evaluate(
    ([text, html]) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', text);
      if (html) clipboardData.setData('text/html', html);

      document.activeElement!.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    [text, html] as const,
  );

type Items = (string | Items)[];

/** Every list on the pages, with the lists inside it. */
const lists = (p: Page) =>
  writing(p).evaluate((root) => {
    const read = (list: Element): Items =>
      [...list.children].map((item) => {
        const inside = item.querySelector(':scope > ul, :scope > ol');
        return inside ? read(inside) : (item.textContent ?? '');
      });

    return [...root.querySelectorAll('ul, ol')]
      .filter((list) => !list.parentElement!.closest('ul, ol'))
      .map(read);
  });

/** Leave Writing and come back, which reads the form as it is stored. */
async function reopen(p: Page) {
  await mode(p, 'Design');
  await expect(p.locator('[data-design-surface]').first()).toBeVisible();
  await mode(p, 'Writing');
  await expect(writing(p).locator('[data-page]').first()).toBeVisible();
}

const selectedBlock = (p: Page) =>
  p.evaluate(
    () =>
      document.activeElement?.closest<HTMLElement>('[data-block]')?.dataset
        .block,
  );

/** The line that waits at the end of the last page. */
const lastLine = (p: Page) =>
  writing(p).locator('[data-page] > p[data-prompt]').last();

const optionsOf = (p: Page, id: string) =>
  block(p, id)
    .locator('textarea[data-part^="choice:"]')
    .evaluateAll((els) => els.map((el) => (el as HTMLTextAreaElement).value));

async function rect(target: Locator) {
  const r = await target.boundingBox();
  if (!r) throw Error('Nothing to measure');
  return r;
}

async function drag(p: Page, target: Locator, to: Locator, y: number, x = 40) {
  await target.hover();
  const handle = writing(p).locator('[data-handle] [aria-haspopup=menu]');
  const from = await rect(handle);
  await p.mouse.move(from.x + 8, from.y + 10);
  await p.mouse.down();
  await p.mouse.move(from.x + 14, from.y + 20, { steps: 3 });
  const end = await rect(to);
  await p.mouse.move(end.x + x, end.y + y, { steps: 12 });
  await p.mouse.up();
}

const problems = new WeakMap<Page, string[]>();

test.beforeEach(({ page: p }) => {
  const list: string[] = [];
  problems.set(p, list);
  p.on('pageerror', (e) => list.push(e.message));
  p.on('console', (m) => m.type() === 'error' && list.push(m.text()));

  // Nothing in the studio may stop the author with the browser's own dialog.
  p.on('dialog', (dialog) => {
    list.push(dialog.type() + ': ' + dialog.message());
    void dialog.dismiss();
  });
});

test.afterEach(({ page: p }) => {
  expect(problems.get(p)).toEqual([]);
});

const NOTE = 'We’ll print this name on your badge.';

for (const [name, width, height] of [
  ['desktop', 1440, 900],
  ['tablet', 768, 1024],
  ['phone', 390, 844],
] as const)
  test(
    'a note and a question stay in their column on a ' + name,
    async ({ page: p }) => {
      await p.setViewportSize({ width, height });
      await open(p, 'template=Workshop%20registration');
      const label = question(p, 'Your name');
      const email = question(p, 'Email');
      const before = await rect(email);
      const column = await rect(label);
      await label.click();
      await toEnd(p);
      await p.keyboard.press('Enter');
      await p.keyboard.type(NOTE);
      await expect.poll(() => caret(p)).toBe(NOTE + '|');
      expect((await rect(line(p, NOTE))).x).toBeCloseTo(column.x, 0);
      // Side by side, the neighbor is not pushed around by the note.
      if (before.x > column.x + 40) expect(await rect(email)).toEqual(before);

      await p.keyboard.press('Enter');
      await p.keyboard.type('/email');

      await expect(
        p.getByRole('option', { name: 'Email' }).first(),
      ).toHaveAttribute('aria-selected', 'true');

      await p.keyboard.press('Enter');
      const added = question(p, 'Email').first();
      await expect(added).toBeFocused();
      expect((await rect(added)).x).toBeCloseTo(column.x, 0);

      const grown = await outline(p);

      expect(JSON.stringify(grown)).toContain(
        JSON.stringify([
          ['? Your name', NOTE, '? Email'],
          ['? Email address'],
        ]).slice(1, -1),
      );

      await mode(p, 'Preview');
      const form = p.getByRole('form').or(p.locator('form')).first();
      await expect(form).toContainText(NOTE);
      await expect(form.locator('input[type=email]')).toHaveCount(2);

      await mode(p, 'Writing');
      await expect.poll(() => caret(p)).toBe('[Email]');
      await p.keyboard.press('ArrowRight');
      await p.keyboard.type(' again');
      await expect.poll(() => caret(p)).toBe('Email again|');
      await undo(p);
      await expect.poll(() => caret(p)).toBe('[Email]');
      await undo(p);
      await expect.poll(() => caret(p)).toBe('|');
      await undo(p);
      await expect(line(p, NOTE)).toBeVisible();

      for (let i = 0; i < 2; i++)
        await p.keyboard.press('ControlOrMeta+Shift+z');

      await expect.poll(() => outline(p)).toEqual(grown);
    },
  );

test('columns made while writing keep what is typed into them', async ({
  page: p,
}) => {
  await open(p, 'example=reader');

  // By slash.
  await line(p, 'Issue twelve').click();
  await toEnd(p);
  await p.keyboard.press('Enter');
  await p.keyboard.type('/2 columns');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Left side');
  await p.keyboard.press('Enter');
  await p.keyboard.type('/email');
  await p.keyboard.press('Enter');
  await expect.poll(() => caret(p)).toBe('[Email]');

  await expect
    .poll(async () => JSON.stringify(await outline(p)))
    .toContain('[["Left side","? Email"],[]]');

  // By grouping two questions.
  await question(p, 'Which piece').click();
  await p.keyboard.press('Escape');
  await question(p, 'Write us').click({ modifiers: ['ControlOrMeta'] });
  await button(p, 'Make columns').click();
  await question(p, 'Which piece').click();
  await toEnd(p);
  await p.keyboard.press('Enter');
  await p.keyboard.type('One is enough.');

  await expect
    .poll(async () => JSON.stringify(await outline(p)))
    .toContain(
      '[["? Which piece stayed with you?","One is enough."],["? Write us a letter"]]',
    );
});

test('nested columns can be written, split, joined and undone', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  const start = await outline(p);
  const text = line(p, 'Most of you');

  await text.click();
  await putCaret(text, 'Most of you'.length);
  await p.keyboard.press('Enter');

  await expect
    .poll(() => caret(p))
    .toBe('| read on paper, in the evening, a few pages at a time.');

  await p.keyboard.press('Backspace');
  await expect.poll(() => outline(p)).toEqual(start);
  await expect.poll(() => caret(p)).toMatch(/^Most of you\| read/);

  // Out of the text, down into the nested questions and back up.
  await putCaret(text, (await text.textContent())!.length);
  await p.keyboard.press('ArrowRight');
  await expect.poll(() => caret(p)).toBe('|Where do you read?');
  await p.keyboard.press('ArrowLeft');
  await expect.poll(() => caret(p)).toMatch(/at a time\.\|$/);

  // Typing over a range that crosses two blocks is one step to undo.
  const a = await rect(line(p, 'On reading'));
  const b = await rect(text);
  await p.mouse.move(a.x + 30, a.y + 14);
  await p.mouse.down();
  await p.mouse.move(b.x + 60, b.y + 10, { steps: 8 });
  await p.mouse.up();
  await p.keyboard.type('x');
  await expect(writing(p).locator('p,h2')).not.toContainText(['Most of you']);
  await undo(p);
  await expect.poll(() => outline(p)).toEqual(start);
});

test('blocks are selected, copied into a column, removed and climbed out of', async ({
  page: p,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(p, 'example=reader');
  const start = await outline(p);
  await question(p, 'Which piece').click();
  await p.keyboard.press('Escape');
  await expect.poll(() => selected(p)).toEqual(['favourite']);
  await p.keyboard.press('ControlOrMeta+c');

  // Pasted right after moving the caret, before the page hears about it.
  await line(p, 'Cover plate').click();
  await toEnd(p);
  await p.keyboard.press('ControlOrMeta+v');

  await expect
    .poll(async () => JSON.stringify(await outline(p)))
    .toContain(
      '"Cover plate, issue twelve.","? Which piece stayed with you?"]',
    );

  await undo(p);
  await expect.poll(() => outline(p)).toEqual(start);

  await question(p, 'How do you read?').click();
  await p.keyboard.press('Escape');
  await expect.poll(() => selected(p)).toEqual(['pace']);
  await p.keyboard.press('Escape');
  await expect.poll(async () => (await selected(p))[0]).not.toBe('pace');

  // A drag from one question into another takes both, whole.
  const from = await rect(question(p, 'Which piece'));
  const to = await rect(question(p, 'Write us'));
  await p.mouse.move(from.x + 30, from.y + 8);
  await p.mouse.down();
  await p.mouse.move(to.x + 30, to.y + 8, { steps: 8 });
  await p.mouse.up();
  await expect.poll(() => selected(p)).toEqual(['favourite', 'letter']);
  await p.keyboard.press('Delete');
  await expect(question(p, 'Write us')).toHaveCount(0);
  await undo(p);
  await expect.poll(() => outline(p)).toEqual(start);
  await expect.poll(() => selected(p)).toEqual(['favourite', 'letter']);
});

test('a block dragged by its handle lands in a nested column', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  const start = await outline(p);
  await drag(p, line(p, 'Cover plate'), question(p, 'Where do you read?'), 2);

  await expect
    .poll(async () => JSON.stringify(await outline(p)))
    .toContain('["Cover plate, issue twelve.","? Where do you read?"]');

  await undo(p);
  await expect.poll(() => outline(p)).toEqual(start);
});

test('questions dragged side by side keep what is written under them', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  await question(p, 'Write us a letter').click();
  const grip = await rect(p.getByRole('button', { name: /^Move or change / }));
  const beside = await rect(block(p, 'favourite'));
  await p.mouse.move(grip.x + 8, grip.y + 8);
  await p.mouse.down();
  await p.mouse.move(grip.x + 40, grip.y - 10, { steps: 4 });

  await p.mouse.move(
    beside.x + beside.width - 6,
    beside.y + beside.height / 2,
    { steps: 12 },
  );

  await p.mouse.up();
  const first = await rect(block(p, 'favourite'));
  const second = await rect(block(p, 'letter'));
  expect(second.x).toBeGreaterThan(first.x + first.width);
  expect(Math.abs(second.y - first.y)).toBeLessThan(2);

  await question(p, 'Which piece stayed with you?').evaluate((el) => {
    const label = el as HTMLTextAreaElement;
    label.focus();
    label.setSelectionRange(label.value.length, label.value.length);
  });

  await p.keyboard.press('Enter');
  await p.keyboard.type(NOTE);
  const note = await rect(line(p, NOTE));
  expect(note.x).toBeCloseTo(first.x, 0);
  expect(note.x + note.width).toBeLessThanOrEqual(second.x);
  expect((await rect(block(p, 'letter'))).x).toBeCloseTo(second.x, 0);
});

test('closing the block menu gives the keyboard back to the block', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  await line(p, 'Cover plate').hover();
  await writing(p).locator('[data-handle] [aria-haspopup=menu]').click();
  await expect(p.getByRole('menu').or(p.getByRole('dialog'))).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(p.getByRole('menu').or(p.getByRole('dialog'))).toHaveCount(0);
  await expect.poll(() => selected(p)).toEqual(['caption']);
  await p.keyboard.press('ControlOrMeta+d');
  await expect(line(p, 'Cover plate')).toBeVisible();

  await expect(
    writing(p).locator('p').filter({ hasText: 'Cover plate' }),
  ).toHaveCount(2);
});

test('a choice question edits in place without moving anything', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  const below = question(p, 'Which piece');
  const place = await rect(below);
  const label = question(p, 'How do you read?');
  await label.click();
  await expect(label).toBeFocused();
  expect(await rect(below)).toEqual(place);

  const option = block(p, 'pace')
    .locator('textarea')
    .filter({ hasText: 'Here and there' });

  await option.click();
  await toEnd(p);
  await p.keyboard.type(' too');
  await expect.poll(() => caret(p)).toBe('Here and there too|');
  expect(await rect(below)).toEqual(place);
  expect(await selected(p)).toEqual([]);

  await p.keyboard.press('Enter');
  await paste(p, 'On a train\nIn bed');

  await expect
    .poll(() =>
      block(p, 'pace')
        .locator('textarea[data-part^="choice:"]')
        .evaluateAll((els) =>
          els.map((el) => (el as HTMLTextAreaElement).value),
        ),
    )
    .toEqual([
      'Cover to cover',
      'Here and there too',
      'On a train',
      'In bed',
      'One piece at a time',
    ]);
});

test('linked sections follow without touching the caret or the page', async ({
  page: p,
}) => {
  await open(p, 'example=guests');
  const labels = question(p, 'name');
  await expect(labels).toHaveCount(3);
  await labels.first().click();
  await p.keyboard.press('ControlOrMeta+ArrowLeft');
  for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowRight');

  await writing(p).evaluate((root) => {
    for (const el of root.querySelectorAll('[data-block]'))
      (el as { kept?: boolean } & Element).kept = true;
  });

  const kept = () =>
    writing(p).evaluate((root) =>
      [...root.querySelectorAll('[data-block]')].every(
        (el) => (el as { kept?: boolean } & Element).kept,
      ),
    );

  await p.keyboard.type(' legal');
  await expect(question(p, 'Full legal name')).toHaveCount(3);
  await expect.poll(() => caret(p)).toBe('Full legal| name');
  expect(await kept()).toBe(true);

  const text = line(p, 'We’ll print');
  await text.click();
  await putCaret(text, 0);
  await p.keyboard.press('Alt+Shift+ArrowRight');
  await p.keyboard.press('ControlOrMeta+b');
  await expect(writing(p).locator('strong')).toHaveCount(3);
  expect(await kept()).toBe(true);
  await toEnd(p);
  await p.keyboard.press('Enter');
  await p.keyboard.type('Ask us anything.');

  await expect(
    writing(p).locator('p').filter({ hasText: 'Ask us anything.' }),
  ).toHaveCount(3);

  await expect.poll(() => caret(p)).toBe('Ask us anything.|');
});

test('the first return to Writing keeps the caret on every fresh page', async ({
  page: p,
}) => {
  test.setTimeout(150_000);

  for (let i = 0; i < 6; i++) {
    await open(p, 'example=reader');
    const label = question(p, 'How do you read?');
    await label.click();

    // Leaves before the pause that would save the caret on its own.
    await label.evaluate((el: HTMLTextAreaElement) =>
      el.setSelectionRange(7, 7),
    );

    await mode(p, 'Preview');
    await mode(p, 'Writing');
    await expect.poll(() => caret(p)).toBe('How do |you read?');
  }
});

test('an undo right after a keystroke takes the keystroke back', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  const label = question(p, 'Which piece');
  await label.click();
  await toEnd(p);
  const before = await label.inputValue();

  for (let i = 0; i < 5; i++) {
    await p.keyboard.type('!');
    await undo(p);
    await expect(label).toHaveValue(before);
    await expect.poll(() => caret(p)).toBe(before + '|');
  }

  // A space survives the pause in which it is saved.
  await p.keyboard.type(' ');
  await p.waitForTimeout(600);
  await p.keyboard.type('most');
  await expect.poll(() => caret(p)).toBe(before + ' most|');
});

test('the picture and the page button can be changed where they stand', async ({
  page: p,
}) => {
  await open(p, 'template=Workshop%20registration');
  const image = writing(p).locator('[data-leaf=image]').first();
  await expect(image.locator('img,svg').first()).toBeVisible();
  await image.hover();
  await button(p, 'Change image').first().click();
  await expect(p.getByRole('dialog')).toBeVisible();
  await p.keyboard.press('Escape');

  const action = writing(p).locator('textarea[data-part=action]').last();
  const before = await action.inputValue();
  await action.click();
  await toEnd(p);
  await p.keyboard.type(' now');
  await mode(p, 'Preview');

  await expect(
    p.locator('form').getByRole('button', { name: before + ' now' }),
  ).toBeVisible();

  await mode(p, 'Writing');
  await expect.poll(() => caret(p)).toBe(before + ' now|');
  await undo(p);
  await expect(action).toHaveValue(before);
  await expect.poll(() => caret(p)).toBe(before + '|');
});

test('markdown, a questionnaire and an answer become blocks', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  await writing(p).locator('p[data-prompt]').last().click();
  await p.keyboard.type('## Before you go');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Some **bold** words');
  await expect(writing(p).locator('strong')).toHaveText('bold');
  await p.keyboard.press('Enter');

  await paste(
    p,
    'What is your name?\n\nHow did you hear?\n- A friend\n- A shop',
  );

  await expect(question(p, 'What is your name?')).toHaveCount(1);
  await expect(question(p, 'How did you hear?')).toHaveCount(1);

  await undo(p);
  await expect(question(p, 'How did you hear?')).toHaveCount(0);
  await p.keyboard.type('Thanks @Which');
  await expect(p.getByRole('option').first()).toBeVisible();
  await p.keyboard.press('Enter');
  await expect(line(p, 'Thanks')).toContainText('Which piece stayed with you?');
});

test('selected words offer an answer and another kind of block', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  const text = block(p, 'caption');
  await text.dblclick({ position: { x: 20, y: 10 } });
  const tools = p.getByRole('group', { name: 'Formatting tools' });
  await tools.getByLabel('Show an answer').click();
  await p.getByRole('option', { name: 'How do you read?' }).click();
  await expect(text).toHaveText('Cover @How do you read? plate, issue twelve.');
  await undo(p);
  await expect(text).toHaveText('Cover plate, issue twelve.');

  await text.dblclick({ position: { x: 20, y: 10 } });
  await tools.getByLabel('Turn into').click();
  await button(p, 'Heading').click();
  await expect(writing(p).locator('h2[data-block=caption]')).toHaveCount(1);
  await undo(p);
  await expect(writing(p).locator('p[data-block=caption]')).toHaveCount(1);
});

test('a type that cannot keep everything asks first', async ({ page: p }) => {
  await open(p, 'example=reader');
  await question(p, 'How do you read?').click();
  await button(p, 'Question type, Single choice').click();
  await button(p, 'Short text').click();
  await expect(p.getByRole('alertdialog')).toContainText('will be removed');
  await button(p, 'Keep').click();

  await expect(block(p, 'pace').locator('[data-option-row]')).toHaveCount(3);
  await question(p, 'How do you read?').click();
  await button(p, 'Question type, Single choice').click();
  await button(p, 'Short text').click();
  await button(p, 'Change type').click();
  await expect(block(p, 'pace').locator('[data-option-row]')).toHaveCount(0);
  await expect(question(p, 'How do you read?')).toBeFocused();
  await undo(p);
  await expect(block(p, 'pace').locator('[data-option-row]')).toHaveCount(3);
});

test('pages are copied, added, joined and removed from their header', async ({
  page: p,
}) => {
  await open(p, 'example=interview');
  const pages = writing(p).locator('[data-page]');

  for (const [at, name, count] of [
    [1, 'Duplicate', 3],
    [1, 'Add page below', 3],
    [2, 'Join with the page above', 1],
    [2, 'Delete page', 1],
  ] as const) {
    await button(p, 'Actions for page ' + at).click();
    await p.getByRole('menuitem', { name, exact: true }).click();
    await expect(pages).toHaveCount(count);
    await question(p, 'First name').first().click();
    await undo(p);
    await expect(pages).toHaveCount(2);
  }

  // The second page shows the first name, so it cannot come before it.
  await button(p, 'Actions for page 2').click();
  await p.getByRole('menuitem', { name: 'Move up', exact: true }).click();

  await expect(
    p.getByText(
      /“Thanks, First name.*” shows the answer to “First name”, which has to stay before it\./,
    ),
  ).toBeVisible();

  await expect(pages.nth(1)).toContainText('Join the interview');
});

test('select all takes the line, the page and then the form', async ({
  page: p,
}) => {
  await open(p, 'example=interview');
  const all = p.locator('[data-writing-host] [data-page] [data-block]');
  const count = await all.count();
  const start = await outline(p);
  await line(p, 'Tell us how you plan').click();
  await p.keyboard.press('ControlOrMeta+a');
  expect(await selected(p)).toEqual([]);
  await p.keyboard.press('ControlOrMeta+a');
  await expect.poll(async () => (await selected(p)).length).toBe(6);
  await p.keyboard.press('ControlOrMeta+a');
  await expect.poll(async () => (await selected(p)).length).toBe(count);

  await p.keyboard.press('Backspace');
  await expect(question(p, 'First name')).toHaveCount(0);
  await expect(writing(p)).not.toContainText('Join the interview');
  await undo(p);
  await expect.poll(() => outline(p)).toEqual(start);
});

test('the search button leaves the page actions free on a phone', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await open(p, 'example=interview');
  const search = await rect(button(p, 'Search this form'));
  const actions = await rect(button(p, 'Actions for page 1'));
  expect(actions.x + actions.width).toBeLessThanOrEqual(search.x);
});

test('a click below the last block continues the page', async ({ page: p }) => {
  await open(p, 'example=reader');
  const page = writing(p).locator('[data-page]').last();
  await page.scrollIntoViewIfNeeded();
  await writing(p).evaluate((el) => el.scrollTo(0, el.scrollHeight));
  const last = await rect(writing(p).locator('textarea[data-part=action]'));
  await p.mouse.click(last.x + 400, last.y + 60);
  await p.keyboard.type('One more thing');
  await expect.poll(() => caret(p)).toBe('One more thing|');
});

const NESTED = '<ul><li>alpha<ul><li>nested</li></ul></li><li>beta</li></ul>';

test('a pasted nested list stays as it is while the author types', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  await lastLine(p).click();
  await paste(p, 'alpha\nnested\nbeta', NESTED);
  await expect.poll(() => lists(p)).toEqual([['alpha', ['nested'], 'beta']]);
  await p.keyboard.type(' abc', { delay: 40 });
  await line(p, 'Cover plate').click();
  await p.keyboard.type('x', { delay: 40 });
  const typed = [['alpha', ['nested'], 'beta abc']];
  await expect.poll(() => lists(p)).toEqual(typed);

  await reopen(p);
  await expect.poll(() => lists(p)).toEqual(typed);
  await line(p, 'nested').click();
  await undo(p);
  await undo(p);
  await expect.poll(() => lists(p)).toEqual([['alpha', ['nested'], 'beta']]);
  await undo(p);
  await expect.poll(() => lists(p)).toEqual([]);
});

test('lists that touch stay two blocks and keep every item once', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  await lastLine(p).click();

  await paste(
    p,
    'uno\ndue\nbetween\ntre',
    '<ul><li>uno</li><li>due</li></ul><p>between</p><ul><li>tre</li></ul>',
  );

  const both = [['uno', 'due'], ['tre']];
  await expect.poll(() => lists(p)).toEqual(both);

  // Remove what is between them.
  await line(p, 'between').click();
  await p.keyboard.press('Escape');
  await p.keyboard.press('Backspace');
  await expect(line(p, 'between')).toHaveCount(0);
  await line(p, 'tre').click();
  await toEnd(p);
  await p.keyboard.type(' 3', { delay: 40 });
  await line(p, 'uno').click();
  await toEnd(p);
  await p.keyboard.type(' 1', { delay: 40 });
  const typed = [['uno 1', 'due'], ['tre 3']];
  await expect.poll(() => lists(p)).toEqual(typed);

  // A form that already holds lists side by side opens the same way.
  await reopen(p);
  await expect.poll(() => lists(p)).toEqual(typed);

  // Copy one below itself.
  await line(p, 'tre 3').click();
  await p.keyboard.press('Escape');
  await p.keyboard.press('ControlOrMeta+d');
  await expect.poll(() => lists(p)).toEqual([...typed, ['tre 3']]);
  await line(p, 'due').click();
  await toEnd(p);
  await p.keyboard.type('!', { delay: 40 });
  const copied = [['uno 1', 'due!'], ['tre 3'], ['tre 3']];
  await reopen(p);
  await expect.poll(() => lists(p)).toEqual(copied);
});

test('a list dragged next to another one keeps its items', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  await lastLine(p).click();

  await paste(
    p,
    'uno\nbetween\ndue',
    '<ul><li>uno</li></ul><p>between</p><ul><li>due</li></ul>',
  );

  await expect.poll(() => lists(p)).toEqual([['uno'], ['due']]);
  // Away from the edge, where a drop would make columns.
  await drag(p, line(p, 'due'), line(p, 'between'), 2, 300);
  await expect(line(p, 'between')).toHaveCount(1);
  await line(p, 'uno').click();
  await toEnd(p);
  await p.keyboard.type(' more', { delay: 40 });
  await expect.poll(() => lists(p)).toEqual([['uno more'], ['due']]);

  expect(await writing(p).locator('ul + ul').count()).toBe(1);

  await reopen(p);
  await expect.poll(() => lists(p)).toEqual([['uno more'], ['due']]);
});

test('lists in linked sections stay the same in every copy', async ({
  page: p,
}) => {
  await open(p, 'example=guests');
  await line(p, 'We’ll print').first().click();
  await toEnd(p);
  await p.keyboard.press('Enter');
  await paste(p, 'alpha\nnested\nbeta', NESTED);
  const copy = ['alpha', ['nested'], 'beta'];
  await expect.poll(() => lists(p)).toEqual([copy, copy, copy]);
  await p.keyboard.type(' abc', { delay: 40 });
  const typed = ['alpha', ['nested'], 'beta abc'];
  await expect.poll(() => lists(p)).toEqual([typed, typed, typed]);
  await reopen(p);
  await expect.poll(() => lists(p)).toEqual([typed, typed, typed]);
});

test('a list typed right below another one is not written twice', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  await lastLine(p).click();
  await p.keyboard.type('- uno', { delay: 20 });
  await p.keyboard.press('Enter');
  await p.keyboard.press('Enter');
  await p.keyboard.type('- due', { delay: 20 });
  await line(p, 'Cover plate').click();
  await p.keyboard.type('x');

  await expect
    .poll(async () => (await lists(p)).flat())
    .toEqual(['uno', 'due']);

  await reopen(p);

  await expect
    .poll(async () => (await lists(p)).flat())
    .toEqual(['uno', 'due']);
});

test('Tab moves an item in a list, and Escape leads out of it', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  await lastLine(p).click();
  await p.keyboard.type('- uno', { delay: 20 });
  await p.keyboard.press('Enter');
  await p.keyboard.type('due');
  await p.keyboard.press('Tab');
  await expect.poll(() => lists(p)).toEqual([['uno', ['due']]]);
  expect(await caret(p)).toBe('due|');
  // The first item of a level has nothing to go under.
  await p.keyboard.press('Tab');
  await expect.poll(() => lists(p)).toEqual([['uno', ['due']]]);
  expect(await caret(p)).toBe('due|');
  await undo(p);
  await expect.poll(() => lists(p)).toEqual([['uno', 'due']]);
  await p.keyboard.press('Tab');
  await p.keyboard.press('Shift+Tab');
  await expect.poll(() => lists(p)).toEqual([['uno', 'due']]);
  await reopen(p);
  await expect.poll(() => lists(p)).toEqual([['uno', 'due']]);

  await line(p, 'due').click();
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+Tab');
  await expect.poll(() => caret(p)).not.toBe('due|');
  await expect.poll(() => lists(p)).toEqual([['uno', 'due']]);
});

test('a pasted table becomes rows and the rest keeps its formatting', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  await lastLine(p).click();

  await paste(
    p,
    'Programme\nBring your own apron.\nDay\tTopic\nMonday\tWashes\nPaper',
    '<h2>Programme</h2><p>Bring <b>your own</b> apron.</p><table><tr><th>Day</th><th>Topic</th></tr><tr><td>Monday</td><td>Washes</td></tr></table><ul><li>Paper</li></ul>',
  );

  await expect(
    writing(p).locator('h2').filter({ hasText: 'Programme' }),
  ).toHaveCount(1);

  await expect(line(p, 'Bring your own').locator('strong')).toHaveText(
    'your own',
  );

  await expect(line(p, 'Day')).toHaveText('Day · Topic');
  await expect(line(p, 'Monday')).toHaveText('Monday · Washes');
  await expect.poll(() => lists(p)).toEqual([['Paper']]);
});

test('typing names a new question, and a cleared name comes back', async ({
  page: p,
}) => {
  await open(p, 'example=reader');

  for (const [command, name] of [
    ['email', 'Your email'],
    ['long', 'Tell us more'],
    ['phone', 'Your phone'],
  ] as const) {
    await lastLine(p).click();
    await p.keyboard.type('/' + command);
    await expect(p.getByRole('option').first()).toBeVisible();
    await p.keyboard.press('Enter');
    await expect.poll(() => caret(p)).toMatch(/^\[.+\]$/);
    await p.keyboard.type(name);
    await expect.poll(() => caret(p)).toBe(name + '|');
  }

  const label = question(p, 'Your email');
  await label.click();
  await toEnd(p);
  for (const _ of 'Your email') await p.keyboard.press('Backspace');
  await expect.poll(() => caret(p)).toBe('|');

  await expect(p.locator('textarea:focus')).toHaveAttribute(
    'placeholder',
    'Ask a question',
  );

  await p.keyboard.press('Escape');

  await expect(
    p.getByText('A question needs a label, so “Your email” was kept.'),
  ).toBeVisible();

  await expect(question(p, 'Your email')).toHaveCount(1);
  await reopen(p);
  await expect(question(p, 'Your email')).toHaveCount(1);
  await expect(button(p, 'Question type, Long answer')).toHaveCount(0);
  await question(p, 'Tell us more').click();
  await expect(button(p, 'Question type, Long answer')).toBeVisible();
});

test('the slash menu knows what other tools call a question', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  await lastLine(p).click();

  for (const [word, name] of [
    ['long', 'Long answer'],
    ['textarea', 'Long answer'],
    ['phone', 'Phone'],
    ['telephone', 'Phone'],
    ['dropdown', 'Dropdown'],
    ['scale', 'Scale'],
    ['checkbox', 'Multiple choice'],
    ['stars', 'Rating'],
  ] as const) {
    await p.keyboard.type('/' + word);

    await expect(p.getByRole('option').first()).toHaveText(
      new RegExp('^' + name),
    );

    for (const _ of '/' + word) await p.keyboard.press('Backspace');
    await expect(p.getByRole('option')).toHaveCount(0);
  }
});

test('example options are replaced by typing or by a pasted list', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  await lastLine(p).click();
  await p.keyboard.type('/single');
  await expect(p.getByRole('option').first()).toBeVisible();
  await p.keyboard.press('Enter');
  await p.keyboard.type('Pick a colour');
  const id = (await selectedBlock(p))!;

  // Down goes to the first option, not past it.
  await p.keyboard.press('ArrowDown');
  await expect.poll(() => caret(p)).toBe('[Option one]');
  await paste(p, 'Red\nGreen\nBlue');
  await expect.poll(() => optionsOf(p, id)).toEqual(['Red', 'Green', 'Blue']);
  await expect.poll(() => caret(p)).toBe('Blue|');
  await undo(p);

  await expect
    .poll(() => optionsOf(p, id))
    .toEqual(['Option one', 'Option two']);

  await block(p, id).locator('textarea[data-part^="choice:"]').nth(1).click();
  await expect.poll(() => caret(p)).toBe('[Option two]');
  await p.keyboard.type('Teal');
  await expect.poll(() => optionsOf(p, id)).toEqual(['Option one', 'Teal']);
});

test('Down from any place in a title reaches the first option', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  const label = question(p, 'How do you read?');

  for (const offset of [0, 7, 16]) {
    await label.evaluate((el, at) => {
      const control = el as HTMLTextAreaElement;
      control.focus();
      control.setSelectionRange(at, at);
    }, offset);

    await p.keyboard.press('ArrowDown');

    await expect
      .poll(async () => (await caret(p))?.replace('|', ''))
      .toBe('Cover to cover');

    await p.keyboard.press('ArrowUp');
    await expect(label).toBeFocused();
  }
});

test('an emptied page and heading say what they are for', async ({
  page: p,
}) => {
  await open(p, 'example=interview');

  const hint = (target: Locator) =>
    target.evaluate((el) => getComputedStyle(el, '::before').content);

  const heading = writing(p).locator('h2').first();
  await heading.click();
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.press('Backspace');
  await question(p, 'First name').click();
  await expect.poll(() => hint(heading)).toBe('"Heading"');

  for (let i = 0; i < 3; i++) await p.keyboard.press('ControlOrMeta+a');
  await expect.poll(async () => (await selected(p)).length).toBeGreaterThan(6);
  await p.keyboard.press('Backspace');
  await expect(writing(p).locator('[data-leaf]')).toHaveCount(0);
  await button(p, 'Search this form').focus();

  await expect
    .poll(() => hint(writing(p).locator('[data-page] > p').first()))
    .toBe('"Write, or press / to add"');
});

test('a phone shows how to add a block', async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await open(p, 'example=reader');
  const add = button(p, 'Add a block');
  await expect(add).toBeVisible();
  await add.click();
  await expect(p.getByRole('option').first()).toBeVisible();
  await p.keyboard.type('email');
  await p.keyboard.press('Enter');
  await expect.poll(() => caret(p)).toBe('[Email]');

  await line(p, 'Cover plate').click();
  const below = button(p, 'Add below');
  await expect(below).toBeVisible();
  const plus = await rect(below);
  const text = await rect(line(p, 'Cover plate'));
  expect(plus.x).toBeGreaterThanOrEqual(0);
  expect(plus.x + plus.width).toBeLessThanOrEqual(text.x + 1);
  await below.click();
  await expect(p.getByRole('option').first()).toBeVisible();
});

test('Writing comes back where it was left', async ({ page: p }) => {
  await open(p, 'example=large');
  await question(p, 'better than I expected').first().click();
  const view = p.locator('[data-writing-scroll]');
  const top = () => view.evaluate((el) => el.scrollTop);
  await p.mouse.move(700, 500);
  await p.mouse.wheel(0, 1500);
  await expect.poll(top).toBeGreaterThan(1000);
  await p.waitForTimeout(300);
  const before = await top();
  await reopen(p);

  await expect
    .poll(async () => Math.abs((await top()) - before))
    .toBeLessThan(3);

  await expect(question(p, 'better than I expected').first()).toBeFocused();
  // Everything has been drawn by now, and nothing moved.
  await p.waitForTimeout(600);
  expect(Math.abs((await top()) - before)).toBeLessThan(3);
});

test('a question title shows an earlier answer', async ({ page: p }) => {
  await open(p, 'example=reader');
  await question(p, 'Which piece').click();
  await toEnd(p);
  await p.keyboard.type(' @How');
  await p.getByRole('option', { name: 'How do you read?' }).click();
  await p.keyboard.type(' ok');
  const title = 'Which piece stayed with you? @How do you read? ok';
  await expect.poll(() => caret(p)).toBe(title + '|');

  await expect(block(p, 'favourite').locator('[data-recall]')).toHaveText(
    '@How do you read?',
  );

  await reopen(p);
  const label = block(p, 'favourite').locator('textarea[data-part=label]');
  await expect(label).toHaveValue(title);
  await expect(label).toBeFocused();
  expect(await caret(p)).toBe(title + '|');

  // The answer follows the name of its question, and goes as a whole.
  await question(p, 'How do you read?').first().click();
  await toEnd(p);
  await p.keyboard.type('!');

  await expect(label).toHaveValue(
    'Which piece stayed with you? @How do you read?! ok',
  );

  await label.click();
  await toEnd(p);
  for (let i = 0; i < 4; i++) await p.keyboard.press('Backspace');
  await expect(label).toHaveValue('Which piece stayed with you? ');
  await expect.poll(() => caret(p)).toBe('Which piece stayed with you? |');
  await undo(p);
  await expect(label).toHaveValue(/@How do you read/);
});

test('typing in a form with 100 questions leaves the others alone', async ({
  page: p,
}, info) => {
  test.setTimeout(120_000);
  await open(p, 'example=large');
  const label = question(p, '').nth(50);
  await label.scrollIntoViewIfNeeded();
  await label.click();
  await toEnd(p);
  const before = await label.inputValue();

  await label.evaluate((el) => {
    const own = el.closest('[data-block]')!;
    const w = window as unknown as { touched: Set<Element>; keys: number[] };
    w.touched = new Set();
    w.keys = [];

    new MutationObserver((list) => {
      for (const { target } of list) {
        const row = (
          target instanceof Element ? target : target.parentElement
        )?.closest('[data-block]');

        if (row && row !== own && !row.contains(own)) w.touched.add(row);
      }
    }).observe(el.closest('[data-writing]')!, {
      subtree: true,
      childList: true,
      characterData: true,
    });

    window.addEventListener(
      'keydown',
      (e) =>
        requestAnimationFrame(() => {
          const { port1, port2 } = new MessageChannel();

          port1.onmessage = () => w.keys.push(performance.now() - e.timeStamp);

          port2.postMessage(0);
        }),
      true,
    );
  });

  const text = ' and the quick brown fox jumps over the lazy dog in the rain';
  await p.keyboard.type(text, { delay: 60 });
  await expect(label).toHaveValue(before + text);

  // A question whose rule names this one shows the new name. No other changes.
  const { touched, keys } = await p.evaluate(
    (text) => {
      const w = window as unknown as { touched: Set<Element>; keys: number[] };

      return {
        touched: [...w.touched].filter((el) => !el.textContent!.includes(text))
          .length,
        keys: w.keys,
      };
    },
    text.trim().slice(0, 12),
  );

  expect(touched).toBe(0);
  const p95 = keys.sort((a, b) => a - b)[Math.floor(keys.length * 0.95)]!;

  info.annotations.push({
    type: 'keydown to paint, p95 ms',
    description: p95.toFixed(1),
  });
  // Far above the goal of 32 ms, so a busy machine does not fail the test.
  expect(p95).toBeLessThan(150);
  await undo(p);
  await expect(label).not.toHaveValue(before + text);
  await expect(label).toBeFocused();
});

for (const scheme of ['light', 'dark'] as const)
  test(
    'the page has no accessibility violations in ' + scheme,
    async ({ page: p }) => {
      await p.emulateMedia({ colorScheme: scheme });
      await open(p, 'example=reader');
      await question(p, 'How do you read?').click();

      const found = await new AxeBuilder({ page: p })
        .include('[data-writing]')
        .analyze();

      expect(
        found.violations.map((v) => v.id + ': ' + v.nodes[0]?.html),
      ).toEqual([]);
    },
  );

test('a cleared title comes back by its name in Writing and Journey', async ({
  page: p,
}) => {
  await open(p, 'example=reader');

  const reason = (name: string) =>
    p.getByText('A question needs a label, so “' + name + '” was kept.');

  const label = block(p, 'favourite').locator('textarea[data-part=label]');
  await label.click();
  await toEnd(p);
  await p.keyboard.type(' @How');
  await p.getByRole('option', { name: 'How do you read?' }).click();
  const title = 'Which piece stayed with you? @How do you read?';
  await expect(label).toHaveValue(title);
  await line(p, 'Cover plate').click();
  await label.click();
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.press('Backspace');
  await line(p, 'Cover plate').click();
  await expect(label).toHaveValue(title);

  await expect(
    p.getByText(/^A question needs a label.*was kept\.$/),
  ).toBeVisible();

  await expect(p.getByText(/was kept/)).not.toContainText('{{');

  await question(p, 'How do you read?').first().click();
  await mode(p, 'Journey');
  const text = p.getByRole('textbox', { name: 'Question', exact: true });
  await expect(text).toHaveText('How do you read?');
  await text.click();
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.press('Backspace');
  await expect(text).toHaveText('');
  await text.blur();
  await expect(text).toHaveText('How do you read?');
  await expect(reason('How do you read?')).toBeVisible();
});

const BLANK = 'template=Blank%20form';

test('formatted text keeps its formatting when it is really pasted', async ({
  page: p,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(p, BLANK);

  const put = async (plain: string, html: string) => {
    await p.evaluate(
      ([plain, html]) =>
        navigator.clipboard.write([
          new ClipboardItem({
            'text/plain': new Blob([plain], { type: 'text/plain' }),
            'text/html': new Blob([html], { type: 'text/html' }),
          }),
        ]),
      [plain, html] as const,
    );

    await p.keyboard.press('ControlOrMeta+v');
  };

  await lastLine(p).click();

  // The plain copy says less than the formatted one.
  await put(
    'Day\tTalk\nMon\tReact',
    '<div><h2>Schedule</h2><p>Some <a href="https://example.com/a">link</a> and <i>italic</i></p><ul><li>One<ul><li>Nested</li></ul></li><li>Two</li></ul><table><tr><th>Day</th><th>Talk</th></tr><tr><td>Mon</td><td>React</td></tr></table></div>',
  );

  await expect(
    writing(p).locator('h2').filter({ hasText: 'Schedule' }),
  ).toHaveCount(1);

  const words = line(p, 'Some link');
  await expect(words.locator('a')).toHaveText('link');
  await expect(words.locator('em')).toHaveText('italic');
  await expect.poll(() => lists(p)).toEqual([['One', ['Nested'], 'Two']]);
  await expect(line(p, 'Day')).toHaveText('Day · Talk');
  await expect(line(p, 'Mon')).toHaveText('Mon · React');

  await lastLine(p).click();
  await put('One with bold\nTwo', '<p>One with <b>bold</b></p><p>Two</p>');

  await expect(line(p, 'One with bold').locator('strong')).toHaveText('bold');
  await reopen(p);
  await expect(line(p, 'One with bold').locator('strong')).toHaveText('bold');
  await expect(words.locator('a')).toHaveText('link');
});

test('undo works with the focus beside the form, and not in other fields', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  const piece = block(p, 'favourite');

  const leave = [
    async () => {
      await p.keyboard.press('Escape');
      await p.keyboard.press('Escape');
    },
    () => p.mouse.click(150, 500),
    () => p.mouse.click(1380, 500),
  ];

  for (const away of leave) {
    await question(p, 'Which piece').click();
    await p.keyboard.press('Escape');
    await p.keyboard.press('Backspace');
    await expect(piece).toHaveCount(0);
    await away();
    await undo(p);
    await expect(piece).toHaveCount(1);
    await away();
    await p.keyboard.press('ControlOrMeta+Shift+z');
    await expect(piece).toHaveCount(0);
    await away();
    await undo(p);
    await expect(piece).toHaveCount(1);
  }

  // A search has an undo of its own.
  await question(p, 'Which piece').click();
  await p.keyboard.press('Escape');
  await p.keyboard.press('Backspace');
  await button(p, 'Search this form').click();
  await p.keyboard.type('cover');
  await undo(p);
  await p.keyboard.press('Escape');
  await expect(piece).toHaveCount(0);
});

test('typing in Design continues at the same place in Writing', async ({
  page: p,
}) => {
  await open(p, 'example=reader');
  await mode(p, 'Design');

  const heading = p
    .locator('[data-design-surface] [contenteditable=true]')
    .filter({ hasText: 'On reading' })
    .first();

  await heading.click();
  await toEnd(p);
  await p.keyboard.type(' on', { delay: 30 });
  await mode(p, 'Writing');
  await expect.poll(() => caret(p)).toBe('On reading on|');
  await p.keyboard.type(' paper', { delay: 30 });
  await expect.poll(() => caret(p)).toBe('On reading on paper|');

  await mode(p, 'Design');

  const label = p
    .locator('[data-design-surface] textarea[data-question-label]')
    .filter({ hasText: 'How do you read?' })
    .first();

  await label.click();
  await toEnd(p);
  for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowLeft');
  await p.keyboard.type('often ', { delay: 30 });
  await mode(p, 'Writing');
  await expect.poll(() => caret(p)).toBe('How do you often |read?');
  await p.keyboard.type('really ', { delay: 30 });
  await expect.poll(() => caret(p)).toBe('How do you often really |read?');
});

test('Enter offers an empty option, which only joins the form with a name', async ({
  page: p,
}) => {
  await open(p, BLANK);
  await lastLine(p).click();
  await p.keyboard.type('/single');
  await expect(p.getByRole('option').first()).toBeVisible();
  await p.keyboard.press('Enter');
  await p.keyboard.type('Pick a colour');
  const id = (await selectedBlock(p))!;
  await p.keyboard.press('ArrowDown');

  // The two examples are filled in first.
  await p.keyboard.type('Red');
  await p.keyboard.press('Enter');
  await expect.poll(() => caret(p)).toBe('[Option two]');
  await p.keyboard.type('Green');
  await p.keyboard.press('Enter');
  await expect.poll(() => caret(p)).toBe('|');

  await expect(p.locator('textarea:focus')).toHaveAttribute(
    'placeholder',
    'Option',
  );

  await p.keyboard.type('Blue');
  await expect.poll(() => optionsOf(p, id)).toEqual(['Red', 'Green', 'Blue']);

  // Backspace gives the empty one back.
  await p.keyboard.press('Enter');
  await expect.poll(() => caret(p)).toBe('|');
  await p.keyboard.press('Backspace');
  await expect.poll(() => caret(p)).toBe('Blue|');

  // A second Enter ends the list.
  await p.keyboard.press('Enter');
  await expect.poll(() => caret(p)).toBe('|');
  await p.keyboard.press('Enter');
  await expect(p.locator('textarea:focus')).toHaveCount(0);
  await p.keyboard.type('After the list');
  await expect(line(p, 'After the list')).toHaveCount(1);
  await expect.poll(() => optionsOf(p, id)).toEqual(['Red', 'Green', 'Blue']);

  // A name that was typed and deleted again leaves nothing behind.
  const first = block(p, id).locator('textarea[data-part^="choice:"]').first();
  await first.click();
  await toEnd(p);
  await p.keyboard.press('Enter');
  await p.keyboard.type('Mid', { delay: 200 });
  for (let i = 0; i < 3; i++) await p.keyboard.press('Backspace');
  await line(p, 'After the list').click();
  await expect.poll(() => optionsOf(p, id)).toEqual(['Red', 'Green', 'Blue']);

  // An option nobody named is not in the form that respondents see.
  await first.click();
  await toEnd(p);
  await p.keyboard.press('Enter');
  await expect.poll(() => caret(p)).toBe('|');
  await mode(p, 'Preview');
  const form = p.locator('form').first();
  await expect(form.getByRole('radio')).toHaveCount(3);
  await expect(form).not.toContainText('Option');
  await mode(p, 'Writing');
  await expect.poll(() => optionsOf(p, id)).toEqual(['Red', 'Green', 'Blue']);
});

for (const [how, leave] of [
  ['Enter', (p: Page) => p.keyboard.press('Enter')],
  ['Escape', (p: Page) => p.keyboard.press('Escape')],
  ['an arrow', (p: Page) => p.keyboard.press('ArrowUp')],
  ['a click elsewhere', (p: Page) => line(p, 'Cover plate').click()],
] as const)
  test('a menu without matches goes away with ' + how, async ({ page: p }) => {
    await open(p, 'example=reader');
    const none = p.getByText('No matches');
    await lastLine(p).click();
    await p.keyboard.type('/zebra');
    await expect(none).toBeVisible();
    await leave(p);
    await expect(none).toHaveCount(0);
    await line(p, 'Issue twelve').click();
    await p.keyboard.type('Words');
    await expect(none).toHaveCount(0);
  });

test('looking for a table offers columns', async ({ page: p }) => {
  await open(p, 'example=reader');
  await lastLine(p).click();
  await p.keyboard.type('/table');
  await expect(p.getByRole('option', { name: '2 columns' })).toBeVisible();
});

test('scales and consent can be added, answered and pasted', async ({
  page: p,
}) => {
  await open(p, BLANK);
  await lastLine(p).click();

  await paste(
    p,
    'Tell us how it went.\nHow likely are you to recommend us? (0-10)\nHow was the food? (1-5)',
  );

  const numbers = (label: string) =>
    writing(p)
      .locator('[data-leaf=question]')
      .filter({ has: p.locator('textarea').filter({ hasText: label }) })
      .locator('input[type=radio]');

  await expect(numbers('How likely are you to recommend us?')).toHaveCount(11);
  await expect(numbers('How was the food?')).toHaveCount(5);

  for (const [word, name] of [
    ['nps', 'Opinion'],
    ['terms', 'I agree to the terms'],
  ] as const) {
    await lastLine(p).click();
    await p.keyboard.type('/' + word);
    await expect(p.getByRole('option').first()).toBeVisible();
    await p.keyboard.press('Enter');
    await expect.poll(() => caret(p)).toContain('[' + name);
  }

  await expect(button(p, 'Question type, Consent')).toBeVisible();
  await mode(p, 'Preview');
  const form = p.locator('form').first();
  await expect(form.getByText('10', { exact: true })).toHaveCount(2);
  await form.getByText('No', { exact: true }).click();
  await form.getByRole('button', { name: /submi/i }).click();
  await expect(form.locator('[data-invalid=true]').first()).toBeVisible();
});

test('a new form says how to start, and Add option has room', async ({
  page: p,
}) => {
  await open(p, BLANK);

  await expect
    .poll(() =>
      lastLine(p).evaluate((el) => getComputedStyle(el, '::before').content),
    )
    .toBe('"Write, or press / to add"');

  await open(p, 'example=reader');

  const option = writing(p)
    .locator('[data-question]')
    .filter({ hasText: 'How do you read?' })
    .getByRole('button', { name: 'Add option' });

  await question(p, 'How do you read?').click();
  await expect(option).toBeVisible();
  const { y, height } = await rect(option);

  const next = await writing(p)
    .locator('textarea[data-part=label]')
    .evaluateAll(
      (els, y) =>
        Math.min(
          ...els
            .map((el) => el.getBoundingClientRect().top)
            .filter((top) => top > y),
        ),
      y,
    );

  expect(next - y - height).toBeGreaterThan(6);
});

test('a link added while writing is kept, with the words around it', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=class&view=writing');
  const text = writing(p).getByText('A two-hour studio class');
  await expect(text).toBeVisible();

  const word = await text.evaluate((el) => {
    const nodes = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const node = nodes.nextNode()!;
    const at = node.textContent!.indexOf('studio');
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, at + 6);
    const box = range.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  });

  await p.mouse.dblclick(word.x, word.y);
  await p.keyboard.press('ControlOrMeta+k');
  await p.keyboard.type('https://example.com/z');
  await p.keyboard.press('Enter');
  const link = writing(p).getByRole('link', { name: 'studio' });
  await expect(link).toHaveAttribute('href', /example\.com\/z/);

  await p.keyboard.press('ArrowRight');
  await p.keyboard.type(' KEPT');
  await button(p, 'Preview').click();
  const form = p.locator('form').first();

  await expect(form.getByRole('link', { name: 'studio' })).toHaveAttribute(
    'rel',
    'noopener noreferrer nofollow',
  );

  await expect(form).toContainText('KEPT');

  await button(p, 'Design').click();
  await expect(p.getByText('Invalid or unsupported content')).toHaveCount(0);
});

test('/heading makes a heading that respondents see as one', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=dinner&view=writing');
  await writing(p).getByRole('heading', { name: 'Thanks for' }).click();
  await p.keyboard.press('ControlOrMeta+ArrowRight');
  await p.keyboard.press('Enter');
  await p.keyboard.type('/heading');
  await p.keyboard.press('Enter');
  await p.keyboard.type('About you');

  await expect(
    writing(p).getByRole('heading', { name: 'About you' }),
  ).toBeVisible();

  await button(p, 'Preview').click();

  await expect(
    p.locator('form').getByRole('heading', { name: 'About you' }),
  ).toBeVisible();
});
