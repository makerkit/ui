import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Locator, type Page } from '@playwright/test';
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

type Point = { x: number; y: number };

const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });

const canvas = (p: Page) => p.getByLabel('Editing surface');

const board = (p: Page, id: string) =>
  canvas(p).locator('[data-page] [data-block="' + id + '"]');

async function open(p: Page, example: string, view = 'Desktop') {
  await p.goto('/form-studio?example=' + example + '&view=design');
  await expect(canvas(p).locator('[data-stage]')).toBeVisible();
  if (view) await button(p, view + ' canvas').click();
}

async function rectOf(target: Locator) {
  const r = await target.boundingBox();
  if (!r) throw Error('Nothing to measure');
  return r;
}

/** Where every block is, relative to the page it belongs to. */
function layoutOf(p: Page, root: string) {
  return p.evaluate((selector) => {
    const page = document.querySelector<HTMLElement>(selector)!;
    const zoom = page.getBoundingClientRect().width / page.offsetWidth;
    const from = page.getBoundingClientRect();

    return Object.fromEntries(
      [...page.querySelectorAll<HTMLElement>('[data-layout]')].map((el) => {
        const r = el.getBoundingClientRect();

        return [
          el.dataset.layout!,
          [r.left - from.left, r.top - from.top, r.width, r.height].map((n) =>
            Math.round(n / zoom),
          ),
        ];
      }),
    );
  }, root);
}

type Layout = Awaited<ReturnType<typeof layoutOf>>;

function expectSame(actual: Layout, expected: Layout, slack = 1) {
  // A preview cannot know the IDs of columns the drop will create.
  expect(Object.keys(actual)).toEqual(
    expect.arrayContaining(Object.keys(expected)),
  );

  for (const [id, rect] of Object.entries(expected))
    for (const [i, n] of rect.entries())
      expect(
        Math.abs(actual[id]![i]! - n),
        id + ' ' + ['left', 'top', 'width', 'height'][i],
      ).toBeLessThanOrEqual(slack);
}

const page = '[data-stage]';
const preview = '[data-drag-preview] > :first-child';

/** Record every change of drop target, as the author sees it move. */
async function watch(p: Page) {
  await p.evaluate(() => {
    const log: string[] = [];
    Reflect.set(window, 'targets', log);

    new MutationObserver(() => {
      const next = document.documentElement.dataset.dropTarget;
      if (next && next !== log.at(-1)) log.push(next);
    }).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-drop-target'],
    });
  });

  return () => p.evaluate(() => Reflect.get(window, 'targets') as string[]);
}

