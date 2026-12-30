// Pointer to plan in three steps: detect the slot under a point, resolve it to
// a destination the document accepts, plan it with Structure. All pure.
import type { FormSize } from '@kit/forms/model';

import type { Destination, EditPlan } from './contracts';
import { findBox, width, type Box, type Rect, type Scene } from './geometry';

export type Point = { x: number; y: number };

export type Slot =
  | { type: 'between'; page: string; parent: string | null; before?: string }
  | {
      type: 'beside';
      page: string;
      parent: string | null;
      id: string;
      side: 'left' | 'right';
    };

/** `stay` is the block's own place: a valid release that changes nothing. */
export type Candidate = Slot | 'stay' | null;

export type Moving = {
  page?: string;
  /** Top-level moved blocks. Empty when something new is inserted. */
  ids: ReadonlySet<string>;
};

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

/** How far outside a page the pointer may be and still place a block. */
const REACH = 96;
/** Movement needed to give a slot back, so a still hand never flickers. */
const HOLD = 3;

/** Side edges grow with the block, but leave most of a section for its
 * contents. */
const edgeX = (w: number, open: boolean) =>
  open ? clamp(w * 0.05, 8, 20) : clamp(w * 0.16, 14, 64);

/** How much of a container's own top or bottom means "outside it". The space
 * around it already does, so the inside belongs to its contents, down to the
 * last line of a tight column. */
function edgeY(room: number, outermost: boolean) {
  if (room >= 8) {
    return 2;
  }

  return outermost ? 0 : 6;
}

const inside = (n: number, from: number, to: number) => n >= from && n <= to;

const distance = (n: number, from: number, to: number) =>
  Math.max(from - n, 0, n - to);

function nearest<T>(items: ReadonlyArray<T>, measure: (item: T) => number) {
  let best: T | undefined;
  let least = Infinity;

  for (const item of items) {
    const d = measure(item);

    if (d < least) {
      least = d;
      best = item;
    }
  }

  return best;
}

export function sameSlot(a: Candidate, b: Candidate) {
  if (a === b) {
    return true;
  }

  if (!a || !b || a === 'stay' || b === 'stay') {
    return false;
  }

  return (
    a.type === b.type &&
    a.page === b.page &&
    a.parent === b.parent &&
    (a.type === 'between'
      ? a.before === (b as typeof a).before
      : a.id === (b as typeof a).id && a.side === (b as typeof a).side)
  );
}

export function detect(
  scene: Scene,
  point: Point,
  {
    moving,
    current = null,
  }: { moving: Moving; current?: Candidate | undefined },
): Candidate {
  const found = hit(scene, point, moving);

  if (!current || sameSlot(found, current)) {
    return found;
  }

  // Keep the current slot while it is still within reach of the pointer.
  const near = [
    [HOLD, 0],
    [-HOLD, 0],
    [0, HOLD],
    [0, -HOLD],
  ].some(([x, y]) =>
    sameSlot(hit(scene, { x: point.x + x!, y: point.y + y! }, moving), current),
  );

  return near ? current : found;
}

function hit(scene: Scene, point: Point, moving: Moving): Candidate {
  const page = nearest(scene.pages, (p) =>
    distance(point.y, p.rect.top, p.rect.bottom),
  );

  if (!page) {
    return null;
  }

  if (
    distance(point.x, page.rect.left, page.rect.right) > REACH ||
    distance(point.y, page.rect.top, page.rect.bottom) > REACH
  ) {
    return null;
  }

  const x = clamp(point.x, page.rect.left, page.rect.right);

  // Beside the page there is no side of a block to aim at.
  return enter({
    box: page,
    point: { x, y: point.y },
    moving,
    sides: scene.beside && x === point.x,
  });
}

