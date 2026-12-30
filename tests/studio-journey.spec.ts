import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Locator, type Page } from '@playwright/test';

test.use({ trace: 'off', video: 'off', screenshot: 'off' });

const button = (p: Page | Locator, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' });

let problems: string[] = [];
/** Pages this run had to load twice. Reported, so it cannot hide a bug. */
let reloads = 0;

const canvas = (p: Page) => p.locator('[data-journey-canvas]');

const list = (p: Page) =>
  p.getByRole('navigation', { name: 'Conversation screens' });

const text = (p: Page, name: string) =>
  canvas(p).getByRole('textbox', { name, exact: true });

/** Rows by their text, without the number and the actions. */
const rows = (p: Page) =>
  list(p)
    .locator('[data-screen] > button[aria-current] .truncate:first-child')
    .filter({ visible: true });

const row = (p: Page, title: string) =>
  list(p)
    .locator('[data-screen] > button[aria-current]')
    .filter({ hasText: title });

async function open(p: Page, query: string) {
  const studio = p.locator('section[aria-label="Form Studio"]');

  const load = async () => {
    await p.goto('/form-studio?' + query, { timeout: 40000 });
    await expect(studio).toBeVisible({ timeout: 40000 });

    // Next's own badge covers the lowest settings, only in development.
    await p.addStyleTag({ content: 'nextjs-portal { display: none }' });
  };

  try {
    await load();
  } catch (e) {
    // The development server can drop a page while it compiles another save.
    const dropped =
      problems.some((x) => x.includes('ChunkLoadError')) ||
      /page\.goto/.test(String(e));

    if (!dropped) throw e;
    reloads += 1;

    console.warn(
      'RELOADED ' + query + ': ' + (problems[0] ?? String(e)).slice(0, 200),
    );

    test.info().annotations.push({ type: 'reload', description: query });
    problems = [];
    await load();
  }

  await expect(
    p.locator('[data-journey], [data-writing], main'),
  ).not.toHaveCount(0);
}

const trip = (p: Page) => open(p, 'example=trip&view=journey');

/** The caret's text and its offset inside the focused editable element. */
const caret = (p: Page) =>
  p.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    const selection = getSelection();
    if (!el?.isContentEditable || !selection?.anchorNode) return;
    const range = document.createRange();
    range.setStart(el, 0);
    range.setEnd(selection.focusNode!, selection.focusOffset);

    return {
      name: el.getAttribute('aria-label'),
      text: el.textContent,
      offset: range.toString().length,
      selected: selection.toString(),
    };
  });

// macOS moves to the ends of a line with the command key.
const mac = process.platform === 'darwin';
const lineStart = mac ? 'Meta+ArrowLeft' : 'Home';
const lineEnd = mac ? 'Meta+ArrowRight' : 'End';

test.setTimeout(120_000);

test.beforeEach(({ page: p }) => {
  problems = [];

  p.on('dialog', (d) => {
    if (d.type() === 'beforeunload') return void d.accept();
    problems.push('Native dialog: ' + d.message());
    void d.dismiss();
  });

  p.on('pageerror', (e) => problems.push(e.message));

  p.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test.afterAll(() => {
  console.log('Pages loaded twice: ' + reloads);
});

test('text is edited on the screen, and undo returns to the caret', async ({
  page: p,
}) => {
  await trip(p);
  await row(p, 'First, what should').click();
  const title = text(p, 'Question');
  await title.click();
  await p.keyboard.press(lineEnd);
  await p.keyboard.type(' Really');

  await expect(title).toHaveText('First, what should we call you? Really');

  await expect(rows(p).nth(1)).toHaveText(
    'First, what should we call you? Really',
  );

  await p.keyboard.press(lineStart);
  await p.keyboard.type('Hi! ');
  expect(await caret(p)).toMatchObject({ name: 'Question', offset: 4 });

  await p.keyboard.press('ControlOrMeta+z');
  await expect(title).toHaveText('First, what should we call you? Really');
  expect(await caret(p)).toMatchObject({ name: 'Question', offset: 0 });
  await p.keyboard.press('ControlOrMeta+Shift+z');
  await expect(title).toHaveText('Hi! First, what should we call you? Really');
  expect(await caret(p)).toMatchObject({ name: 'Question', offset: 4 });

  await canvas(p).hover();
  await canvas(p).getByRole('button', { name: 'Add description' }).click();
  await p.keyboard.type('Your first name is enough');

  await expect(text(p, 'Description')).toHaveText('Your first name is enough');

  await text(p, 'Button text').click();
  await p.keyboard.type('Next up');
  await expect(text(p, 'Button text')).toHaveText('Next up');

  await button(p, 'Writing').click();

  await expect(
    p.getByText('Hi! First, what should we call you? Really').first(),
  ).toBeVisible();

  await expect(p.getByText('Your first name is enough').first()).toBeVisible();
  await button(p, 'Journey').click();
  await expect(text(p, 'Button text')).toHaveText('Next up');
  await expect(text(p, 'Description')).toHaveText('Your first name is enough');
});

test('choices are added, pasted, reordered and removed in place', async ({
  page: p,
}) => {
  await trip(p);
  await row(p, 'What kind of trip').click();
  const labels = () => canvas(p).locator('[data-option] [data-spot]');
  await expect(labels()).toHaveCount(4);

  const before = await canvas(p)
    .locator('[data-device] form, [data-conversation-screen]')
    .first()
    .boundingBox();

  await labels().nth(0).click();
  await p.keyboard.press('Enter');
  const unnamed = text(p, 'New choice');
  await expect(unnamed).toBeFocused();

  // It joins the form with its name. Until then it goes as it came.
  await p.keyboard.press('Backspace');
  await expect(labels()).toHaveCount(4);
  expect(await caret(p)).toMatchObject({ text: 'Slow and quiet', offset: 14 });
  await p.keyboard.press('Enter');
  await expect(unnamed).toBeFocused();
  await row(p, 'What kind of trip').focus();
  await expect(labels()).toHaveCount(4);
  await expect(button(p, 'Undo')).toBeDisabled();

  await labels().nth(0).click();
  await p.keyboard.press(lineEnd);
  await p.keyboard.press('Enter');
  await expect(unnamed).toBeFocused();
  await p.keyboard.type('Islands');

  await expect(labels()).toHaveText([
    'Slow and quiet',
    'Islands',
    'Food and cities',
    'Mountains',
    'Surprise me',
  ]);

  await p.keyboard.press('Alt+ArrowDown');

  await expect(labels()).toHaveText([
    'Slow and quiet',
    'Food and cities',
    'Islands',
    'Mountains',
    'Surprise me',
  ]);

  expect(await caret(p)).toMatchObject({ text: 'Islands' });

  await p.evaluate(() => {
    const data = new DataTransfer();
    data.setData('text/plain', 'Deserts\nForests\n\nCoast');

    document.activeElement!.dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'insertFromPaste',
        dataTransfer: data,
        bubbles: true,
        cancelable: true,
        targetRanges: [
          new StaticRange({
            startContainer: getSelection()!.focusNode!,
            startOffset: getSelection()!.focusOffset,
            endContainer: getSelection()!.focusNode!,
            endOffset: getSelection()!.focusOffset,
          }),
        ],
      }),
    );
  });

  await expect(labels()).toHaveCount(8);
  await expect(labels().nth(5)).toHaveText('Coast');
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.press('Backspace');
  await p.keyboard.press('Backspace');
  await expect(labels()).toHaveCount(7);
  expect(await caret(p)).toMatchObject({ text: 'Forests', offset: 7 });
  await p.keyboard.press('ControlOrMeta+z');
  await expect(labels()).toHaveCount(8);

  // The rule still points at the same option after everything moved.
  await expect(row(p, 'What kind of trip')).toContainText('Surprise me');

  const after = await canvas(p)
    .locator('[data-device] form, [data-conversation-screen]')
    .first()
    .boundingBox();

  expect(after!.x).toBeCloseTo(before!.x, 0);
  expect(after!.width).toBeCloseTo(before!.width, 0);
});

test('screens reorder, group and duplicate with their rules intact', async ({
  page: p,
}) => {
  await trip(p);
  const start = await rows(p).allInnerTexts();
  await row(p, 'How many days').click();
  await p.keyboard.press('Alt+ArrowDown');

  await expect(rows(p)).toHaveText([
    start[0]!,
    start[1]!,
    start[2]!,
    start[4]!,
    start[3]!,
    ...start.slice(5),
  ]);

  await expect(row(p, 'How many days')).toBeFocused();
  await p.keyboard.press('Shift+ArrowUp');
  await p.keyboard.press('ControlOrMeta+g');
  await expect(rows(p)).toHaveCount(start.length - 1);
  await expect(canvas(p).locator('[data-journey-question]')).toHaveCount(2);
  await expect(row(p, 'What kind of trip')).toContainText('Surprise me');
  await expect(list(p).locator('[aria-current=true]')).toBeFocused();
  await p.keyboard.press('ControlOrMeta+g');
  await expect(rows(p)).toHaveCount(start.length);
  await p.keyboard.press('ControlOrMeta+d');
  await expect(rows(p)).toHaveCount(start.length + 1);
  await p.keyboard.press('Delete');
  await expect(rows(p)).toHaveCount(start.length);

  // Drag the last question of the page to the top.
  const from = (await row(p, 'Who’s coming').boundingBox())!;
  const to = (await row(p, 'First, what').boundingBox())!;
  await p.mouse.move(from.x + 60, from.y + 10);
  await p.mouse.down();
  await p.mouse.move(to.x + 60, to.y + 30, { steps: 8 });
  await p.mouse.move(to.x + 60, to.y + 4, { steps: 3 });
  await p.mouse.up();
  await expect(rows(p).nth(1)).toHaveText(/Who’s coming/);

  await expect(row(p, 'What kind of trip')).toContainText('Surprise me');

  // A move that breaks a rule is refused with a reason.
  await row(p, 'What kind of trip').click();
  for (let i = 0; i < 4; i++) await p.keyboard.press('Alt+ArrowDown');
  await expect(row(p, 'What kind of trip')).toContainText('Surprise me');
});

