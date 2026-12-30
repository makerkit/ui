import { describe, expect, it } from 'vite-plus/test';

import { fromText } from '@kit/editor/model';
import {
  flattenBlocks,
  surveyExtensions,
  type FormLayoutBlock as Block,
  type FlowField,
} from '@kit/forms/model';

import { fragmentOf } from '../src/fragments';
import { synchronizeSections } from '../src/linked';
import { tools, vendor, workshop, workshopDesign } from '../src/model';
import {
  createStudioDocument,
  documentPage,
  type StudioDocument,
} from '../src/studio-document';
import { ORIGIN, problems, studio, type TestStudio } from './harness';

const page = 'session';
const at = (id: string) => ({ page, id });
const tool = (command: string) => tools().find((t) => t.command === command)!;
const PAIR = '[?Your name | ?Email address]';

function linked() {
  const s = studio(workshop, workshopDesign);
  s.run(s.edit.link(at('attendee')));
  const copy = s.selected()[0]!;

  const inside = (root: string, i: number) =>
    flattenBlocks([s.page().byId.get(root)!]).filter((b) => b.kind !== 'group')[
      i
    ]!.id;

  return {
    ...s,
    get edit() {
      return s.edit;
    },
    copy,
    inside,
  };
}

function style(s: TestStudio, id: string, change: Partial<Block>) {
  const { definition, presentation } = s.store.get();
  const layouts = structuredClone(presentation.layouts!);
  const { roots } = documentPage(definition.steps[0]!, presentation);
  const tree = structuredClone(roots);

  Object.assign(
    flattenBlocks(tree).find((b) => b.id === id)!,
    change,
  );

  return s.store.commit({
    commands: [],
    presentation: { ...presentation, layouts: { ...layouts, [page]: tree } },
  });
}

/** Two linked sections whose copies grew apart: names, text, image, style,
 * question settings and look. As in documents from before links were tracked. */
function apart() {
  const s = studio(workshop, workshopDesign);
  s.run(s.edit.link(at('opening')));
  s.run(s.edit.link(at('attendee')));
  const roots = s.page().roots.filter((b) => b.component);
  const [intro, intro2, people, people2] = roots.map((b) => b.id);

  const leaf = (root: string, kind: 'text' | 'image' | 'field') =>
    flattenBlocks([s.page().byId.get(root)!]).find((b) =>
      kind === 'text'
        ? b.kind === 'slot' && !b.field
        : kind in b || b.kind === kind,
    )!;

  // Two copies that grew apart before anything was linked or remembered.
  const save = (linked: boolean, change: (doc: StudioDocument) => void) => {
    const doc = structuredClone(s.doc());

    const pages = {
      ...doc.presentation.layouts,
      [page]: structuredClone(s.page().roots),
    };

    const next = {
      ...doc,
      presentation: { ...doc.presentation, layouts: pages },
    };

    change(next);
    const [step] = next.definition.steps;

    const result = s.store.commit(
      {
        commands: step!.fields.map((field) => ({
          type: 'field.replace' as const,
          target: { stepId: page, fieldId: field.id },
          field,
        })),
        presentation: next.presentation,
      },
      { linked },
    );

    if (!result.ok) throw Error(result.reason);
  };

  const blocks = (doc: StudioDocument) =>
    new Map(
      flattenBlocks(doc.presentation.layouts![page]!).map((b) => [b.id, b]),
    );

  const line = leaf(intro2!, 'text').id;
  const art = leaf(intro2!, 'image').id;
  const question = leaf(people2!, 'field');

  save(false, (doc) => {
    const all = blocks(doc);

    Object.assign(all.get(intro2!)!, {
      name: 'Second intro',
      token: 'Quiet',
    });

    Object.assign(all.get(art)!, { src: '/second.png', alt: 'Second' });
    all.get(line)!.rich = fromText('Second title');
    all.get(line)!.style = { color: '#222222' };
    doc.presentation.theme.styles = { Quiet: { style: { padding: 3 } } };

    doc.presentation.appearance[JSON.stringify([question.field])] = {
      variant: 'long',
      description: 'Second help',
    };

    const [step] = doc.definition.steps;

    Object.assign(step!, {
      fields: step!.fields.map((f) =>
        f.id === question.field
          ? { ...f, label: 'Second name', required: false }
          : f,
      ),
    });
  });

  return {
    ...s,
    get edit() {
      return s.edit;
    },
    save,
    blocks,
    leaf,
    intro,
    intro2,
    people,
    people2,
    line,
    art,
    question,
  };
}