async function grip(p: Page, id: string) {
  const el = board(p, id);
  await el.scrollIntoViewIfNeeded();
  const r = await rectOf(el);
  const name = canvas(p).locator('[data-drag-handle]');
  await p.mouse.move(r.x + r.width / 2, r.y + Math.min(8, r.height / 2));
  await p.mouse.move(r.x + r.width / 2 + 1, r.y + Math.min(9, r.height / 2));
  const handle = name.first();
  await expect(handle).toBeVisible();
  const box = await rectOf(handle);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function carry(p: Page, from: Point, to: Point, steps: number) {
  for (let i = 1; i <= steps; i++) {
    await p.mouse.move(
      from.x + ((to.x - from.x) * i) / steps,
      from.y + ((to.y - from.y) * i) / steps,
    );

    await p.evaluate(() => new Promise((done) => requestAnimationFrame(done)));
  }
}

/** Drag by the grip. Resolves once the preview shows the result. */
async function lift(
  p: Page,
  id: string,
  aim: () => Promise<Point>,
  steps = 12,
) {
  // Showing the grip may scroll, so aim afterwards.
  const from = await grip(p, id);
  const to = await aim();
  await p.mouse.move(from.x, from.y);
  await p.mouse.down();
  await carry(p, from, to, steps);
}

/** Drop, and prove the page became what the preview promised. */
async function drop(p: Page) {
  await expect(p.locator('[data-drag-preview]')).toBeVisible();
  const promised = await layoutOf(p, preview);
  await p.mouse.up();
  await expect(p.locator('[data-drag-preview]')).toHaveCount(0);
  await expect(p.locator('[data-drag-ghost]')).toHaveCount(0);
  expectSame(await layoutOf(p, page), promised);
}

/** A point inside a block, as a share of its width and height. */
async function at(p: Page, id: string, x: number, y: number) {
  const r = await rectOf(board(p, id));
  return { x: r.x + r.width * x, y: r.y + r.height * y };
}

const parentOf = (p: Page, id: string) =>
  board(p, id).evaluate(
    (el) =>
      el.parentElement!.closest<HTMLElement>('[data-block]')?.dataset.block ??
      null,
  );

/** Blocks directly inside a block, or at the root of the page. */
const inside = (p: Page, id?: string) =>
  p.evaluate((name) => {
    const stage = document.querySelector('[data-stage]')!;

    const root = name
      ? stage.querySelector('[data-block="' + name + '"]')!
      : stage;

    return [...root.querySelectorAll<HTMLElement>('[data-block]')]
      .filter(
        (el) => (el.parentElement!.closest('[data-block]') ?? stage) === root,
      )
      .map((el) => el.dataset.block!);
  }, id);

const layer = (p: Page, id: string) =>
  p.locator('nav[aria-label="Page outline"] [data-row="' + id + '"]');

const selected = (p: Page) =>
  p
    .locator('nav[aria-label="Page outline"] [data-row]:not([data-within])')
    .filter({ has: p.locator('[data-row-main][aria-pressed=true]') })
    .evaluateAll((rows) => rows.map((el) => (el as HTMLElement).dataset.row));

async function choose(p: Page, id: string) {
  await layer(p, id).locator('[data-row-main]').click();
  await expect(p.getByRole('toolbar', { name: /^Selected: / })).toBeVisible();
}

async function menu(p: Page, action: string) {
  await canvas(p).locator('[aria-haspopup=menu]').click();
  await p.getByRole('menuitem', { name: action }).click();
}

/** Open a section of the inspector. */
async function section(p: Page, name: string) {
  const heading = button(p, name);

  if ((await heading.getAttribute('aria-expanded')) === 'false')
    await heading.click();
}

const row = (p: Page, name: string) =>
  p
    .getByRole('navigation', { name: 'Page outline' })
    .getByRole('button', { name: 'Select ' + name, exact: true });

const part = (p: Page, name: string) =>
  p.getByRole('group', { name: 'Part' }).getByRole('button', { name });

/** What a respondent gets, measured from the first block of the form. */
async function published(p: Page, device: string, first: string) {
  await button(p, 'Preview').click();
  await button(p, device).click();
  await expect(p.locator('[data-form-size]')).toBeVisible();

  const found = await layoutOf(
    p,
    '[data-form-size=' + device.toLowerCase() + ']',
  );

  await button(p, 'Design').click();
  await expect(canvas(p).locator('[data-stage]')).toBeVisible();
  return fromFirst(found, first);
}

function fromFirst(found: Layout, first: string): Layout {
  const [x, y] = found[first]!;

  return Object.fromEntries(
    Object.entries(found).map(([id, [left, top, w, h]]) => [
      id,
      [left! - x!, top! - y!, w!, h!],
    ]),
  );
}

test.afterEach(async ({ page: p }) => {
  expect((await p.pageErrors()).map((e) => e.message)).toEqual([]);
});

test('a question moves into another column and undo puts it back', async ({
  page: p,
}) => {
  await open(p, 'reader');
  const id = 'favourite';
  const before = await layoutOf(p, page);

  await lift(p, id, () => at(p, 'caption', 0.3, 0.7));
  await drop(p);
  expect(await parentOf(p, id)).toBe(await parentOf(p, 'plate'));

  await button(p, 'Undo').click();
  expect(await parentOf(p, id)).toBeNull();
  expectSame(await layoutOf(p, page), before);
});

test('a paragraph lands beside an image as a column of its own', async ({
  page: p,
}) => {
  await open(p, 'reader');
  await lift(p, 'intro', () => at(p, 'plate', 0.99, 0.5));
  await drop(p);
  const picture = await rectOf(board(p, 'plate'));
  const words = await rectOf(board(p, 'intro'));
  expect(words.x).toBeGreaterThan(picture.x + picture.width);
  expect(Math.abs(words.y - picture.y)).toBeLessThan(3);
  await button(p, 'Undo').click();
  expect(await inside(p)).toContain('intro');
});

test('a section moves into another section, with everything in it', async ({
  page: p,
}) => {
  await open(p, 'large');
  const inner = await inside(p, 's0_1');
  await lift(p, 's0_1', () => at(p, 'c0_0', 0.5, 1.1));
  await drop(p);
  expect(await parentOf(p, 's0_1')).toBe('s0_0');
  expect(await inside(p, 's0_1')).toEqual(inner);
});

test('several blocks move to another page together', async ({ page: p }) => {
  await open(p, 'large');
  await choose(p, 't0');

  await layer(p, 'i0')
    .locator('[data-row-main]')
    .click({ modifiers: ['Meta'] });

  await expect.poll(() => selected(p)).toEqual(['t0', 'i0']);
  // Folding the first page brings the second one within reach.
  const pages = p.locator('nav[aria-label="Page outline"] > [data-page]');

  for (const id of ['s0_0', 's0_1', 's0_2', 's0_3', 's0_4'])
    await layer(p, id).locator('[aria-expanded]').click();

  const row = layer(p, 'i0');
  await row.hover();
  const from = await rectOf(row.locator('[data-drag-handle]'));
  const to = await rectOf(layer(p, 't1'));
  const start = { x: from.x + 8, y: from.y + 8 };
  await p.mouse.move(start.x, start.y);
  await p.mouse.down();
  await carry(p, start, { x: to.x + 60, y: to.y + 3 }, 15);
  await expect(p.locator('[data-drag-mark=line]')).toBeVisible();
  await p.mouse.up();

  await expect(pages.nth(1).locator('[data-row]').nth(1)).toHaveAttribute(
    'data-row',
    't0',
  );

  await expect(pages.nth(1).locator('[data-row]').nth(2)).toHaveAttribute(
    'data-row',
    'i0',
  );

  await expect.poll(() => selected(p)).toEqual(['t0', 'i0']);
  expect((await inside(p)).slice(0, 3)).toEqual(['t0', 'i0', 't1']);
  await button(p, 'Undo').click();
  await expect.poll(() => selected(p)).toEqual(['t0', 'i0']);
  expect((await inside(p)).slice(0, 3)).toEqual(['t0', 'i0', 's0_0']);
});

test('a nested block moves out to the page', async ({ page: p }) => {
  await open(p, 'reader');
  await lift(p, 'reading-text', () => at(p, 'rule', 0.4, 6));
  await drop(p);
  expect(await parentOf(p, 'reading-text')).toBeNull();
  expect((await inside(p)).indexOf('reading-text')).toBe(4);
});

test('undo returns the structure, the selection and the scroll position', async ({
  page: p,
}) => {
  await open(p, 'large');
  await board(p, 's0_2').scrollIntoViewIfNeeded();
  await board(p, 'q0_2b').click({ position: { x: 4, y: 2 } });
  await expect.poll(() => selected(p)).not.toEqual([]);
  const before = { ids: await selected(p), layout: await layoutOf(p, page) };
  await lift(p, 'q0_2b', () => at(p, 'q0_2d', 0.5, 0.9));
  await drop(p);
  const top = () => canvas(p).evaluate((el) => el.scrollTop);
  const scrolled = await top();
  expect(await parentOf(p, 'q0_2b')).toBe('c0_2-2');
  await canvas(p).evaluate((el) => el.scrollTo(0, 0));
  await button(p, 'Undo').click();
  expect(await parentOf(p, 'q0_2b')).toBe('c0_2-1');
  expect(await selected(p)).toEqual(before.ids);
  expectSame(await layoutOf(p, page), before.layout);
  expect(Math.abs((await top()) - scrolled)).toBeLessThan(80);
});

test('Escape, a release outside and a refused target change nothing', async ({
  page: p,
}) => {
  await open(p, 'reader');
  const before = await layoutOf(p, page);

  await lift(p, 'favourite', () => at(p, 'plate', 0.5, 0.2));
  await expect(p.locator('[data-drag-preview]')).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(p.locator('[data-drag-ghost]')).toHaveCount(0);
  await p.mouse.up();
  expectSame(await layoutOf(p, page), before);

  await lift(p, 'favourite', async () => ({ x: 700, y: -40 }));
  await p.mouse.up();
  await expect(p.locator('[data-drag-ghost]')).toHaveCount(0);
  expectSame(await layoutOf(p, page), before);
  await expect(button(p, 'Undo')).toBeDisabled();
});

test('the target changes once per boundary at any speed', async ({
  page: p,
}) => {
  await open(p, 'reader');
  const targets = await watch(p);
  const runs: string[][] = [];

  for (const steps of [6, 25, 90]) {
    const seen = (await targets()).length;
    await lift(p, 'letter', () => at(p, 'reading-text', 0.5, 0.3), steps);

    await carry(
      p,
      await at(p, 'plate', 0.5, 0.2),
      await at(p, 'plate', 0.5, 0.2),
      1,
    );

    await p.keyboard.press('Escape');
    await p.mouse.up();
    runs.push((await targets()).slice(seen));
  }

  for (const run of runs) {
    // The same place never comes back during a straight move.
    expect(new Set(run).size, run.join(' > ')).toBe(run.length);
    expect(run.length).toBeLessThan(14);
  }

  // A still hand on an edge does not flicker either.
  await lift(p, 'letter', () => at(p, 'reading-text', 0.5, 0.5), 25);
  const settled = (await targets()).length;
  const point = await at(p, 'reading-text', 0.5, 0.5);

  for (let i = 0; i < 20; i++)
    await p.mouse.move(point.x + (i % 2), point.y + (i % 3) - 1);

  await p.waitForTimeout(100);
  expect((await targets()).length - settled).toBeLessThanOrEqual(1);
  await p.keyboard.press('Escape');
  await p.mouse.up();
});

test('blocks move by keyboard alone', async ({ page: p }) => {
  await open(p, 'reader');
  await choose(p, 'favourite');
  const move = p.getByRole('button', { name: /^Move Which piece/ });
  await move.press(' ');
  await p.keyboard.press('ArrowUp');
  await p.keyboard.press('ArrowUp');
  await p.keyboard.press('Escape');
  expect(await parentOf(p, 'favourite')).toBeNull();
  await move.press(' ');
  await p.keyboard.press('ArrowUp');
  await p.keyboard.press('Enter');
  const root = await inside(p);
  expect(root.indexOf('favourite')).toBe(root.indexOf('rule') - 1);
  await button(p, 'Undo').click();
  await expect.poll(() => selected(p)).toEqual(['favourite']);
});

test('new blocks drag in from the insert panel', async ({ page: p }) => {
  await open(p, 'reader');
  await button(p, 'Insert').click();
  const from = await rectOf(button(p, 'Short text'));
  const start = { x: from.x + 40, y: from.y + 10 };
  await p.mouse.move(start.x, start.y);
  await p.mouse.down();
  await carry(p, start, await at(p, 'caption', 0.5, 0.7), 14);
  await expect(p.locator('[data-drag-preview]')).toBeVisible();
  await p.mouse.up();
  expect((await inside(p, 'spread-2')).length).toBe(3);
  await button(p, 'Undo').click();
  expect(await inside(p, 'spread-2')).toEqual(['plate', 'caption']);
});

test('smaller sizes differ without touching larger ones', async ({
  page: p,
}) => {
  await open(p, 'reader');
  const desktop = await layoutOf(p, page);

  await button(p, 'Mobile canvas').click();
  await choose(p, 'spread-2');
  await p.getByLabel('Order on mobile', { exact: true }).fill('-1');
  const moved = await layoutOf(p, page);
  expect(moved['spread-2']![1]).toBeLessThan(moved['spread-1']![1]!);

  await choose(p, 'caption');
  await menu(p, 'Hide on mobile');
  await expect(board(p, 'caption')).toHaveCount(0);

  await button(p, 'Tablet canvas').click();
  await choose(p, 'spread');
  await p.getByLabel('Width of column 1', { exact: true }).fill('40');
  await choose(p, 'plate');
  await p.getByLabel('Height value', { exact: true }).fill('120');

  const own = await layoutOf(p, page);
  expect(own.plate![3]).toBe(120);

  await button(p, 'Desktop canvas').click();
  expectSame(await layoutOf(p, page), desktop);

  // Every size is what respondents get, and the canvas says so too.
  for (const device of ['Desktop', 'Tablet', 'Mobile']) {
    await button(p, device + ' canvas').click();
    const drawn = fromFirst(await layoutOf(p, page), 'title');
    expectSame(await published(p, device, 'title'), drawn);
  }

  // One property at a time goes back to what it inherits.
  await button(p, 'Tablet canvas').click();
  await choose(p, 'plate');
  await button(p, 'Reset height').click();
  expect((await layoutOf(p, page)).plate![3]).toBe(260);
  await choose(p, 'spread');

  await expect(p.getByLabel('Width of column 1', { exact: true })).toHaveValue(
    '40',
  );

  await button(p, 'Mobile canvas').click();
  await choose(p, 'spread-2');
  await button(p, 'Reset order on mobile').click();
  const back = await layoutOf(p, page);
  expect(back['spread-2']![1]).toBeGreaterThan(back['spread-1']![1]!);
  await expect(board(p, 'caption')).toHaveCount(0);
});

test('a picture alone in its column changes place from its own settings', async ({
  page: p,
}) => {
  await p.goto('/form-studio?template=Workshop registration&view=design');
  await button(p, 'Mobile canvas').click();
  await choose(p, 'art');
  const before = await layoutOf(p, page);
  expect(before.art![1]).toBeGreaterThan(before.copy![1]!);
  await p.getByLabel('Order on mobile', { exact: true }).fill('-2');
  const after = await layoutOf(p, page);
  expect(after.art![1]).toBeLessThan(after.copy![1]!);

  // Dragging it back below the text moves its column, on mobile only.
  await lift(p, 'art', () => at(p, 'copy', 0.5, 0.97));
  await drop(p);
  expectSame(await layoutOf(p, page), before);
  expect(await selected(p)).toEqual(['art']);
  await button(p, 'Undo').click();
  expectSame(await layoutOf(p, page), after);
  await button(p, 'Desktop canvas').click();
  const desktop = await layoutOf(p, page);
  expect(desktop.art![0]).toBeGreaterThan(desktop.copy![0]!);
});

test('columns, pictures and sections resize directly', async ({ page: p }) => {
  await open(p, 'reader');
  await choose(p, 'spread');
  const rail = p.getByRole('slider', { name: 'Column widths', exact: true });
  const from = await rectOf(rail);
  const start = { x: from.x + 8, y: from.y + from.height / 2 };
  await p.mouse.move(start.x, start.y);
  await p.mouse.down();
  await carry(p, start, { x: start.x - 90, y: start.y }, 8);
  const live = await layoutOf(p, page);
  await p.mouse.up();
  expectSame(await layoutOf(p, page), live, 2);
  expect(live['spread-2']![2]).toBeGreaterThan(300);
  await rail.press('ArrowLeft');
  await button(p, 'Undo').click();
  expectSame(await layoutOf(p, page), live, 2);
  await button(p, 'Undo').click();
  expect((await layoutOf(p, page))['spread-2']![2]).toBeLessThan(260);

  await choose(p, 'plate');
  const height = canvas(p).getByRole('slider', { name: 'Height', exact: true });
  const grab = await rectOf(height);
  const at0 = { x: grab.x + grab.width / 2, y: grab.y + grab.height / 2 };
  await p.mouse.move(at0.x, at0.y);
  await p.mouse.down();
  await carry(p, at0, { x: at0.x, y: at0.y - 60 }, 6);
  await p.keyboard.press('Escape');
  await p.mouse.up();
  expect((await layoutOf(p, page)).plate![3]).toBe(260);
  await height.press('Shift+ArrowDown');
  expect((await layoutOf(p, page)).plate![3]).toBe(250);
});

test('every layer of a deep layout can be reached and changed', async ({
  page: p,
}) => {
  await open(p, 'reader');

  for (const id of [
    'story',
    'spread',
    'habits',
    'habit-columns',
    'pace',
    'plate',
  ])
    await choose(p, id);

  // Up from the question, one parent at a time.
  await choose(p, 'pace');
  await canvas(p).focus();
  const climbed: string[] = [];

  for (let i = 0; i < 6; i++) {
    await p.keyboard.press('Escape');

    climbed.push(
      (await p
        .getByRole('toolbar', { name: /^Selected: / })
        .getAttribute('aria-label', { timeout: 1000 }))!.slice(10),
    );
  }

  expect(climbed).toEqual([
    'Column 2',
    'Two questions',
    'Habits',
    'Column 1',
    'Two columns',
    'On reading',
  ]);
});

test('wrap, reorder and unwrap end where they started', async ({ page: p }) => {
  await open(p, 'reader');
  const before = await layoutOf(p, page);
  await choose(p, 'reading-text');
  await canvas(p).focus();
  await p.keyboard.press('Meta+g');
  await expect.poll(() => inside(p, 'spread-1')).toHaveLength(3);
  expect(await parentOf(p, 'reading-text')).not.toBe('spread-1');
  await p.keyboard.press('Meta+Shift+g');

  expect(await inside(p, 'spread-1')).toEqual([
    'reading',
    'reading-text',
    'habits',
  ]);

  await choose(p, 'reading-text');
  await canvas(p).focus();
  await p.keyboard.press('Alt+ArrowDown');

  expect(await inside(p, 'spread-1')).toEqual([
    'reading',
    'habits',
    'reading-text',
  ]);

  for (let i = 0; i < 3; i++) await button(p, 'Undo').click();
  expectSame(await layoutOf(p, page), before);
});

test.describe('touch', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test('a long press moves a block, a swipe scrolls', async ({ page: p }) => {
    await open(p, 'reader', '');
    const cdp = await p.context().newCDPSession(p);

    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: Point) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: at ? [at] : [],
      });

    await board(p, 'favourite').scrollIntoViewIfNeeded();
    const box = await rectOf(board(p, 'favourite'));
    const from = { x: box.x + 60, y: box.y + 8 };
    await touch('touchStart', from);
    await touch('touchMove', { x: from.x, y: from.y - 60 });
    await expect(p.locator('[data-drag-ghost]')).toHaveCount(0);
    await touch('touchEnd');
    await board(p, 'favourite').scrollIntoViewIfNeeded();
    const again = await rectOf(board(p, 'favourite'));
    const start = { x: again.x + 60, y: again.y + 8 };
    await touch('touchStart', start);
    await expect(p.locator('[data-drag-ghost]')).toBeVisible();
    const rule = await rectOf(board(p, 'rule'));

    for (let i = 1; i <= 10; i++)
      await touch('touchMove', {
        x: start.x,
        y: start.y + ((rule.y - 8 - start.y) * i) / 10,
      });

    await expect(p.locator('[data-drag-preview]')).toBeVisible();
    await touch('touchEnd');
    const root = await inside(p);
    expect(root.indexOf('favourite')).toBe(root.indexOf('rule') - 1);
  });

  test('outline and inspector work from their sheets', async ({ page: p }) => {
    await open(p, 'reader', '');
    await button(p, 'Pages and fields').tap();

    await p
      .getByRole('button', { name: 'Select Cover plate', exact: true })
      .tap();

    // Choosing a layer makes way for the canvas that shows it.
    await expect(p.getByRole('dialog')).toHaveCount(0);
    await button(p, 'Open inspector').tap();

    await p
      .getByRole('dialog')
      .getByLabel('Height value', { exact: true })
      .fill('200');

    await p.keyboard.press('Escape');
    expect((await layoutOf(p, page)).plate![3]).toBe(200);
  });
});