async function add(p: Page, type: string) {
  await button(p, 'Add screen').click();
  await p.getByLabel('Search question types').fill(type);
  await p.keyboard.press('Enter');
}

const player = (p: Page) => p.getByRole('dialog', { name: 'Play journey' });

test('a whole conversation is built and played without leaving Journey', async ({
  page: p,
}) => {
  test.setTimeout(150_000);
  await open(p, 'template=Blank form&view=journey');
  await expect(rows(p)).not.toHaveCount(0);

  await add(p, 'Welcome screen');
  await expect(text(p, 'Welcome title')).toBeFocused();
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.type('Plan your visit');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Two minutes');
  await expect(text(p, 'Welcome text')).toHaveText('Two minutes');

  await add(p, 'Short text');
  await expect(text(p, 'Question')).toBeFocused();
  await p.keyboard.type('Your name');
  await expect(text(p, 'Question')).toHaveText('Your name');
  await p.getByRole('switch', { name: 'Required' }).check();
  await button(p, 'Screen coast').click();

  await expect(
    canvas(p).locator('[data-conversation-media] svg'),
  ).toBeVisible();

  await add(p, 'Single choice');
  await p.keyboard.type('When will you come?');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Weekday');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Weekend');

  await expect(
    canvas(p).locator('[data-option] [data-spot]').nth(1),
  ).toHaveText('Weekend');

  await p.getByRole('switch', { name: 'Required' }).check();

  await add(p, 'Number');
  await p.keyboard.type('How many adults?');
  await button(p, 'Add question to this screen').click();
  await p.getByLabel('Search question types').fill('Number');
  await p.keyboard.press('Enter');
  await p.keyboard.type('How many children?');
  await expect(canvas(p).locator('[data-journey-question]')).toHaveCount(2);

  await add(p, 'Email');
  await p.keyboard.type('Where can we reach you?');

  // Anything the blank form started with is no longer needed.
  for (const name of await rows(p).allInnerTexts())
    if (
      !/visit|name|come|adults|reach|Thank|Ending/i.test(name) &&
      (await row(p, name).count())
    ) {
      await row(p, name).first().click();
      await p.keyboard.press('Delete');
    }

  await add(p, 'Ending');
  await expect(row(p, 'New ending')).toBeVisible();
  const label = p.getByLabel('Ending name');
  await label.fill('See you on the weekend');
  await label.press('Enter');
  await expect(row(p, 'See you on the weekend')).toBeVisible();
  await text(p, 'Ending title').click();
  await p.keyboard.type('Weekend it is');
  await expect(text(p, 'Ending title')).toHaveText('Weekend it is');
  await button(p, 'Screen ember').click();

  await row(p, 'When will you come?').click();
  await button(p, 'Add branch').click();
  await p.getByLabel('Condition value').click();
  await p.getByRole('option', { name: 'Weekend' }).click();
  await button(p, 'Apply rule').click();
  await p.getByLabel('Go to').click();

  await p
    .getByRole('option', { name: 'Ending · See you on the weekend' })
    .click();

  await expect(row(p, 'When will you come?')).toContainText('See you on the');

  // The whole path by keyboard, from the welcome screen.
  await row(p, 'Plan your visit').click();
  await button(p, 'Play journey').click();
  const play = player(p);

  await expect(
    play.getByRole('heading', { name: 'Plan your visit' }),
  ).toBeVisible();

  // The keyboard starts at the button.
  await expect(button(play, 'Start')).toBeFocused();
  await p.keyboard.press('Enter');
  await expect(play.getByLabel('Your name')).toBeFocused();
  await p.keyboard.press('Enter');
  await expect(play.getByText('This field is required.').first()).toBeVisible();
  await p.keyboard.type('Ada');
  await p.keyboard.press('Enter');

  await expect(
    play.getByRole('group', { name: /When will you come/ }),
  ).toBeVisible();

  await p.keyboard.press('a');
  await expect(play.getByLabel('Weekday')).toBeChecked();
  await p.keyboard.press('Enter');
  await expect(play.getByLabel('How many adults?')).toBeFocused();
  await expect(play.getByLabel('How many children?')).toBeVisible();
  await p.keyboard.type('2');
  await p.keyboard.press('Enter');
  await expect(play.getByLabel('Where can we reach you?')).toBeFocused();
  await p.keyboard.press('Enter');
  await expect(play.getByRole('heading', { name: 'Thank you' })).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(play).toHaveCount(0);

  await expect(row(p, 'Plan your visit')).toHaveAttribute(
    'aria-current',
    'true',
  );

  // The other route, on a phone, from the screen that decides it.
  await row(p, 'When will you come?').click();
  await button(p, 'Phone').click();
  await button(p, 'Play journey').click();

  await expect(
    play.getByRole('group', { name: /When will you come/ }),
  ).toBeVisible();

  await play.getByText('Weekend').click();
  await play.getByRole('button', { name: /Continue|Submit/ }).click();

  await expect(
    play.getByRole('heading', { name: 'Weekend it is' }),
  ).toBeVisible();

  await play.getByRole('button', { name: 'Close' }).click();

  await expect(row(p, 'When will you come?')).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('the same question stays open across modes', async ({ page: p }) => {
  await trip(p);
  await row(p, 'How many days').click();
  await button(p, 'Preview').click();
  await expect(button(p, 'Restart preview')).toBeVisible();
  await button(p, 'Journey').click();
  await expect(row(p, 'How many days')).toHaveAttribute('aria-current', 'true');
  await button(p, 'Writing').click();
  await expect(p.getByText('How many days do you have?').first()).toBeVisible();
  await button(p, 'Journey').click();
  await expect(row(p, 'How many days')).toHaveAttribute('aria-current', 'true');
  await expect(text(p, 'Question')).toHaveText('How many days do you have?');
});

test('playing from a screen returns to its caret', async ({ page: p }) => {
  await trip(p);
  await row(p, 'Who’s coming').click();
  await text(p, 'Question').click();
  await p.keyboard.press(lineEnd);
  await p.keyboard.press('ArrowLeft');
  const before = await caret(p);
  await button(p, 'Play journey').click();

  await expect(
    player(p).locator('[data-conversation-screen=company]'),
  ).toBeVisible();

  await p.keyboard.press('Escape');
  await expect(player(p)).toHaveCount(0);
  await expect.poll(() => caret(p)).toEqual(before);
});

test('the canvas lines up with the respondent', async ({ page: p }) => {
  await trip(p);

  for (const [name, key] of [
    ['First, what', 'name'],
    ['What kind of trip', 'mood'],
    ['How many days', 'days'],
  ] as const) {
    await row(p, name).click();

    for (const device of ['Desktop', 'Phone'] as const) {
      await button(p, device).click();

      const measure = (root: Locator) =>
        root.evaluate((frame) => {
          const own = frame.getBoundingClientRect();
          // The canvas is drawn smaller when there is less room.
          const scale = own.width / (frame as HTMLElement).offsetWidth;

          return [
            'legend',
            '[data-answer]',
            '[data-conversation-actions]',
            '[data-conversation-media]',
          ].map((query) => {
            const r = frame.querySelector(query)?.getBoundingClientRect();
            if (!r) return null;

            return [r.left - own.left, r.width, r.height].map((n) =>
              Math.round(n / scale),
            );
          });
        });

      const drawn = await measure(
        canvas(p).locator('[data-conversation-screen]'),
      );

      const room = await canvas(p)
        .locator('[data-conversation-screen]')
        .evaluate((el) => ({
          width: (el as HTMLElement).offsetWidth + 'px',
          height: getComputedStyle(el).getPropertyValue(
            '--conversation-height',
          ),
        }));

      await button(p, 'Play journey').click();

      const screen = player(p).locator(
        '[data-conversation-screen="' + key + '"]',
      );

      await expect(screen).toBeVisible();

      await player(p)
        .locator('[data-player]')
        .evaluate((el, room) => {
          (el as HTMLElement).style.maxWidth = room.width;

          (el as HTMLElement).style.setProperty(
            '--conversation-height',
            room.height,
          );
        }, room);

      const played = await measure(screen);

      for (const [i, box] of drawn.entries())
        for (const [j, value] of (box ?? []).entries())
          expect(
            Math.abs(value - played[i]![j]!),
            [name, device, i, j, value, played[i]![j]].join(' '),
          ).toBeLessThanOrEqual(2);

      await p.keyboard.press('Escape');
      await expect(player(p)).toHaveCount(0);
    }
  }
});

test('media is arranged per screen and per device', async ({ page: p }) => {
  await trip(p);
  await row(p, 'How many days').click();
  const address = p.getByLabel('Image or video address');
  await address.fill('javascript:alert(1)');
  await address.press('Enter');
  await expect(p.getByText('Use an https address')).toBeVisible();
  await address.fill('/images/dashboard.webp');
  await address.press('Enter');
  const image = canvas(p).locator('[data-conversation-media] img');
  await expect(image).toHaveCount(1);

  await p.getByLabel('Media position').click();
  await p.getByRole('option', { name: 'Background' }).click();
  const tone = canvas(p).locator('[data-tone=light]');
  await expect(tone).toHaveCount(1);
  await p.getByLabel('Alternative text').fill('A quiet valley');
  await p.getByLabel('Alternative text').press('Enter');
  await expect(image).toHaveAttribute('alt', 'A quiet valley');

  await button(p, 'Focal point').click();
  const handle = canvas(p).getByRole('button', { name: /^Focal point/ });

  await expect(handle).toHaveAccessibleName(
    'Focal point, 50% across, 50% down',
  );

  await handle.focus();
  await p.keyboard.press('Shift+ArrowRight');

  await expect(handle).toHaveAccessibleName(
    'Focal point, 60% across, 50% down',
  );

  const box = (await handle.boundingBox())!;
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.mouse.move(box.x - 200, box.y - 60, { steps: 6 });
  await p.mouse.up();
  await expect(handle).not.toHaveAccessibleName(/60% across/);
  const desktop = await handle.getAttribute('aria-label');
  await p.keyboard.press('ControlOrMeta+z');

  await expect(handle).toHaveAccessibleName(
    'Focal point, 60% across, 50% down',
  );

  await p.keyboard.press('ControlOrMeta+Shift+z');
  await expect(handle).toHaveAccessibleName(desktop!);

  await button(p, 'Phone').click();
  await p.getByLabel('Media position').click();
  await p.getByRole('option', { name: 'Hidden' }).click();
  await expect(image).toBeHidden();
  await button(p, 'Reset position on phones').click();
  await expect(image).toBeVisible();
  await button(p, 'Desktop').click();
  await button(p, 'Remove media').click();
  await expect(image).toHaveCount(0);
});

test('screens inherit the shared look until they get their own', async ({
  page: p,
}) => {
  await trip(p);
  await row(p, 'How many days').click();
  await button(p, 'All screens').click();
  await button(p, 'Center').click();
  const centered = canvas(p).locator('[data-conversation-screen] .text-center');
  await expect(centered).toHaveCount(1);
  await row(p, 'First, what').click();
  await expect(centered).toHaveCount(1);
  await button(p, 'This screen').click();
  await expect(button(p, 'Reset alignment')).toHaveCount(0);
  await button(p, 'Left').click();
  await expect(centered).toHaveCount(0);
  await button(p, 'Reset alignment').click();
  await expect(centered).toHaveCount(1);
});

for (const [width, dark] of [
  [1440, false],
  [1440, true],
  [768, false],
  [390, true],
] as const)
  test(`the editor and the player are accessible at ${width} px${dark ? ' in dark' : ''}`, async ({
    page: p,
  }) => {
    await p.setViewportSize({ width, height: 844 });
    await trip(p);

    if (dark)
      await p.evaluate(() => document.documentElement.classList.add('dark'));

    if (width < 960) {
      await p.getByRole('button', { name: /^Screens, / }).click();
      await row(p, 'What kind of trip').click();
      await expect(list(p)).toHaveCount(0);
    } else await row(p, 'What kind of trip').click();

    await expect(canvas(p)).toContainText('What kind of trip are you after?');

    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);

    const check = async (query: string) => {
      // Colors are only final once the host's sheet has faded in.
      await p.evaluate(() =>
        Promise.allSettled(document.getAnimations().map((a) => a.finished)),
      );

      const { violations } = await new AxeBuilder({ page: p })
        .include(query)
        .analyze();

      expect(
        violations.map((v) => [v.id, v.nodes.map((n) => n.html.slice(0, 160))]),
      ).toEqual([]);
    };

    await check('[data-journey]');
    await text(p, 'Question').click();
    await p.keyboard.type('Hey ');
    await expect(text(p, 'Question')).toContainText('Hey ');

    if (width < 720) {
      await button(p, 'Screen settings').click();
      await check('[role=dialog]');

      await expect(
        p.getByRole('combobox', { name: 'Question type', exact: true }),
      ).toBeVisible();

      await p.keyboard.press('Escape');
    }

    await button(p, 'Play journey').click();
    await expect(player(p).locator('form')).toBeVisible();
    await check('[role=dialog]');

    expect(
      await player(p).evaluate((el) =>
        el
          .getAnimations({ subtree: true })
          .some((a) => a.playState === 'running'),
      ),
    ).toBe(false);
  });

