import { flattenBlocks, type FormLayoutBlock as Block } from '@kit/forms/model';

import { isPlacement } from './arrange';
import { quote } from './dependencies';
import { sizes, wordsOf, type Copy } from './linked-copies';
import type { StudioCommand } from './model';
import { documentPage, type StudioDocument } from './studio-document';
import { same, trail } from './tree';
import { unlock, type Workspace } from './workspace';

type Found = { linked: Array<Copy>; locked: Array<string> };

const scanned = new WeakMap<
  Array<Block>,
  { linked: Array<Block>; locked: Array<string> }
>();

/** Linked and locked blocks of a page, remembered while it does not change. */
export function scan(roots: Array<Block>) {
  const cached = scanned.get(roots);

  if (cached) {
    return cached;
  }

  const found = { linked: [] as Array<Block>, locked: [] as Array<string> };

  const visit = (nodes: Array<Block>, inside: boolean, held: boolean) => {
    for (const node of nodes) {
      if (node.component && !inside) {
        found.linked.push(node);
      }

      if (node.locked && !held) {
        found.locked.push(node.id);
      }

      if (node.children) {
        visit(node.children, inside || !!node.component, held || !!node.locked);
      }
    }
  };

  visit(roots, false, false);
  scanned.set(roots, found);
  return found;
}

export function find(doc: StudioDocument): Found {
  const result: Found = { linked: [], locked: [] };

  for (const step of doc.definition.steps) {
    const { roots } = documentPage(step, doc.presentation);
    const { linked, locked } = scan(roots);

    for (const root of linked) {
      result.linked.push({ page: step.id, root });
    }

    result.locked.push(...locked);
  }

  return result;
}

export const keyOf = ({ page, root }: Copy) => page + '\n' + root.id;

export function title(root: Block) {
  return quote(root.name ?? '', 'the linked section');
}

/** Everything a block shows, to tell whether an edit touched it. */
export function facet({
  work,
  page,
  block,
  root = true,
}: {
  work: Workspace;
  page: string;
  block: Block;
  root?: boolean | undefined;
}): unknown {
  const { children, locked: _, ...own } = block;

  const look = block.field
    ? Object.entries(work.appearance()).filter(([key]) =>
        key.startsWith(JSON.stringify([block.field]).slice(0, -1)),
      )
    : [];

  return [
    { ...(root ? withoutPlacement(own) : own), kind: undefined },
    block.field ? work.field(block.field) : wordsOf(work, page, block),
    look,
    block.field && work.screen(block.field),
    children?.map((c) => facet({ work, page, block: c, root: false })),
  ];
}

function withoutPlacement(block: Block): Block {
  const next = { ...block };

  for (const size of sizes) {
    const kept = Object.entries(block[size] ?? {}).filter(
      ([name]) => !isPlacement(name),
    );

    if (kept.length) {
      next[size] = Object.fromEntries(kept);
    } else {
      delete next[size];
    }
  }

  return next;
}

const shape = (n: Block): unknown => [
  n.kind,
  !!n.field,
  n.children?.map(shape),
];

/** Copies saved before parts existed are paired by position. */
export function pair(copies: Array<Copy>): Map<string, string> | undefined {
  const known = new Map<string, string>();
  const [first, ...others] = copies;

  if (!first) {
    return known;
  }

  const plain = (c: Copy) =>
    flattenBlocks(c.root.children ?? []).some((b) => !b.part);

  if (!copies.some(plain)) {
    return known;
  }

  const base = flattenBlocks([first.root]);

  for (const copy of others) {
    if (!same(shape(first.root), shape(copy.root))) {
      return;
    }

    for (const [i, block] of flattenBlocks([copy.root]).entries()) {
      known.set(block.id, base[i]!.part ?? base[i]!.id);
    }
  }

  return known;
}

export type Result =
  | {
      changes: Array<StudioCommand>;
      presentation: StudioDocument['presentation'];
    }
  | { error: string };

export function guardLocks(
  before: Workspace,
  after: Workspace,
  locked: ReadonlyArray<string>,
): string | undefined {
  const at = (work: Workspace, id: string) => {
    for (const page of work.pages()) {
      const path = trail(work.roots(page), id);

      if (path.length) {
        return { page, block: path.at(-1)!, parent: path.at(-2) };
      }
    }

    return;
  };

  for (const id of locked) {
    const old = at(before, id)!;
    const now = at(after, id);
    // Unlocking is the one edit a locked block accepts.
    if (now?.block === old.block && now.page === old.page) {
      if (now.parent?.id === old.parent?.id) {
        const fields = flattenBlocks([old.block]).every(
          (b) =>
            (b.field
              ? before.field(b.field) === after.field(b.field)
              : same(
                  before.text(old.page, b.id),
                  after.text(now.page, b.id),
                )) && before.appearance() === after.appearance(),
        );

        if (fields) {
          continue;
        }
      }
    }

    if (
      !now ||
      now.parent?.id !== old.parent?.id ||
      !same(
        facet({ work: before, page: old.page, block: old.block }),
        facet({ work: after, page: now.page, block: now.block }),
      )
    ) {
      return unlock(old.block).reason;
    }
  }

  return;
}