for (const theme of ['light', 'dark'])
  test(
    'Design has no accessibility violations, ' + theme,
    async ({ page: p }) => {
      await open(p, 'reader');

      if (theme === 'dark')
        await p.evaluate(async () => {
          document.documentElement.classList.add('dark');

          // Contrast is read from colors that may still be fading.
          await Promise.allSettled(
            document
              .getAnimations()
              .filter((a) => a instanceof CSSTransition)
              .map((a) => a.finished),
          );
        });

      await choose(p, 'plate');

      const found = await new AxeBuilder({ page: p })
        .include('[aria-label="Pages and blocks"]')
        .include('[aria-label="Editing surface"]')
        .include('[aria-label="Inspector"]')
        .analyze();

      expect(
        found.violations.map((v) => v.id + ' ' + v.nodes[0]?.target),
      ).toEqual([]);
    },
  );

test('padding, gaps and column widths change on the canvas', async ({
  page: p,
}) => {
  await open(p, 'reader');
  const before = await layoutOf(p, page);

  const handle = (name: string) =>
    canvas(p).getByRole('slider', { name, exact: true });

  /** Pull a handle, and prove the drop is what the gesture showed. */
  async function pull(name: string, x: number, y: number) {
    const r = await rectOf(handle(name));
    const from = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    await p.mouse.move(from.x, from.y);
    await p.mouse.down();
    await carry(p, from, { x: from.x + x, y: from.y + y }, 6);
    const live = await layoutOf(p, page);
    const value = Number(await handle(name).getAttribute('aria-valuenow'));
    await p.mouse.up();
    expectSame(await layoutOf(p, page), live);

    await expect(handle(name)).toHaveAttribute('aria-valuenow', value + '');
    return { live, value };
  }

  await choose(p, 'habits');
  await section(p, 'Spacing');
  const padded = await pull('Left padding', 20, 0);
  expect(padded.value).toBeGreaterThan(16);

  // Only the edge that was pulled moves.
  expect(padded.live['habit-columns']![0]! - padded.live.habits![0]!).toBe(
    before['habit-columns']![0]! - before.habits![0]! + padded.value - 16,
  );

  await expect(p.getByLabel('Padding top', { exact: true })).toHaveValue('16');

  await handle('Top padding').press('Shift+ArrowUp');
  await expect(p.getByLabel('Padding top', { exact: true })).toHaveValue('26');
  await button(p, 'Undo').click();
  await button(p, 'Undo').click();
  expectSame(await layoutOf(p, page), before);

  await choose(p, 'spread-1');
  const apart = await pull('Space between', 0, 18);

  const gap = (l: Layout) =>
    l['reading-text']![1]! - l.reading![1]! - l.reading![3]!;

  expect(gap(apart.live)).toBeGreaterThan(gap(before));
  await button(p, 'Undo').click();
  expectSame(await layoutOf(p, page), before);

  await choose(p, 'spread');
  const rail = handle('Column widths');
  await expect(rail).toHaveAttribute('aria-valuetext', '62%');
  await rail.press('ArrowRight');
  await rail.press('Shift+ArrowRight');
  await expect(rail).toHaveAttribute('aria-valuetext', '73%');
  await expect(rail).toBeFocused();
  const wide = await layoutOf(p, page);
  expect(wide['spread-1']![2]).toBeGreaterThan(before['spread-1']![2]!);
  expect(wide['spread-2']![2]).toBeLessThan(before['spread-2']![2]!);
});

