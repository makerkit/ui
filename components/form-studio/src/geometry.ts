// The measured shape of an authoring surface. A drag reads it once and keeps
// it, so the preview it shows never moves the edges it is aiming at.
import { isColumns, type FormLayoutBlock as Block } from '@kit/forms/model';

import type { BlockRef } from './contracts';
import { documentPage, type StudioDocument } from './studio-document';

export type Rect = { left: number; top: number; right: number; bottom: number };

export type Box = {
  page: string;
  /** `null` is the page itself. */
  id: string | null;
  rect: Rect;
  /** Leaves and locked groups are placed around, never entered. */
  open: boolean;
  /** Children are columns, wherever they are currently drawn. */
  grid: boolean;
  /** Children sit side by side at this size. */
  across: boolean;
  /** Height of a header above the children, as in the outline. */
  head: number;
  /** Visible children in the order the author sees them. */
  children: Array<Box>;
};

export type Scene = {
  pages: Array<Box>;
  /** Horizontal pointer positions may create columns here. */
  beside: boolean;
};

export const width = (r: Rect) => r.right - r.left;
export const height = (r: Rect) => r.bottom - r.top;

function sideBySide(boxes: ReadonlyArray<Box>) {
  return boxes.some((box, i) => {
    const next = boxes[i + 1];

    if (!next) {
      return false;
    }

    const shared =
      Math.min(box.rect.bottom, next.rect.bottom) -
      Math.max(box.rect.top, next.rect.top);

    return (
      next.rect.left >= box.rect.right - 1 &&
      shared > Math.min(height(box.rect), height(next.rect)) / 2
    );
  });
}

export function blockElement(surface: HTMLElement | null, ref: BlockRef) {
  const page = surface?.querySelector<HTMLElement>(
    '[data-page="' + CSS.escape(ref.page) + '"]',
  );

  return (
    page?.querySelector<HTMLElement>(
      '[data-block="' + CSS.escape(ref.id) + '"]',
    ) ?? undefined
  );
}

/** Client coordinates of the surface's content, stable while it scrolls. */
export function contentRect(el: Element, surface: HTMLElement): Rect {
  const r = el.getBoundingClientRect();
  const s = surface.getBoundingClientRect();
  const x = surface.scrollLeft - s.left;
  const y = surface.scrollTop - s.top;

  return {
    left: r.left + x,
    top: r.top + y,
    right: r.right + x,
    bottom: r.bottom + y,
  };
}

/** Read every page below `surface`. Blocks are matched to the document, so an
 * element that no longer has a block is ignored. */
export function measure(
  surface: HTMLElement,
  doc: StudioDocument,
  beside: boolean,
): Scene {
  const styles = doc.presentation.theme.styles;
  const pages: Array<Box> = [];

  for (const el of surface.querySelectorAll<HTMLElement>('[data-page]')) {
    const step = doc.definition.steps.find((s) => s.id === el.dataset.page);

    if (!step) {
      continue;
    }

    const found = new Map<string, { el: HTMLElement; at: number }>();

    el.querySelectorAll<HTMLElement>('[data-block]').forEach((node, at) => {
      const id = node.dataset.block!;

      if (!found.has(id)) {
        found.set(id, { el: node, at });
      }
    });

    const head = (node: Element) =>
      node.querySelector(':scope > [data-head]')?.getBoundingClientRect()
        .height ?? 0;

    const read = (blocks: ReadonlyArray<Block>): Array<Box> =>
      blocks
        .flatMap((block) => {
          const hit = found.get(block.id);

          if (!hit) {
            return [];
          }

          const rect = contentRect(hit.el, surface);

          if (!width(rect) && !height(rect)) {
            return [];
          }

          const group = block.kind === 'group';
          const children = group ? read(block.children ?? []) : [];

          const grid = isColumns(block, styles);

          const box: Box = {
            page: step.id,
            id: block.id,
            rect,
            open: group && !block.locked,
            grid,
            across: sideBySide(children),
            head: head(hit.el),
            children,
          };

          return [{ box, at: hit.at }];
        })
        .sort((a, b) => a.at - b.at)
        .map((entry) => entry.box);

    const children = read(documentPage(step, doc.presentation).roots);

    pages.push({
      page: step.id,
      id: null,
      rect: contentRect(el, surface),
      open: true,
      grid: false,
      across: false,
      head: head(el),
      children,
    });
  }

  return { pages, beside };
}

export function findBox(
  scene: Scene,
  page: string,
  id: string | null,
): Box | undefined {
  const root = scene.pages.find((p) => p.page === page);

  if (!root || id === null) {
    return root;
  }

  const queue = [...root.children];

  for (const box of queue) {
    if (box.id === id) {
      return box;
    }

    queue.push(...box.children);
  }

  return;
}