test('endings are added, made default and removed', async ({ page: p }) => {
  await trip(p);

  // The default ending stays, whichever way it is asked to go.
  await row(p, 'Your ideas are').focus();
  await p.keyboard.press('Delete');

  await expect(
    p.getByText('Choose another default ending first').first(),
  ).toBeVisible();

  await expect(p.getByRole('alertdialog')).toHaveCount(0);
  await add(p, 'Ending');
  await expect(row(p, 'New ending')).toHaveAttribute('aria-current', 'true');
  const menu = p.getByRole('button', { name: 'Actions for New ending' });
  // The settings beside the canvas offer the same actions.
  const actions = p.getByRole('dialog');
  const remove = button(actions, 'Delete');
  await expect(actions).toHaveCount(0);
  await menu.click();
  await button(actions, 'Make default').click();
  await expect(row(p, 'New ending')).toContainText('Default');
  await expect(list(p).getByText('Default', { exact: true })).toHaveCount(1);
  await menu.click();
  await expect(remove).toBeDisabled();
  await p.keyboard.press('Escape');
  await expect(actions).toHaveCount(0);

  // A branch leads to this one, so it cannot be removed.
  await p.getByRole('button', { name: /^Actions for Let.s talk/ }).click();
  await expect(remove).toBeDisabled();
  await p.keyboard.press('Escape');
  await expect(actions).toHaveCount(0);

  const before = await rows(p).count();
  const question = p.getByRole('alertdialog', { name: /^Delete “Your ideas/ });
  await row(p, 'Your ideas are').focus();
  await p.keyboard.press('Delete');
  await expect(question).toContainText('This can’t be undone.');
  await button(question, 'Cancel').click();
  await expect(question).toHaveCount(0);
  await expect(rows(p)).toHaveCount(before);
  await expect(row(p, 'Your ideas are')).toBeFocused();
  await p.getByRole('button', { name: /^Actions for Your ideas/ }).click();
  await remove.click();
  await button(question, 'Delete ending').click();
  await expect(rows(p)).toHaveCount(before - 1);
  await expect(row(p, 'Let’s talk').last()).toBeFocused();

  await expect(row(p, 'Let’s talk').last()).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('deleting an ending on a phone closes its settings', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await trip(p);
  const screens = p.getByRole('button', { name: /^Screens, / });
  await screens.click();
  await button(p, 'Add screen').click();
  await button(p, 'Ending').click();
  await expect(screens).toHaveAccessibleName('Screens, New ending');
  await button(p, 'Screen settings').click();
  await button(p, 'Delete').click();
  await button(p, 'Delete ending').click();
  await expect(p.getByRole('alertdialog')).toHaveCount(0);
  await expect(p.getByRole('dialog')).toHaveCount(0);
  await expect(screens).not.toHaveAccessibleName('Screens, New ending');
  await expect(screens.or(button(p, 'Screen settings'))).toHaveCount(2);

  // The keyboard stays with the controls above the canvas.
  await expect
    .poll(() =>
      p.evaluate(() => document.activeElement?.getAttribute('aria-label')),
    )
    .toMatch(/^Screen/);
});

test('changing a question type asks nothing and says what was left out', async ({
  page: p,
}) => {
  await trip(p);
  await row(p, 'Who’s coming').click();
  const options = canvas(p).locator('[data-option]');
  const before = await options.count();
  await p.getByRole('combobox', { name: 'Question type', exact: true }).click();
  await p.getByRole('option', { name: 'Short text' }).click();
  await expect(options).toHaveCount(0);
  await expect(p.getByText(/^Left out: .*Undo to bring it back/)).toBeVisible();
  await p.keyboard.press('ControlOrMeta+z');
  await expect(options).toHaveCount(before);
});

test('pictures are uploaded, refused and picked from the library', async ({
  page: p,
}) => {
  await trip(p);
  await row(p, 'How many days').click();
  const file = p.locator('[data-journey] input[type=file]');
  const image = canvas(p).locator('[data-conversation-media] img');

  await file.setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('x'),
  });

  await expect(p.getByText('Choose an image or a video.')).toBeVisible();

  await file.setInputFiles({
    name: 'huge.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(5_000_001),
  });

  await expect(p.getByText('Choose a file under 5 MB.')).toBeVisible();
  await expect(image).toHaveCount(0);

  await file.setInputFiles({
    name: 'view.png',
    mimeType: 'image/png',
    buffer: Buffer.from('x'),
  });

  await expect(image).toHaveAttribute('src', /brainstorming/);
  await button(p, 'Library').click();
  await expect(image).toHaveAttribute('src', /indie-hacker/);
  await expect(image).toHaveAttribute('alt', /working at a desk/);
  await p.keyboard.press('ControlOrMeta+z');
  await expect(image).toHaveAttribute('src', /brainstorming/);
});