describe('linked sections', () => {
  it('follows structural changes and keeps answers apart', () => {
    const s = linked();
    expect(s.show()).toContain(PAIR + ', ' + PAIR);
    const ids = s.page().step.fields.map((f) => f.id);
    expect(new Set(ids).size).toBe(5);

    s.run(
      s.edit.insert(fragmentOf({ tool: tool('rating') }, ORIGIN), {
        page,
        parent: 'column:name',
      }),
    );

    const more = s
      .show()
      .match(/\[\?Your name, (\?[^|]+) \| \?Email address\]/g);

    expect(more).toHaveLength(2);
    expect(s.page().step.fields).toHaveLength(7);
    s.run(s.edit.remove([at(s.inside(s.copy, 0))]));
    expect(s.show()).not.toContain('Your name');
    expect(problems(s.doc())).toEqual([]);

    // Each change was one step.
    s.store.undo();
    expect(s.show().match(/\?Your name/g)).toHaveLength(2);
    s.store.undo();
    expect(s.show()).toContain(PAIR + ', ' + PAIR);
    s.store.undo();
    expect(s.show()).not.toContain(PAIR + ', ' + PAIR);
  });

  it('keeps block identity through edits in the other copy', () => {
    const s = linked();
    const ids = () => s.page().all.map((b) => b.id);
    const before = ids();
    const field = s.page().fields.get('name')!;

    const result = s.store.commit({
      commands: [
        {
          type: 'field.replace',
          target: { stepId: page, fieldId: 'name' },
          field: { ...field, label: 'Full name' },
        },
      ],
    });

    expect(result.ok).toBe(true);
    expect(s.show().match(/\?Full name/g)).toHaveLength(2);
    expect(ids()).toEqual(before);
  });

  it('keeps overrides, resets one or all, and says which is which', () => {
    const s = linked();
    const mine = s.inside(s.copy, 0);
    expect(s.edit.sharing(at(mine), 'style.fill')).toBe('shared');
    expect(s.edit.sharing(at(s.copy), 'mobile.order')).toBe('local');
    expect(s.edit.sharing(at('time'), 'style.fill')).toBe('local');
    s.run(s.edit.override(at(mine), ['style.fill', 'mobile.hidden']));
    expect(s.edit.sharing(at(mine), 'style.fill')).toBe('overridden');
    expect(s.edit.sharing(at('name'), 'style.fill')).toBe('shared');

    expect(
      style(s, mine, {
        style: { fill: '#111111', padding: 9 },
        mobile: { hidden: true },
      }).ok,
    ).toBe(true);

    const block = (id: string) => s.page().byId.get(id)!;
    expect(block('name').style).toEqual({ padding: 9 });
    expect(block('name').mobile).toBeUndefined();
    expect(style(s, 'name', { style: { fill: '#222222' } }).ok).toBe(true);
    expect(block(mine).style).toEqual({ fill: '#111111' });
    s.run(s.edit.reset(at(mine), ['style.fill']));
    expect(block(mine).style).toEqual({ fill: '#222222' });
    expect(block(mine).mobile).toEqual({ hidden: true });
    s.run(s.edit.reset(at(s.copy)));
    expect(block(mine).mobile).toBeUndefined();
    expect(block(mine).overrides).toBeUndefined();
    expect(problems(s.doc())).toEqual([]);
  });

  it('keeps its own wording while the rest follows', () => {
    const s = linked();
    const mine = s.inside(s.copy, 0);
    s.run(s.edit.override(at(mine), ['content']));
    const field = s.page().byId.get(mine)!.field!;

    const rename = (id: string, change: object) =>
      s.store.commit({
        commands: [
          {
            type: 'field.replace',
            target: { stepId: page, fieldId: id },
            field: { ...s.page().fields.get(id)!, ...change } as never,
          },
        ],
      }).ok;

    expect(rename(field, { label: 'Guest name' })).toBe(true);
    expect(s.page().fields.get('name')!.label).toBe('Your name');

    expect(rename('name', { label: 'Your full name', required: false })).toBe(
      true,
    );

    expect(s.page().fields.get(field)).toMatchObject({ label: 'Guest name' });
    expect(s.page().fields.get(field)).toMatchObject({ required: false });
  });

  it('detaches with its design and answers, and duplicates independently', () => {
    const s = linked();
    const fields = s.page().step.fields.map((f) => f.id);
    s.run(s.edit.duplicate([at(s.copy)]));
    const third = s.page().roots.find((b) => b.id === s.page().roots[3]!.id)!;
    expect(third.component).toBeUndefined();
    s.store.undo();
    s.run(s.edit.detach(at(s.copy)));
    expect(s.page().all.some((b) => b.component || b.part)).toBe(false);
    expect(s.page().step.fields.map((f) => f.id)).toEqual(fields);
    s.run(s.edit.remove([at(s.inside(s.copy, 0))]));
    expect(s.show().match(/\?Your name/g)).toHaveLength(1);
  });

  it('refuses edits a locked copy would have to follow', () => {
    const s = linked();
    expect(style(s, s.copy, { locked: true }).ok).toBe(true);

    expect(style(s, 'name', { style: { padding: 4 } })).toMatchObject({
      ok: false,
      reason: expect.stringMatching(/locked one. .*nlock/),
    });

    // Moving the unlocked copy changes nothing the other one shows.
    expect(
      s.store.commit(
        (
          s.edit.move([at('attendee')], { page, parent: null }) as never as {
            edit: Parameters<typeof s.store.commit>[0];
          }
        ).edit,
      ).ok,
    ).toBe(true);
  });

  it('explains when a removed question is needed elsewhere', () => {
    const s = studio(vendor);
    const location = { page: 'company', id: s.id('Location') };
    s.run(s.edit.wrap([location], 'section'));
    s.run(s.edit.link({ page: 'company', id: s.selected()[0]! }));
    const copy = s.page('company').byId.get(s.selected()[0]!)!;
    const gone = { page: 'company', id: copy.children![0]!.id };
    const plan = s.edit.remove([gone]);
    expect(plan.ok).toBe(true);

    expect(plan.ok && s.store.commit(plan.edit)).toMatchObject({
      ok: false,
      reason: expect.stringContaining('“Tax registration”'),
    });
  });

  it('does not nest or tear linked sections', () => {
    const s = linked();

    expect(
      s.edit.move([at(s.copy)], { page, parent: 'column:name' }),
    ).toMatchObject({ ok: false, reason: expect.stringContaining('inside') });

    expect(s.edit.splitPage(at('email'))).toMatchObject({
      ok: false,
      reason: expect.stringContaining('Unlink'),
    });
  });

  it('pairs copies saved before blocks were matched by name', () => {
    const s = linked();
    const old = structuredClone(s.doc());

    for (const b of flattenBlocks(old.presentation.layouts![page]!))
      delete b.part;

    const next = structuredClone(old);
    const tree = next.presentation.layouts![page]!;
    flattenBlocks(tree).find((b) => b.id === 'name')!.style = { padding: 7 };

    const result = synchronizeSections(
      createStudioDocument(old.definition, old.presentation),
      createStudioDocument(next.definition, next.presentation),
      { extensions: surveyExtensions },
    );

    if ('error' in result) throw Error(result.error);
    const all = flattenBlocks(result.presentation.layouts![page]!);
    expect(all.filter((b) => b.style?.padding === 7)).toHaveLength(2);
    expect(all.filter((b) => b.part)).not.toHaveLength(0);
  });

  it('writes text into every copy', () => {
    const s = linked();
    const name = s.inside(s.copy, 0);
    s.run(s.edit.split({ ...at(name), part: 'label', offset: 0 }));

    s.run(
      s.edit.write([
        {
          ...at(s.caret().id),
          type: 'paragraph',
          rich: fromText('As printed'),
        },
      ]),
    );

    expect(s.show().match(/\?Your name, As printed/g)).toHaveLength(2);
  });

  it('protects a rule elsewhere that needs the answers of the other copy', () => {
    const s = studio(vendor);
    const on = 'company';
    s.run(s.edit.wrap([{ page: on, id: s.id('Location') }], 'section'));
    const area = s.page(on).roots.find((b) => b.children)!;
    s.run(s.edit.link({ page: on, id: area.id }));
    const [, copy] = s.page(on).roots.filter((b) => b.component);
    const twin = { page: on, id: copy!.children!.find((b) => b.field)!.id };
    const before = structuredClone(s.doc());

    // One of these types is refused by the rule itself. With the other it
    // would stay valid and never match again.
    for (const type of ['repeat', 'text']) {
      const tool = tools().find((t) => t.create('x').type === type)!;
      const plan = s.edit.turnInto(twin, tool);
      if (!plan.ok) throw Error(plan.reason);

      expect(s.store.commit(plan.edit)).toEqual({
        ok: false,
        reason:
          '“Tax registration” depends on the answers to “Location” in a linked copy. Change that first.',
      });
    }

    expect(s.doc()).toEqual(before);
  });

  it('gives an edit only to copies that had the same value', () => {
    const s = apart();
    const { save, blocks, leaf, intro, intro2, people, people2, art } = s;
    const expected = structuredClone(s.doc());

    // What both had in common goes along, at the size it was set for.
    save(true, (doc) => {
      const all = blocks(doc);
      all.get(intro!)!.mobile = { ...all.get(intro!)!.mobile, padding: 21 };
      all.get(people2!)!.mobile = { ...all.get(people2!)!.mobile, padding: 22 };
    });

    const all = blocks(expected);

    for (const [id, padding] of [
      [intro, 21],
      [intro2, 21],
      [people, 22],
      [people2, 22],
    ] as const)
      all.get(id!)!.mobile = { ...all.get(id!)!.mobile, padding };

    expect(s.doc()).toEqual(expected);

    // What already differed is each copy's own, whichever of them is edited.
    const field = {
      first: leaf(people!, 'field').field!,
      second: leaf(people2!, 'field').field!,
    };

    const text = {
      first: leaf(intro!, 'text').id,
      second: leaf(intro2!, 'text').id,
    };

    const image = { first: leaf(intro!, 'image').id, second: art };
    const root = { first: intro!, second: intro2! };

    const own = (which: 'first' | 'second') => {
      const { byId, fields } = s.page();
      const { name, token } = byId.get(root[which])!;
      const { src, alt } = byId.get(image[which])!;
      const line = byId.get(text[which])!;
      const id = field[which];
      const look = s.store.get().presentation.appearance;

      return structuredClone({
        name,
        token,
        src,
        alt,
        text: line.rich,
        color: line.style?.color,
        question: { ...fields.get(id)!, id: '' },
        look: look[JSON.stringify([id])],
      });
    };

    for (const [here, there] of [
      ['first', 'second'],
      ['second', 'first'],
    ] as const) {
      const kept = own(there);

      save(true, (doc) => {
        const all = blocks(doc);
        const said = 'Edited ' + here;
        Object.assign(all.get(root[here])!, { name: said, token: undefined });
        Object.assign(all.get(image[here])!, { src: '/new.png', alt: said });

        Object.assign(all.get(text[here])!, {
          rich: fromText(said),
          style: { color: '#abcdef' },
        });

        doc.presentation.appearance[JSON.stringify([field[here]])] = {
          description: said,
        };

        const [step] = doc.definition.steps;

        Object.assign(step!, {
          fields: step!.fields.map((f) =>
            f.id === field[here] ? { ...f, label: said } : f,
          ),
        });
      });

      expect(own(there)).toEqual(kept);
      expect(own(here).question.label).toBe('Edited ' + here);
    }

    // Each of these is reported as the copy's own, and only these are.
    const { edit } = s;
    expect(edit.sharing(at(intro2!), 'name')).toBe('overridden');
    expect(edit.sharing(at(art), 'image')).toBe('overridden');
    expect(edit.sharing(at(text.second), 'content')).toBe('overridden');
    expect(edit.sharing(at(text.second), 'style.color')).toBe('shared');
    expect(edit.sharing(at(s.question.id), 'content')).toBe('overridden');
    expect(edit.sharing(at(s.question.id), 'settings')).toBe('overridden');
    expect(edit.sharing(at(intro2!), 'mobile.padding')).toBe('shared');

    // Resetting one setting leaves the others alone.
    s.run(s.edit.reset(at(intro2!), ['name']));
    expect(s.page().byId.get(intro2!)!.name).toBe('Edited first');
    expect(own('second').text).toEqual(fromText('Edited second'));
    s.run(s.edit.reset(at(intro2!)));
    s.run(s.edit.reset(at(people2!)));
    expect(own('second')).toEqual(own('first'));
    expect(problems(s.doc())).toEqual([]);
  });

  /** Four copies of the attendee section, by the label of its first question. */
  function four(labels: readonly string[]) {
    const s = linked();
    s.run(s.edit.link(at('attendee')));
    s.run(s.edit.link(at('attendee')));

    const names = s
      .page()
      .roots.filter((b) => b.component)
      .map((root) =>
        flattenBlocks([root]).find(
          (b) => b.field && s.page().fields.get(b.field)!.label === 'Your name',
        )!,
      );

    const rename = (i: number, label: string, linked = true) => {
      const fieldId = names[i]!.field!;

      const result = s.store.commit(
        {
          commands: [
            {
              type: 'field.replace',
              target: { stepId: page, fieldId },
              field: { ...s.page().fields.get(fieldId)!, label } as never,
            },
          ],
        },
        { linked },
      );

      expect(result.ok).toBe(true);
    };

    for (const [i, label] of labels.entries()) rename(i, label, false);

    return {
      ...s,
      get edit() {
        return s.edit;
      },
      rename,
      names,
      labels: () => names.map((b) => s.page().fields.get(b.field!)!.label),
      sharing: () => names.map((b) => s.edit.sharing(at(b.id), 'content')),
    };
  }

  it('lets copies with the same own value follow each other', () => {
    const s = four(['Guest', 'Host', 'Guest', 'Host']);
    s.rename(1, 'Host name');
    expect(s.labels()).toEqual(['Guest', 'Host name', 'Guest', 'Host name']);
    s.rename(2, 'Guest name');

    expect(s.labels()).toEqual([
      'Guest name',
      'Host name',
      'Guest name',
      'Host name',
    ]);
  });

  it('resets to what most other copies have, or the first of them', () => {
    const s = four(['One', 'Two', 'Two', 'Four']);

    expect(s.sharing()).toEqual([
      'overridden',
      'overridden',
      'overridden',
      'overridden',
    ]);

    s.run(s.edit.reset(at(s.names[3]!.id), ['content']));
    expect(s.labels()).toEqual(['One', 'Two', 'Two', 'Two']);

    expect(s.sharing()).toEqual(['overridden', 'shared', 'shared', 'shared']);

    // No value is more common than another here.
    const tie = four(['One', 'Two', 'Three', 'Four']);
    tie.run(tie.edit.reset(at(tie.names[3]!.id), ['content']));
    expect(tie.labels()).toEqual(['One', 'Two', 'Three', 'One']);
  });

  it('changes options one by one', () => {
    const s = studio(workshop, workshopDesign);

    const plan = s.run(
      s.edit.insert(
        fragmentOf(
          { tool: tools().find((t) => 'options' in t.create('x'))! },
          ORIGIN,
        ),
        {
          page,
          parent: null,
        },
      ),
    );

    s.run(s.edit.wrap([plan.placed![0]!], 'section'));
    s.run(s.edit.link(at(s.selected()[0]!)));

    const ids = s
      .page()
      .all.filter((b) => b.component)
      .map((b) => b.children![0]!.field!);

    type Choice = { id: string; label: string };

    const options = (id: string) =>
      (s.page().fields.get(id) as unknown as { options: Choice[] }).options;

    const set = (id: string, options: Choice[], linked = true) => {
      const result = s.store.commit(
        {
          commands: [
            {
              type: 'field.replace',
              target: { stepId: page, fieldId: id },
              field: { ...s.page().fields.get(id)!, options } as never,
            },
          ],
        },
        { linked },
      );

      expect(result.ok).toBe(true);
    };

    const [first, second] = ids as [string, string];
    const [a, b] = options(first) as [Choice, Choice];
    set(second, [{ ...a, label: 'Mine' }, ...options(second).slice(1)], false);
    const rest = options(first).slice(2);
    const c = { id: 'extra', label: 'Extra' };

    set(first, [
      { ...a, label: 'Theirs' },
      { ...b, label: 'Both' },
      ...rest,
      c,
    ]);

    expect(options(second)).toEqual([
      { ...a, label: 'Mine' },
      { ...b, label: 'Both' },
      ...rest,
      c,
    ]);
  });

  it('keeps the option IDs of a copy that was not made by linking', () => {
    const s = studio(workshop, workshopDesign);

    const plan = s.run(
      s.edit.insert(
        fragmentOf(
          { tool: tools().find((t) => 'options' in t.create('x'))! },
          ORIGIN,
        ),
        { page, parent: null },
      ),
    );

    const [ref] = plan.placed!;

    s.run(
      s.edit.insert(fragmentOf({ tool: tool('text') }, ORIGIN), {
        page,
        parent: null,
      }),
    );

    const note = s.selected()[0] ?? s.caret().id;
    s.run(s.edit.wrap([ref!, at(note)], 'section'));
    s.run(s.edit.link(at(s.selected()[0]!)));

    const [first, second] = s
      .page()
      .all.filter((b) => b.component)
      .map((b) => b.children!.map((c) => s.page().fields.get(c.field!)!)) as [
      FlowField[],
      FlowField[],
    ];

    type Choice = { id: string; label: string };

    const choices = (f: FlowField) =>
      (s.page().fields.get(f.id) as unknown as { options: Choice[] }).options;

    const set = (f: FlowField, change: object, linked = true) =>
      expect(
        s.store.commit(
          {
            commands: [
              {
                type: 'field.replace',
                target: { stepId: page, fieldId: f.id },
                field: { ...s.page().fields.get(f.id)!, ...change } as never,
              },
            ],
          },
          { linked },
        ),
      ).toMatchObject({ ok: true });

    const theirs = choices(first[0]!);
    const own = theirs.map((x, i) => ({ ...x, id: 'own' + i }));
    set(second[0]!, { options: own }, false);

    // A new label reaches the same option, and a new option every copy.
    const extra = { id: 'extra', label: 'Extra' };

    set(first[0]!, {
      options: [{ ...theirs[0]!, label: 'New' }, ...theirs.slice(1), extra],
    });

    expect(choices(second[0]!)).toEqual([
      { ...own[0]!, label: 'New' },
      ...own.slice(1),
      extra,
    ]);

    // So does a rule, which names the option of its own copy.
    set(first[1]!, {
      visibleWhen: { field: first[0]!.id, equals: theirs[1]!.id },
    });

    expect(s.page().fields.get(second[1]!.id)).toMatchObject({
      visibleWhen: { field: second[0]!.id, equals: 'own1' },
    });

    const block = s.page().all.find((b) => b.field === second[0]!.id)!;
    expect(s.edit.sharing(at(block.id), 'settings')).toBe('shared');
    expect(problems(s.doc())).toEqual([]);
  });

  it('turns own text into an own question, and back', () => {
    const s = apart();
    const first = s.leaf(s.intro!, 'text').id;
    s.run(s.edit.turnInto(at(first), tool('text')));

    const label = (id: string) =>
      s.page().fields.get(s.page().byId.get(id)!.field!)?.label;

    expect(label(s.line)).toBe('Second title');
    expect(label(first)).not.toBe('Second title');
    s.run(s.edit.turnInto(at(first), 'paragraph'));
    expect(s.show()).toContain('Second title');
    expect(problems(s.doc())).toEqual([]);
  });

  it('keeps own column widths when a column comes or goes', () => {
    const s = linked();

    const grids = s
      .page()
      .all.filter((b) => b.component)
      .map(
        (b) => flattenBlocks([b]).find((x) => (x.style?.columns ?? 1) > 1)!.id,
      );

    const [first, second] = grids as [string, string];
    const own = s.page().byId.get(second)!.style;
    const { presentation } = s.store.get();
    const roots = structuredClone(s.page().roots);

    flattenBlocks(roots).find((b) => b.id === second)!.style = {
      ...own,
      ratio: 30,
    };

    expect(
      s.store.commit(
        {
          commands: [],
          presentation: {
            ...presentation,
            layouts: { ...presentation.layouts, [page]: roots },
          },
        },
        { linked: false },
      ).ok,
    ).toBe(true);

    s.run(s.edit.addColumn(at(first)));
    const wide = s.page().byId.get(second)!;
    expect(wide.children).toHaveLength(3);
    expect(wide.style).toMatchObject({ columns: 3, tracks: [30, 70, 50] });
    expect(s.page().byId.get(first)!.style?.tracks).toBeUndefined();
    s.run(s.edit.removeColumn(at(s.page().byId.get(first)!.children![1]!.id)));
    expect(s.page().byId.get(second)!.style).toMatchObject({ ratio: 37.5 });
  });

  it('takes different edits of two copies in one step as each their own', () => {
    const s = linked();
    const other = s.inside(s.copy, 0);

    const paint = (...changes: [string, Block['tablet']][]) => {
      const { presentation } = s.store.get();
      const roots = structuredClone(s.page().roots);

      for (const [id, style] of changes)
        flattenBlocks(roots).find((b) => b.id === id)!.tablet = style!;

      const result = s.store.commit({
        commands: [],
        presentation: {
          ...presentation,
          layouts: { ...presentation.layouts, [page]: roots },
        },
      });

      expect(result.ok).toBe(true);

      return ['name', other].map((id) => s.page().byId.get(id)!.tablet);
    };

    expect(
      paint(['name', { padding: 1 }], [other, { padding: 2, radius: 3 }]),
    ).toEqual([
      { padding: 1, radius: 3 },
      { padding: 2, radius: 3 },
    ]);

    // Blocks can only come and go in one of them at a time.
    const roots = structuredClone(s.page().roots);
    const { presentation } = s.store.get();

    for (const [i, id] of ['name', other].entries()) {
      const column = flattenBlocks(roots).find((b) =>
        b.children?.some((c) => c.id === id),
      )!;

      column.children!.push({ kind: 'divider', id: 'line' + i });
    }

    expect(
      s.store.commit({
        commands: [],
        presentation: {
          ...presentation,
          layouts: { ...presentation.layouts, [page]: roots },
        },
      }),
    ).toEqual({ ok: false, reason: 'Edit one linked section at a time.' });
  });

  it('accepts typing in either copy when the page has no other content', () => {
    const s = studio(workshop, workshopDesign);
    const line = s.id('A two-hour studio class. All materials included.');
    s.run(s.edit.wrap([at(line)], 'section'));

    const rest = s
      .page()
      .all.filter((b) => b.kind !== 'group' && b.id !== line)
      .map((b) => at(b.id));

    const section = s.page().all.find((b) => b.children?.[0]?.id === line)!;
    s.run(s.edit.link(at(section.id)));
    s.run(s.edit.remove(rest));
    const rich = fromText('');
    s.run(s.edit.write([{ ...at(line), type: 'paragraph', rich }]));

    // A page may not be empty, so one of the two lines stands in for a title.
    const copies = s.page().all.filter((b) => b.component);
    expect(copies).toHaveLength(2);

    for (const [i, copy] of copies.entries()) {
      const text = fromText('Hello ' + i);
      const { id } = copy.children![0]!;
      s.run(s.edit.write([{ ...at(id), type: 'paragraph', rich: text }]));
      expect(s.show().match(new RegExp('Hello ' + i, 'g'))).toHaveLength(2);
      s.run(s.edit.write([{ ...at(id), type: 'paragraph', rich }]));
      expect(s.show()).not.toContain('Hello');
    }
  });

  it('changes the type in both copies and leaves each its own rule', () => {
    const s = studio(vendor);
    const on = 'company';
    const tax = s.id('Tax registration');
    s.run(s.edit.wrap([{ page: on, id: tax }], 'section'));
    const section = s.page(on).roots.find((b) => b.children)!;
    s.run(s.edit.link({ page: on, id: section.id }));

    const taxes = () =>
      s.page(on).step.fields.filter((f) => f.label === 'Tax registration');

    const twin = taxes().find((f) => f.id !== 'tax')!;

    const { requiredWhen: _, ...rest } = twin as FlowField & {
      requiredWhen?: unknown;
    };

    const target = { stepId: on, fieldId: twin.id };

    const own = {
      ...rest,
      visibleWhen: { field: 'country', equals: 'us' },
    } as FlowField;

    const edit = {
      commands: [{ type: 'field.replace' as const, target, field: own }],
    };

    expect(s.store.commit(edit, { linked: false }).ok).toBe(true);
    s.run(s.edit.turnInto({ page: on, id: tax }, tool('number')));
    const [first, second] = taxes();
    expect([first!.type, second!.type]).toEqual(['number', 'number']);
    expect(first).toMatchObject({ visibleWhen: { equals: 'other' } });
    expect(second).toMatchObject({ visibleWhen: { equals: 'us' } });
    expect(second).not.toHaveProperty('requiredWhen');
  });

  it.each(['style', 'text', 'structure'])(
    'keeps what already differed through a %s edit, undone in one step',
    (kind) => {
      const s = apart();
      const before = structuredClone(s.doc());
      const { art, line, question } = s;

      const mine = () => {
        const p = s.page();
        const field = p.fields.get(question.field!)!;
        const { src, alt } = p.byId.get(art)!;
        const { name, token } = p.byId.get(s.intro2!)!;

        return {
          name,
          token,
          src,
          alt,
          line: p.byId.get(line)!.rich,
          color: p.byId.get(line)!.style?.color,
          label: field.label,
          required: 'required' in field && field.required,
          look: s.store.get().presentation.appearance[
            JSON.stringify([field.id])
          ],
        };
      };

      const own = structuredClone(mine());

      expect(own).toMatchObject({
        name: 'Second intro',
        src: '/second.png',
        label: 'Second name',
      });

      const count = (id: string) =>
        flattenBlocks([s.page().byId.get(id)!]).length;

      const sizes = [
        count(s.intro!),
        count(s.intro2!),
        count(s.people!),
        count(s.people2!),
      ];

      if (kind === 'style')
        s.save(true, (doc) => {
          s.blocks(doc).get(s.intro!)!.style = {
            ...s.blocks(doc).get(s.intro!)!.style,
            fill: '#123456',
          };
        });

      if (kind === 'text')
        s.run(
          s.edit.write([
            {
              ...at('details'),
              type: 'paragraph',
              rich: fromText('New details'),
            },
          ]),
        );

      if (kind === 'structure') {
        s.run(
          s.edit.insert(fragmentOf({ tool: tool('rating') }, ORIGIN), {
            page,
            parent: 'column:name',
          }),
        );
      }

      expect(mine()).toEqual(own);

      const now = [
        count(s.intro!),
        count(s.intro2!),
        count(s.people!),
        count(s.people2!),
      ];

      if (kind === 'style')
        expect(s.page().byId.get(s.intro2!)!.style?.fill).toBe('#123456');

      if (kind === 'text')
        expect(s.show().match(/New details/g)).toHaveLength(2);

      expect(now).toEqual(
        kind === 'structure'
          ? [sizes[0], sizes[1], sizes[2]! + 1, sizes[3]! + 1]
          : sizes,
      );

      expect(problems(s.doc())).toEqual([]);
      expect(s.store.undo()).toBe(true);
      expect(s.doc()).toEqual(before);
    },
  );
});