function enter({
  box,
  point,
  moving,
  sides,
}: {
  box: Box;
  point: Point;
  moving: Moving;
  sides: boolean;
}): Candidate {
  const own = moving.page === undefined || moving.page === box.page;
  const isMoving = (b: Box) => own && !!b.id && moving.ids.has(b.id);
  const kids = box.children.filter((b) => !isMoving(b));

  const between = (index: number): Slot => ({
    type: 'between',
    page: box.page,
    parent: box.id,
    ...(kids[index] && { before: kids[index].id! }),
  });

  if (!kids.length) {
    return box.children.length ? 'stay' : between(0);
  }

  // Dragging columns themselves reorders them, at any size.
  const peers = box.children.some(isMoving);

  if (box.across) {
    const row = rowAt(box.children, point.y);

    const at = nearest(row, (b) =>
      distance(point.x, b.rect.left, b.rect.right),
    )!;

    if (isMoving(at)) {
      return 'stay';
    }

    const index = kids.indexOf(at);
    const right = point.x > (at.rect.left + at.rect.right) / 2;

    if (peers || !box.grid) {
      if (box.grid || !at.open || nearSide(at, point)) {
        return between(index + Number(right));
      }

      return enter({ box: at, point, moving, sides });
    }

    if (sides) {
      const position = row.indexOf(at);
      const next = row[position + (right ? 1 : -1)];

      const [first, second] = right ? [at, next] : [next, at];
      const gap = first && second ? second.rect.left - first.rect.right : 0;

      // At least eight pixels belong to each side of a gutter, however thin.
      const reach = Math.max(8, 10 - gap / 2);

      const edge = right
        ? point.x > at.rect.right - reach
        : point.x < at.rect.left + reach;

      if (edge) {
        // One gutter is one slot: right of the block on its left, if any.
        const own = !first || isMoving(first);

        return {
          type: 'beside',
          page: box.page,
          parent: box.id,
          id: (own ? at : first).id!,
          side: own ? 'left' : 'right',
        };
      }
    }

    return at.open
      ? enter({ box: at, point, moving, sides })
      : between(index + Number(right));
  }

  // Columns stacked by a small screen are still columns: write into them.
  if (box.grid && !peers) {
    const at = nearest(kids, (b) =>
      distance(point.y, b.rect.top, b.rect.bottom),
    )!;

    // The far edges of another column are places in the stack.
    if (
      carried(box, moving.ids) !== moving.ids &&
      !at.children.some(isMoving)
    ) {
      const { top, bottom } = at.rect;
      const reach = clamp((bottom - top) * 0.2, 6, 24);
      const index = kids.indexOf(at);

      if (point.y < top + reach) {
        return between(index);
      }

      if (point.y > bottom - reach) {
        return between(index + 1);
      }
    }

    if (at.open) {
      return enter({ box: at, point, moving, sides: false });
    }
  }

  const at = box.children.find((b) =>
    inside(point.y, b.rect.top, b.rect.bottom),
  );

  if (!at) {
    const index = kids.findIndex((b) => b.rect.top > point.y);
    return between(index < 0 ? kids.length : index);
  }

  if (isMoving(at)) {
    return 'stay';
  }

  const index = kids.indexOf(at);
  const { rect } = at;
  const middle = (rect.top + rect.bottom) / 2;

  if (sides && !box.grid && inside(point.x, rect.left, rect.right)) {
    const reach = edgeX(width(rect), at.open);

    let side: 'left' | 'right' | undefined;

    if (point.x < rect.left + reach) {
      side = 'left';
    } else if (point.x > rect.right - reach) {
      side = 'right';
    }

    // A grid offers its own outer edges as new columns.
    if (side && !(at.grid && at.across)) {
      return {
        type: 'beside',
        page: box.page,
        parent: box.id,
        id: at.id!,
        side,
      };
    }
  }

  if (!at.open || (box.grid && peers)) {
    return between(index + Number(point.y > middle));
  }

  if (at.head) {
    if (point.y < rect.top + at.head * 0.3) {
      return between(index);
    }

    if (!at.children.length && point.y > rect.bottom - at.head * 0.3) {
      return between(index + 1);
    }

    if (point.y < rect.top + at.head) {
      const first = at.children.find((b) => !isMoving(b));

      return {
        type: 'between',
        page: box.page,
        parent: at.id,
        ...(first && { before: first.id! }),
      };
    }

    if (point.y > rect.bottom - 4) {
      return between(index + 1);
    }

    return enter({ box: at, point, moving, sides });
  }

  const place = box.children.indexOf(at);
  const above = box.children[place - 1];
  const below = box.children[place + 1];

  const top = edgeY(
    rect.top - (above?.rect.bottom ?? box.rect.top),
    !above && !!box.id,
  );

  const bottom = edgeY(
    (below?.rect.top ?? box.rect.bottom) - rect.bottom,
    !below && !!box.id,
  );

  if (point.y < rect.top + top) {
    return between(index);
  }

  if (point.y > rect.bottom - bottom) {
    return between(index + 1);
  }

  return enter({ box: at, point, moving, sides });
}

/** A block alone in its column takes the column along inside the same row. */
export function carried(
  row: Box | undefined,
  ids: ReadonlySet<string>,
): ReadonlySet<string> {
  if (!row?.grid || ids.size !== 1) {
    return ids;
  }

  const column = row.children.find(
    (b) => b.children.length === 1 && ids.has(b.children[0]!.id!),
  );

  return column ? new Set([column.id!]) : ids;
}

function nearSide(box: Box, point: Point) {
  const reach = edgeX(width(box.rect), true);

  return point.x < box.rect.left + reach || point.x > box.rect.right - reach;
}

/** The wrapped line of side-by-side blocks closest to the pointer. */
function rowAt(boxes: ReadonlyArray<Box>, y: number) {
  const rows: Array<{ rect: Pick<Rect, 'top' | 'bottom'>; boxes: Array<Box> }> =
    [];

  for (const box of boxes) {
    const last = rows.at(-1);

    if (last && box.rect.left >= last.boxes.at(-1)!.rect.right - 1) {
      last.boxes.push(box);
      last.rect.top = Math.min(last.rect.top, box.rect.top);
      last.rect.bottom = Math.max(last.rect.bottom, box.rect.bottom);
    } else {
      rows.push({
        rect: { top: box.rect.top, bottom: box.rect.bottom },
        boxes: [box],
      });
    }
  }

  return nearest(rows, (r) => distance(y, r.rect.top, r.rect.bottom))!.boxes;
}