test('composed text is written once and shows in Design', async ({
  page: p,
}) => {
  await trip(p);
  await row(p, 'How many days').click();
  await text(p, 'Question').click();
  await p.keyboard.press(lineStart);
  const cdp = await p.context().newCDPSession(p);

  for (const word of ['n', 'ni', '你'])
    await cdp.send('Input.imeSetComposition', {
      text: word,
      selectionStart: word.length,
      selectionEnd: word.length,
    });

  await cdp.send('Input.insertText', { text: '你好 ' });
  const title = '你好 How many days do you have?';
  await expect(text(p, 'Question')).toHaveText(title);
  await expect(row(p, title)).toHaveCount(1);
  await button(p, 'Design').click();
  await expect(p.getByText(title).first()).toBeVisible();
  await p.keyboard.press('ControlOrMeta+z');
  await expect(p.getByText(title)).toHaveCount(0);
});

test('a hundred questions stay reachable on a phone', async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await open(p, 'example=large&view=journey');
  await p.getByRole('button', { name: /^Screens, / }).click();
  await expect(rows(p)).toHaveCount(101);
  await list(p).locator('[data-screen] > button').nth(89).click();
  await expect(list(p)).toHaveCount(0);

  await expect(
    p.getByRole('button', { name: 'Screens, 90 / 100' }),
  ).toBeVisible();

  await text(p, 'Question').click();
  await p.keyboard.press(lineEnd);
  await p.keyboard.type(' today');
  await expect(text(p, 'Question')).toContainText(' today');
  await p.getByRole('button', { name: /^Screens, / }).click();

  await expect(list(p).locator('[aria-current=true]')).toBeInViewport();

  await p.getByLabel('Find a screen').fill('today');
  await expect(rows(p)).toHaveCount(1);
});

/** Serve the page as if the host had been written differently. */
async function rewrite(p: Page, from: RegExp, to: string) {
  let changed = 0;

  await p.route('**/form-studio/page.js*', async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    const next = body.replace(from, to);
    if (next !== body) changed += 1;
    await route.fulfill({ response, body: next });
  });

  return () => expect(changed).toBeGreaterThan(0);
}

/** Uploads wait until the test decides how they end. */
async function heldUploads(p: Page) {
  // The page keeps modules as quoted text, so this uses single quotes only.
  const check = await rewrite(
    p,
    /upload: async \(_file, _signal, progress\)\s*=>\s*\{/,
    '$& if (window.held) return new Promise((done, fail) => {' +
      ' progress(40); window.held.push({ done, fail, signal: _signal }); });',
  );

  await trip(p);
  check();

  await p.evaluate(() => {
    (window as unknown as Held).held = [];
  });
}

type Held = {
  held: {
    done: (source: string) => void;
    fail: (e: Error) => void;
    signal: AbortSignal;
  }[];
};

const picture = (name: string) => ({
  name,
  mimeType: 'image/png',
  buffer: Buffer.from('x'),
});

const art = (root: Locator) => root.locator('[data-conversation-media] img');

test('a failed or cancelled upload changes nothing and can be tried again', async ({
  page: p,
}) => {
  await heldUploads(p);
  await row(p, 'How many days').click();
  const file = p.locator('[data-journey] input[type=file]');
  await file.setInputFiles(picture('fails.png'));
  await expect(button(p, 'Cancel 40%')).toBeVisible();

  await p.evaluate(() =>
    (window as unknown as Held).held[0]!.fail(new Error('Offline')),
  );

  await expect(
    p.getByRole('alert').filter({ hasText: 'not uploaded' }),
  ).toBeVisible();

  await expect(art(canvas(p))).toHaveCount(0);

  // The message belongs to that screen only.
  await row(p, 'First, what').click();
  await expect(p.getByText('The file was not uploaded')).toHaveCount(0);
  await row(p, 'How many days').click();
  await file.setInputFiles(picture('cancelled.png'));
  await button(p, 'Cancel 40%').click();
  await expect(button(p, 'Upload')).toBeVisible();

  expect(
    await p.evaluate(() => {
      const upload = (window as unknown as Held).held[1]!;
      upload.done('/images/posts/brainstorming.webp');
      return upload.signal.aborted;
    }),
  ).toBe(true);

  // It ends on the screen it was started for, although another one is open.
  await file.setInputFiles(picture('slow.png'));
  await expect(button(p, 'Cancel 40%')).toBeVisible();
  await expect(art(canvas(p))).toHaveCount(0);
  await row(p, 'First, what').click();
  await expect(button(p, /^Cancel/)).toHaveCount(0);

  await p.evaluate(() =>
    (window as unknown as Held).held[2]!.done(
      '/images/posts/brainstorming.webp',
    ),
  );

  await expect(art(canvas(p))).toHaveCount(0);
  await row(p, 'How many days').click();
  await expect(art(canvas(p))).toHaveAttribute('src', /brainstorming/);
});

test('files are dropped on the canvas and uploaded for all screens', async ({
  page: p,
}) => {
  await trip(p);
  await row(p, 'How many days').click();

  const data = await p.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['x'], 'view.png', { type: 'image/png' }));
    return transfer;
  });

  await canvas(p).dispatchEvent('dragover', { dataTransfer: data });
  await canvas(p).dispatchEvent('drop', { dataTransfer: data });
  await expect(art(canvas(p))).toHaveAttribute('src', /brainstorming/);
  await button(p, 'Remove media').click();
  await expect(art(canvas(p))).toHaveCount(0);

  await button(p, 'All screens').click();

  await p
    .locator('[data-journey] input[type=file]')
    .setInputFiles(picture('view.png'));

  await row(p, 'First, what').click();
  await expect(art(canvas(p))).toHaveAttribute('src', /brainstorming/);
  await row(p, 'Where should we send your').last().click();
  await expect(art(canvas(p))).toHaveAttribute('src', /brainstorming/);
  // Removed on this screen, so it stays without one.
  await row(p, 'How many days').click();
  await expect(art(canvas(p))).toHaveCount(0);
});

const clip = 'https://media.example/clip.webm';

/** A short recording, because the repository has no video. */
async function serveVideo(p: Page) {
  await p.goto('/robots.txt', { waitUntil: 'commit' });

  const data = await p.evaluate(async () => {
    const board = document.createElement('canvas');
    board.width = 320;
    board.height = 180;
    const pen = board.getContext('2d')!;
    const recorder = new MediaRecorder(board.captureStream(20));
    const parts: Blob[] = [];
    recorder.ondataavailable = (e) => parts.push(e.data);
    const ended = new Promise((done) => (recorder.onstop = done));
    recorder.start();

    for (let i = 0; i < 12; i++) {
      pen.fillStyle = i % 2 ? '#345' : '#467';
      pen.fillRect(0, 0, 320, 180);
      await new Promise((done) => setTimeout(done, 50));
    }

    recorder.stop();
    await ended;
    const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
    return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
  });

  problems = [];

  await p.route(clip, (route) =>
    route.fulfill({
      contentType: 'video/webm',
      body: Buffer.from(data, 'base64'),
    }),
  );
}

const video = (root: Locator) =>
  root.locator('[data-conversation-media] video');

const playing = (el: Locator) =>
  el.evaluate((node) => {
    const v = node as HTMLVideoElement;

    return {
      ready: v.readyState > 0 && v.videoWidth === 320,
      paused: v.paused,
      muted: v.muted,
      controls: v.controls,
    };
  });

test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('video plays beside a question and as a silent background', async ({
    page: p,
  }) => {
    await serveVideo(p);
    await trip(p);
    await row(p, 'How many days').click();
    const address = p.getByLabel('Image or video address');
    await address.fill(clip);
    await address.press('Enter');
    const beside = { ready: true, paused: true, muted: false, controls: true };
    const behind = { ready: true, paused: false, muted: true, controls: false };
    const film = video(canvas(p));
    await expect.poll(() => playing(film)).toEqual(beside);

    const played = async (state: object) => {
      await button(p, 'Play journey').click();
      await expect.poll(() => playing(video(player(p)))).toEqual(state);
      await expect(player(p).getByLabel('How many days')).toBeVisible();
      await p.keyboard.press('Escape');
      await expect(player(p)).toHaveCount(0);
    };

    await played(beside);

    // Behind the text on phones only.
    await button(p, 'Phone').click();
    await p.getByLabel('Media position').click();
    await p.getByRole('option', { name: 'Background' }).click();
    await expect.poll(() => playing(film)).toEqual(behind);
    await played(behind);
    await button(p, 'Desktop').click();
    await expect.poll(async () => (await playing(film)).controls).toBe(true);

    await p.getByLabel('Media position').click();
    await p.getByRole('option', { name: 'Background' }).click();
    await expect.poll(() => playing(film)).toEqual(behind);
    await played(behind);
    await p.setViewportSize({ width: 390, height: 844 });
    await expect(p.getByRole('button', { name: /^Screens, / })).toBeVisible();
    await expect.poll(() => playing(film)).toEqual(behind);
    await played(behind);
  });

  for (const transition of ['Slide', 'Fade'])
    test(`the player keeps up during a ${transition.toLowerCase()}`, async ({
      page: p,
    }) => {
      await trip(p);
      await button(p, 'All screens').click();
      await button(p, transition).click();
      await row(p, 'First, what').click();
      await button(p, 'Play journey').click();
      const play = player(p);
      const screen = play.locator('[data-conversation-screen]');
      const name = play.locator('[data-conversation-screen=name] input');
      await expect(name).toBeFocused();

      // Record how each screen starts moving.
      await p.evaluate(() => {
        const seen: string[] = [];
        (window as unknown as { seen: string[] }).seen = seen;

        const animate = Reflect.get(Element.prototype, 'animate');

        Element.prototype.animate = new Proxy(animate, {
          apply(target, el: Element, args: [Keyframe[]]) {
            if (el.closest('[data-player]'))
              seen.push(String(args[0][0]?.transform));

            return Reflect.apply(target, el, args);
          },
        });
      });

      await p.keyboard.type('Ada');
      // Two quick presses move on once.
      await Promise.all([p.keyboard.press('Enter'), p.keyboard.press('Enter')]);
      await expect(screen).toHaveAttribute('data-conversation-screen', 'mood');
      const answer = screen.locator('[data-answer]');

      await expect
        .poll(() =>
          answer.evaluate((el) => el.contains(document.activeElement)),
        )
        .toBe(true);

      await p.keyboard.press('a');
      await p.keyboard.press('Enter');
      await expect(screen).toHaveAttribute('data-conversation-screen', 'days');
      // Back while that screen is still arriving.
      await button(play, 'Back').click({ force: true });
      await expect(screen).toHaveAttribute('data-conversation-screen', 'mood');
      await expect(play.getByLabel('Slow and quiet')).toBeChecked();

      await expect
        .poll(() =>
          answer.evaluate((el) => el.contains(document.activeElement)),
        )
        .toBe(true);

      const seen = await p.evaluate(
        () => (window as unknown as { seen: string[] }).seen,
      );

      expect(seen).toEqual(
        transition === 'Slide'
          ? ['translateY(18px)', 'translateY(18px)', 'translateY(-18px)']
          : ['none', 'none', 'none'],
      );

      await expect
        .poll(() =>
          play.evaluate(
            (el) =>
              el
                .getAnimations({ subtree: true })
                .filter((a) => a.playState === 'running').length,
          ),
        )
        .toBe(0);

      await expect(answer).toBeVisible();
    });
});

