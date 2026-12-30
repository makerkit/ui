import { expect, test, type Page } from '@playwright/test';
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });

const writing = (p: Page) => p.getByRole('region', { name: 'Writing surface' });
const canvas = (p: Page) => p.getByLabel('Editing surface');
const undo = (p: Page) => p.keyboard.press('ControlOrMeta+z');

const layer = (p: Page, id: string) =>
  p.locator('nav[aria-label="Page outline"] [data-row="' + id + '"]');

async function mode(p: Page, name: string) {
  const tab = p
    .getByRole('navigation', { name: 'Studio mode' })
    .getByRole('button', { name, exact: true });

  await tab.click();
  await expect(tab).toHaveAttribute('aria-pressed', 'true');
}

type Block = {
  id: string;
  name?: string;
  style?: Record<string, unknown>;
  children?: Block[];
};

type Saved = {
  definition: {
    steps: {
      fields: { id: string; label: string; required?: boolean }[];
      layout: { type: string; text?: string }[];
    }[];
  };
  design: { layouts: Record<string, Block[]> };
};

const HEADING = ['About this guest', 'Who is number two?', 'About this guest'];
const OWN = 'The second guest sits by the window.';
const LABELS = ['Full name', 'Second name', 'Full name'];

/** Open the guests form as an older version may have saved it: linked copies
 * whose names, heading, text, question and look already differ. */
async function open(p: Page, view: 'writing' | 'design') {
  const url = '/form-studio?example=guests&view=';
  await p.goto(url + 'design');
  await expect(canvas(p).locator('[data-stage]')).toBeVisible();

  // Any edit makes the example save itself.
  await layer(p, 'title').locator('[data-row-main]').click();
  await p.getByLabel('Text size value', { exact: true }).fill('31');

  const key = () =>
    p.evaluate(() =>
      Object.keys(localStorage).find((k) =>
        localStorage.getItem(k)!.includes('guestName2'),
      ),
    );

  await expect.poll(key, { timeout: 15_000 }).toBeTruthy();

  await p.evaluate(
    ({ key, heading, text, label }) => {
      const saved = JSON.parse(localStorage.getItem(key)!) as Saved;
      const [step] = saved.definition.steps;
      const field = step!.fields.find((f) => f.id === 'guestName2')!;
      Object.assign(field, { label, required: false });

      const nth = (start: string, n: number) =>
        step!.layout.filter((x) => x.text?.startsWith(start))[n]!;

      nth('We’ll print', 1).text = text;
      nth('About this guest', 1).text = heading;

      const visit = (block: Block) => {
        if (block.id === 'guest-title2') block.style = { size: 27 };
        block.children?.forEach(visit);
      };

      Object.values(saved.design.layouts).flat().forEach(visit);
      localStorage.setItem(key, JSON.stringify(saved));
    },
    { key: (await key())!, heading: HEADING[1]!, text: OWN, label: LABELS[1]! },
  );

  await p.goto(url + view);
}

const ids = ['1', '2', '3'];

const block = (p: Page, id: string) =>
  writing(p).locator(`[data-block="${id}"]`);

/** What each copy says, questions and their options included. */
const read = (p: Page) =>
  Promise.all(
    ids.map((n) =>
      block(p, 'guest' + n).evaluate((el) => {
        const words = [...el.querySelectorAll('p,h1,h2,h3,textarea')];

        return words
          .filter((x) => !x.closest('[data-chrome]'))
          .map((x) =>
            x instanceof HTMLTextAreaElement ? '? ' + x.value : x.textContent!,
          )
          .filter((x) => x && x !== '? ');
      }),
    ),
  );

/** Mark every block, to notice one that is thrown away and built again. */
async function mark(p: Page) {
  await writing(p).evaluate((el) => {
    for (const x of el.querySelectorAll('[data-block]'))
      Reflect.set(x, 'kept', true);
  });

  return () =>
    writing(p).evaluate((el) =>
      [...el.querySelectorAll<HTMLElement>('[data-block]')].flatMap((x) =>
        Reflect.get(x, 'kept') ? [] : [x.dataset.block],
      ),
    );
}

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

    const s = window.getSelection()!;

    const from =
      s.focusNode instanceof Element ? s.focusNode : s.focusNode?.parentElement;

    const row = from?.closest('p,h1,h2,h3');
    if (!row) return '';
    const before = document.createRange();
    before.selectNodeContents(row);
    before.setEnd(s.focusNode!, s.focusOffset);
    const at = before.toString().length;
    return row.textContent!.slice(0, at) + '|' + row.textContent!.slice(at);
  });

async function expectNames(p: Page) {
  for (const [i, name] of ['First', 'Second', 'Third'].entries())
    await expect(layer(p, 'guest' + (i + 1))).toContainText(name + ' guest');
}

const errors = new WeakMap<Page, string[]>();