test('a crop keeps its focal point, and one section can be shown alone', async ({
  page: p,
}) => {
  await open(p, 'reader');
  await choose(p, 'plate');

  await p
    .getByLabel('Image address', { exact: true })
    .fill('/images/posts/indie-hacker.webp');

  await expect(board(p, 'plate').locator('img')).toBeVisible();
  const focal = p.getByRole('button', { name: /^Focal point, / });

  const position = () =>
    board(p, 'plate')
      .locator('img')
      .evaluate((el) => getComputedStyle(el).objectPosition);

  const named = (x: number, y: number) =>
    'Focal point, ' + x + '% across, ' + y + '% down';

  await expect(focal).toHaveAccessibleName(named(50, 50));
  await focal.press('Shift+ArrowLeft');
  await focal.press('ArrowDown');
  await expect(focal).toHaveAccessibleName(named(40, 51));
  expect(await position()).toBe('40% 51%');

  const picture = await rectOf(board(p, 'plate').locator('img'));
  const r = await rectOf(focal);
  const from = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  await p.mouse.move(from.x, from.y);
  await p.mouse.down();

  await carry(
    p,
    from,
    { x: from.x + picture.width / 4, y: from.y - picture.height / 4 },
    6,
  );

  const live = await position();
  await p.mouse.up();

  await expect(focal).toHaveAccessibleName(
    /^Focal point, 6[45]% across, 2[56]%/,
  );

  expect(await position()).toBe(live);
  await button(p, 'Undo').click();
  expect(await position()).toBe('40% 51%');

  const before = await layoutOf(p, page);
  await choose(p, 'habit-columns');
  await button(p, 'Add column').click();
  await expect.poll(() => inside(p, 'habit-columns')).toHaveLength(3);
  await button(p, 'Undo').click();
  await expect.poll(() => inside(p, 'habit-columns')).toHaveLength(2);
  expectSame(await layoutOf(p, page), before);

  await choose(p, 'habits');
  await menu(p, 'Focus on this');
  await expect(board(p, 'title')).toHaveCount(0);
  await expect(board(p, 'plate')).toHaveCount(0);
  await expect(board(p, 'habit-columns')).toBeVisible();
  // Nothing is removed: the outline still lists it, and it comes back.
  await expect(layer(p, 'plate')).toBeVisible();
  await button(p, 'Show the whole page').click();
  expectSame(await layoutOf(p, page), before);
});

test('selection and drag stay fast with 100 questions', async ({ page: p }) => {
  await open(p, 'large');
  await choose(p, 's0_0');

  const select = await p.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    const times: number[] = [];

    for (const id of ['q0_1b', 'q0_3a', 's0_2', 'q0_4d', 't0', 'c0_1']) {
      const row = document.querySelector<HTMLElement>(
        '[data-row="' + id + '"] [data-row-main]',
      )!;

      const from = performance.now();
      row.click();
      await frame();
      await frame();
      times.push(performance.now() - from);
    }

    return times;
  });

  await lift(p, 'q0_0b', () => at(p, 'q0_0d', 0.5, 0.5), 5);

  await p.evaluate(() => {
    const frames: number[] = [];
    let last = performance.now();
    Reflect.set(window, 'frames', frames);

    const tick = (now: number) => {
      frames.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  });

  const from = await at(p, 'q0_0d', 0.5, 0.5);
  await carry(p, from, { x: from.x - 260, y: from.y - 260 }, 60);
  await carry(p, { x: from.x - 260, y: from.y - 260 }, from, 60);

  const frames = (
    await p.evaluate(() => Reflect.get(window, 'frames') as unknown as number[])
  ).sort((a, b) => a - b);

  await p.keyboard.press('Escape');
  await p.mouse.up();
  const share = (n: number) => frames[Math.floor(frames.length * n)]!;

  console.log(
    'select ms',
    select.map(Math.round).join(' '),
    '| drag frames ms p50',
    share(0.5).toFixed(1),
    'p95',
    share(0.95).toFixed(1),
    'max',
    frames.at(-1)!.toFixed(1),
  );

  expect(share(0.95)).toBeLessThan(50);
  expect(Math.max(...select)).toBeLessThan(500);
});

test('selecting on the canvas unfolds its page in the outline', async ({
  page: p,
}) => {
  await open(p, 'large');
  await layer(p, 's0_0').locator('[aria-expanded]').click();
  await button(p, 'Collapse page 1').click();
  await expect(layer(p, 't0')).toHaveCount(0);

  await board(p, 't0').click();
  await expect.poll(() => selected(p)).toEqual(['t0']);
  await expect(layer(p, 't0')).toBeInViewport();

  // It opens once for a new selection. Folding it again is up to the author.
  await button(p, 'Collapse page 1').click();
  await expect(layer(p, 't0')).toHaveCount(0);
});

test('pages reorder and layers rename in the outline', async ({ page: p }) => {
  await open(p, 'large');
  const nav = p.getByRole('navigation', { name: 'Page outline' });

  // The menu closes while the name field opens, and must not take its focus.
  await board(p, 'i0').click({ button: 'right', position: { x: 20, y: 8 } });
  await p.getByRole('menuitem', { name: 'Rename' }).click();
  await p.getByLabel('Name', { exact: true }).fill('Welcome note');
  await p.keyboard.press('Enter');
  await expect(layer(p, 'i0')).toContainText('Welcome note');
  await layer(p, 's0_0').locator('[data-row-main]').press('F2');
  await layer(p, 's0_0').getByLabel('Name').fill('First part');
  await p.keyboard.press('Enter');
  await expect(layer(p, 's0_0')).toContainText('First part');

  for (let i = 1; i <= 5; i++) await button(p, 'Collapse page ' + i).click();
  const grab = nav.getByRole('button', { name: 'Drag page Rooms' });
  await grab.hover();
  const from = await rectOf(grab);
  const to = await rectOf(nav.locator('[data-page=part3]'));
  const start = { x: from.x + 10, y: from.y + 10 };
  await p.mouse.move(start.x, start.y);
  await p.mouse.down();
  await carry(p, start, { x: start.x, y: to.y + to.height - 3 }, 10);
  await p.mouse.up();

  await expect
    .poll(() =>
      nav
        .locator('[data-page]')
        .evaluateAll((all) =>
          all.map((el) => (el as HTMLElement).dataset.page),
        ),
    )
    .toEqual(['part0', 'part2', 'part3', 'part1', 'part4']);
});

test('a linked section shares edits until one copy keeps its own', async ({
  page: p,
}) => {
  await open(p, 'guests');
  const copies = ['guest1', 'guest2', 'guest3'];

  const read = (what: 'paddingTop' | 'rowGap') =>
    Promise.all(
      copies.map((id) =>
        board(p, id).evaluate((el, key) => getComputedStyle(el)[key], what),
      ),
    );

  await choose(p, 'guest1');
  const pad = p.getByRole('slider', { name: 'Top padding', exact: true });
  await pad.press('Shift+ArrowUp');
  expect(new Set(await read('paddingTop')).size).toBe(1);

  // Sharing one setting leaves everything else about a copy alone.
  await expect(layer(p, 'guest2')).toContainText('Second guest');
  await expect(layer(p, 'guest3')).toContainText('Third guest');

  await button(p, 'Only here, gap').click();
  await p.getByLabel('Gap value', { exact: true }).fill('40');
  const [own, ...rest] = await read('rowGap');
  expect(own).toBe('40px');
  expect(rest).not.toContain('40px');
  await button(p, 'Only here, gap').click();
  expect(new Set(await read('rowGap')).size).toBe(1);
});

test('the menu moves a block to another page and undo returns it', async ({
  page: p,
}) => {
  await open(p, 'large');
  await board(p, 'i0').click({ button: 'right', position: { x: 20, y: 8 } });
  const to = p.getByRole('menuitem', { name: 'Move to page' });
  await to.press('ArrowRight');
  await p.getByRole('menuitem', { name: 'Rooms' }).click();
  await expect(p.locator('[data-page=part1] [data-row=i0]')).toBeVisible();
  await expect(board(p, 'i0')).toBeVisible();
  await button(p, 'Undo').click();
  await expect(p.locator('[data-page=part0] [data-row=i0]')).toBeVisible();
});

test('dragging across the page selects whole blocks', async ({ page: p }) => {
  await open(p, 'reader');
  const from = await at(p, 'title', 1, 0.1);
  await p.mouse.move(from.x + 20, from.y);
  await p.mouse.down();
  await carry(p, from, await at(p, 'intro', 0.6, 0.6), 8);
  await p.mouse.up();
  expect(await selected(p)).toEqual(['title', 'intro']);
  await p.keyboard.press('Escape');
});

