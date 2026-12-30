// Random edits on real forms. Whatever the order, a planned edit is accepted,
// the page stays sound, moving keeps every question, and undo gives back
// exactly what was there. Run one case with SEED=12, or more with SEEDS=500.
import { isDeepStrictEqual } from 'node:util';

import { expect, it } from 'vite-plus/test';

import { fromText } from '@kit/editor/model';
import { flattenBlocks, surveyExtensions } from '@kit/forms/model';

import type {
  BlockRef,
  DocumentEdit,
  DocumentSelection,
  EditPlan,
  TextPoint,
} from '../src/contracts';
import { fragmentOf } from '../src/fragments';
import { endingChanges, leadsTo } from '../src/journey-actions';
import {
  lead,
  newPage,
  tools,
  vendor,
  workshop,
  workshopDesign,
} from '../src/model';
import { parseLines } from '../src/questionnaire';
import { readText } from '../src/rich-text';
import {
  documentPage,
  planDocumentEdit,
  type StudioDocument,
} from '../src/studio-document';
import { ORIGIN, problems, studio, type TestStudio } from './harness';

function random(seed: number) {
  let state = seed;

  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };

  return {
    below: (n: number) => Math.floor(next() * n),
    pick: <T>(items: readonly T[]) => items[Math.floor(next() * items.length)]!,
    chance: (p: number) => next() < p,
  };
}

type Random = ReturnType<typeof random>;

const [pasted] = parseLines('- one\n  - deeper\n- two', tools());

const list =
  pasted?.kind === 'paragraph' && pasted.rich ? pasted.rich : fromText('');

/** Edits that may never lose or copy a question. */
const keeps = new Set([
  'move',
  'visual',
  'beside',
  'wrap',
  'unwrap',
  'removeColumn',
  'addColumn',
  'splitPage',
  'mergePage',
  'split',
]);

