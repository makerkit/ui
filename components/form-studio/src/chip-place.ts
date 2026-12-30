// Where the label of a selected block goes. Above it is the usual place, but
// in a dense form that is where the answers of the question before it are.
import { contentRect, height, width, type Rect } from './geometry';

export type Spot = {
  left: number;
  top: number;
  /** Without the name, when nothing else fits. */
  compact: boolean;
};

export type Size = { full: number; compact: number; height: number };

const GAP = 6;

function covered(spot: Rect, others: ReadonlyArray<Rect>) {
  return others.reduce((sum, r) => {
    const w = Math.min(spot.right, r.right) - Math.max(spot.left, r.left);
    const h = Math.min(spot.bottom, r.bottom) - Math.max(spot.top, r.top);
    return w > 1 && h > 1 ? sum + w * h : sum;
  }, 0);
}

/** The first place that hides nothing, or the one that hides least. */
export function placeChip(
  rect: Rect,
  size: Size,
  {
    others,
    room,
    now,
  }: { others: ReadonlyArray<Rect>; room: Rect; now?: Spot | undefined },
): Spot {
  const spots = [false, true].flatMap((compact): Array<Spot> => {
    const w = compact ? size.compact : size.full;
    const above = rect.top - size.height - GAP;
    const end = rect.right + 3 - w;

    return [
      { left: Math.max(room.left + 2, rect.left - 3), top: above, compact },
      { left: end, top: above, compact },
      // Beside the first line, which is rarely as wide as the block.
      { left: end, top: rect.top - size.height / 2, compact },
      { left: rect.right + 16, top: rect.top - 3, compact },
      { left: rect.left - w - 28, top: rect.top - 3, compact },
    ];
  });

  // Far from the name of a tall block, so only when nothing nearer is free.
  for (const compact of [false, true]) {
    spots.push({
      left: rect.right + 3 - (compact ? size.compact : size.full),
      top: rect.bottom + GAP + 4,
      compact,
    });
  }

  const cost = (spot: Spot) => {
    const right = spot.left + (spot.compact ? size.compact : size.full);
    const bottom = spot.top + size.height;

    if (
      spot.left < room.left ||
      right > room.right ||
      spot.top < room.top ||
      bottom > room.bottom
    ) {
      return Infinity;
    }

    return covered({ left: spot.left, top: spot.top, right, bottom }, others);
  };

  // It stays put while that hides nothing, so typing does not move it about.
  const same =
    now &&
    spots.find(
      (s) =>
        s.compact === now.compact && s.left === now.left && s.top === now.top,
    );

  if (same && !cost(same)) {
    return same;
  }

  let best = spots[0]!;

  for (const spot of spots) {
    if (cost(spot) < cost(best)) {
      best = spot;
    }
  }

  return best;
}

const drawn =
  'textarea,input,button,select,img,svg,hr,[role=combobox],[data-option]';

/** Text and controls close enough to the block for its label to cover them. */
export function contentNear(surface: HTMLElement, rect: Rect): Array<Rect> {
  const stage = surface.querySelector('[data-stage]');

  if (!stage) {
    return [];
  }

  const s = surface.getBoundingClientRect();
  const x = surface.scrollLeft - s.left;
  const y = surface.scrollTop - s.top;
  const top = rect.top - 60;
  // The label sits at the top of a block, or right below it.
  const bottom = rect.bottom + 60;
  const found: Array<Rect> = [];

  const add = (r: Rect) => {
    if (width(r) && height(r) && r.bottom > top && r.top < bottom) {
      found.push(r);
    }
  };

  const outside = (el: Element) => {
    const r = contentRect(el, surface);
    // A wrapper without a box of its own still holds things that have one.
    return !!width(r) && !!height(r) && (r.bottom < top || r.top > bottom);
  };

  const visit = (el: Element) => {
    if (el.matches('[data-chrome],[hidden],.sr-only') || outside(el)) {
      return;
    }

    if (el.matches(drawn)) {
      return add(contentRect(el, surface));
    }

    for (const node of el.childNodes) {
      if (node instanceof Element) {
        visit(node);
      } else if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
        const range = document.createRange();
        range.selectNodeContents(node);

        for (const r of range.getClientRects()) {
          add({
            left: r.left + x,
            top: r.top + y,
            right: r.right + x,
            bottom: r.bottom + y,
          });
        }
      }
    }
  };

  visit(stage);
  return found;
}
