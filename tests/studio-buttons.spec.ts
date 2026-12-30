import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

const button = (p: Page, name: string | RegExp) =>
  p.getByRole('button', {
    name,
    ...(typeof name === 'string' && { exact: true }),
  });

const form = (p: Page) => p.locator('form').last();

const pick = (p: Page, name: string) =>
  form(p).locator('label', { hasText: name });

const radio = (p: Page, name: string) => form(p).getByRole('radio', { name });

const shots = process.env.STUDIO_SHOTS;

const shot = async (p: Page, name: string) => {
  if (shots) await p.screenshot({ path: `${shots}/${name}.png` });
};

type Question = Record<string, unknown> & { id: string; label: string };

const choice = (id: string, label: string, options: string[], rest?: object) =>
  ({
    id,
    label,
    type: 'choice',
    required: true,
    options: options.map((name) => ({ id: name.toLowerCase(), label: name })),
    ...rest,
  }) as Question;

const tap = { variant: 'buttons', advance: true };
const color = choice('color', 'Color', ['Red', 'Blue']);
const size = choice('size', 'Size', ['Small', 'Large']);

/** Opens the preview of a form kept in this browser. */
async function preview(
  p: Page,
  pages: Question[][],
  appearance: object = { '["color"]': tap, '["size"]': tap },
  theme: object = {},
) {
  await p.addInitScript(
    (snapshot) =>
      localStorage.setItem(
        'form-studio:demo:v1:buttons',
        JSON.stringify(snapshot),
      ),
    {
      version: 1,
      revisions: [],
      design: { theme, appearance },
      definition: {
        formatVersion: 2,
        steps: pages.map((fields, i) => ({ id: 'page' + i, fields })),
      },
    },
  );

  await p.goto('/form-studio?draft=buttons&view=preview');
  await expect(form(p)).toBeVisible();
}

const done = (p: Page) => p.getByText('Response received');

/** Longer than the moment a choice is shown before the form continues. */
const settled = (p: Page) => p.waitForTimeout(900);

const violations = async (p: Page, include: string) =>
  (await new AxeBuilder({ page: p }).include(include).analyze()).violations.map(
    (v) => [v.id, v.nodes.slice(0, 2).map((n) => n.target)],
  );

test('a tap answers, continues and submits', async ({ page: p }) => {
  await preview(p, [[color], [size]]);
  await expect(button(p, 'Continue')).toHaveCount(0);

  await expect(form(p).getByRole('group').last()).toHaveAccessibleDescription(
    'Choosing an answer continues.',
  );

  await pick(p, 'Red').click();
  await expect(radio(p, 'Red')).toBeChecked();
  await expect(radio(p, 'Small')).toBeVisible();
  await expect(button(p, 'Submit')).toHaveCount(0);
  await pick(p, 'Large').click();
  await expect(done(p)).toBeVisible();
});

test('a double tap answers one question', async ({ page: p }) => {
  await preview(p, [[color], [size]]);
  await pick(p, 'Red').dblclick();
  await expect(radio(p, 'Small')).toBeVisible();
  await settled(p);
  await expect(radio(p, 'Small')).not.toBeChecked();
  await expect(done(p)).toHaveCount(0);
});

test('changing your mind at once counts the last tap', async ({ page: p }) => {
  await preview(p, [[color], [size]]);
  await pick(p, 'Red').click();
  await pick(p, 'Blue').click();
  await expect(radio(p, 'Small')).toBeVisible();
  await settled(p);
  await expect(radio(p, 'Small')).toBeVisible();
  await button(p, 'Back').click();
  await expect(radio(p, 'Blue')).toBeChecked();
});

test('arrow keys look around, Space continues', async ({ page: p }) => {
  await preview(p, [[color], [size]]);
  await radio(p, 'Red').focus();
  await p.keyboard.press('ArrowDown');
  await expect(radio(p, 'Blue')).toBeChecked();
  await settled(p);
  await expect(radio(p, 'Blue')).toBeVisible();

  // The button is there for whoever answered without a tap.
  await expect(button(p, 'Continue')).toBeVisible();
  await p.keyboard.press('Space');
  await expect(radio(p, 'Small')).toBeVisible();
});