function choose(
  s: TestStudio,
  r: Random,
  linked: boolean,
): [string, () => EditPlan] {
  const pages = s.store.get().definition.steps.map((p) => p.id);
  const page = r.pick(pages);
  const { all } = s.page(page);
  const block = r.pick(all);
  const ref = { page, id: block.id };
  const other = r.pick(pages);
  const there = s.page(other);
  const target = r.pick(there.all);
  const groups = there.all.filter((b) => b.kind === 'group');
  const parent = r.chance(0.6) && groups.length ? r.pick(groups).id : null;

  const siblings = parent
    ? (there.byId.get(parent)!.children ?? [])
    : there.roots;

  const before = r.chance(0.7) && siblings.length ? r.pick(siblings).id : '';
  const to = { page: other, parent, ...(before && { before }) };

  const some: [BlockRef, ...BlockRef[]] = r.chance(0.3)
    ? [ref, { page, id: r.pick(all).id }]
    : [ref];

  const point = (page: string, b: typeof block): TextPoint => ({
    page,
    id: b.id,
    part: b.field ? 'label' : 'text',
    offset: r.below(12),
  });

  const leaves = (list: typeof all) =>
    list.filter((b) => b.kind !== 'group' || !b.children?.length);

  const selection: DocumentSelection = r.chance(0.3)
    ? { type: 'blocks', blocks: some }
    : {
        type: 'text',
        anchor: point(page, r.pick(leaves(all))),
        focus: point(other, r.pick(leaves(there.all))),
      };

  const at = point(page, r.pick(leaves(all)));
  const tool = r.pick(tools());
  const side = r.pick(['left', 'right'] as const);
  const e = s.edit;

  const holder =
    there.all.find((b) => b.children?.some((c) => c.id === target.id))?.id ??
    null;

  const peer = r.pick(siblings.length ? siblings : there.roots);

  const properties = r.chance(0.5) ? (['content'] as const) : undefined;

  const links: [string, () => EditPlan][] = [
    ['link', () => e.link(ref)],
    ['link', () => e.link({ page: other, id: r.pick(groups)?.id ?? '' })],
    ['detach', () => e.detach(ref)],
    ['override', () => e.override(ref, ['content', 'style.fill'])],
    ['reset', () => e.reset(ref, properties)],
  ];

  return r.pick<[string, () => EditPlan]>([
    ['move', () => e.move(some, to)],
    ['move', () => e.move(some, to)],
    [
      'beside',
      () =>
        e.move(some, {
          page: other,
          parent: holder,
          beside: { id: target.id, side },
        }),
    ],
    [
      'visual',
      () =>
        e.move([{ page: other, id: peer.id }], {
          ...to,
          visual: { size: r.pick(['tablet', 'mobile'] as const) },
        }),
    ],
    ['wrap', () => e.wrap(some, r.pick(['section', 'columns'] as const))],
    ['unwrap', () => e.unwrap(ref)],
    ['addColumn', () => e.addColumn(ref)],
    ['removeColumn', () => e.removeColumn(ref)],
    ['split', () => e.split(at)],
    ['splitPage', () => e.splitPage(r.chance(0.5) ? ref : at)],
    ['mergePage', () => e.mergePage(page, r.pick(['previous', 'next']))],
    ['merge', () => e.merge(at, r.pick(['back', 'forward']))],
    ['duplicate', () => e.duplicate(some)],
    ['remove', () => e.remove(some)],
    ['removeRange', () => e.removeRange(selection)],
    ['insert', () => e.insert(fragmentOf({ tool }, ORIGIN), to)],
    [
      'replace',
      () =>
        e.replace(
          { type: 'text', anchor: at, focus: at },
          e.copy(selection) ?? fragmentOf({ element: 'columns' }, ORIGIN),
        ),
    ],
    ['turnInto', () => e.turnInto(ref, r.pick(['paragraph', 'heading']))],
    ['turnInto', () => e.turnInto(ref, tool)],
    ...(linked ? links : []),
    [
      'write',
      () =>
        block.field || !['slot', 'spacer'].includes(block.kind)
          ? e.split(at)
          : e.write([
              {
                ...ref,
                ...(r.chance(0.3)
                  ? { type: 'paragraph', rich: list }
                  : {
                      type: r.pick(['heading', 'paragraph']),
                      rich: fromText(r.pick(['', 'Some words', 'Two\nlines'])),
                    }),
              },
            ]),
    ],
  ]);
}

const fields = (s: TestStudio) =>
  s.store
    .get()
    .definition.steps.flatMap((p) => p.fields.map((f) => f.id))
    .toSorted();

const outlines = (s: TestStudio) =>
  s.store
    .get()
    .definition.steps.map((p) => s.show(p.id))
    .join(' / ');

const ONLY = Number(process.env.SEED ?? 0);
const LAST = ONLY || Number(process.env.SEEDS ?? 60);

/** Every setting of every linked block, by copy. */
function settings(doc: StudioDocument) {
  const found = new Map<string, unknown>();

  for (const step of doc.definition.steps) {
    const p = documentPage(step, doc.presentation);

    for (const root of p.all)
      if (root.component)
        for (const block of flattenBlocks([root])) {
          const { children: _, part: __, ...own } = block;
          const node = p.layout[p.index.get(block.id) ?? -1];

          const { style, tablet, mobile, ...rest } = own;

          // An empty line stands in for the title of an empty page.
          const blank = !!block.rich && readText(block.rich).empty;
          if (blank) rest.kind = 'spacer';

          const groups = {
            style,
            tablet,
            mobile,
            field: p.fields.get(block.field ?? ''),
          };

          const all: Record<string, unknown> = {
            ...rest,
            ...(node && 'text' in node && { text: node.text }),
            ...(block.rich && { text: readText(block.rich).text }),
          };

          for (const [name, values] of Object.entries(groups))
            for (const [key, value] of Object.entries(values ?? {}))
              all[name + '.' + key] = value;

          for (const [key, value] of Object.entries(all))
            found.set(
              [root.component, block.part ?? '', step.id, block.id, key].join(
                '|',
              ),
              value,
            );
        }
  }

  return found;
}

