// Read and rewrite a tree of layout blocks. Every write returns new arrays
// along the changed path only, so untouched blocks keep their identity.
import type { FormLayoutBlock as Block } from '@kit/forms/model';

export type Position = {
  siblings: Array<Block>;
  index: number;
  parent: string | null;
};

export function locate(
  roots: Array<Block>,
  id: string,
  parent: string | null = null,
): Position | undefined {
  for (const [index, node] of roots.entries()) {
    if (node.id === id) {
      return { siblings: roots, index, parent };
    }

    if (node.children) {
      const match = locate(node.children, id, node.id);

      if (match) {
        return match;
      }
    }
  }

  return;
}

/** The block and its containers, outermost first. */
export function trail(roots: Array<Block>, id: string): Array<Block> {
  for (const node of roots) {
    if (node.id === id) {
      return [node];
    }

    const below = node.children && trail(node.children, id);

    if (below?.length) {
      return [node, ...below];
    }
  }

  return [];
}

export function findBlock(roots: Array<Block>, id: string): Block | undefined {
  return trail(roots, id).at(-1);
}

export function contains(block: Block, id: string): boolean {
  return (
    block.id === id || !!block.children?.some((child) => contains(child, id))
  );
}

export function depthOf(block: Block): number {
  let below = 0;

  for (const n of block.children ?? []) {
    below = Math.max(below, depthOf(n));
  }

  return below + 1;
}

/** Replace one block by any number of others. */
export function replaceBlock(
  roots: Array<Block>,
  id: string,
  change: (block: Block) => ReadonlyArray<Block>,
): Array<Block> {
  for (const [i, node] of roots.entries()) {
    if (node.id === id) {
      return [...roots.slice(0, i), ...change(node), ...roots.slice(i + 1)];
    }

    if (!node.children) {
      continue;
    }

    const children = replaceBlock(node.children, id, change);

    if (children !== node.children) {
      return roots.with(i, { ...node, children });
    }
  }

  return roots;
}

export function patchBlock(
  roots: Array<Block>,
  id: string,
  change: (block: Block) => Block,
): Array<Block> {
  return replaceBlock(roots, id, (block) => [change(block)]);
}

export function childrenOf(
  roots: Array<Block>,
  parent: string | null,
): Array<Block> | undefined {
  if (parent === null) {
    return roots;
  }

  const block = findBlock(roots, parent);
  return block?.kind === 'group' ? (block.children ?? []) : undefined;
}

export function withChildren(
  roots: Array<Block>,
  parent: string | null,
  children: Array<Block>,
): Array<Block> {
  if (parent === null) {
    return children;
  }

  return patchBlock(roots, parent, (block) => ({ ...block, children }));
}

/** Drop blocks whose container is also listed, in document order. */
export function topBlocks(
  roots: Array<Block>,
  ids: ReadonlySet<string>,
): Array<Block> {
  return roots.flatMap((node) => {
    if (ids.has(node.id)) {
      return [node];
    }

    return node.children ? topBlocks(node.children, ids) : [];
  });
}

export function without(
  roots: Array<Block>,
  ids: ReadonlySet<string>,
): Array<Block> {
  let changed = false;

  const next = roots.flatMap((node) => {
    if (ids.has(node.id)) {
      changed = true;
      return [];
    }

    if (!node.children) {
      return [node];
    }

    const children = without(node.children, ids);

    if (children === node.children) {
      return [node];
    }

    changed = true;
    return [{ ...node, children }];
  });

  return changed ? next : roots;
}

/** Structural equality. Shared branches cost nothing to compare. */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }

  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') {
    return false;
  }

  if (Array.isArray(a)) {
    return (
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((value, i) => same(value, b[i]))
    );
  }

  if (Array.isArray(b)) {
    return false;
  }

  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;

  for (const key of Object.keys(left)) {
    if (!same(left[key], right[key])) {
      return false;
    }
  }

  for (const key of Object.keys(right)) {
    if (right[key] !== undefined && !Object.hasOwn(left, key)) {
      return false;
    }
  }

  return true;
}