test('fit, crop, overlay, brightness and focal point match the player', async ({
  page: p,
}) => {
  await trip(p);
  await row(p, 'How many days').click();
  const address = p.getByLabel('Image or video address');
  await address.fill('/images/dashboard.webp');
  await address.press('Enter');

  const look = (root: Locator) =>
    root.locator('[data-conversation-media]').evaluate((media) => {
      const image = getComputedStyle(media.querySelector('img')!);
      const cover = getComputedStyle(media.querySelector('span')!);

      return {
        fit: image.objectFit,
        position: image.objectPosition,
        zoom: image.scale,
        origin: image.transformOrigin.split(' ').length,
        overlay: cover.backgroundColor,
        strength: cover.opacity,
      };
    });

  const same = async () => {
    const drawn = await look(canvas(p));
    await button(p, 'Play journey').click();
    await expect(player(p).locator('[data-conversation-media]')).toBeVisible();
    expect(await look(player(p))).toEqual(drawn);
    await p.keyboard.press('Escape');
    await expect(player(p)).toHaveCount(0);
    return drawn;
  };

  await button(p, 'Show all').click();
  await p.getByRole('slider', { name: 'Media crop' }).fill('1.5');
  await p.getByRole('slider', { name: 'Brightness' }).fill('-60');
  await p.getByLabel('Overlay color').fill('#112233');
  await button(p, 'Focal point').click();

  await canvas(p)
    .getByRole('button', { name: /^Focal point/ })
    .focus();

  await p.keyboard.press('Shift+ArrowRight');

  expect(await same()).toMatchObject({
    fit: 'contain',
    position: '60% 50%',
    zoom: '1.5',
    overlay: 'rgb(17, 34, 51)',
    strength: '0.6',
  });

  await button(p, 'Phone').click();
  await button(p, 'Fill').click();
  await p.getByRole('slider', { name: 'Media crop' }).fill('2');
  expect(await same()).toMatchObject({ fit: 'cover', zoom: '2' });
  await button(p, 'Desktop').click();
  expect(await same()).toMatchObject({ fit: 'contain', zoom: '1.5' });
});

test('a host without ending storage still lets authors design endings', async ({
  page: p,
}) => {
  const check = await rewrite(
    p,
    /saveOutcomes: async \(c, definition\)/,
    'withoutOutcomes: async (c, definition)',
  );

  await trip(p);
  check();
  await button(p, 'Add screen').click();
  await expect(button(p, 'Ending')).toBeDisabled();

  await expect(button(p, 'Ending')).toHaveAttribute(
    'title',
    'Your app manages the endings of this form',
  );

  await p.keyboard.press('Escape');
  await row(p, 'Your ideas are').click();
  await expect(p.getByText('Your app manages which endings')).toBeVisible();
  await expect(p.getByLabel('Ending name')).toHaveCount(0);
  await button(p, /^Actions for Your ideas/).click();
  const actions = p.getByRole('dialog');
  await expect(button(actions, 'Play from here')).toBeVisible();
  await expect(button(actions, 'Delete')).toHaveCount(0);
  await expect(button(actions, 'Make default')).toHaveCount(0);
  await p.keyboard.press('Escape');
  await expect(actions).toHaveCount(0);

  // Delete on the row does nothing, and its text can still be written.
  await row(p, 'Your ideas are').press('Delete');
  await expect(row(p, 'Your ideas are')).toHaveCount(1);
  await text(p, 'Ending title').click();
  await p.keyboard.press(lineEnd);
  await p.keyboard.type(' soon');
  await expect(text(p, 'Ending title')).toContainText(' soon');
  await expect(p.getByText('Your app manages which endings')).toBeVisible();
});

for (const dark of [false, true])
  test(`every kind of screen and its panels are accessible${dark ? ' in dark' : ''}`, async ({
    page: p,
  }) => {
    await trip(p);

    if (dark)
      await p.evaluate(() => document.documentElement.classList.add('dark'));

    const found: unknown[] = [];

    const check = async (name: string, query = '[data-journey]') => {
      await p.evaluate(() =>
        Promise.allSettled(document.getAnimations().map((a) => a.finished)),
      );

      const { violations } = await new AxeBuilder({ page: p })
        .include(query)
        .analyze();

      for (const v of violations)
        found.push([name, v.id, v.nodes.map((n) => n.html.slice(0, 160))]);
    };

    const played = async (name: string) => {
      await button(p, 'Play journey').click();

      await expect(
        player(p).locator('[data-conversation-screen]'),
      ).toBeVisible();

      await check(name + ' played', '[role=dialog]');
      await p.keyboard.press('Escape');
      await expect(player(p)).toHaveCount(0);
    };

    await check('welcome');
    await played('welcome');

    // A picture, with all its settings and the focal point open.
    await row(p, 'How many days').click();
    const address = p.getByLabel('Image or video address');
    await address.fill('/images/dashboard.webp');
    await address.press('Enter');
    await button(p, 'Focal point').click();
    await check('media');
    await button(p, 'Focal point').click();
    await p.getByLabel('Media position').click();
    await p.getByRole('option', { name: 'Background' }).click();
    await check('background media');
    await played('background media');

    await button(p, 'Add question to this screen').click();
    await p.getByLabel('Search question types').fill('Number');
    await check('question types', '[role=dialog]');
    await p.keyboard.press('Enter');
    await expect(canvas(p).locator('[data-journey-question]')).toHaveCount(2);
    await check('several questions');
    await played('several questions');

    await row(p, 'What kind of trip').click();
    await button(p, 'Edit condition').first().click();
    await expect(button(p, 'Apply rule')).toBeVisible();
    await check('condition');

    if (await p.getByRole('dialog').count())
      await check('condition dialog', '[role=dialog]');

    await p.keyboard.press('Escape');

    await row(p, 'Your ideas are').click();
    await check('ending');
    await played('ending');
    await button(p, 'All screens').click();
    await check('all screens');
    expect(found).toEqual([]);
  });

test('questions without media keep a comfortable width in the middle', async ({
  page: p,
}) => {
  const column = (root: Locator) =>
    root.locator('[data-conversation-screen]').evaluate((screen) => {
      const own = screen.getBoundingClientRect();
      const scale = own.width / (screen as HTMLElement).offsetWidth;

      const box = screen
        .querySelector('[data-conversation-actions]')!
        .getBoundingClientRect();

      return {
        screen: own.width / scale,
        width: box.width / scale,
        left: (box.left - own.left) / scale,
        right: (own.right - box.right) / scale,
      };
    });

  for (const width of [1440, 1024, 390]) {
    await p.setViewportSize({ width, height: 844 });
    await trip(p);

    if (width === 390) {
      await p.getByRole('button', { name: /^Screens, / }).click();
      await row(p, 'How many days').click();
      await expect(list(p)).toHaveCount(0);
    } else await row(p, 'How many days').click();

    await expect(text(p, 'Question')).toHaveText('How many days do you have?');
    const drawn = await column(canvas(p));
    await button(p, 'Play journey').click();
    await expect(player(p).getByLabel('How many days')).toBeVisible();
    const played = await column(player(p));

    for (const box of [drawn, played]) {
      expect(Math.abs(box.left - box.right)).toBeLessThanOrEqual(1);
      expect(box.width).toBeLessThanOrEqual(45 * 16);

      if (box.screen >= 1000) expect(box.width).toBeGreaterThan(40 * 16);
      else expect(box.left).toBeLessThanOrEqual(48);
    }
  }
});