test('a Writing drag stays inside the document while it scrolls', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=large&view=writing');
  const surface = p.getByRole('region', { name: 'Writing surface' });
  const block = surface.locator('[data-block="s0_1"]').first();
  await expect(block).toBeVisible();
  const box = await rectOf(surface);
  await block.hover({ position: { x: 8, y: 8 } });
  const handle = surface.locator('[data-drag-handle]:visible').first();
  const from = await rectOf(handle);
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  await p.mouse.move(start.x, start.y);
  await p.mouse.down();

  // Over its own place there is nothing to preview, so the block itself fades.
  await carry(p, start, { x: start.x + 20, y: start.y + 20 }, 4);

  expect(
    await p.evaluate(() => document.documentElement.dataset.dropTarget),
  ).toBe('stay');

  await expect(p.locator('[data-drag-ghost]')).toBeVisible();

  await expect(
    p.locator('[data-drag-preview] [style*="opacity: 0.4"]'),
  ).toHaveCount(1);

  const edge = { x: start.x + 60, y: box.y + box.height - 6 };
  await carry(p, start, edge, 10);
  const before = await surface.evaluate((el) => el.scrollTop);

  await expect
    .poll(() => surface.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(before + 600);

  // Far enough that the block's own place, which needs no preview, is gone.
  await p.mouse.move(edge.x, box.y + box.height / 2);
  await expect(p.locator('[data-drag-preview]')).toHaveCount(1);

  const seen = await p.evaluate(() => {
    const view = document.querySelector('[data-writing-scroll]')!;
    const real = view.querySelector('[data-stage]')!.getBoundingClientRect();
    const copy = document.querySelector('[data-drag-preview]')!;

    return {
      // Only what the scroller contains is clipped by it.
      clipped: view.contains((copy as HTMLElement).offsetParent),
      shift: Math.abs(copy.getBoundingClientRect().top - real.top),
    };
  });

  expect(seen.clipped).toBe(true);
  expect(seen.shift).toBeLessThanOrEqual(1);
  await p.keyboard.press('Escape');
  await p.mouse.up();
  await expect(p.locator('[data-drag-preview]')).toHaveCount(0);
});

test('the canvas copies, cuts, pastes and selects all by keyboard', async ({
  page: p,
}) => {
  await open(p, 'reader');
  const questions = canvas(p).locator('[data-stage] [data-question]');
  const roots = await inside(p);
  const count = await questions.count();
  await board(p, 'letter').click({ position: { x: 4, y: 2 } });
  await canvas(p).focus();
  await p.keyboard.press('ControlOrMeta+c');
  await p.keyboard.press('ControlOrMeta+v');
  await expect(questions).toHaveCount(count + 1);

  // The copy sits after the original, selected, with an identity of its own.
  const [copy] = await selected(p);
  expect(await inside(p)).toEqual([...roots, copy]);
  await canvas(p).focus();
  await p.keyboard.press('ControlOrMeta+x');
  await expect(questions).toHaveCount(count);
  // Taking a block away does not put the caret into the text beside it.
  await expect(canvas(p)).toBeFocused();
  await p.keyboard.press('ControlOrMeta+v');
  await expect(questions).toHaveCount(count + 1);
  await canvas(p).focus();
  await p.keyboard.press('ControlOrMeta+a');
  expect(await selected(p)).toHaveLength(roots.length + 1);
});

test('blocks already side by side are not made into columns again', async ({
  page: p,
}) => {
  await p.goto('/form-studio?view=design');
  await button(p, 'Desktop canvas').click();
  const before = await layoutOf(p, page);
  const [name, email, company] = ['name', 'email', 'company'];
  const bar = p.getByRole('toolbar', { name: 'Selected blocks' });

  const spot = {
    position: { x: 4, y: 4 },
    modifiers: ['ControlOrMeta' as const],
  };

  await board(p, name).click(spot);
  await board(p, email).click(spot);
  await expect(bar).toContainText('2 selected');
  await bar.getByRole('button', { name: 'Make columns' }).click();
  expectSame(await layoutOf(p, page), before);
  await expect(button(p, 'Undo')).toBeDisabled();

  // Taking a block out of its column leaves no blank one behind.
  await board(p, email).click(spot);
  await board(p, company).click(spot);
  await expect(bar).toContainText('2 selected');
  await bar.getByRole('button', { name: 'Make columns' }).click();
  await expect(button(p, 'Undo')).toBeEnabled();

  const blank = await canvas(p)
    .locator('[data-stage] [data-block]')
    .evaluateAll(
      (all) =>
        all.filter((el) => el.querySelector(':scope > [data-preview-empty]'))
          .length,
    );

  expect(blank).toBe(0);
  await button(p, 'Undo').click();
  expectSame(await layoutOf(p, page), before);
});

// The board and the respondent's page both mark a question this way.
const session = '[data-answer*=time]';
const person = '[data-answer*=name]';

/** How the parts of two questions are painted. */
function painted(p: Page, root: string) {
  return p.evaluate(
    ([root, session, person]) => {
      const names = [
        'font-size',
        'font-weight',
        'color',
        'background-color',
        'border-top-color',
        'border-top-left-radius',
        'padding-left',
      ];

      const scope = document.querySelector(root!)!;

      const read = (question: string, selector: string) => {
        const el = scope.querySelector(question + ' ' + selector);
        if (!el) throw Error('Missing ' + question + ' ' + selector);
        const css = getComputedStyle(el);

        // A zoomed preview draws a line in whole pixels of the screen.
        return [
          ...names.map((n) => n + ' ' + css.getPropertyValue(n)),
          'line ' + (parseFloat(css.borderTopWidth) > 2),
        ];
      };

      return {
        label: read(session!, 'legend'),
        help: read(session!, '[data-slot=field-description]'),
        choice: read(session!, '[data-option=time0]'),
        other: read(session!, '[data-option=time1]'),
        input: read(person!, 'input'),
      };
    },
    [root, session, person],
  );
}

test('every part of a question looks the same on the board and to respondents', async ({
  page: p,
}) => {
  test.slow();
  await open(p, 'class');

  async function style(size: number, color: string) {
    await p.getByLabel('Text size value', { exact: true }).fill(size + '');
    await p.getByLabel('Weight value', { exact: true }).fill('800');
    await p.getByLabel('Text color', { exact: true }).first().fill(color);
    await p.getByLabel('Background', { exact: true }).first().fill('#eef2ff');
    const more = button(p, 'Border and spacing…');
    if (await more.count()) await more.click();
    await p.getByLabel('Corner radius value', { exact: true }).fill('17');
    await p.getByLabel('Border value', { exact: true }).fill('3');
    await p.getByLabel('Border color', { exact: true }).fill('#0e7490');
    await p.getByLabel('Inner space value', { exact: true }).fill('9');
    await p.getByLabel('Minimum height value', { exact: true }).fill('52');
  }

  await row(p, 'Choose a session').click();
  await p.getByLabel('Description', { exact: true }).fill('Pick one');
  await style(21, '#aa0044');
  await part(p, 'Description').click();
  await style(13, '#166534');
  await part(p, 'Answers').click();
  await style(16, '#9a3412');
  await part(p, 'One choice').click();
  await style(24, '#6b21a8');
  await row(p, 'Your name').click();
  await part(p, 'Answer').click();
  await style(19, '#aa0044');

  // The last color fades in.
  await expect(canvas(p).locator(page + ' ' + person + ' input')).toHaveCSS(
    'border-top-color',
    'rgb(14, 116, 144)',
  );

  const board = await painted(p, page);
  expect(board.choice).toContain('font-size 24px');
  expect(board.other).toContain('font-size 16px');
  expect(board.input).toContain('line true');
  await button(p, 'Preview').click();
  await button(p, 'Desktop').click();

  // Otherwise the board could still be there and be compared with itself.
  await expect(canvas(p)).toHaveCount(0);
  await expect(p.locator('form ' + session)).toBeVisible();

  await expect(async () =>
    expect(await painted(p, 'form')).toEqual(board),
  ).toPass({ timeout: 10_000 });
});

test('a choice keeps its own look, and the states of the answer still show', async ({
  page: p,
}) => {
  await open(p, 'class');
  await row(p, 'Choose a session').click();
  await part(p, 'Answers').click();
  await p.getByLabel('Text size value', { exact: true }).fill('18');
  await p.getByLabel('Text color', { exact: true }).fill('#0e7490');

  const state = async (name: string) => {
    await p.getByRole('combobox', { name: 'State', exact: true }).click();
    await p.getByRole('option', { name, exact: true }).click();
  };

  await state('Selected');
  await p.getByLabel('Background', { exact: true }).fill('#ffeeaa');
  await state('Default');
  await part(p, 'One choice').click();
  await p.getByLabel('Text size value', { exact: true }).fill('26');
  await p.getByLabel('Background', { exact: true }).fill('#eeeeff');
  await button(p, 'Preview').click();
  await button(p, 'Desktop').click();
  const own = p.locator('form [data-option=time0]');
  const other = p.locator('form [data-option=time1]');
  await expect(own).toHaveCSS('font-size', '26px');
  await expect(other).toHaveCSS('font-size', '18px');

  // What the choice does not set still comes from the answer.
  await expect(own).toHaveCSS('color', 'rgb(14, 116, 144)');
  await expect(own).toHaveCSS('background-color', 'rgb(238, 238, 255)');
  await own.click();
  await expect(own).toHaveCSS('background-color', 'rgb(255, 238, 170)');
  await expect(own).toHaveCSS('font-size', '26px');

  // Required is a word of its own for a screen reader.
  await expect(
    p.getByRole('group', { name: 'Choose a session (required)' }),
  ).toBeVisible();
});