export type Resolved = {
  slot: Slot;
  destination: Destination;
  plan: EditPlan;
};

export type Resolution =
  | { type: 'place'; target: Resolved }
  | { type: 'stay' }
  | { type: 'refused'; reason: string }
  | { type: 'none' };

export type Resolver = {
  scene: Scene;
  moving: Moving;
  size: FormSize;
  /** Peers already carry their own order at this size. */
  ordered: (page: string, parent: string | null) => boolean;
  check: (to: Destination) => EditPlan;
};

export function destinationOf(slot: Slot, r: Omit<Resolver, 'check'>) {
  const { page, parent } = slot;

  if (slot.type === 'beside') {
    return {
      page,
      parent,
      beside: { id: slot.id, side: slot.side },
    } satisfies Destination;
  }

  const box = findBox(r.scene, page, parent);
  const ids = carried(box, r.moving.ids);
  const kids = box?.children.filter((b) => !ids.has(b.id!)) ?? [];

  const peers =
    ids.size > 0 &&
    [...ids].every((id) => box?.children.some((b) => b.id === id));

  const last = kids.at(-1)?.id;

  return {
    page,
    parent,
    ...(slot.before && { before: slot.before }),
    ...((r.ordered(page, parent) || (peers && r.size !== 'desktop')) && {
      visual: {
        size: r.size,
        ...(!slot.before && last && { after: last }),
      },
    }),
  } satisfies Destination;
}

/** Climb out of parents that cannot take the block, one level at a time. */
export function resolve(
  candidate: Candidate,
  r: Resolver,
  y: number,
): Resolution {
  if (!candidate) {
    return { type: 'none' };
  }

  if (candidate === 'stay') {
    return { type: 'stay' };
  }

  let slot: Slot | undefined = candidate;
  let reason = '';

  while (slot) {
    const destination = destinationOf(slot, r);
    const plan = r.check(destination);

    if (plan.ok) {
      return { type: 'place', target: { slot, destination, plan } };
    }

    if (plan.unchanged) {
      return { type: 'stay' };
    }

    reason ||= plan.reason;

    slot =
      slot.type === 'beside'
        ? stacked(slot, r.scene, y)
        : outside(slot, r.scene, y);
  }

  return { type: 'refused', reason };
}

function stacked(
  slot: Slot & { type: 'beside' },
  scene: Scene,
  y: number,
): Slot | undefined {
  const box = findBox(scene, slot.page, slot.parent);

  if (!box || box.grid) {
    return box && outside(slot, scene, y);
  }

  return around(box, slot.id, y);
}

function outside(slot: Slot, scene: Scene, y: number): Slot | undefined {
  if (slot.parent === null) {
    return;
  }

  const page = findBox(scene, slot.page, null);
  const parent = page && parentOf(page, slot.parent);
  return parent && around(parent, slot.parent, y);
}

function around(box: Box, id: string, y: number): Slot {
  const index = box.children.findIndex((b) => b.id === id);
  const { rect } = box.children[index]!;
  const before = box.children[index + Number(y > (rect.top + rect.bottom) / 2)];

  return {
    type: 'between',
    page: box.page,
    parent: box.id,
    ...(before && { before: before.id! }),
  };
}

export function parentOf(box: Box, id: string): Box | undefined {
  for (const child of box.children) {
    if (child.id === id) {
      return box;
    }

    const deep = parentOf(child, id);

    if (deep) {
      return deep;
    }
  }

  return;
}

/** Every slot in reading order, for moving a block with the arrow keys. */
export function slots(scene: Scene, moving: Moving): Array<Slot> {
  const list: Array<Slot> = [];

  function visit(box: Box) {
    const own = moving.page === undefined || moving.page === box.page;
    const kids = box.children.filter((b) => !(own && moving.ids.has(b.id!)));

    const columns = box.grid && kids.length === box.children.length;

    for (const [i, kid] of kids.entries()) {
      if (!columns) {
        list.push({
          type: 'between',
          page: box.page,
          parent: box.id,
          before: kid.id!,
        });
      }

      if (kid.open) {
        visit(kid);
      }

      if (columns || i < kids.length - 1) {
        continue;
      }

      list.push({ type: 'between', page: box.page, parent: box.id });
    }

    if (!kids.length) {
      list.push({ type: 'between', page: box.page, parent: box.id });
    }
  }

  for (const page of scene.pages) {
    visit(page);
  }

  return list;
}

/** Where the block already is, as the slot list describes it. */
export function currentSlot(scene: Scene, moving: Moving): Slot | undefined {
  for (const page of scene.pages) {
    if (moving.page !== undefined && page.page !== moving.page) {
      continue;
    }

    for (const id of moving.ids) {
      const parent = parentOf(page, id);

      if (!parent) {
        continue;
      }

      const index = parent.children.findIndex((b) => b.id === id);

      const next = parent.children
        .slice(index + 1)
        .find((b) => !moving.ids.has(b.id!));

      return {
        type: 'between',
        page: page.page,
        parent: parent.id,
        ...(next && { before: next.id! }),
      };
    }
  }

  return;
}