test('questions designed side by side get a wider screen', async ({
  page: p,
}) => {
  await trip(p);
  await row(p, 'How many days').click();
  await button(p, 'Add question to this screen').click();
  await p.getByLabel('Search question types').fill('Number');
  await p.keyboard.press('Enter');
  await p.keyboard.type('How many children?');

  // The control that folds the row never covers its title.
  const title = await row(p, 'How many days')
    .locator('.truncate')
    .first()
    .boundingBox();

  const fold = await button(
    p,
    'Collapse How many days do you have?',
  ).boundingBox();

  expect(title!.x + title!.width).toBeLessThanOrEqual(fold!.x);

  await button(p, 'Design').click();
  await button(p, 'Select Section').first().click();
  await button(p, 'Columns').click();
  await button(p, 'Journey').click();
  await button(p, 'Play journey').click();

  for (const root of [canvas(p), player(p)]) {
    const fields = root.locator('[data-journey-question], [data-answer]');
    await expect(fields.first()).toBeVisible();

    const width = await root
      .locator('[data-conversation-actions]')
      .evaluate((el) => (el as HTMLElement).offsetWidth);

    expect(width).toBeGreaterThan(45 * 16);
    expect(width).toBeLessThanOrEqual(72 * 16);
  }
});

const undoButton = (p: Page) => button(p, 'Undo');
const conversational = { name: 'Use conversational layout' } as const;

/** An empty conversation, so a test says everything it depends on. */
async function blank(p: Page) {
  await open(p, 'template=Blank form&view=journey');
  await expect(rows(p)).not.toHaveCount(0);
  await p.getByRole('button', conversational).click();
}

/** Find a type the way an author searches for it, then name the question. */
async function ask(p: Page, search: string, label: string) {
  await button(p, 'Add screen').click();
  await p.getByLabel('Search question types').fill(search);
  await p.keyboard.press('Enter');
  await expect(text(p, 'Question')).toBeFocused();
  await p.keyboard.type(label);
  await expect(text(p, 'Question')).toHaveText(label);
  // The picker fades out while the author is already typing.
  await expect(p.getByLabel('Search question types')).toHaveCount(0);
}

test('every ending keeps its own words, and undo survives adding one', async ({
  page: p,
}) => {
  await blank(p);
  await ask(p, 'Short text', 'Your name');

  await add(p, 'Ending');
  await expect(text(p, 'Ending title')).toBeFocused();
  await expect(undoButton(p)).toBeEnabled();

  // The first ending is edited while the new one is left alone.
  await row(p, 'Thank you').click();
  await text(p, 'Ending title').click();
  await p.keyboard.type('See you in May');
  await text(p, 'Ending text').click();
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.type('Bring a coat');
  await button(p, 'Screen ember').click();
  await expect(canvas(p).locator('[data-conversation-media]')).toBeVisible();

  await row(p, 'New ending').click();
  await expect(text(p, 'Ending title')).toHaveText('');

  await expect(text(p, 'Ending title')).toHaveAttribute(
    'data-placeholder',
    'New ending',
  );

  await expect(canvas(p)).not.toContainText('Bring a coat');
  await expect(canvas(p).locator('[data-conversation-media]')).toHaveCount(0);

  // It goes by its title, and stays apart once it is the default.
  await text(p, 'Ending title').click();
  await p.keyboard.type('Not this time');
  await expect(row(p, 'Not this time')).toBeVisible();

  await p.getByRole('button', { name: 'Actions for Not this time' }).click();
  await button(p.getByRole('dialog'), 'Make default').click();
  await expect(row(p, 'Not this time')).toContainText('Default');
  await row(p, 'See you in May').click();
  await expect(text(p, 'Ending text')).toHaveText('Bring a coat');

  // Undo still reaches what came before the endings.
  await ask(p, 'Email', 'Your email');

  // The keyboard reaches the very first one, whatever text went away.
  for (let i = 0; i < 30 && (await undoButton(p).isEnabled()); i++)
    await p.keyboard.press('ControlOrMeta+z');

  await expect(undoButton(p)).toBeDisabled();
  await expect(row(p, 'Your name')).toHaveCount(0);
  await expect(button(p, 'Redo')).toBeEnabled();
});

test('a title and a text show an earlier answer', async ({ page: p }) => {
  test.setTimeout(150_000);
  await blank(p);
  await ask(p, 'Short text', 'First name');
  await ask(p, 'Rating', 'Nice to meet you');
  await p.keyboard.type(', @first');
  const answers = p.getByRole('listbox', { name: 'Show an answer' });

  await expect(
    answers.getByRole('option', { name: 'First name' }),
  ).toBeVisible();

  await p.keyboard.press('Enter');
  await expect(answers).toHaveCount(0);
  await p.keyboard.type('. How was the ride?');

  const title = 'Nice to meet you, @First name. How was the ride?';
  await expect(text(p, 'Question')).toHaveText(title);

  await expect(
    row(p, 'Nice to meet you, First name. How was the ride?'),
  ).toBeVisible();

  // The answer goes as a whole, and comes back.
  for (let i = 0; i < 19; i++) await p.keyboard.press('Backspace');
  await expect(text(p, 'Question')).toHaveText('Nice to meet you, @First name');
  await p.keyboard.press('Backspace');
  await expect(text(p, 'Question')).toHaveText('Nice to meet you, ');
  await p.keyboard.press('ControlOrMeta+z');
  await expect(text(p, 'Question')).toContainText('@First name');

  // A text-only screen has a body, which can show it too.
  await add(p, 'Text only');
  await p.keyboard.type('One more thing');
  await text(p, 'Text').click();
  await p.keyboard.type('Thanks @');

  await answers
    .getByRole('option', { name: 'First name', exact: true })
    .click();

  await p.keyboard.type(', almost there');

  await expect(text(p, 'Text')).toHaveText('Thanks @First name, almost there');

  // Its question cannot go, or come later. Its new name shows everywhere.
  await row(p, 'First name').first().click();
  await p.getByRole('button', { name: 'Actions for First name' }).click();
  await button(p.getByRole('dialog'), 'Delete').click();

  await expect(
    p.getByText(/shows the answer to “First name”, which has to come first/),
  ).toBeVisible();

  await row(p, 'First name').first().click();
  await text(p, 'Question').click();
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.type('Your name');
  await row(p, 'One more thing').click();
  await expect(text(p, 'Text')).toContainText('Thanks @Your name');

  await row(p, 'Your name').first().click();
  await button(p, 'Play journey').click();
  const play = player(p);
  await expect(play.getByLabel('Your name')).toBeFocused();
  await p.keyboard.type('Ada');
  await p.keyboard.press('Enter');

  await expect(
    play.getByRole('group', { name: /^Nice to meet you, Ada/ }),
  ).toBeVisible();

  await play.getByRole('button', { name: /Continue/ }).click();
  await expect(play.getByText('Thanks Ada, almost there')).toBeVisible();

  // Nothing technical is left when the question was skipped.
  await play.getByRole('button', { name: 'Back' }).click();
  await play.getByRole('button', { name: 'Back' }).click();
  await play.getByLabel('Your name').fill('');
  await p.keyboard.press('Enter');

  await expect(
    play.getByRole('group', { name: /^Nice to meet you,/ }),
  ).toBeVisible();

  await expect(play).not.toContainText('{{');
});

test('an ending thanks people by name', async ({ page: p }) => {
  await blank(p);
  await ask(p, 'Short text', 'First name');
  await row(p, 'Thank you').click();
  await text(p, 'Ending title').click();
  await p.keyboard.type('Thank you, @fir');

  await p
    .getByRole('listbox', { name: 'Show an answer' })
    .getByRole('option', { name: 'First name' })
    .click();

  await expect(text(p, 'Ending title')).toHaveText('Thank you, @First name');
  await expect(row(p, 'Thank you, First name')).toBeVisible();

  // The question it shows cannot go.
  await p.getByRole('button', { name: 'Actions for First name' }).click();
  await button(p.getByRole('dialog'), 'Delete').click();

  await expect(
    p.getByText(/The ending “Thank you, First name” shows the answer/),
  ).toBeVisible();

  const play = player(p);

  for (const [name, title] of [
    ['Ada', 'Thank you, Ada'],
    ['', 'Thank you,'],
  ] as const) {
    await row(p, 'First name').first().click();
    await button(p, 'Play journey').click();
    await play.getByLabel('First name').fill(name);
    await p.keyboard.press('Enter');

    await expect(
      play.getByRole('heading', { name: title, exact: true }),
    ).toBeVisible();

    await p.keyboard.press('Escape');
    await expect(play).toHaveCount(0);
  }
});