test('a range in the outline acts on everything it shows as selected', async ({
  page: p,
}) => {
  await open(p, 'class');
  const rows = p.locator('[aria-label="Page outline"] [data-row-main]');

  const names = () =>
    rows.evaluateAll((all) => all.map((el) => el.textContent));

  const before = await names();
  const last = 'Anything we should prepare for you?';
  await row(p, 'Your name').click();
  await row(p, last).click({ modifiers: ['Shift'] });
  const lit = ['Your name', 'Email address', 'Choose a session', last];

  for (const name of lit)
    await expect(row(p, name)).toHaveAttribute('aria-pressed', 'true');

  const [bar] = await p
    .getByRole('toolbar', { name: 'Selected blocks' })
    .allInnerTexts();

  expect(bar).toContain('4 selected');
  await expect(row(p, last)).toBeFocused();
  await p.keyboard.press('ControlOrMeta+d');

  await expect(async () =>
    expect((await names()).filter((n) => n.startsWith(last))).toHaveLength(2),
  ).toPass();

  await button(p, 'Undo').click();
  await expect.poll(names).toEqual(before);
  await row(p, 'Your name').click();
  await row(p, last).click({ modifiers: ['Shift'] });
  await p.keyboard.press('Backspace');
  for (const name of lit) await expect(row(p, name)).toHaveCount(0);
  await button(p, 'Undo').click();
  await expect.poll(names).toEqual(before);

  // Part of a section takes the part, not the section.
  await row(p, 'Choose a session').click();
  await row(p, 'How much have you painted?').click({ modifiers: ['Shift'] });

  await expect(row(p, 'Preferences')).toHaveAttribute('aria-pressed', 'false');
  await expect(row(p, last)).toHaveAttribute('aria-pressed', 'false');
  await p.keyboard.press('Backspace');
  await expect(row(p, 'How much have you painted?')).toHaveCount(0);
  await expect(row(p, last)).toHaveCount(1);
});

test('one control per setting, and Reset goes back to the real default', async ({
  page: p,
}) => {
  await open(p, 'class');
  await row(p, 'Your name').click();
  const size = p.getByLabel('Text size value', { exact: true });
  await expect(size).toHaveCount(1);
  await expect(size).toHaveValue('14');

  // The same order, whatever was clicked to get here.
  const order = () =>
    p
      .locator('[data-look]')
      .locator('xpath=../..')
      .locator('button[aria-expanded]')
      .evaluateAll((all) =>
        all
          .filter((el) => el.matches('section[aria-labelledby] > div > button'))
          .map((el) => el.textContent),
      );

  const sections = await order();

  expect(sections).toEqual([
    'Appearance',
    'Size and position',
    'Spacing',
    'Background and border',
    'Conditions',
    'Advanced',
  ]);

  await canvas(p)
    .locator(page + ' ' + person + ' input')
    .first()
    .click({ force: true });

  await expect(part(p, 'Answer')).toHaveAttribute('aria-pressed', 'true');
  expect(await order()).toEqual(sections);
  await part(p, 'Label').click();
  await size.fill('30');

  await expect(canvas(p).locator(page + ' ' + person + ' legend')).toHaveCSS(
    'font-size',
    '30px',
  );

  await button(p, 'Reset text size').click();
  await expect(size).toHaveValue('14');
  await expect(button(p, 'Reset text size')).toHaveCount(0);

  // Unset colors show what is on the page, or that there is none.
  const look = p.locator('[data-look]');
  await expect(look).toContainText(/Text color#[0-9A-F]{6}/);
  await expect(look).toContainText('BackgroundNone');

  const ink = await canvas(p)
    .locator(page + ' ' + person + ' legend')
    .evaluate((el) => {
      const pen = document.createElement('canvas').getContext('2d')!;
      pen.fillStyle = getComputedStyle(el).color;
      pen.fillRect(0, 0, 1, 1);
      return Array.from(pen.getImageData(0, 0, 1, 1).data).slice(0, 3);
    });

  const shown = await p.getByLabel('Text color', { exact: true }).inputValue();

  expect(
    [1, 3, 5].map((i) => Number.parseInt(shown.slice(i, i + 2), 16)),
  ).toEqual(ink);
});

test('the inspector shows names, not internal IDs, and one line of path', async ({
  page: p,
}) => {
  await open(p, 'class');
  await row(p, 'How much have you painted?').click();
  const inspector = p.getByLabel('Inspector', { exact: true });
  await expect(inspector).not.toContainText(/time\d|level\d/);
  await expect(p.getByText('Question ID')).toHaveCount(0);

  const path = p.getByRole('navigation', { name: 'Layer path' });
  expect((await rectOf(path)).height).toBeLessThan(24);
  const current = path.locator('[aria-current]');
  await expect(current).toHaveAttribute('title', 'How much have you painted?');

  const [outer, end] = [await rectOf(path), await rectOf(current)];
  expect(end.x + end.width).toBeLessThanOrEqual(outer.x + outer.width + 1);
  const between = path.getByRole('button', { name: /levels? between/ });

  await between.click();
  await p.getByRole('menuitem', { name: 'Preferences' }).click();
  await expect(row(p, 'Preferences')).toHaveAttribute('aria-pressed', 'true');
  await row(p, 'How much have you painted?').click();

  await section(p, 'Advanced');

  await expect(
    p.getByRole('group', { name: 'For developers' }).getByLabel('Question ID'),
  ).toHaveValue('level');
});

test('a cleared label comes back with a reason, and a cleared text stays empty', async ({
  page: p,
}) => {
  await open(p, 'class');
  const label = p.getByLabel('Question 1', { exact: true });
  const blank = { position: { x: 8, y: 300 } };
  const kept = 'A question needs a label, so “Your name” was kept.';
  await label.click();
  await label.press('ControlOrMeta+a');
  await label.press('ControlOrMeta+ArrowRight');
  // One letter at a time, so all but the last are stored on the way.
  for (let i = 0; i < 9; i++) await label.press('Backspace');
  await expect(label).toHaveValue('');
  await expect(label).toHaveAttribute('placeholder', 'Ask a question');
  await canvas(p).click(blank);
  await expect(label).toHaveValue('Your name');
  await expect(p.getByText(kept)).toBeVisible();
  await label.click();
  await label.fill('');
  await label.press('Escape');
  await expect(label).toHaveValue('Your name');
  await expect(row(p, 'Your name')).toHaveAttribute('aria-pressed', 'true');

  const text = canvas(p)
    .locator(page + ' [contenteditable=true]')
    .first();

  await expect(text).toHaveText('Landscape in watercolor');
  await text.click();
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.press('Backspace');
  await canvas(p).click(blank);
  await expect(text).toHaveText('');
  await expect(text).toHaveAccessibleName('Empty heading');
  await text.click();
  await p.keyboard.type('Open day');
  await expect(text).toHaveText('Open day');
  await expect(text).toHaveAccessibleName('heading 1');
});

test('a new block is ready to type in, however it was added', async ({
  page: p,
}) => {
  await open(p, 'class');
  await row(p, 'Choose a session').click();
  await button(p, 'Insert').click();

  const focused = () =>
    p.evaluate(() => {
      const el = document.activeElement;

      return el instanceof HTMLTextAreaElement
        ? [el.value, el.value.slice(el.selectionStart, el.selectionEnd)]
        : [el?.textContent, window.getSelection()?.toString()];
    });

  await button(p, 'Email').click();
  await expect.poll(focused).toEqual(['Email', 'Email']);
  await p.keyboard.type('Billing email');

  await expect(p.getByLabel('Question 4', { exact: true })).toHaveValue(
    'Billing email',
  );

  await button(p, 'Heading').click();
  await expect.poll(focused).toEqual(['New heading', 'New heading']);
  await p.keyboard.type('Payment');
  await expect(canvas(p).locator(page)).toContainText('Payment');
  await button(p, 'Undo').click();

  // Dropped, it is just as ready.
  const from = await rectOf(button(p, 'Short text'));
  const to = await rectOf(p.getByLabel('Question 1', { exact: true }));
  const start = { x: from.x + 40, y: from.y + from.height / 2 };
  await p.mouse.move(start.x, start.y);
  await p.mouse.down();
  await carry(p, start, { x: to.x + 60, y: to.y - 6 }, 12);
  await expect(p.locator('[data-drag-preview]')).toBeVisible();
  await p.mouse.up();
  await expect.poll(focused).toEqual(['Short text', 'Short text']);
});

test('the label of a selected block hides no answers', async ({ page: p }) => {
  await open(p, 'class');
  const bar = p.getByRole('toolbar', { name: /^Selected: / });

  for (const name of [
    'Your name',
    'Choose a session',
    'How much have you painted?',
    'Anything we should prepare for you?',
  ]) {
    await row(p, name).click();
    await expect(bar).toHaveAccessibleName('Selected: ' + name);
    await expect(bar).toBeInViewport();
    const chip = await rectOf(bar);

    const hidden = await canvas(p)
      .locator(page)
      .locator('input,textarea,[data-option]')
      .evaluateAll(
        (all, c) =>
          all
            .filter((el) => {
              const r = el.getBoundingClientRect();

              return (
                r.width &&
                Math.min(r.right, c.x + c.width) - Math.max(r.left, c.x) > 1 &&
                Math.min(r.bottom, c.y + c.height) - Math.max(r.top, c.y) > 1
              );
            })
            .map((el) => el.getAttribute('aria-label') ?? el.tagName),
        chip,
      );

    expect(hidden, name).toEqual([]);
  }
});

test('the divider between columns stays under the pointer', async ({
  page: p,
}) => {
  await open(p, 'class');
  await row(p, 'Your details').click();

  const rail = canvas(p).getByRole('slider', {
    name: 'Column widths',
    exact: true,
  });

  const at = async () => {
    const r = await rectOf(rail);
    return r.x + r.width / 2;
  };

  const r = await rectOf(rail);
  const from = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  await p.mouse.move(from.x, from.y);
  await p.mouse.down();

  for (const moved of [30, 60, 90]) {
    await carry(p, from, { x: from.x + moved, y: from.y }, 4);
    expect(Math.abs((await at()) - from.x - moved)).toBeLessThan(6);
  }

  await p.mouse.up();
  expect(Math.abs((await at()) - from.x - 90)).toBeLessThan(6);
});

test('an earlier answer in a title shows its question, and typing keeps it', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=class&view=writing');
  const form = p.getByRole('textbox', { name: 'Form', exact: true });
  await expect(form).toBeVisible();
  await button(p, 'Design').click();
  await expect(canvas(p).locator('[data-stage]')).toBeVisible();
  const label = p.getByLabel('Question 2', { exact: true });
  await label.fill('Where can we reach {{name|you}}?');

  // Neither the canvas nor the inspector or outline shows the token.
  await expect(label).toHaveValue('Where can we reach @Your name?');
  const chip = canvas(p).locator(page + ' [data-recall]');
  await expect(chip).toHaveText('@Your name');
  await expect(row(p, 'Where can we reach Your name?')).toBeVisible();
  await expect(p.locator('[aria-label="Form Studio"]')).not.toContainText('{{');

  const text = await rectOf(label);
  const mark = await rectOf(chip);
  expect(mark.x).toBeGreaterThan(text.x);
  expect(mark.x + mark.width).toBeLessThanOrEqual(text.x + text.width + 1);

  await label.press('ControlOrMeta+ArrowRight');
  await p.keyboard.type(' Today');
  await expect(label).toHaveValue('Where can we reach @Your name? Today');
  await label.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(5, 5));
  await p.keyboard.type('!');
  await expect(label).toHaveValue('Where! can we reach @Your name? Today');

  expect(
    await label.evaluate((el: HTMLTextAreaElement) => el.selectionStart),
  ).toBe(6);

  // The first question's new name shows up here too.
  await p.getByLabel('Question 1', { exact: true }).fill('Full name');
  await expect(label).toHaveValue('Where! can we reach @Full name? Today');
  await button(p, 'Preview').click();
  await p.getByRole('textbox', { name: /Full name/ }).fill('Ana');

  await expect(p.locator('form')).toContainText(
    'Where! can we reach Ana? Today',
  );

  await button(p, 'Design').click();

  // An answer goes as one piece.
  await label.evaluate((el: HTMLTextAreaElement) => {
    const end = el.value.indexOf('? Today');
    el.focus();
    el.setSelectionRange(end, end);
  });

  await p.keyboard.press('Backspace');
  await expect(label).toHaveValue('Where! can we reach ? Today');
  await expect(chip).toHaveCount(0);
  await expect(label).toBeFocused();
});