/** Settings that say where blocks are, and what kind of block they are. */
const structural =
  /^kind$|^(style|tablet|mobile)\.(columns|ratio|tracks|span|start|rowSpan|self|order)$/;

/** Settings that name questions of their own copy, or change in parts. */
const composed =
  /^(name|token|src|alt|fit|text|field\.label|style|tablet|mobile)/;

/** The same words, whichever question of the copy they refer to. */
const plain = (value: unknown) =>
  typeof value === 'string' ? value.replace(/\{\{[^{}|]+/g, '{{') : value;

/** Settings of a copy that changed although the edit touched them nowhere, or
 * although this copy did not have what the edited one had. */
function dragged(
  before: StudioDocument,
  edit: DocumentEdit,
  now: StudioDocument,
) {
  const direct = planDocumentEdit(
    before,
    edit.commands,
    surveyExtensions,
    edit.presentation,
  );

  if (!direct.ok) return [];

  const [was, made, after] = [before, direct.value, now].map(settings) as [
    Map<string, unknown>,
    Map<string, unknown>,
    Map<string, unknown>,
  ];

  const role = (key: string) => {
    const [link, part, , , name] = key.split('|');
    return [link, part, name].join('|');
  };

  const touched = new Set<string>();
  const edits = new Map<string, { from: unknown; to: unknown }[]>();

  for (const key of new Set([...was.keys(), ...made.keys()])) {
    const [from, to] = [was.get(key), made.get(key)];
    if (isDeepStrictEqual(from, to) && made.has(key)) continue;
    touched.add(role(key));
    edits.set(role(key), [...(edits.get(role(key)) ?? []), { from, to }]);
  }

  // A line that became a question has no text any more, and the reverse.
  const turned = (key: string) => {
    const field = [...key.split('|').slice(0, -1), 'field'].join('|');
    return was.has(field) !== after.has(field);
  };

  return [...after].filter(([key, value]) => {
    const old = was.get(key);
    if (!was.has(key) || isDeepStrictEqual(value, old)) return false;
    const name = key.split('|').at(-1)!;
    // An empty line that became a question.
    if (name === 'kind' && turned(key)) return false;
    if (!touched.has(role(key))) return true;

    if (!composed.test(name) || structural.test(name) || turned(key))
      return false;

    if (made.has(key) && !isDeepStrictEqual(made.get(key), old)) return false;

    return !edits
      .get(role(key))!
      .some(
        ({ from, to }) =>
          isDeepStrictEqual(plain(from), plain(old)) &&
          isDeepStrictEqual(plain(to), plain(value)),
      );
  });
}

/** Change every kind of setting of one block to something of its own. */
function change(s: TestStudio, r: Random, page: string, id: string) {
  const { definition, presentation } = s.store.get();
  const step = definition.steps.find((p) => p.id === page)!;
  const roots = structuredClone(s.page(page).roots);
  const block = flattenBlocks(roots).find((b) => b.id === id)!;
  const own = 'Own ' + r.below(1e6);
  block.name = own;
  block.style = { ...block.style, padding: 7 + r.below(9) };
  block.mobile = { ...block.mobile, gap: r.below(9), radius: r.below(9) };
  if (block.kind === 'image') block.alt = own;
  if (block.kind === 'slot' && !block.field) block.rich = fromText(own);
  const field = step.fields.find((f) => f.id === block.field);

  return {
    commands: field
      ? [
          {
            type: 'field.replace' as const,
            target: { stepId: page, fieldId: field.id },
            field: { ...field, label: own },
          },
        ]
      : [],
    presentation: {
      ...presentation,
      layouts: { ...presentation.layouts, [page]: roots },
    },
  };
}

/** Every linked section, with its page. */
const linkedOf = (s: TestStudio) =>
  s.store.get().definition.steps.flatMap(({ id: page }) =>
    s
      .page(page)
      .all.filter((b) => b.component)
      .map((root) => ({ page, root })),
  );

/** Let one copy differ, as documents from before links were tracked do. Often
 * the same block of another copy is the next one to be edited. */
function diverge(s: TestStudio, r: Random): (() => EditPlan) | undefined {
  const copies = linkedOf(s);
  if (!copies.length) return;
  const { page, root } = r.pick(copies);
  const block = r.pick(flattenBlocks([root]));
  s.store.commit(change(s, r, page, block.id), { linked: false });

  const twins = linkedOf(s).flatMap((c) =>
    c.root.component === root.component && c.root.id !== root.id
      ? flattenBlocks([c.root])
          .filter((b) => b.part === block.part && b.id !== block.id)
          .map((b) => ({ page: c.page, id: b.id }))
      : [],
  );

  if (!twins.length || r.chance(0.3)) return;
  const twin = r.pick(twins);
  return () => ({ ok: true, edit: change(s, r, twin.page, twin.id) });
}

/** Copies of a section that no longer have the same blocks. */
function torn(s: TestStudio) {
  const copies = new Map<string, string>();

  for (const { id } of s.store.get().definition.steps)
    for (const root of s.page(id).all) {
      if (!root.component) continue;

      const parts = flattenBlocks([root])
        .slice(1)
        .map((b) => [b.part, !!b.field].join())
        .join(' ');

      const known = copies.get(root.component);
      if (known !== undefined && known !== parts) return [known, parts];
      copies.set(root.component, parts);
    }

  return [];
}

it.each([
  ['any form', false],
  ['linked sections', true],
])(
  'stays sound through random edits: %s',
  { timeout: 600_000 },
  (_, linked) => {
    const tried = new Map<string, number>();

    for (let seed = ONLY || 1; seed <= LAST; seed++) {
      const r = random(seed * 7919);
      // A designed page, several pages with rules, and pages with routes.
      const s = [
        () => studio(vendor),
        () => studio(workshop, workshopDesign),
        () => studio(lead),
      ][seed % 3]!();

      let shown = '';
      const states = [structuredClone(s.doc())];
      const log: string[] = [];

      for (let i = 0; i < 40; i++) {
        const was = fields(s);
        if (ONLY) shown = outlines(s);

        let twin: (() => EditPlan) | undefined;

        if (linked && r.chance(0.2)) {
          twin = diverge(s, r);
          const own = structuredClone(s.doc());
          if (!isDeepStrictEqual(own, states.at(-1))) states.push(own);
        }

        const [name, make] = twin
          ? (['edit', twin] as const)
          : choose(s, r, linked);

        try {
          const plan = make();

          if (!plan.ok) {
            if (!plan.unchanged && !plan.reason) throw Error('Silent refusal');
            continue;
          }

          const before = s.doc();
          const result = s.store.commit(plan.edit);

          if (!result.ok) {
            // Only the commit knows what the other copies refuse. In words.
            if (linked && !result.issues) continue;
            throw Error('Rejected ' + JSON.stringify(result));
          }

          tried.set(name, (tried.get(name) ?? 0) + 1);
          expect(problems(s.doc())).toEqual([]);

          if (linked) {
            expect(torn(s)).toEqual([]);
            // Going back to what the others show changes settings on purpose.
            if (name !== 'reset')
              expect(dragged(before, plan.edit, s.doc())).toEqual([]);
          } else if (keeps.has(name)) expect(fields(s)).toEqual(was);

          for (const at of plan.placed ?? [])
            if (!s.page(at.page).byId.has(at.id))
              throw Error('Placed nowhere: ' + at.id);

          log.push(name);
          const now = structuredClone(s.doc());
          // An edit that changes nothing is not an undo step.
          if (!isDeepStrictEqual(now, states.at(-1))) states.push(now);
        } catch (error) {
          const trace = 'Seed ' + seed + ': ' + log.join(', ') + ' > ' + name;

          throw Error([trace, shown, outlines(s), String(error)].join('\n'), {
            cause: error,
          });
        }
      }

      // History is bounded, so check as far back as it goes.
      while (states.length > 1 && s.store.undo()) {
        states.pop();
        expect(s.doc(), 'Undo, seed ' + seed).toEqual(states.at(-1));
      }
    }

    if (process.env.SEEDS)
      process.stderr.write(
        LAST +
          ' runs, ' +
          [...tried.values()].reduce((a, b) => a + b, 0) +
          ' edits\n',
      );

    expect(tried.size).toBeGreaterThan(ONLY ? 0 : 15);
  },
);

it('changing the endings keeps every other step undoable, whatever the order', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const r = random(seed);
    const s = studio(lead);
    let states = [structuredClone(s.doc())];
    let added = 0;

    const withEndings = (doc: StudioDocument): StudioDocument => {
      const { outcomes, defaultOutcome } = s.doc().definition;
      const { outcomes: _, defaultOutcome: __, ...definition } = doc.definition;

      return {
        ...doc,
        definition: {
          ...definition,
          ...(outcomes && { outcomes }),
          ...(defaultOutcome && { defaultOutcome }),
        },
      };
    };

    for (let i = 0; i < 40; i++) {
      const { outcomes = [], defaultOutcome, steps } = s.doc().definition;
      const { id, branches = [] } = r.pick(steps);

      if (r.chance(0.3)) {
        const free = outcomes.filter(
          (o) => o.id !== defaultOutcome && !leadsTo(s.doc().definition, o.id),
        );

        const known = outcomes.length ? r.pick(outcomes).id : '';

        const change = r.pick([
          endingChanges.add('end' + ++added, 'New ending'),
          ...(known
            ? [
                endingChanges.rename(known, 'Renamed ' + i),
                endingChanges.primary(known, 'Thank you'),
              ]
            : []),
          ...(free.length ? [endingChanges.remove(r.pick(free).id)] : []),
        ]);

        s.endings(change);
        const left = new Set(s.doc().definition.outcomes?.map((o) => o.id));

        // Nothing older than a page that led to a removed ending can return.
        const lost = states.findLastIndex((doc) =>
          doc.definition.steps.some((step) =>
            step.branches?.some(
              ({ to }) => to && typeof to === 'object' && !left.has(to.outcome),
            ),
          ),
        );

        states = states.slice(lost + 1).map(withEndings);
        continue;
      }

      const target = outcomes.length ? r.pick(outcomes).id : undefined;

      const edit: DocumentEdit = r.chance(0.5)
        ? {
            commands: [
              {
                type: 'step.branches',
                stepId: id,
                branches: branches.length
                  ? []
                  : [
                      {
                        when: { field: steps[0]!.fields[0]!.id, op: 'present' },
                        to: target ? { outcome: target } : null,
                      },
                    ],
              },
            ],
          }
        : {
            commands: [
              {
                type: 'step.insert',
                step: newPage('page' + i, 'Page ' + i),
              },
            ],
          };

      if (!s.store.commit(edit).ok) continue;
      states.push(structuredClone(s.doc()));
    }

    const last = states.at(-1);
    let undone = 0;

    while (s.store.undo()) {
      undone++;
      states.pop();
      expect(s.doc(), 'Undo, seed ' + seed).toEqual(states.at(-1));
    }

    expect(states).toHaveLength(1);
    while (undone--) expect(s.store.redo()).toBe(true);
    expect(s.doc(), 'Redo, seed ' + seed).toEqual(last);
  }
});

it('any other change from outside still ends the history', () => {
  const s = studio(lead);
  const { id } = s.page().step;

  const rename = (title: string) =>
    s.store.commit({
      commands: [{ type: 'step.insert', step: newPage(title, title) }],
    });

  rename('one');

  s.endings((d) => ({
    ...endingChanges.add('end', 'New ending')(d),
    steps: d.steps.map((step) =>
      step.id === id
        ? {
            ...step,
            fields: step.fields.map((f) => ({ ...f, label: 'Changed' })),
          }
        : step,
    ),
  }));

  expect(s.store.get().canUndo).toBe(false);
  expect(s.store.undo()).toBe(false);
});
