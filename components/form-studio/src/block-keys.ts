// Shortcuts for selected blocks, the same on the canvas and in the outline.
import type { KeyboardEvent } from 'react';

import { act, findBlock, type BlockAction } from './block-actions';
import { blocks, type BlockRef } from './contracts';
import type { useDesign } from './design-context';
import type { Studio } from './model';

function take(e: KeyboardEvent) {
  e.preventDefault();
  e.stopPropagation();
  return true;
}

export function blockKeys(
  s: Studio,
  design: ReturnType<typeof useDesign>,
  {
    refs,
    e,
    element,
    place = 'canvas',
  }: {
    refs: ReadonlyArray<BlockRef>;
    e: KeyboardEvent<HTMLElement>;
    element: () => HTMLElement | undefined;
    place?: 'canvas' | 'outline' | undefined;
  },
) {
  const [first] = refs;
  const found = findBlock(s, first);

  if (!first || !found) {
    return false;
  }

  const mod = e.metaKey || e.ctrlKey;
  const key = e.key.toLowerCase();

  const run = (action: BlockAction) => {
    act(s, action, refs);
    return take(e);
  };

  if (key === 'contextmenu' || (e.shiftKey && key === 'f10')) {
    const r = element()?.getBoundingClientRect();

    if (r) {
      design.openMenu({ x: r.left + 8, y: r.top + 8, ref: first, at: place });
    }

    return take(e);
  }

  if (key === 'escape') {
    // One step out at a time, and out of a focused section last.
    if (found.parent) {
      s.store.select(blocks(first.page, [found.parent.id]), true);
    } else if (design.isolated) {
      design.isolate();
    } else {
      s.store.select({ type: 'page', page: first.page });
    }

    return take(e);
  }

  if (found.block.locked) {
    return false;
  }

  if (key === 'backspace' || key === 'delete') {
    return run('remove');
  }

  if (mod && key === 'd') {
    return run('duplicate');
  }

  if (mod && key === 'g') {
    return run(e.shiftKey ? 'unwrap' : 'section');
  }

  if (e.altKey && key === 'arrowup') {
    return run('earlier');
  }

  if (e.altKey && key === 'arrowdown') {
    return run('later');
  }

  if (key === 'f2') {
    design.rename(first, place);
    return take(e);
  }

  return false;
}

/** Arrow keys visit siblings, Enter goes inside. */
export function walk(s: Studio, ref: BlockRef, e: KeyboardEvent<HTMLElement>) {
  if (e.metaKey || e.ctrlKey || e.altKey) {
    return false;
  }

  const found = findBlock(s, ref);

  if (!found) {
    return false;
  }

  const { block, siblings, index } = found;

  const next = {
    Enter: block.children?.[0],
    ArrowUp: siblings[index - 1],
    ArrowLeft: siblings[index - 1],
    ArrowDown: siblings[index + 1],
    ArrowRight: siblings[index + 1],
  }[e.key];

  if (!next) {
    return false;
  }

  s.store.select(blocks(ref.page, [next.id]), true);
  return take(e);
}