test('page and calculation settings are in plain words and accessible', async ({
  page: p,
}) => {
  test.slow();
  await p.goto('/form-studio?view=design');
  await expect(canvas(p).locator('[data-stage]')).toBeVisible();

  const scan = async () => {
    // Colors that are still changing would be read halfway.
    await p.evaluate(() =>
      Promise.allSettled(document.getAnimations().map((x) => x.finished)),
    );

    const { violations } = await new AxeBuilder({ page: p })
      .include('[aria-label="Inspector"]')
      .analyze();

    expect(
      violations.map((v) => [v.id, v.nodes.map((n) => n.any[0]?.message)]),
    ).toEqual([]);
  };

  await p
    .getByRole('group', { name: 'Inspector view' })
    .getByRole('button', { name: 'Page' })
    .click();

  const save = p.getByLabel('Save progress here', { exact: true });
  await expect(save).toHaveAccessibleDescription(/Stores the answers so far/);
  const before = await save.isChecked();
  await save.click();
  await expect(save).toBeChecked({ checked: !before });
  await expect(p.getByText('Checkpoint')).toHaveCount(0);
  await expect(button(p, 'Manage endings')).toBeVisible();
  await scan();

  await p.goto('/form-studio?template=Quote%20calculator&view=design');
  await row(p, 'Estimate (USD)').click();
  const sum = p.getByRole('group', { name: 'Calculation' });
  await expect(sum).toContainText('Now ');
  await expect(sum).toContainText('×');
  await expect(sum).not.toContainText(/[{}]|"op"|"field"/);
  await scan();

  for (const scheme of ['light', 'dark'] as const) {
    await p.evaluate(
      (dark) => document.documentElement.classList.toggle('dark', dark),
      scheme === 'dark',
    );

    for (const name of [
      'Spacing',
      'Background and border',
      'Conditions',
      'Advanced',
    ])
      await section(p, name);

    await scan();
  }
});

const texts = (p: Page) => canvas(p).locator('[data-stage] [data-content]');

/** Click a text on the canvas and write something else over it. */
async function rewriteText(p: Page, at: Locator, text: string) {
  await at.locator('[contenteditable=true]').click();
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.type(text, { delay: 25 });
}

const newer = (p: Page) => p.getByText('New version available');

/** What the texts on the canvas say, without copies still loading. */
const said = (p: Page) =>
  texts(p).locator('[contenteditable=true]').allInnerTexts();

const times = async (p: Page, text: string) =>
  (await said(p)).filter((x) => x.trim() === text).length;

test('writing over a text changes every linked copy, not only its first letter', async ({
  page: p,
}) => {
  await open(p, 'guests');
  const editors = texts(p).locator('[contenteditable=true]');

  const note =
    'We’ll print the name on a badge and share dietary needs with the kitchen.';

  await expect.poll(() => times(p, 'About this guest')).toBe(3);
  await editors.getByText('About this guest', { exact: true }).nth(1).click();
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.type('Guest info', { delay: 25 });
  await expect.poll(() => times(p, 'Guest info')).toBe(3);

  await editors.getByText(note, { exact: true }).first().click();
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.type('Tell us who comes', { delay: 25 });
  await expect.poll(() => times(p, 'Tell us who comes')).toBe(3);
  await expect(newer(p)).toHaveCount(0);

  await button(p, 'Preview').click();
  const form = p.locator('form');
  await expect(form.getByText('Guest info', { exact: true })).toHaveCount(3);

  await expect(
    form.getByText('Tell us who comes', { exact: true }),
  ).toHaveCount(3);

  // Typing is one step, in every copy.
  await button(p, 'Design').click();
  await button(p, 'Undo').click();
  await expect.poll(() => times(p, note)).toBe(3);
});

/** Size, line height, weight, spacing and color of a text. */
const typeOf = (text: Locator) =>
  text.evaluate((el) => {
    const css = getComputedStyle(el);
    const round = (value: string) => Math.round(parseFloat(value) * 10) / 10;

    return [
      round(css.fontSize),
      round(css.lineHeight),
      css.fontWeight,
      round(css.letterSpacing) || 0,
      css.color,
    ];
  });

test('a heading keeps its size however and wherever its text is edited', async ({
  page: p,
}) => {
  test.slow();
  await open(p, 'dinner');

  const drawn = async (text: string) => {
    await button(p, 'Preview').click();
    await button(p, 'Desktop').click();
    const found = p.locator('form').getByText(text, { exact: true }).last();
    await expect(found).toBeVisible();
    return typeOf(found);
  };

  const heading = 'Thanks for dinner';
  await expect.poll(() => times(p, heading)).toBe(1);
  const [, note] = await said(p);
  const before = await drawn(heading);
  expect(before[0]).toBeGreaterThan(24);
  const plain = await drawn(note!.trim());

  // Edited in Design.
  await button(p, 'Design').click();
  const title = canvas(p).getByLabel('heading 1', { exact: true });
  await title.click();
  await p.keyboard.press('ControlOrMeta+ArrowRight');
  await p.keyboard.type(' now', { delay: 25 });
  await expect(newer(p)).toHaveCount(0);
  await rewriteText(p, texts(p).nth(1), 'Two minutes, promise.');
  await expect(newer(p)).toHaveCount(0);
  expect(await drawn(heading + ' now')).toEqual(before);
  expect(await drawn('Two minutes, promise.')).toEqual(plain);

  // Drawn again in Design, now from formatted text.
  await button(p, 'Design').click();

  await expect(title.locator(':scope > *').first()).toHaveText(
    heading + ' now',
  );

  const [size] = await typeOf(title.locator(':scope > *').first());
  expect(Math.abs(Number(size) - Number(before[0]))).toBeLessThan(0.5);

  // Edited in Writing.
  await button(p, 'Writing').click();
  const doc = p.getByRole('textbox', { name: 'Form', exact: true });
  await doc.getByText(heading + ' now', { exact: true }).click();
  await p.keyboard.press('End');
  await p.keyboard.press('ControlOrMeta+ArrowRight');
  await p.keyboard.type('!');
  expect(await drawn(heading + ' now!')).toEqual(before);

  // Journey draws it with the same rules.
  await button(p, 'Journey').click();
  const shown = p.locator('[data-journey-text],[data-spot]');
  await expect(shown.getByText(heading + ' now!').first()).toBeVisible();

  expect(
    Number((await typeOf(shown.getByText(heading + ' now!').last()))[0]),
  ).toBeGreaterThan(24);
});