test('question types go by other names, keep rules and have their limits', async ({
  page: p,
}) => {
  await blank(p);
  await ask(p, 'telephone', 'Your phone');
  const type = p.getByRole('combobox', { name: 'Question type', exact: true });
  await expect(type).toContainText('Phone');

  await ask(p, 'paragraph', 'Tell us more');
  await expect(type).toContainText('Long answer');
  await expect(canvas(p).locator('textarea')).toHaveCount(1);
  await p.getByLabel('Placeholder text').fill('Anything at all');
  await p.getByLabel('At least').fill('3');
  await p.getByLabel('At most').fill('2');
  await p.keyboard.press('Enter');
  await expect(p.getByText('Less than the least allowed.')).toBeVisible();
  await p.getByLabel('At most').fill('20');
  await p.keyboard.press('Enter');
  await expect(text(p, 'Placeholder')).toHaveText('Anything at all');

  // The same question, asked in one line.
  await type.click();
  await p.getByRole('option', { name: 'Short text' }).click();
  await expect(canvas(p).locator('textarea')).toHaveCount(0);
  await expect(p.getByLabel('At most')).toHaveValue('20');

  // A branch follows from one answer to several.
  await ask(p, 'radio', 'How did you travel?');
  await add(p, 'Ending');
  await row(p, 'How did you travel?').click();
  await button(p, 'Add branch').click();
  await button(p, 'Apply rule').click();
  await p.getByLabel('Go to').click();
  await p.getByRole('option', { name: 'Ending · New ending' }).click();
  const branch = p.getByRole('group', { name: 'Branch 1' });
  await expect(branch).toContainText('Option one');
  await type.click();
  await p.getByRole('option', { name: 'Multiple choice' }).click();
  await expect(canvas(p).locator('input[type=checkbox]')).toHaveCount(2);
  await expect(branch).toContainText('Option one');

  // Where nothing can be kept, the branch and its place are named.
  await type.click();
  await p.getByRole('option', { name: 'Short text' }).click();

  await expect(
    p.getByText(/A branch after “How did you travel\?” needs these answers/),
  ).toBeVisible();

  // Saving in the background leaves the message where it is.
  await expect(p.getByText('Draft', { exact: true })).toBeVisible();

  await expect(
    p.getByText(/A branch after “How did you travel\?” needs these answers/),
  ).toBeVisible();
});