test.beforeEach(({ page: p }) => {
  const list: string[] = [];
  errors.set(p, list);
  p.on('pageerror', (e) => list.push(e.message));
  p.on('dialog', (d) => void d.accept());
});

test.afterEach(({ page: p }) => expect(errors.get(p)).toEqual([]));

test('writing in one copy reaches the others and keeps what is theirs', async ({
  page: p,
}) => {
  await open(p, 'writing');
  await expect(block(p, 'guest3')).toBeVisible();
  const start = await read(p);

  expect(start[1]).toEqual(
    expect.arrayContaining([HEADING[1], OWN, '? ' + LABELS[1]]),
  );

  expect(start[0]).toEqual(start[2]);
  const added = await mark(p);

  /** One edit, seen in every copy, then taken back in one step. */
  async function check(edit: () => Promise<void>, expected: string[][]) {
    await edit();
    await expect.poll(() => read(p)).toEqual(expected);
    expect(await added()).toEqual([]);
    await undo(p);
    await expect.poll(() => read(p)).toEqual(start);
    expect(await added()).toEqual([]);
  }

  const swap = (from: string, to: string, copies: readonly string[] = ids) =>
    start.map((words, i) =>
      words.map((w) => (copies.includes(ids[i]!) ? w.replace(from, to) : w)),
    );

  // The middle of a sentence. The second copy has a text of its own, so only
  // the third one shows the same.
  const note = block(p, 'guest-text1');

  await check(
    async () => {
      await note.click();

      await note.evaluate((el) => {
        const node = el.querySelector('[data-lexical-text]')!.firstChild!;
        window.getSelection()!.collapse(node, 'We’ll print the '.length);
      });

      await p.keyboard.type('full ', { delay: 30 });
      await expect.poll(() => caret(p)).toContain('We’ll print the full |name');
    },
    swap('the name', 'the full name'),
  );

  // Bold for one word. Only the look of that text changes.
  const bold = writing(p).locator('strong');

  await note.evaluate((el) => {
    const node = el.querySelector('[data-lexical-text]')!.firstChild!;
    window.getSelection()!.setBaseAndExtent(node, 6, node, 11);
  });

  await p.keyboard.press('ControlOrMeta+b');
  await expect(bold).toHaveText(['print', 'print']);
  await undo(p);
  await expect(bold).toHaveCount(0);
  await expect.poll(() => read(p)).toEqual(start);

  // The heading of the first guest, then the one of the second. Neither edit
  // turns one into the other.
  for (const [n, from, copies] of [
    ['1', HEADING[0]!, ['1', '3']],
    ['2', HEADING[1]!, ['2']],
  ] as const) {
    const heading = block(p, 'guest-title' + n);

    await check(
      async () => {
        await heading.click();
        await p.keyboard.press('ControlOrMeta+ArrowRight');
        await p.keyboard.type(' now', { delay: 30 });
        await expect.poll(() => caret(p)).toBe(from + ' now|');
      },
      swap(from, from + ' now', copies),
    );
  }

  // The same for the label of their question.
  const label = block(p, 'guestName1').locator('textarea').first();

  await check(
    async () => {
      await label.click();
      await label.press('ControlOrMeta+ArrowRight');
      await p.keyboard.type(' please', { delay: 30 });
      await expect.poll(() => caret(p)).toBe('Full name please|');
    },
    swap('Full name', 'Full name please'),
  );

  const second = block(p, 'guestName2').locator('textarea').first();

  await check(
    async () => {
      await second.click();
      await second.press('ControlOrMeta+ArrowRight');
      await p.keyboard.type(' please', { delay: 30 });
      await expect.poll(() => caret(p)).toBe('Second name please|');
    },
    swap('Second name', 'Second name please'),
  );

  // An option they all share.

  const option = block(p, 'diet1')
    .locator('textarea')
    .filter({ hasText: 'Vegan' });

  await check(
    async () => {
      await option.click();
      await option.press('ControlOrMeta+ArrowRight');
      await p.keyboard.type(' food', { delay: 30 });
      await expect.poll(() => caret(p)).toBe('Vegan food|');
    },
    swap('Vegan', 'Vegan food'),
  );

  // A question of its own in every copy: a new line, then the question.
  const count = () =>
    Promise.all(
      ids.map((n) =>
        block(p, 'guest' + n)
          .locator('[data-block]')
          .count(),
      ),
    );

  const before = await count();
  const more = before.map((n) => n + 1);

  await label.click();
  await label.press('ControlOrMeta+ArrowRight');
  await p.keyboard.press('Enter');
  await expect.poll(count).toEqual(more);
  await p.keyboard.type('/email');
  await p.keyboard.press('Enter');
  await expect.poll(() => caret(p)).toBe('[Email]');

  const grown = start.map((words, i) => {
    const at = words.indexOf('? ' + LABELS[i]);
    return words.toSpliced(at + 1, 0, '? Email');
  });

  await expect.poll(() => read(p)).toEqual(grown);

  // Only the new blocks are new.
  expect(await added()).toHaveLength(3);

  // Each of the two steps leaves every copy at once, and comes back so.
  await undo(p);
  await expect.poll(() => read(p)).toEqual(start);
  await expect.poll(count).toEqual(more);
  await undo(p);
  await expect.poll(count).toEqual(before);
  await expect.poll(() => read(p)).toEqual(start);
  await p.keyboard.press('ControlOrMeta+Shift+z');
  await expect.poll(count).toEqual(more);
  await p.keyboard.press('ControlOrMeta+Shift+z');
  await expect.poll(() => read(p)).toEqual(grown);

  // Answers are separate, and Preview shows all of it.
  await mode(p, 'Preview');
  const form = p.locator('form').first();
  const names = form.getByRole('textbox', { name: /Full name|Second name/ });
  await expect(names).toHaveCount(3);
  await expect(form.locator('input[type=email]')).toHaveCount(3);
  await expect(form).toContainText(OWN);
  await names.nth(0).fill('Ada');
  await names.nth(1).fill('Grace');
  await expect(names.nth(0)).toHaveValue('Ada');
  await expect(names.nth(1)).toHaveValue('Grace');
  await expect(names.nth(2)).toHaveValue('');
  await mode(p, 'Design');
  await expectNames(p);
});

