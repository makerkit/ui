import {
  flattenBlocks,
  type CustomFields,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import { isPlacement } from './arrange';
import type { BlockRef, EditPlan } from './contracts';
import { lostAnswers, quote } from './dependencies';
import { plainLabel } from './labels';
import {
  follow,
  pairOptions,
  partsOf,
  pictures,
  reading,
  sideOf,
  valueOf,
  type Copy,
  type Property,
} from './linked-copies';
import {
  scan,
  find,
  keyOf,
  title,
  facet,
  pair,
  type Result,
  guardLocks,
} from './linked-index';
import { uid } from './model';
import type { StudioDocument } from './studio-document';
import { findBlock, replaceBlock, same, trail } from './tree';
import {
  openWorkspace,
  planned,
  refuse,
  STALE,
  unlock,
  type Workspace,
} from './workspace';

export type { Property } from './linked-copies';

export type Sharing = 'shared' | 'overridden' | 'local';

/**
 * Bring the copies of an edited section along, once per commit. `start` is the document before
 * the current run of typing. A text typed in one copy can equal another copy's
 * own for a moment, and must not take that one along from there.
 */
export function synchronizeSections(
  before: StudioDocument,
  after: StudioDocument,
  {
    extensions,
    start,
  }: { extensions: CustomFields; start?: StudioDocument | undefined },
): Result {
  const unchanged = { changes: [], presentation: after.presentation };
  const was = find(before);

  if (!was.locked.length && !was.linked.length) {
    return unchanged;
  }

  const old = openWorkspace(before, extensions);
  const work = openWorkspace(after, extensions);
  const error = guardLocks(old, work, was.locked);

  if (error) {
    return { error };
  }

  if (!was.linked.length) {
    return unchanged;
  }

  const now = find(after);
  const groups = new Map<string, Array<Copy>>();

  for (const copy of now.linked) {
    const link = copy.root.component!;
    groups.set(link, [...(groups.get(link) ?? []), copy]);

    if (flattenBlocks(copy.root.children ?? []).some((b) => b.component)) {
      return { error: 'Linked sections can’t go inside each other.' };
    }
  }

  const given = openWorkspace(after, extensions);
  const earlier = new Map(was.linked.map((c) => [keyOf(c), c]));

  const begun = start && {
    work: openWorkspace(start, extensions),
    copies: new Map(find(start).linked.map((c) => [keyOf(c), c])),
  };

  let touched = false;

  for (const [link, copies] of groups) {
    if (copies.length < 2) {
      continue;
    }

    const original = (copy: Copy) => {
      const found = earlier.get(keyOf(copy));
      return found?.root.component === link ? found : undefined;
    };

    const edited = copies.filter((copy) => {
      const mine = original(copy);

      return (
        mine &&
        !same(
          facet({ work: old, page: mine.page, block: mine.root }),
          facet({ work, page: copy.page, block: copy.root }),
        )
      );
    });

    if (!edited.length) {
      continue;
    }

    const known = pair(was.linked.filter((c) => c.root.component === link));

    // The first letter names the parts of older copies. Before it they had none
    // and are still paired by position.
    const knownAtStart =
      begun &&
      pair([...begun.copies.values()].filter((c) => c.root.component === link));

    // Remember which part each new block of an edited copy plays.
    for (const copy of edited) {
      const { names } = partsOf(copy.root, known);

      const label = (block: Block): Block => ({
        ...block,
        ...(block !== copy.root && { part: names.get(block.id)! }),
        ...(block.children && { children: block.children.map(label) }),
      });

      copy.root = label(copy.root);

      work.write(
        copy.page,
        replaceBlock(work.roots(copy.page), copy.root.id, () => [copy.root]),
      );
    }

    const originals = new Map(
      copies.flatMap((c) => {
        const mine = original(c);
        return mine ? [[c, sideOf(old, mine, known)] as const] : [];
      }),
    );

    const expected = known && originals.get(edited[0]!)!.parts;

    // Never guess which question belongs to which.
    for (const copy of copies) {
      const parts = originals.get(copy)?.parts;

      if (
        !expected ||
        (parts &&
          (parts.size !== expected.size ||
            [...parts.keys()].some((part) => !expected.has(part))))
      ) {
        return {
          error:
            title(copy.root) +
            ' no longer matches its copies. Unlink one of them first.',
        };
      }
    }

    const tree = (
      block: Block,
      names: ReadonlyMap<string, string>,
    ): unknown => [
      names.get(block.id),
      !!block.field,
      block.children?.map((c) => tree(c, names)),
    ];

    const treeOf = (root: Block) => tree(root, partsOf(root, known).names);

    const reshaped = edited.filter(
      (c) => !same(treeOf(original(c)!.root), treeOf(c.root)),
    );

    if (
      reshaped.some((c) => !same(treeOf(c.root), treeOf(reshaped[0]!.root)))
    ) {
      return { error: 'Edit one linked section at a time.' };
    }

    // Each edited copy as the author left it, before any of them follows.
    const sources = [
      ...reshaped,
      ...edited.filter((c) => !reshaped.includes(c)),
    ].map((copy) => ({ copy, side: sideOf(given, copy, known) }));

    for (const [i, { copy: source, side }] of sources.entries()) {
      for (const copy of copies) {
        if (copy === source) {
          continue;
        }

        const target = sideOf(work, copy, known);
        const from = begun?.copies.get(keyOf(source));
        const to = begun?.copies.get(keyOf(copy));
        const shown = facet({ work, page: copy.page, block: copy.root });

        const next = follow(work, extensions, {
          source: side,
          target,
          shape: i ? target : side,
          options: {
            since: originals.get(source)!,
            start: from &&
              to && {
                source: sideOf(begun!.work, from, knownAtStart),
                target: sideOf(begun!.work, to, knownAtStart),
              },
          },
        });

        if (same(shown, facet({ work, page: copy.page, block: next }))) {
          continue;
        }

        work.write(
          copy.page,
          replaceBlock(work.roots(copy.page), copy.root.id, () => [next]),
        );

        const held = [
          ...trail(work.roots(copy.page), copy.root.id),
          ...flattenBlocks([copy.root]),
        ].find((b) => b.locked);

        if (held) {
          return {
            error:
              'This section is linked to a locked one. ' + unlock(held).reason,
          };
        }

        copy.root = next;
      }
    }

    touched = true;
  }

  if (!touched) {
    return unchanged;
  }

  const plan = work.finish();

  if (!plan.ok) {
    return plan.unchanged ? unchanged : { error: plan.reason };
  }

  const { commands } = plan.edit;
  const lost = lostAnswers(after.definition, commands, extensions);

  if (lost?.use) {
    const { owner } = lost.use;
    const name = (text = '') => quote(plainLabel(after.definition, text));

    return {
      error:
        (owner.kind === 'field'
          ? name(work.field(owner.id)?.label)
          : 'A rule') +
        ' depends on the answers to ' +
        name(lost.target!.label) +
        ' in a linked copy. Change that first.',
    };
  }

  return {
    changes: [...plan.edit.commands],
    presentation: plan.edit.presentation ?? after.presentation,
  };
}

/** Which of the sections on this page a block belongs to. */
function sectionOf(work: Workspace, at: BlockRef): Block | undefined {
  return trail(work.roots(at.page), at.id).find((b) => b.component);
}

/** Every copy of a section, this one included. */
export function copiesOf(work: Workspace, link: string): Array<Copy> {
  return work.pages().flatMap((page) =>
    scan(work.roots(page))
      .linked.filter((root) => root.component === link)
      .map((root) => ({ page, root })),
  );
}

/** One setting in terms any copy can be compared in. */
function settingOf(
  copy: ReturnType<typeof reading>,
  part: string,
  property: Property,
): unknown {
  const block = copy.block(part);

  if (!block) {
    return;
  }

  const { '[]': own, ...inside } = copy.looks(part);
  const { description, ...look } = own ?? {};

  if (property === 'content') {
    return block.field
      ? [copy.field(part)?.label, description]
      : copy.line(part);
  }

  if (property === 'settings') {
    const { label: _, ...rest } = copy.field(part) ?? { label: '' };
    return rest;
  }

  if (property === 'appearance') {
    return [
      look,
      inside,
      copy.screen(part),
      valueOf(block, 'screen' as Property),
    ];
  }

  if (property === 'image') {
    return pictures.map((name) => valueOf(block, name as Property));
  }

  return valueOf(block, property);
}

/**
 * The copy that shows the shared value of a setting, to compare `at` with. The
 * shared value is the one most other copies have, or on a tie the one of the
 * first copy among them. Copies that list the setting as their own do not count,
 * unless every copy does.
 */
function sharedBy({
  work,
  extensions,
  copies,
  at,
  known,
}: {
  work: Workspace;
  extensions: CustomFields;
  copies: ReadonlyArray<Copy>;
  at: Copy;
  known: ReadonlyMap<string, string>;
}) {
  const sides = copies.map((copy) => ({
    copy,
    // Named by their part, the questions of all copies are the same.
    side: reading(sideOf(work, copy, known), extensions, {
      fieldOf: (part) => part,
      optionOf:
        copy === at
          ? undefined
          : pairOptions(sideOf(work, copy, known), sideOf(work, at, known)),
    }),
  }));

  const own = sides.find((s) => s.copy === at)!.side;

  return (part: string, property: Property) => {
    const listed = (side: typeof own) =>
      !!side.block(part)?.overrides?.includes(property);

    const others = sides.filter((s) => s.copy !== at && s.side.block(part));
    let voters = others.filter((s) => !listed(s.side));

    if (!voters.length && listed(own)) {
      voters = others;
    }

    const found: Array<{ copy: Copy; value: unknown; count: number }> = [];

    for (const { copy, side } of voters) {
      const value = settingOf(side, part, property);
      const known = found.find((f) => same(f.value, value));

      if (known) {
        known.count++;
      } else {
        found.push({ copy, value, count: 1 });
      }
    }

    const most = Math.max(...found.map((f) => f.count));
    const shared = found.find((f) => f.count === most);

    return {
      from: shared?.copy,
      own:
        listed(own) ||
        (!!shared && !same(shared.value, settingOf(own, part, property))),
    };
  };
}

export function sharingOf(
  work: Workspace,
  extensions: CustomFields,
  { at, property }: { at: BlockRef; property: Property },
): Sharing {
  const section = sectionOf(work, at);
  const block = findBlock(work.roots(at.page), at.id);

  if (!section?.component || !block) {
    return 'local';
  }

  const [, name] = property.split('.');

  if (block === section && name && isPlacement(name)) {
    return 'local';
  }

  const copies = copiesOf(work, section.component);

  if (copies.length < 2) {
    return 'local';
  }

  const known = pair(copies);

  if (!known) {
    return block.overrides?.includes(property) ? 'overridden' : 'shared';
  }

  const copy = copies.find((c) => c.root === section)!;
  const part = partsOf(section, known).names.get(at.id)!;

  return sharedBy({ work, extensions, copies, at: copy, known })(part, property)
    .own
    ? 'overridden'
    : 'shared';
}

export function unlinked(block: Block): Block {
  const { component: _, part: __, overrides: ___, ...rest } = block;

  return rest.children
    ? { ...rest, children: rest.children.map(unlinked) }
    : rest;
}

/** The copy keeps its design, content and answers, and stops following. */
export function detach(work: Workspace, at: BlockRef): EditPlan {
  const section = sectionOf(work, at);

  if (!section?.component) {
    return STALE;
  }

  const stop = work.locked(at.page, section.id, true);

  if (stop) {
    return unlock(stop);
  }

  const others = copiesOf(work, section.component).filter(
    (c) => c.page !== at.page || c.root.id !== section.id,
  );

  // One copy alone is not linked to anything.
  const last = others.length === 1 && !others[0]!.root.locked ? others : [];

  for (const { page, root } of [{ page: at.page, root: section }, ...last]) {
    work.write(
      page,
      replaceBlock(work.roots(page), root.id, (b) => [unlinked(b)]),
    );
  }

  return planned(work, at.page, {
    ids: [section.id],
    selection: {
      type: 'blocks',
      blocks: [{ page: at.page, id: section.id }],
    },
  });
}

/** Let one copy keep settings of a block to itself. */
export function override(
  work: Workspace,
  at: BlockRef,
  properties: ReadonlyArray<Property>,
): EditPlan {
  const section = sectionOf(work, at);
  const block = findBlock(work.roots(at.page), at.id);

  if (!section || !block) {
    return refuse('This is not in a linked section.');
  }

  const stop = work.locked(at.page, at.id);

  if (stop) {
    return unlock(stop);
  }

  const overrides = [...new Set([...(block.overrides ?? []), ...properties])];

  work.write(
    at.page,
    replaceBlock(work.roots(at.page), at.id, (b) => [{ ...b, overrides }]),
  );

  return work.finish();
}

/** Go back to what the other copies show: some settings of one block, or
 * without `properties` everything in the block and below it. */
export function reset(
  work: Workspace,
  extensions: CustomFields,
  {
    at,
    properties,
  }: { at: BlockRef; properties?: ReadonlyArray<Property> | undefined },
): EditPlan {
  const { page } = at;
  const section = sectionOf(work, at);
  const block = findBlock(work.roots(page), at.id);

  if (!section?.component || !block) {
    return refuse('This is not in a linked section.');
  }

  const stop = work.locked(page, at.id, true);

  if (stop) {
    return unlock(stop);
  }

  const inside = new Set(flattenBlocks([block]).map((b) => b.id));

  const release = (b: Block): Block => {
    const next: Block = { ...b };

    if (b.overrides && (properties ? b.id === at.id : inside.has(b.id))) {
      const kept = properties
        ? b.overrides.filter((p) => !properties.includes(p as Property))
        : [];

      if (kept.length) {
        next.overrides = kept;
      } else {
        delete next.overrides;
      }
    }

    if (b.children) {
      next.children = b.children.map(release);
    }

    return next;
  };

  const copies = copiesOf(work, section.component);
  const known = pair(copies);

  if (!known) {
    return refuse('These linked sections no longer match.');
  }

  const { names } = partsOf(section, known);
  let next = release(section);

  const scope = new Set([...inside].map((id) => names.get(id)));
  const own = copies.find((c) => c.root === section)!;
  const shared = sharedBy({ work, extensions, copies, at: own, known });
  const sources = new Map<string, Copy | undefined>();

  const sourceOf = (part: string, property: Property) => {
    const key = part + '\n' + property;

    if (!sources.has(key)) {
      sources.set(key, shared(part, property).from);
    }

    return sources.get(key);
  };

  for (const copy of copies) {
    if (copy === own) {
      continue;
    }

    const side = sideOf(work, copy, known);

    const taken = follow(work, extensions, {
      source: side,
      target: sideOf(work, { page, root: next }, names),
      shape: side,
      options: {
        only: (part, property) =>
          (properties
            ? part === names.get(at.id) && properties.includes(property)
            : scope.has(part)) && sourceOf(part, property) === copy,
      },
    });

    if (!same(shapeOf(taken), shapeOf(next))) {
      return refuse('These linked sections no longer match.');
    }

    next = taken;
  }

  work.write(
    page,
    replaceBlock(work.roots(page), section.id, () => [next]),
  );

  return work.finish();
}

const shapeOf = (block: Block) => flattenBlocks([block]).map((b) => b.id);

/** Put a copy that follows this section next to it. */
export function link(work: Workspace, at: BlockRef, copy: Block): Array<Block> {
  const section = findBlock(work.roots(at.page), at.id)!;
  const component = section.component ?? uid('linked');
  const known = section.component ? undefined : new Map<string, string>();
  const { names } = partsOf(section, known);
  const from = flattenBlocks([section]);
  const ids = new Map(flattenBlocks([copy]).map((b, i) => [b.id, from[i]!.id]));

  const tag = (
    block: Block,
    part: (id: string) => string | undefined,
  ): Block => {
    const own = part(block.id);

    return {
      ...block,
      ...(own && own !== 'root' ? { part: own } : { component }),
      ...(block.children && {
        children: block.children.map((c) => tag(c, part)),
      }),
    };
  };

  return [
    tag(section, (id) => names.get(id)),
    tag(copy, (id) => names.get(ids.get(id)!)),
  ];
}