test('a calculation and the look of all screens are set in Journey', async ({
  page: p,
}) => {
  await blank(p);
  await ask(p, 'Number', 'Nights');
  await ask(p, 'formula', 'Total');
  await p.getByLabel('First amount').click();
  await p.getByRole('option', { name: 'Nights' }).click();
  await p.getByLabel('Fixed amount').fill('120');
  await button(p, 'Use this calculation').click();
  await expect(p.getByText('Nights × 120')).toBeVisible();

  await button(p, 'All screens').click();
  await button(p, 'ocean accent').click();
  await button(p, 'Serif').click();

  await expect(canvas(p).locator('[data-action]').first()).toHaveCSS(
    'font-family',
    /serif|georgia/i,
  );

  // Playing from the total fills in the amount it needs.
  await button(p, 'Play journey').click();
  const play = player(p);
  await expect(play.locator('output')).toHaveText(/^[1-9]\d*$/);
  await button(play, 'Play from the start').click();
  await expect(play.getByLabel('Nights')).toBeFocused();
  await p.keyboard.type('3');
  await p.keyboard.press('Enter');
  await expect(play.locator('output')).toHaveText('360');

  // Both modes edit the same theme.
  await button(play, 'Close').click();
  await button(p, 'Design').click();

  if (!(await button(p, 'ocean accent').isVisible()))
    await button(p, 'Theme').click();

  await expect(button(p, 'ocean accent')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('picking an answer moves nothing, and the keyboard is told how to go on', async ({
  page: p,
}) => {
  await blank(p);
  await ask(p, 'radio', 'How did you travel?');
  await ask(p, 'textarea', 'Tell us more');
  await ask(p, 'Email', 'Your email');
  await button(p, 'Add question to this screen').click();
  await p.getByLabel('Search question types').fill('Yes or no');
  await p.keyboard.press('Enter');
  await p.keyboard.type('May we write?');
  await expect(text(p, 'Question')).toHaveCount(2);

  // Two titles on a screen are still titles.
  const size = await text(p, 'Question')
    .first()
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

  expect(size).toBeGreaterThanOrEqual(19);

  await row(p, 'How did you travel?').click();
  await button(p, 'Play journey').click();
  const play = player(p);
  const first = play.getByRole('radio').first();
  const next = play.getByRole('button', { name: /Continue|Submit/ });
  const clear = button(play, 'Clear answer');
  const before = await first.boundingBox();
  await expect(play.getByText('press Enter')).toBeVisible();
  await first.click();
  await expect(clear).toBeVisible();
  expect(Math.abs((await first.boundingBox())!.y - before!.y)).toBeLessThan(1);

  // Continue comes first, then Back, then taking the answer back.
  await p.keyboard.press('Tab');
  await expect(next).toBeFocused();
  await clear.click();
  await expect(first).not.toBeChecked();
  await expect(clear).toHaveCount(0);
  await expect(first).toBeFocused();
  await p.keyboard.press('Enter');

  await expect(play.getByLabel('Tell us more')).toBeFocused();
  await expect(play.getByText('Enter', { exact: true })).toBeVisible();
  await expect(play.getByText('press Enter')).toHaveCount(0);
  await p.keyboard.type('One');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Two');
  await expect(play.getByLabel('Tell us more')).toHaveValue('One\nTwo');
  await p.keyboard.press('ControlOrMeta+Enter');
  await expect(play.getByLabel('Your email')).toBeFocused();

  // With two questions the same holds for each of them.
  const yes = play.getByRole('radio', { name: 'Yes' });
  const at = await yes.boundingBox();
  await yes.click();
  await expect(clear).toBeVisible();
  expect(Math.abs((await yes.boundingBox())!.y - at!.y)).toBeLessThan(1);
});

test('progress stays readable on pictures, and a phone on its side fits', async ({
  page: p,
}) => {
  await trip(p);
  await button(p, 'All screens').click();
  await button(p, 'Counter').click();
  await button(p, 'This screen').click();
  await row(p, 'What kind of trip').click();
  await p.getByLabel('Media position').click();
  await p.getByRole('option', { name: 'Background' }).click();
  await button(p, 'Play journey').click();
  const play = player(p);
  const counter = play.getByText('2 / 6');
  await expect(counter).toBeVisible();

  /** The contrast between two computed colors, whatever their notation. */
  const contrast = await counter.evaluate((el) => {
    const { color, backgroundColor } = getComputedStyle(el);
    const context = document.createElement('canvas').getContext('2d')!;

    const light = (value: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      if (a !== 255) return NaN;

      const [x, y, z] = [r!, g!, b!].map((v) =>
        v / 255 <= 0.04045
          ? v / 255 / 12.92
          : ((v / 255 + 0.055) / 1.055) ** 2.4,
      );

      return 0.2126 * x! + 0.7152 * y! + 0.0722 * z!;
    };

    const [a, b] = [light(color), light(backgroundColor)];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });

  expect(contrast).toBeGreaterThan(4.5);
  await button(play, 'Close').click();
  await p.getByLabel('Media position').click();
  await p.getByRole('option', { name: 'Left' }).click();
  await button(p, 'Play journey').click();
  await p.setViewportSize({ width: 844, height: 390 });
  const next = play.getByRole('button', { name: /Continue/ });
  const over = play.locator('[data-over=answers]');
  await expect(next).toBeInViewport({ ratio: 1 });
  await expect(over).toHaveCount(0);

  for (const name of ['Slow and quiet', 'Surprise me'])
    await expect(play.getByText(name)).toBeInViewport({ ratio: 1 });

  // In a window that cannot fit them, the row hides what is behind it.
  await p.setViewportSize({ width: 390, height: 500 });
  await expect(next).toBeInViewport({ ratio: 1 });
  await expect(over).toHaveCount(1);

  const solid = await over.evaluate((el) => {
    const context = document.createElement('canvas').getContext('2d')!;
    context.fillStyle = getComputedStyle(el, '::before').backgroundColor;
    context.fillRect(0, 0, 1, 1);
    return context.getImageData(0, 0, 1, 1).data[3];
  });

  expect(solid).toBe(255);

  // An answer that is reached comes out from behind it.
  const last = play.getByRole('radio', { name: 'Surprise me' });
  await play.getByRole('radio').first().focus();
  for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowDown');
  await expect(last).toBeChecked();

  expect(
    await last.evaluate((el) => {
      const card = el.closest('[data-option]')!.getBoundingClientRect();

      const bar = document.querySelector(
        '[role=dialog] [data-conversation-actions]',
      )!;

      return bar.getBoundingClientRect().top - card.bottom;
    }),
  ).toBeGreaterThanOrEqual(0);

  // Text twice the size: nothing runs off, and a large row stops floating.
  await p.addStyleTag({ content: 'html { font-size: 200% }' });

  for (const [width, height] of [
    [390, 844],
    [844, 390],
  ] as const) {
    await p.setViewportSize({ width, height });
    await play.getByRole('radio').first().focus();

    const cut = await play
      .locator('[data-conversation-screen]')
      .evaluate((screen) =>
        [...screen.querySelectorAll('[data-option], input, button, h2')]
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.right > screen.getBoundingClientRect().right + 1),
      );

    expect(cut).toEqual([]);

    await expect(play.locator('[data-conversation-actions]')).toHaveCSS(
      'position',
      'relative',
    );
  }
});

test('a new branch leads nobody anywhere until it is finished', async ({
  page: p,
}) => {
  await blank(p);
  await ask(p, 'radio', 'How did you travel?');
  await ask(p, 'Email', 'Your email');
  await row(p, 'How did you travel?').click();

  const draft = p.getByRole('group', { name: 'New branch' });
  const branch = p.getByRole('group', { name: 'Branch 1' });
  await button(p, 'Add branch').click();
  await expect(draft).toContainText('Not used yet');
  await expect(draft).toBeInViewport({ ratio: 1 });
  await expect(draft.getByLabel('Answer reference')).toBeFocused();

  // Left unfinished it is gone, and it never led anywhere.
  await button(p, 'Play journey').click();
  const play = player(p);
  await play.getByRole('radio').first().click();
  await play.getByRole('button', { name: /Continue/ }).click();
  await expect(play.getByLabel('Your email')).toBeFocused();
  await button(play, 'Close').click();
  await row(p, 'Your email').click();
  await row(p, 'How did you travel?').click();
  await expect(draft).toHaveCount(0);
  await expect(branch).toHaveCount(0);

  // The same in Logic, where the shortcuts keep working afterwards.
  await button(p, 'Logic').click();
  const routing = p.getByRole('region', { name: 'Routing' });
  await p.getByLabel('Inspect page').click();
  await p.getByRole('option').filter({ hasText: 'How did' }).first().click();
  await button(p, '+ Branch').click();
  await expect(draft).toContainText('Choose when it applies and where');
  await button(p, 'Discard branch').click();
  await expect(draft).toHaveCount(0);
  await expect(button(p, '+ Branch')).toBeFocused();

  await button(p, '+ Branch').click();
  await button(p, 'Apply rule').click();
  await expect(draft).toContainText('Choose where it leads');
  await draft.getByLabel('Go to').click();

  await p
    .getByRole('option', { name: /^Ending/ })
    .first()
    .click();

  await expect(draft).toHaveCount(0);
  const remove = routing.getByRole('button', { name: 'Remove branch' });
  await expect(remove).toHaveCount(1);
  await remove.click();
  await expect(remove).toHaveCount(0);
  await p.keyboard.press('ControlOrMeta+z');
  await expect(remove).toHaveCount(1);

  // Also when nothing on the page has the focus.
  await p.evaluate(() => (document.activeElement as HTMLElement).blur());
  await p.keyboard.press('ControlOrMeta+z');
  await expect(remove).toHaveCount(0);
  await p.keyboard.press('ControlOrMeta+Shift+z');
  await expect(remove).toHaveCount(1);
});

test('a new form keeps no title nobody wrote, and a written one stays a screen', async ({
  page: p,
}) => {
  await blank(p);
  await add(p, 'Welcome screen');
  await expect(text(p, 'Welcome title')).toBeFocused();
  await p.keyboard.type('Coffee quiz');
  await expect(text(p, 'Welcome title')).toHaveText('Coffee quiz');
  await ask(p, 'Short text', 'Your name');
  await ask(p, 'Email', 'Your email');
  await expect(rows(p)).toHaveText([/Coffee/, 'Your name', 'Your email', /./]);
  await expect(canvas(p)).not.toContainText('Untitled');

  // Where a description goes is where it is offered.
  const title = await text(p, 'Question').boundingBox();
  const offer = await button(p, 'Add description').boundingBox();
  expect(offer!.y).toBeGreaterThanOrEqual(title!.y + title!.height - 4);

  // A title the author wrote on its own stays a screen of its own.
  await row(p, 'Coffee quiz').click();
  await add(p, 'Text only');
  await p.keyboard.type('Before we start');
  await row(p, 'Coffee quiz').click();
  await ask(p, 'Number', 'Cups a day');

  await expect(rows(p)).toHaveText([
    /Coffee/,
    'Cups a day',
    'Before we start',
    'Your name',
    'Your email',
    /./,
  ]);

  await row(p, 'Coffee quiz').click();
  await button(p, 'Play journey').click();
  const play = player(p);
  await expect(play.locator('section button')).toBeFocused();
  await p.keyboard.press('Enter');
  await expect(play.getByLabel('Cups a day')).toBeFocused();
  await p.keyboard.press('Enter');

  await expect(
    play.getByRole('heading', { name: 'Before we start' }),
  ).toBeVisible();

  await play.getByRole('button', { name: /Continue/ }).click();
  await expect(play.getByLabel('Your name')).toBeFocused();
  await expect(play).not.toContainText('Untitled');
  await p.keyboard.press('Enter');
  await expect(play.getByLabel('Your email')).toBeFocused();
  await p.keyboard.press('Enter');

  // The end is announced where the keyboard is.
  await expect(play.locator('[data-player] h2')).toBeFocused();
  await button(play, 'Close').click();
  await add(p, 'Ending');
  await rows(p).filter({ hasText: 'Thank' }).first().click();
  await expect(p.getByText('unless a branch leads')).toBeVisible();
  await button(p, 'Play journey').click();
  await expect(play.locator('[data-player] h2')).toBeFocused();
});

test('each question is named once, and problems say where they are', async ({
  page: p,
}) => {
  await trip(p);
  await rows(p).first().click();
  await button(p, 'Play journey').click();
  const play = player(p);
  await play.locator('section button').first().click();
  const name = play.getByRole('textbox', { name: /what should we call you/ });
  await expect(name).toBeFocused();

  /** What a screen reader finds, from the browser itself. */
  const session = await p.context().newCDPSession(p);

  const names = async () => {
    const { nodes } = await session.send('Accessibility.getFullAXTree');

    return nodes
      .filter((n) => !n.ignored && n.name?.value)
      .map((n) => n.role!.value + ' ' + n.name!.value)
      .filter((x) => /call you|kind of trip/.test(x) && !x.startsWith('Inline'))
      .toSorted();
  };

  expect(await names()).toEqual([
    'StaticText First, what should we call you?',
    'textbox First, what should we call you?',
  ]);

  await p.keyboard.type('Ada');
  await p.keyboard.press('Enter');
  const kind = play.getByRole('group', { name: /What kind of trip/ });
  await expect(kind).toBeVisible();
  await expect(kind).not.toHaveAttribute('aria-invalid', 'true');
  await p.keyboard.press('Enter');
  await expect(kind).toHaveAttribute('aria-invalid', 'true');
  await expect(kind).toHaveAccessibleDescription(/required/);
  const heard = await names();
  expect(heard.filter((x) => x.startsWith('group'))).toHaveLength(1);
  expect(heard.filter((x) => x.startsWith('LabelText'))).toEqual([]);

  // The button under the pointer stays readable in the theme's own color.
  await play.getByRole('button', { name: /Continue/ }).hover();

  const { violations } = await new AxeBuilder({ page: p })
    .include('[data-player]')
    .analyze();

  expect(violations.map((v) => v.id)).toEqual([]);
});

test('rules name the questions as the author wrote them, in their new order', async ({
  page: p,
}) => {
  await blank(p);
  await ask(p, 'Short text', 'First name');
  await ask(p, 'radio', 'Hi');
  await p.keyboard.type(' @fir');

  await p
    .getByRole('listbox', { name: 'Show an answer' })
    .getByRole('option', { name: 'First name', exact: true })
    .click();

  await expect(text(p, 'Question')).toHaveText('Hi @First name');
  await ask(p, 'Email', 'Your email');
  await ask(p, 'Number', 'Cups a day');

  const offered = async () => {
    await button(p, 'Show only when').click();
    await p.getByLabel('Answer reference').click();
    const options = p.getByRole('option');
    await expect(options.first()).toBeVisible();
    const names = await options.allTextContents();
    await options.first().click();
    await expect(options).toHaveCount(0);
    await button(p, 'Cancel').click();
    return names;
  };

  await row(p, 'Your email').click();
  expect(await offered()).toEqual(['First name', 'Hi First name']);

  // A question moved in front of another can decide whether that one shows.
  await row(p, 'Cups a day').click();
  await row(p, 'Cups a day').press('Alt+ArrowUp');

  await expect(rows(p)).toHaveText([
    'First name',
    'Hi First name',
    'Cups a day',
    'Your email',
    /./,
  ]);

  await row(p, 'Your email').click();

  expect(await offered()).toEqual([
    'First name',
    'Hi First name',
    'Cups a day',
  ]);

  // What still stops a form from ending says which questions it is about.
  await row(p, 'First name').first().click();
  await p.getByRole('switch', { name: 'Required' }).check();
  await row(p, 'Your email').click();
  await p.getByRole('switch', { name: 'Required' }).check();
  await button(p, 'Logic').click();
  await button(p, 'Simulate').click();

  await expect(
    p.getByRole('status').filter({ hasText: 'required' }),
  ).toHaveText(/“First name”, “Your email” · /);
});

test('a consent question keeps its own name in the type list', async ({
  page: p,
}) => {
  await blank(p);
  await ask(p, 'Consent', 'I agree to the terms');
  await expect(p.getByLabel('Question type')).toContainText('Consent');
  await ask(p, 'Yes or no', 'Do you take milk?');
  await expect(p.getByLabel('Question type')).toContainText('Yes or no');
});

test('typing 10 on a scale answers 10, and a later digit starts again', async ({
  page: p,
}) => {
  await open(p, 'example=trip&view=journey');
  await add(p, 'Opinion scale');
  await button(p, 'Play journey').click();
  const ten = p.getByRole('radio', { name: '10 of 10' });
  const one = p.getByRole('radio', { name: '1 of 10', exact: true });
  await expect(ten).toBeAttached();

  await p.keyboard.press('1');
  await expect(one).toBeChecked();
  await p.keyboard.press('0');
  await expect(ten).toBeChecked();

  // A new number, not the end of the last one.
  await p.keyboard.press('1');
  await expect(one).toBeChecked();
  await p.waitForTimeout(1700);
  await p.keyboard.press('0');
  await expect(p.getByRole('radio', { name: '0 of 10' }).first()).toBeChecked();
});
