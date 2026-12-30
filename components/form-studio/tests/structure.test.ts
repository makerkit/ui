import { describe, expect, it } from 'vite-plus/test';

import { fromText } from '@kit/editor/model';
import {
  surveyExtensions,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import { fragmentOf } from '../src/fragments';
import {
  field,
  tools,
  vendor,
  workshop,
  workshopDesign,
  type FlowDefinition,
  type Presentation,
} from '../src/model';
import { createStructure } from '../src/structure';
import { ORIGIN, problems, studio, type TestStudio } from './harness';

const page = 'session';
const tool = (command: string) => tools().find((t) => t.command === command)!;
const open = () => studio(workshop, workshopDesign);
const at = (id: string) => ({ page, id });
const title = 'Landscape in watercolor';
const details = 'A two-hour studio class. All materials included.';

const START =
  '[' +
  title +
  ', ' +
  details +
  ' | image], [?Your name | ?Email address], ?Choose a session';

const lines = (text: string) =>
  fragmentOf({ lines: [{ kind: 'paragraph', text }] }, ORIGIN);

const range = (s: TestStudio, a: [string, number], b: [string, number]) => ({
  type: 'text' as const,
  anchor: s.at(...a),
  focus: s.at(...b),
});

describe('typing in columns', () => {
  it('adds a line and then a question below Name without moving Email', () => {
    const s = open();
    expect(s.show()).toBe(START);
    const name = s.id('Your name');
    s.run(s.edit.split({ ...at(name), part: 'label', offset: 9 }));
    expect(s.show()).toContain('[?Your name, _ | ?Email address]');
    const line = s.caret();
    expect(line).toMatchObject({ offset: 0, part: 'text' });
    const rich = fromText('For your badge.');
    s.run(s.edit.write([{ page, id: line.id, type: 'paragraph', rich }]));
    expect(s.show()).toContain('[?Your name, For your badge. | ?Email');
    s.run(s.edit.split({ ...line, offset: 15 }));

    s.run(
      s.edit.replace(
        s.store.get().selection,
        fragmentOf({ tool: tool('email') }, ORIGIN),
      ),
    );

    expect(s.show()).toContain(
      '[?Your name, For your badge., ?Email | ?Email address]',
    );

    expect(s.caret()).toMatchObject({ part: 'label', offset: 5, of: 'Email' });
    expect(problems(s.doc())).toEqual([]);
    while (s.store.undo());
    expect(s.show()).toBe(START);
    while (s.store.redo());
    expect(s.show()).toContain('For your badge., ?Email |');
  });

  it('splits, joins and exits lines one level at a time', () => {
    const s = open();
    s.run(s.edit.split(s.at(details, 25)));
    expect(s.show()).toContain('studio class. , All materials included. |');
    expect(s.caret()).toMatchObject({ offset: 0 });
    s.run(s.edit.merge(s.caret(), 'back'));
    expect(s.show()).toBe(START);
    expect(s.caret()).toMatchObject({ offset: 25, of: details });
    s.run(s.edit.split({ ...s.caret(), offset: details.length }));
    s.run(s.edit.split(s.caret()));
    expect(s.show()).toBe(START.replace('], [?Your', '], _, [?Your'));

    // Outside any container, an empty line only makes another one.
    s.run(s.edit.split(s.caret()));
    expect(s.show()).toContain('], _, _, [?Your');
    s.run(s.edit.merge(s.caret(), 'back'));
    s.run(s.edit.merge(s.caret(), 'back'));
    expect(s.show()).toBe(START);
  });

  it('starts a paragraph after a heading and pushes a heading down', () => {
    const s = open();
    s.run(s.edit.split(s.at(title, 9)));

    expect(s.page().layout.slice(0, 2)).toEqual([
      { type: 'heading', text: 'Landscape' },
      { type: 'paragraph', text: ' in watercolor' },
    ]);

    s.run(s.edit.split(s.at('Landscape', 0)));
    expect(s.show()).toContain('[_, Landscape');
    expect(s.caret()).toMatchObject({ of: 'Landscape', offset: 0 });
    s.run(s.edit.merge(s.caret(), 'back'));
    expect(s.show()).toContain('[Landscape,  in watercolor');
  });

  it('never merges columns, and removes them once all are empty', () => {
    const s = open();

    s.run(
      s.edit.insert(fragmentOf({ element: 'columns' }, ORIGIN), {
        page,
        parent: null,
        before: 'time',
      }),
    );

    expect(s.show()).toContain('], [ | ], ?Choose');
    s.run(s.edit.split(s.caret()));
    expect(s.show()).toContain('], [_ | ], ?Choose');
    const line = s.caret();

    const type = (text: string) =>
      s.run(
        s.edit.write([
          { page, id: line.id, type: 'paragraph', rich: fromText(text) },
        ]),
      );

    type('Hi');

    expect(s.edit.merge({ ...line, offset: 0 }, 'back')).toEqual({
      ok: false,
      reason: '',
      unchanged: true,
    });

    type('');
    s.run(s.edit.merge(line, 'back'));
    expect(s.show()).toBe(START.replace('], ?Choose', '], _, ?Choose'));
  });
});

describe('moving', () => {
  it('leaves an empty column where the last block of a column was', () => {
    const s = open();
    s.run(s.edit.move([at('email')], { page, parent: null, before: 'time' }));
    expect(s.show()).toContain('[?Your name | ], ?Email address, ?Choose');
    expect(s.selected()).toEqual(['email']);
    s.store.undo();
    expect(s.show()).toBe(START);
  });

  it('makes columns beside a block and adds one to a row', () => {
    const s = open();

    s.run(
      s.edit.move([at('time')], {
        page,
        parent: s.id('column:name'),
        beside: { id: 'name', side: 'right' },
      }),
    );

    expect(s.show()).toContain('[?Your name | ?Choose a session | ?Email');
    expect(s.page().byId.get('attendee')?.style?.columns).toBe(3);
    const t = open();

    t.run(
      t.edit.move([at('attendee')], {
        page,
        parent: null,
        beside: { id: 'time', side: 'left' },
      }),
    );

    expect(t.show()).toContain(
      '[[?Your name | ?Email address] | ?Choose a session]',
    );

    expect(problems(t.doc())).toEqual([]);
  });

  it('swaps columns instead of leaving an empty one', () => {
    const s = open();

    s.run(
      s.edit.move([at('email')], {
        page,
        parent: 'attendee',
        beside: { id: 'column:name', side: 'left' },
      }),
    );

    expect(s.show()).toContain('[?Email address | ?Your name], ?Choose');
    expect(s.page().byId.get('attendee')?.style?.columns).toBe(2);
  });

  it('moves column widths along with their columns', () => {
    const s = open();
    s.run(s.edit.move([at('copy')], { page, parent: 'opening' }));
    expect(s.show()).toContain('[image | ' + title);
    expect(s.page().byId.get('opening')?.style?.ratio).toBe(44);
  });

  it('gives a new column the average width of the others', () => {
    const s = open();
    s.run(s.edit.addColumn(at('opening'), 'column:art'));

    expect(s.page().byId.get('opening')?.style).toMatchObject({
      columns: 3,
      tracks: [56, 50, 44],
    });

    s.run(s.edit.remove([at(s.caret().id)]));

    expect(s.page().byId.get('opening')?.style).toMatchObject({
      columns: 2,
      ratio: 56,
    });
  });

  it('closes a row that lost its second column, keeping a designed box', () => {
    const s = open();
    s.run(s.edit.remove([at('column:email')]));
    expect(s.show()).toContain('], ?Your name, ?Choose');
    s.run(s.edit.remove([at('column:art')]));
    expect(s.show()).toContain('{{' + title + ', ' + details + '}}, ?Your');

    expect(s.page().byId.get('opening')?.style?.fill).toBe(
      open().page().byId.get('opening')?.style?.fill,
    );
  });

  it('refuses itself, its contents and locks, and ignores no-ops', () => {
    const s = open();

    expect(s.edit.canPlace([at('opening')], { page, parent: 'copy' })).toEqual({
      ok: false,
      reason: 'A section can’t go inside itself.',
    });

    for (const to of [
      { page, parent: null, before: 'time' },
      { page, parent: null, before: 'attendee' },
    ])
      expect(s.edit.canPlace([at('attendee')], to)).toMatchObject({
        unchanged: true,
      });

    expect(
      s.edit.canPlace([at('name')], { page, parent: 'column:name' }),
    ).toMatchObject({ unchanged: true });

    const locked = structuredClone(workshopDesign);
    locked.layouts!.session![1]!.locked = true;
    const t = studio(workshop, locked);

    expect(
      t.edit.canPlace([at('time')], { page, parent: 'column:name' }),
    ).toMatchObject({ ok: false, reason: expect.stringMatching(/^Unlock/) });

    expect(t.edit.remove([at('name')]).ok).toBe(false);
  });

  it('moves several blocks between pages with their rules, or says why', () => {
    const s = studio(vendor);
    const country = { page: 'company', id: s.id('Location') };
    const tax = { page: 'company', id: s.id('Tax registration') };
    const to = { page: 'people', parent: null };

    expect(s.edit.move([country], to)).toMatchObject({
      ok: false,
      reason: expect.stringContaining('“Tax registration”'),
    });

    expect(s.edit.remove([country])).toMatchObject({
      ok: false,
      reason: expect.stringContaining('“Tax registration”'),
    });

    s.run(s.edit.move([tax, country], to));
    expect(s.show('company')).not.toContain('Location');
    expect(s.show('people')).toMatch(/\?Location, \?Tax registration$/);
    expect(problems(s.doc())).toEqual([]);
  });

  it('keeps a page valid when its last block leaves', () => {
    const s = studio(vendor);

    const blocks = s
      .page('proof')
      .roots.map((b) => ({ page: 'proof', id: b.id }));

    s.run(s.edit.move(blocks, { page: 'people', parent: null }));
    expect(s.show('proof')).toBe('_');
    expect(problems(s.doc())).toEqual([]);
  });

  it('reorders peers at one size and leaves the other sizes alone', () => {
    const s = open();

    const order = (size: 'style' | 'tablet' | 'mobile') =>
      s.page().roots.map((b) => b[size]?.order ?? 0);

    s.run(
      s.edit.move([at('time')], {
        page,
        parent: null,
        before: 'opening',
        visual: { size: 'mobile' },
      }),
    );

    expect(s.show()).toBe(START);
    expect(order('mobile')).toEqual([1, 2, 0]);
    expect(order('style')).toEqual([0, 0, 0]);

    // The next drop counts from the order shown at that size.
    s.run(
      s.edit.move([at('attendee')], {
        page,
        parent: null,
        visual: { size: 'mobile', after: 'time' },
      }),
    );

    expect(s.show()).toBe(START);
    expect(order('mobile')).toEqual([2, 1, 0]);
  });

  it('refuses a place that no longer exists and leaves the page as it was', () => {
    const s = open();
    const before = structuredClone(s.doc());

    for (const to of [
      { page, parent: 'deleted' },
      { page, parent: null, before: 'stale' },
      {
        page,
        parent: null,
        visual: { size: 'mobile' as const, after: 'missing' },
      },
    ])
      expect(s.edit.move([at('time')], to).ok).toBe(false);

    s.edit.move([at('copy')], { page, parent: 'column:name' });
    expect(s.doc()).toEqual(before);
  });
});

describe('containers', () => {
  it('wraps and unwraps without changing what is inside', () => {
    const s = open();
    s.run(s.edit.wrap([at('name')], 'section'));
    expect(s.show()).toContain('[{?Your name} | ?Email address]');
    s.run(s.edit.unwrap(at(s.selected()[0]!)));
    expect(s.show()).toBe(START);
    s.run(s.edit.wrap([at('attendee'), at('time')], 'columns'));
    expect(s.show()).toContain('[[?Your name | ?Email address] | ?Choose');
    s.run(s.edit.unwrap(at(s.selected()[0]!)));
    expect(s.show()).toBe(START);
    s.run(s.edit.unwrap(at('attendee')));
    expect(s.show()).toContain('], ?Your name, ?Email address, ?Choose');
    expect(problems(s.doc())).toEqual([]);
  });

  it('leaves blocks that already are side by side as they are', () => {
    const s = open();
    const pair = [at('name'), at('email')];

    expect(s.edit.wrap(pair, 'columns')).toMatchObject({
      ok: false,
      unchanged: true,
    });

    // The same for two of three, but not for the outer two.
    s.run(s.edit.addColumn(at('attendee')));
    const third = s.page().byId.get('attendee')!.children![2]!.id;
    s.run(s.edit.insert(lines('Note'), { page, parent: third }));
    const three = '[?Your name | ?Email address | Note]';
    expect(s.show()).toContain(three);

    expect(s.edit.wrap(pair, 'columns')).toMatchObject({ unchanged: true });
    s.run(s.edit.wrap([at('name'), at(s.id('Note'))], 'columns'));
    expect(s.show()).toContain('[[?Your name | Note] | ?Email address]');
    s.store.undo();
    expect(s.show()).toContain(three);
  });

  it('leaves no empty column where wrapped blocks came from', () => {
    const s = open();
    s.run(s.edit.wrap([at('name'), at('email')], 'section'));
    expect(s.show()).toContain('image], {?Your name, ?Email address}, ?Choose');
    s.store.undo();
    expect(s.show()).toBe(START);

    for (const as of ['columns', 'section'] as const) {
      const inside = as === 'columns' ? '[A | B]' : '{A, B}';
      const s = open();

      s.run(
        s.edit.insert(lines('A'), { page, parent: null, before: 'attendee' }),
      );

      s.run(s.edit.addColumn(at('attendee')));
      s.run(s.edit.addColumn(at('attendee')));
      const blank = s.page().byId.get('attendee')!.children![2]!.id;
      s.run(s.edit.insert(lines('B'), { page, parent: blank }));

      // The column that was blank before stays blank.
      const row = '[?Your name | ?Email address | B | ]';
      expect(s.show()).toContain('A, ' + row);
      s.run(s.edit.wrap([at(s.id('A')), at(s.id('B'))], as));

      expect(s.show()).toContain(
        inside + ', [?Your name | ?Email address | ], ',
      );

      expect(problems(s.doc())).toEqual([]);
      s.store.undo();
      expect(s.show()).toContain('A, ' + row);
    }
  });

  it('keeps the contents of a removed column', () => {
    const s = open();
    s.run(s.edit.removeColumn(at('column:email')));
    expect(s.show()).toContain('], ?Your name, ?Email address, ?Choose');
  });

  it('duplicates a column and a row with new identities', () => {
    const s = open();
    s.run(s.edit.duplicate([at('column:name')]));
    expect(s.show()).toContain('[?Your name | ?Your name | ?Email address]');
    s.run(s.edit.duplicate([at('attendee')]));
    expect(s.show().match(/\?Your name/g)).toHaveLength(4);
    expect(problems(s.doc())).toEqual([]);
  });
});

describe('ranges', () => {
  it('deletes across blocks and columns without joining columns', () => {
    const s = open();
    s.run(s.edit.removeRange(range(s, [title, 9], [details, 5])));
    expect(s.show()).toContain('[Landscape-hour studio class.');
    expect(s.caret()).toMatchObject({ offset: 9 });
    const t = open();
    const end = { page, id: 'email', part: 'label' as const, offset: 3 };

    t.run(
      t.edit.removeRange({
        type: 'text',
        anchor: end,
        focus: t.at(details, 5),
      }),
    );

    expect(t.show()).toBe('[' + title + ', A two | ], ?Choose a session');
    expect(t.caret()).toMatchObject({ offset: 5, of: 'A two' });
    t.store.undo();
    expect(t.show()).toBe(START);
  });

  it('replaces a range inline or with blocks', () => {
    const s = open();
    const copied = s.edit.copy(range(s, [details, 2], [details, 10]))!;
    expect(copied.open).toEqual({ start: true, end: true });
    s.run(s.edit.replace(range(s, [title, 0], [title, 9]), copied));
    expect(s.show()).toContain('[two-hour in watercolor, ');
    expect(s.caret()).toMatchObject({ offset: 8 });

    s.run(
      s.edit.replace(
        range(s, [details, 5], [details, 15]),
        fragmentOf({ tool: tool('rating') }, ORIGIN),
      ),
    );

    expect(s.show()).toMatch(/A two, \?[^,]+, io class\. All/);
    expect(problems(s.doc())).toEqual([]);
  });

  it('copies part of a line, questions and whole rows together', () => {
    const s = open();

    const copied = s.edit.copy({
      type: 'text',
      anchor: s.at(details, 10),
      focus: { page, id: 'time', part: 'label', offset: 4 },
    })!;

    expect(copied.open).toEqual({ start: true });
    expect(copied.fields).toHaveLength(3);
    const t = studio(vendor);
    t.run(t.edit.insert(copied, { page: 'proof', parent: null }));
    expect(t.show('proof')).toContain('[?Your name | ?Email address], ?Choose');
    expect(problems(t.doc())).toEqual([]);
  });
});

describe('pages', () => {
  it('splits a line and its row, and merges the pages again', () => {
    const s = open();
    s.run(s.edit.splitPage(at('email')));
    const [first, second] = s.store.get().definition.steps.map((x) => x.id);
    expect(s.show(first)).toMatch(/, \?Your name$/);
    expect(s.show(second)).toBe('?Email address, ?Choose a session');
    expect(s.caret()).toMatchObject({ page: second, of: 'Email address' });
    s.run(s.edit.mergePage(second!, 'previous'));

    expect(s.show()).toBe(
      START.replace(
        '[?Your name | ?Email address]',
        '?Your name, ?Email address',
      ),
    );

    s.run(s.edit.splitPage(s.at(details, 25)));
    expect(s.show()).toBe('{{' + title + ', A two-hour studio class. }}');
    expect(problems(s.doc())).toEqual([]);
  });

  it('runs routes after the second half', () => {
    const s = studio(routed);
    s.run(s.edit.splitPage({ page: 'a', id: s.id('Two') }));
    const [a, b] = s.store.get().definition.steps;
    expect(a!.branches ?? []).toEqual([]);
    expect(b!.branches).toHaveLength(1);
    expect(s.edit.mergePage(b!.id, 'next')).toMatchObject({ ok: false });
    s.run(s.edit.mergePage(b!.id, 'previous'));
    expect(s.store.get().definition.steps[0]!.branches).toHaveLength(1);
  });

  it('takes a route along when its question moves below the break', () => {
    const s = studio(routed);
    const before = structuredClone(s.doc());
    const first = s.id('One');

    s.run(
      s.edit.insert(
        fragmentOf({ lines: [{ kind: 'paragraph', text: 'Welcome' }] }, ORIGIN),
        { page: 'a', parent: null, before: first },
      ),
    );

    s.run(s.edit.splitPage({ page: 'a', id: first }));
    const [a, b] = s.store.get().definition.steps;
    expect(s.show('a')).toBe('Welcome');
    expect(a!.branches ?? []).toEqual([]);
    expect(b!.fields.map((f) => f.id)).toEqual(['one', 'two']);
    expect(b!.branches).toMatchObject([{ when: { field: 'one' }, to: 'c' }]);
    s.run(s.edit.mergePage(b!.id, 'previous'));
    const [merged] = s.store.get().definition.steps;
    expect(merged!.branches).toMatchObject([{ when: { field: 'one' } }]);
    for (let i = 0; i < 3; i++) s.store.undo();
    expect(s.doc()).toEqual(before);
  });
});

const routed: FlowDefinition = {
  formatVersion: 2,
  steps: [
    {
      id: 'a',
      fields: [field('one', 'One', 'number'), field('two', 'Two')],
      branches: [{ when: { field: 'one', op: 'lt', value: 3 }, to: 'c' }],
    },
    { id: 'b', fields: [field('three', 'Three')] },
    { id: 'c', fields: [field('four', 'Four')] },
  ],
};

describe('turning into', () => {
  it('keeps the text and warns about what is lost', () => {
    const s = open();
    const line = s.id(details);
    s.run(s.edit.turnInto(at(line), tool('text')));
    expect(s.show()).toContain(', ?' + details + ' |');
    s.run(s.edit.turnInto(at(line), 'paragraph'));
    expect(s.show()).toBe(START);

    expect(s.edit.turnInto(at('time'), 'paragraph')).toMatchObject({
      ok: true,
      loses: expect.arrayContaining(['Options']),
    });

    expect(s.edit.turnInto(at('art'), 'heading').ok).toBe(false);
  });

  it('explains when another rule needs the current type', () => {
    const s = studio(vendor);
    const country = { page: 'company', id: s.id('Location') };

    expect(s.edit.turnInto(country, tool('text'))).toMatchObject({
      ok: false,
      reason: expect.stringContaining('“Tax registration”'),
    });
  });
});

it('brings content from another form without its outside references', () => {
  const s = studio(vendor);

  const tax = s.edit.copy({
    type: 'blocks',
    blocks: [{ page: 'company', id: s.id('Tax registration') }],
  })!;

  const t = open();
  const other = createStructure(t.doc(), surveyExtensions, 'another-form');
  const plan = other.insert(tax, { page, parent: 'copy' });
  expect(plan.ok && plan.loses?.length).toBeGreaterThan(0);
  t.run(plan);
  expect(t.show()).toContain(details + ', ?Tax registration |');
});

it('nests to the shared limit and no deeper', () => {
  let block: Block = { kind: 'slot', id: 'deep', field: 'name' };

  for (let i = 0; i < 31; i++)
    block = { kind: 'group', id: 'level-' + i, children: [block] };

  const design: Presentation = {
    theme: {},
    appearance: {},
    layouts: { session: [block] },
  };

  const s = studio(workshop, design);
  const email = [at(s.id('Email address'))];
  expect(s.edit.canPlace(email, { page, parent: 'level-0' }).ok).toBe(true);

  expect(s.edit.wrap([at('deep')], 'section')).toMatchObject({
    ok: false,
    reason: 'This is nested too deeply.',
  });
});