test('a design edit reaches the others until a copy is unlinked', async ({
  page: p,
}) => {
  await open(p, 'design');

  const board = (id: string) =>
    canvas(p).locator('[data-page] [data-block="' + id + '"]');

  const look = (name: string, property: string) =>
    Promise.all(
      ids.map((n) =>
        board(name + n).evaluate(
          (el, key) => getComputedStyle(el).getPropertyValue(key),
          property,
        ),
      ),
    );

  const choose = (id: string) =>
    layer(p, id).locator('[data-row-main]').click();

  await button(p, 'Desktop canvas').click();
  await expect(board('guest3')).toBeVisible();
  const gap = await look('guest', 'row-gap');
  const headings = await board('guest-title2').textContent();
  expect(headings).toContain(HEADING[1]);

  await choose('guest1');
  await p.getByLabel('Gap value', { exact: true }).fill('41');

  await expect
    .poll(() => look('guest', 'row-gap'))
    .toEqual(['41px', '41px', '41px']);

  await expectNames(p);
  await expect(board('guest-title2')).toContainText(HEADING[1]!);
  await button(p, 'Undo').click();
  await expect.poll(() => look('guest', 'row-gap')).toEqual(gap);

  // The second heading has a size of its own, also after the first gets one.
  const heading = await look('guest-title', 'font-size');
  expect(heading[1]).toBe('27px');
  await choose('guest-title1');
  await p.getByLabel('Text size value', { exact: true }).fill('35');

  await expect
    .poll(() => look('guest-title', 'font-size'))
    .toEqual(['35px', '27px', '35px']);

  await button(p, 'Undo').click();
  await expect.poll(() => look('guest-title', 'font-size')).toEqual(heading);

  // Phones only.
  await button(p, 'Mobile canvas').click();
  await choose('guest1');
  await p.getByLabel('Gap value', { exact: true }).fill('9');

  await expect
    .poll(() => look('guest', 'row-gap'))
    .toEqual(['9px', '9px', '9px']);

  await button(p, 'Undo').click();
  await expect.poll(() => look('guest', 'row-gap')).not.toContain('9px');
  await button(p, 'Redo').click();

  await expect
    .poll(() => look('guest', 'row-gap'))
    .toEqual(['9px', '9px', '9px']);

  await button(p, 'Desktop canvas').click();
  await expect.poll(() => look('guest', 'row-gap')).toEqual(gap);

  // Respondents get the same.
  await mode(p, 'Preview');

  for (const [device, value] of [
    ['Mobile', '9px'],
    ['Desktop', gap[0]!],
  ] as const) {
    await button(p, device).click();
    const form = p.locator('[data-form-size=' + device.toLowerCase() + ']');

    for (const n of ids)
      await expect(form.locator('[data-layout=guest' + n + ']')).toHaveCSS(
        'row-gap',
        value,
      );
  }

  await mode(p, 'Design');

  // An unlinked copy keeps its design, and stops following.
  await button(p, 'Mobile canvas').click();
  await choose('guest2');
  await button(p, 'Unlink').click();

  await expect
    .poll(() => look('guest', 'row-gap'))
    .toEqual(['9px', '9px', '9px']);

  await choose('guest1');
  await p.getByLabel('Gap value', { exact: true }).fill('33');

  await expect
    .poll(() => look('guest', 'row-gap'))
    .toEqual(['33px', '9px', '33px']);

  await expectNames(p);
  await expect(board('guest-title2')).toContainText(HEADING[1]!);
  await choose('guest2');
  await p.getByLabel('Gap value', { exact: true }).fill('5');

  await expect
    .poll(() => look('guest', 'row-gap'))
    .toEqual(['33px', '5px', '33px']);
});