test('the answer already given continues after going back', async ({
  page: p,
}) => {
  await preview(p, [[color], [size]]);
  await pick(p, 'Red').click();
  await expect(radio(p, 'Small')).toBeVisible();
  await button(p, 'Back').click();
  await expect(radio(p, 'Red')).toBeChecked();
  await expect(button(p, 'Continue')).toBeVisible();
  await settled(p);
  await expect(radio(p, 'Red')).toBeVisible();
  await pick(p, 'Red').click();
  await expect(radio(p, 'Small')).toBeVisible();
});

test('a page with something left to answer waits', async ({ page: p }) => {
  await preview(p, [[color, size]]);
  await pick(p, 'Large').click();
  await settled(p);
  await expect(radio(p, 'Large')).toBeChecked();
  await expect(button(p, 'Test submission')).toBeVisible();

  // Not the last question, so nothing is submitted from the middle.
  await pick(p, 'Red').click();
  await settled(p);
  await expect(done(p)).toHaveCount(0);
  await pick(p, 'Large').click();
  await expect(done(p)).toBeVisible();
});

test('an answer that brings up a follow-up stays', async ({ page: p }) => {
  const why = choice('why', 'Why?', ['Calm', 'Habit'], {
    visibleWhen: { field: 'color', equals: 'blue' },
  });

  await preview(p, [[color, why], [size]]);
  await pick(p, 'Blue').click();
  await expect(radio(p, 'Calm')).toBeVisible();
  await settled(p);
  await expect(radio(p, 'Calm')).toBeVisible();

  // This one takes the follow-up away again.
  await pick(p, 'Red').click();
  await expect(radio(p, 'Small')).toBeVisible();
});

test('an optional question can still be skipped', async ({ page: p }) => {
  await preview(p, [[{ ...color, required: false }], [size]]);
  await button(p, 'Continue').click();
  await expect(radio(p, 'Small')).toBeVisible();
  await button(p, 'Back').click();
  await pick(p, 'Red').click();
  await expect(radio(p, 'Small')).toBeVisible();
});

test('letters answer and continue in a conversation', async ({ page: p }) => {
  await preview(p, [[color], [size]], undefined, {
    conversation: { enabled: true },
  });

  await expect(radio(p, 'Red')).toBeVisible();
  await pick(p, 'Red').click();
  await expect(radio(p, 'Small')).toBeVisible();
  await shot(p, 'buttons-conversation');
  await p.keyboard.press('b');
  await expect(radio(p, 'Large')).toBeHidden();
  await expect(radio(p, 'Small')).toHaveCount(0);
});

test('stars and yes or no can continue too', async ({ page: p }) => {
  await preview(
    p,
    [
      [{ id: 'stars', label: 'Stars', type: 'rating', max: 5, required: true }],
      [{ id: 'again', label: 'Again?', type: 'boolean', required: true }],
    ],
    { '["stars"]': { advance: true }, '["again"]': { advance: true } },
  );

  await form(p).locator('label:has([type=radio])').nth(3).click();
  await expect(radio(p, 'No')).toBeVisible();
  await pick(p, 'No').click();
  await expect(done(p)).toBeVisible();
});

test('a refused answer can be sent again', async ({ page: p }) => {
  await p.goto('/#/forms/' + encodeURIComponent('failure and recovery'));
  await p.getByLabel('Simulate failure').selectOption('Refused tap');
  await pick(p, 'Just me').click();
  await expect(p.getByText('The request was refused')).toBeVisible();
  await expect(button(p, 'Submit')).toBeVisible();
  await expect(radio(p, 'Just me')).toBeChecked();
  await pick(p, 'Just me').click();
  await expect(done(p)).toBeVisible();
});

test('a poll in a dialog takes two taps', async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto('/#/forms/' + encodeURIComponent('pop-up poll'));
  await button(p, 'Ask a quick question').click();
  const dialog = p.getByRole('dialog', { name: 'Two quick questions' });
  await expect(pick(p, 'A SaaS product')).toBeVisible();
  await p.waitForTimeout(400);
  await shot(p, 'buttons-popup');
  expect(await violations(p, '[role=dialog]')).toEqual([]);
  await pick(p, 'A SaaS product').click();
  await pick(p, 'A team').click();
  await expect(dialog).toContainText('Thanks. That helps us a lot.');
  await p.keyboard.press('Escape');
  await expect(p.getByText('Answered in two taps.')).toBeVisible();
});