test('an inserted heading can be typed in without a word about versions', async ({
  page: p,
}) => {
  await open(p, 'dinner');
  await button(p, 'Insert').click();
  await button(p, 'Heading').click();
  await expect(canvas(p).locator('[contenteditable=true]:focus')).toBeVisible();
  await p.keyboard.type('One more thing', { delay: 25 });
  await expect.poll(() => times(p, 'One more thing')).toBe(1);
  await expect(newer(p)).toHaveCount(0);
  await button(p, 'Undo').click();
  await expect.poll(() => times(p, 'One more thing')).toBe(0);
  await button(p, 'Redo').click();
  await expect.poll(() => times(p, 'One more thing')).toBe(1);
  await expect(newer(p)).toHaveCount(0);
  await button(p, 'Preview').click();

  const [size] = await typeOf(
    p.locator('form').getByText('One more thing', { exact: true }).last(),
  );

  expect(size).toBeGreaterThan(24);
});

test('select all takes the blocks of the page, never the app around them', async ({
  page: p,
}) => {
  await open(p, 'class');
  const marked = () => p.evaluate(() => getSelection()!.toString());

  await row(p, 'Choose a session').click();
  await p.keyboard.press('ControlOrMeta+a');
  expect(await marked()).toBe('');
  const all = (await selected(p)).length;
  expect(all).toBeGreaterThan(3);

  // From the inspector and the header as well.
  await row(p, 'Your name').click();
  await p.getByLabel('Required', { exact: true }).focus();
  await p.keyboard.press('ControlOrMeta+a');
  expect(await marked()).toBe('');
  expect((await selected(p)).length).toBe(all);
  await row(p, 'Your name').click();
  await button(p, 'Design').focus();
  await p.keyboard.press('ControlOrMeta+a');
  expect(await marked()).toBe('');
  expect((await selected(p)).length).toBe(all);

  // In a field it is the text of that field.
  const label = p.getByLabel('Question 1', { exact: true });
  await label.click();
  await p.keyboard.press('ControlOrMeta+a');

  expect(
    await label.evaluate((el: HTMLTextAreaElement) =>
      el.value.slice(el.selectionStart, el.selectionEnd),
    ),
  ).toBe('Your name');
});

test('choices over a dark picture are dark, so none looks selected', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=trip&view=journey');

  await p
    .getByRole('button', { name: /What kind of trip/ })
    .first()
    .click();

  const radio = p.locator('[data-conversation-screen] input[type=radio]');
  await expect(radio.first()).toBeVisible();
  await expect(radio.first()).not.toHaveCSS('color-scheme', 'dark');
  await p.getByRole('combobox', { name: 'Position' }).first().click();
  await p.getByRole('option', { name: 'Background', exact: true }).click();
  await expect(radio.first()).toHaveCSS('color-scheme', 'dark');
});

test('Design opens at the question that was selected in Writing', async ({
  page: p,
}) => {
  test.slow();
  await p.goto('/form-studio?example=large&view=writing');
  const label = p.locator('textarea[data-question-label]').nth(76);
  await label.click();
  const name = await label.inputValue();
  await button(p, 'Design').click();
  const chosen = canvas(p).locator('[data-stage] [data-selected]');
  await expect(chosen.locator('[data-question-label]')).toHaveValue(name);
  await expect(chosen).toBeInViewport({ ratio: 1 });

  // On a phone the first page is drawn once more, at the size that fits.
  await button(p, 'Writing').click();
  await p.setViewportSize({ width: 390, height: 844 });
  await button(p, 'Design').click();
  await expect(chosen).toBeInViewport({ ratio: 1 });
});

test('typing @ in a title on the canvas offers the earlier answers', async ({
  page: p,
}) => {
  await open(p, 'class');
  const first = p.getByLabel('Question 1', { exact: true });
  const label = p.getByLabel('Question 2', { exact: true });
  const list = p.getByRole('listbox', { name: 'Show an answer' });

  // Nothing comes before the first question.
  await first.click();
  await p.keyboard.press('ControlOrMeta+ArrowRight');
  await p.keyboard.type(' @');
  await expect(first).toHaveValue('Your name @');
  await expect(list).toHaveCount(0);
  await p.keyboard.press('Backspace');
  await p.keyboard.press('Backspace');

  await label.click();
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.type('Where do we write to @yo');
  await expect(list.getByRole('option')).toHaveText(['Your name']);
  await p.keyboard.press('Enter');
  await expect(list).toHaveCount(0);
  await expect(label).toHaveValue('Where do we write to @Your name');
  await expect(label).toBeFocused();
  await p.keyboard.type('?');
  await expect(label).toHaveValue('Where do we write to @Your name?');

  // An address opens nothing, and Escape only closes the list.
  await p.keyboard.type(' a@b');
  await expect(list).toHaveCount(0);
  await p.keyboard.type(' @');
  await expect(list).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(label).toBeFocused();
});

test('a text is selected by the first click, and a type has the name it was added by', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=reader&view=design');
  // Its editor can still be loading.
  await texts(p).filter({ hasText: 'On reading' }).first().click();

  // The section around it has the same name.
  await expect(row(p, 'On reading').last()).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await expect(
    texts(p).locator('[contenteditable=true]').first(),
  ).toBeVisible();

  const type = p.getByRole('combobox', { name: 'Field type', exact: true });

  for (const name of ['Opinion scale', 'Consent']) {
    await button(p, 'Insert').click();
    await p.getByLabel('Find a field').fill(name);
    await button(p, name).click();
    await expect(type).toContainText(name);
  }
});

for (const theme of ['light', 'dark'] as const)
  test(`text in a colored section stays readable in the ${theme} theme`, async ({
    page: p,
  }) => {
    test.slow();
    await open(p, 'class');

    await p.evaluate(
      (dark) => document.documentElement.classList.toggle('dark', dark),
      theme === 'dark',
    );

    for (const color of ['#1e1b4b', '#fef3c7', '#ea7a2f']) {
      for (const id of ['attendee', 'needs']) {
        await choose(p, id);
        await section(p, 'Background and border');

        await p.getByLabel('Custom fill', { exact: true }).fill(color);
      }

      await button(p, 'Preview').click();
      const form = p.locator('form').first();
      const needs = form.locator('[data-layout=needs]');

      await expect(needs).toHaveCSS(
        'background-color',
        'rgb(' +
          [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)).join(', ') +
          ')',
      );

      // A color brings room around the text and leaves both settings to edit.
      await expect(needs).toHaveCSS('padding', '20px');
      await expect(needs).toHaveCSS('border-radius', '12px');

      const { violations } = await new AxeBuilder({ page: p })
        .include('[data-layout=attendee]')
        .include('[data-layout=needs]')
        .withRules(['color-contrast'])
        .analyze();

      expect(
        violations.flatMap((v) =>
          v.nodes.map((n) => [color, n.html.slice(0, 90), n.any[0]?.message]),
        ),
      ).toEqual([]);

      // Neither the star nor a problem with an answer may drown in the color.
      const alert = await form
        .locator('[data-layout=attendee] [class*=control-alert]')
        .first()
        .evaluate((x) => getComputedStyle(x).color);

      expect(alert).toBe(
        color === '#1e1b4b' ? 'rgb(254, 202, 202)' : 'rgb(127, 29, 29)',
      );

      await p.screenshot({
        path: test.info().outputPath(`section-${theme}-${color.slice(1)}.png`),
      });

      await button(p, 'Design').click();
    }
  });

test('heading levels differ for respondents, and a size set by hand wins', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=class&view=writing');
  const writing = p.locator('[data-writing]');
  await writing.getByRole('heading', { name: 'Landscape in' }).click();
  await p.keyboard.press('ControlOrMeta+ArrowRight');
  await p.keyboard.press('Enter');

  for (const text of ['# Large', '## Middle', '### Small']) {
    await p.keyboard.type(text);
    await p.keyboard.press('Enter');
  }

  await button(p, 'Preview').click();
  const form = p.locator('form').first();

  const size = async (name: string) => {
    const title = form.getByRole('heading', { name, exact: true });
    // One heading each, also for a screen reader.
    await expect(title).toHaveCount(1);
    return title.evaluate((x) => parseFloat(getComputedStyle(x).fontSize));
  };

  const large = await size('Large');
  const middle = await size('Middle');
  expect(large).toBeGreaterThan(middle);
  expect(middle).toBeGreaterThan(await size('Small'));

  await button(p, 'Design').click();
  await row(p, 'Small').click();
  await p.getByLabel('Text size value', { exact: true }).fill('41');
  await button(p, 'Preview').click();
  expect(await size('Small')).toBe(41);
});