for (const scheme of ['light', 'dark'])
  test(`buttons are readable and accessible in ${scheme}`, async ({
    page: p,
  }) => {
    await p.goto('/form-studio?example=poll&view=preview');
    await expect(pick(p, 'Just looking')).toBeVisible();

    await p.evaluate(
      (dark) => document.documentElement.classList.toggle('dark', dark),
      scheme === 'dark',
    );

    await p.waitForTimeout(500);
    expect(await violations(p, 'form')).toEqual([]);
    await pick(p, 'Just looking').hover();
    await p.waitForTimeout(300);
    expect(await violations(p, 'form')).toEqual([]);
    await shot(p, 'buttons-' + scheme);
    await radio(p, 'Just looking').focus();
    await p.keyboard.press('ArrowUp');
    await p.waitForTimeout(300);
    expect(await violations(p, 'form')).toEqual([]);

    // The chosen button is as solid as the one that continues.
    const fill = (at: Locator) =>
      at.evaluate((el) => getComputedStyle(el).backgroundColor);

    expect(await fill(pick(p, 'Changing a booking'))).toBe(
      await fill(button(p, 'Continue')),
    );

    await shot(p, 'buttons-chosen-' + scheme);
  });

test('write a button question with the keyboard and answer it', async ({
  page: p,
}) => {
  await p.goto('/form-studio?template=Blank%20form&view=writing');
  const page = p.getByRole('region', { name: 'Writing surface' });
  await expect(page.getByRole('heading').first()).toBeVisible();
  await p.keyboard.type('Quick question');
  await p.keyboard.press('Enter');
  await p.keyboard.type('/buttons');
  await expect(p.getByRole('option').first()).toContainText('Buttons');
  await p.keyboard.press('Enter');

  for (const text of ['Did you find it?', 'Yes', 'Not yet']) {
    await p.keyboard.type(text);
    await p.keyboard.press('Enter');
  }

  await shot(p, 'buttons-writing');
  await button(p, 'Preview').click();
  await expect(pick(p, 'Not yet')).toBeVisible();
  await expect(button(p, 'Submit')).toHaveCount(0);
  await shot(p, 'buttons-written');
  await pick(p, 'Not yet').click();
  await expect(done(p)).toBeVisible();
});

test('Design turns a list into buttons and says when they continue', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=research&view=design');
  const stage = p.locator('[data-stage]').first();

  const question = stage
    .locator('[data-question]:has([data-option] [type=radio])')
    .first();

  await question.click({ position: { x: 6, y: 6 } });
  const panel = p.getByRole('complementary').last();
  await panel.getByLabel('Presentation').click();
  await p.getByRole('option', { name: 'Buttons' }).click();
  const auto = panel.getByLabel('Continue after answering');
  await expect(auto).toBeChecked();

  await expect(
    panel.getByText('Works on the last question of a page.'),
  ).toBeVisible();

  await expect(question.locator('input.sr-only').first()).toBeAttached();
  await shot(p, 'buttons-design');
  await auto.click();
  await expect(auto).not.toBeChecked();
  await button(p, 'Undo').click();
  await expect(auto).toBeChecked();
  await button(p, 'Undo').click();
  await expect(question.locator('input.sr-only')).toHaveCount(0);
});

test('Journey offers buttons as a type, and another type drops them', async ({
  page: p,
}) => {
  await p.goto('/form-studio?example=poll&view=journey');
  const type = p.getByLabel('Question type');
  await expect(type).toContainText('Buttons');
  const auto = p.getByRole('switch', { name: 'Continue after answering' });
  await expect(auto).toBeChecked();
  await type.click();
  await p.getByRole('option', { name: 'Multiple choice' }).click();
  await expect(type).toContainText('Multiple choice');
  await expect(auto).toHaveCount(0);
  await type.click();
  await p.getByRole('option', { name: 'Single choice' }).click();
  await expect(auto).not.toBeChecked();
  await type.click();
  await p.getByRole('option', { name: 'Buttons' }).click();
  await expect(auto).toBeChecked();
});
