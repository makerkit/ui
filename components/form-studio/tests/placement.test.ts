import { describe, expect, it } from 'vite-plus/test';

import {
  surveyExtensions,
  type FormLayoutBlock as Block,
  type FormSize,
} from '@kit/forms/model';

import type { Destination } from '../src/contracts';
import { measure } from '../src/geometry';
import { field, instantiate, type FlowDefinition } from '../src/model';
import {
  carried,
  detect,
  resolve,
  slots,
  type Candidate,
  type Moving,
} from '../src/placement';
import { createStructure } from '../src/structure';
import type { StudioDocument } from '../src/studio-document';
import { ORIGIN } from './harness';

const page = 'page';
// In the order the blocks use them, as every stored page is.
const names = ['a', 'b', 'c', 'd', 'e', 'f', 'solo', 'pair', 'g'];

const slot = (id: string): Block => ({ kind: 'slot', id, field: id });

const group = (
  id: string,
  children: Block[],
  rest?: Partial<Block>,
): Block => ({
  kind: 'group',
  id,
  children,
  ...rest,
});

const columns = (id: string, ...children: Block[]) =>
  group(id, children, { style: { columns: children.length } });

const definition: FlowDefinition = {
  formatVersion: 2,
  steps: [{ id: page, fields: names.map((id) => field(id, 'Question ' + id)) }],
};

const blocks = (locked: boolean): Block[] => [
  slot('a'),
  columns(
    'row',
    group('left', [slot('b'), slot('c')]),
    group('right', [
      columns('inner', group('one', [slot('d')]), group('two', [])),
    ]),
  ),
  group('box', [slot('e'), slot('f')], { ...(locked && { locked: true }) }),
  columns(
    'duo',
    group('lone', [slot('solo')]),
    group('mate', [slot('pair')], { mobile: { order: -1 } }),
  ),
  slot('g'),
];

function form(locked = false): StudioDocument {
  return {
    definition: instantiate(definition).definition,
    presentation: {
      theme: {},
      appearance: {},
      layouts: { [page]: blocks(locked) },
    },
  };
}

/** Left, top, width, height, listed in the order the page draws them. */
type Rects = Record<string, readonly [number, number, number, number]>;

const desktop: Rects = {
  a: [0, 0, 600, 60],
  row: [0, 80, 600, 200],
  left: [0, 80, 290, 200],
  b: [0, 80, 290, 60],
  c: [0, 152, 290, 60],
  right: [310, 80, 290, 200],
  inner: [310, 80, 290, 60],
  one: [310, 80, 140, 60],
  d: [310, 80, 140, 60],
  two: [460, 80, 140, 60],
  box: [0, 300, 600, 160],
  e: [20, 320, 560, 50],
  f: [20, 382, 560, 50],
  duo: [0, 480, 600, 60],
  lone: [0, 480, 290, 60],
  solo: [0, 480, 290, 60],
  mate: [310, 480, 290, 60],
  pair: [310, 480, 290, 60],
  g: [0, 560, 600, 60],
};

/** Stacked, with `mate` above `lone` by the order it has on phones. */
const phone: Rects = {
  a: [0, 0, 300, 60],
  duo: [0, 80, 300, 212],
  mate: [0, 80, 300, 100],
  pair: [0, 80, 300, 100],
  lone: [0, 192, 300, 100],
  solo: [0, 192, 300, 100],
  g: [0, 312, 300, 60],
};

/** Just enough of an element to be measured. */
function surface(rects: Rects) {
  const element = (
    [left, top, width, height]: Rects[string],
    dataset: Record<string, string>,
    inner: unknown[] = [],
  ) => ({
    dataset,
    scrollLeft: 0,
    scrollTop: 0,
    getBoundingClientRect: () => ({
      left,
      top,
      right: left + width,
      bottom: top + height,
    }),
    querySelector: () => null,
    querySelectorAll: () => inner,
  });

  const drawn = Object.entries(rects).map(([block, rect]) =>
    element(rect, { block }),
  );

  const wide = Math.max(...Object.values(rects).map(([l, , w]) => l + w));
  const tall = Math.max(...Object.values(rects).map(([, t, , h]) => t + h));
  const root = element([0, 0, wide, tall], { page }, drawn);
  return element([0, 0, wide, tall], {}, [root]) as unknown as HTMLElement;
}

function board({
  rects = desktop,
  size = 'desktop' as FormSize,
  locked = false,
} = {}) {
  const doc = form(locked);
  const scene = measure(surface(rects), doc, size !== 'mobile');
  const structure = createStructure(doc, surveyExtensions, ORIGIN);

  const moving = (id: string): Moving => ({ page, ids: new Set([id]) });

  /** Where releasing `id` at a point puts it. */
  function aim(id: string, x: number, y: number) {
    const result = resolve(
      detect(scene, { x, y }, { moving: moving(id) }),
      {
        scene,
        moving: moving(id),
        size,
        ordered: () => false,
        check: (to: Destination) => structure.canPlace([{ page, id }], to),
      },
      y,
    );

    if (result.type === 'refused') return { refused: result.reason };
    return result.type === 'place' ? result.target.destination : result.type;
  }

  return { scene, aim, moving };
}

const root = { page, parent: null };

describe('placement', () => {
  it('splits a block at its middle into before and after', () => {
    const { aim } = board();
    expect(aim('g', 300, 29)).toEqual({ ...root, before: 'a' });
    expect(aim('g', 300, 31)).toEqual({ ...root, before: 'row' });
    // The space between two blocks is the same place.
    expect(aim('g', 300, 70)).toEqual({ ...root, before: 'row' });
    expect(aim('a', 300, 615)).toEqual(root);
  });

  it('offers new columns only at the sides of a block', () => {
    const { aim } = board();
    const beside = (side: string) => ({ ...root, beside: { id: 'a', side } });
    expect(aim('g', 10, 30)).toEqual(beside('left'));
    expect(aim('g', 590, 30)).toEqual(beside('right'));
    expect(aim('g', 70, 29)).toEqual({ ...root, before: 'a' });
    expect(aim('g', 530, 29)).toEqual({ ...root, before: 'a' });
  });

  it('enters a section, and leaves it at its outer edge', () => {
    const { aim } = board();
    expect(aim('g', 300, 330)).toEqual({ page, parent: 'box', before: 'e' });
    expect(aim('g', 300, 376)).toEqual({ page, parent: 'box', before: 'f' });
    expect(aim('g', 300, 450)).toEqual({ page, parent: 'box' });
    expect(aim('g', 300, 301)).toEqual({ ...root, before: 'box' });
    expect(aim('g', 300, 459)).toEqual({ ...root, before: 'duo' });
  });

  it('writes into a column, or opens one in the gutter', () => {
    const { aim } = board();
    expect(aim('g', 150, 90)).toEqual({ page, parent: 'left', before: 'b' });
    expect(aim('g', 150, 260)).toEqual({ page, parent: 'left' });

    expect(aim('g', 300, 240)).toEqual({
      page,
      parent: 'row',
      beside: { id: 'left', side: 'right' },
    });
  });

  it('reaches columns inside columns, empty ones too', () => {
    const { aim } = board();
    expect(aim('g', 380, 90)).toEqual({ page, parent: 'one', before: 'd' });
    expect(aim('g', 530, 110)).toEqual({ page, parent: 'two' });
    expect(aim('g', 450, 240)).toEqual({ page, parent: 'right' });
  });

  it('keeps a block in its own place without a change', () => {
    const { aim } = board();
    expect(aim('a', 300, 30)).toBe('stay');
    expect(aim('e', 300, 345)).toBe('stay');
    // The line right above the next block is still where it already is.
    expect(aim('a', 300, 75)).toBe('stay');
    // So is every point inside a dragged section.
    expect(aim('box', 300, 400)).toBe('stay');
    expect(aim('g', 300, 2000)).toBe('none');
  });

  it('ignores blocks that are not drawn', () => {
    const { f: _f, ...rest } = desktop;
    const absent = board({ rects: rest });
    const flat = board({ rects: { ...desktop, f: [0, 0, 0, 0] } });

    for (const { aim, scene } of [absent, flat]) {
      expect(JSON.stringify(scene)).not.toContain('"id":"f"');
      expect(aim('g', 300, 400)).toEqual({ page, parent: 'box' });
    }
  });

  it('follows the order a phone shows, for that size only', () => {
    const { aim, scene } = board({ rects: phone, size: 'mobile' });

    expect(
      scene.pages[0]!.children.find((b) => b.id === 'duo')!.children.map(
        (b) => b.id,
      ),
    ).toEqual(['mate', 'lone']);

    const mobile = { page, parent: 'duo' };

    // A column takes its neighbour's place, seen from top to bottom.
    expect(aim('lone', 150, 100)).toEqual({
      ...mobile,
      before: 'mate',
      visual: { size: 'mobile' },
    });

    // So does a block alone in its column, near the neighbour's far edge.
    expect(aim('solo', 150, 85)).toEqual({
      ...mobile,
      before: 'mate',
      visual: { size: 'mobile' },
    });

    expect(aim('pair', 150, 290)).toEqual({
      ...mobile,
      visual: { size: 'mobile', after: 'lone' },
    });

    // Further in, it joins the neighbour. Phones offer no new columns.
    expect(aim('solo', 150, 125)).toEqual({
      page,
      parent: 'mate',
      before: 'pair',
    });

    expect(aim('g', 2, 20)).toEqual({
      ...root,
      before: 'a',
      visual: { size: 'mobile' },
    });
  });

  it('carries a column only for the single block inside it', () => {
    const { scene } = board();
    const [, row, , duo] = scene.pages[0]!.children;
    expect([...carried(duo, new Set(['solo']))]).toEqual(['lone']);
    expect([...carried(row, new Set(['b']))]).toEqual(['b']);
    expect([...carried(duo, new Set(['a']))]).toEqual(['a']);
  });

  it('holds a target for three pixels past its boundary', () => {
    const { scene, moving } = board();

    const at = (y: number, current: Candidate) =>
      detect(scene, { x: 300, y }, { moving: moving('g'), current });

    const above = at(20, null);
    const below = at(40, null);
    expect(above).not.toEqual(below);
    expect(at(32, above)).toEqual(above);
    expect(at(34, above)).toEqual(below);
    expect(at(28, below)).toEqual(below);
    expect(at(26, below)).toEqual(above);

    // A slow walk across the edge changes the target once.
    let current: Candidate = null;
    const seen = new Set<string>();
    let changes = 0;

    for (let y = 20; y <= 40; y += 0.5) {
      const next = at(y, current);
      if (JSON.stringify(next) !== JSON.stringify(current)) changes += 1;
      seen.add(JSON.stringify(next));
      current = next;
    }

    expect(seen.size).toBe(2);
    expect(changes).toBe(2);
  });

  it('places around a locked section instead of inside it', () => {
    const { aim } = board({ locked: true });
    expect(aim('g', 300, 330)).toEqual({ ...root, before: 'box' });
    expect(aim('g', 300, 440)).toEqual({ ...root, before: 'duo' });
  });

  it('climbs out of a refused parent, and gives the reason at the top', () => {
    const { scene, moving } = board();
    const asked: (string | null)[] = [];

    const settle = (allowed: (to: Destination) => boolean) =>
      resolve(
        detect(scene, { x: 380, y: 90 }, { moving: moving('g') }),
        {
          scene,
          moving: moving('g'),
          size: 'desktop',
          ordered: () => false,
          check(to) {
            asked.push(to.parent);

            return allowed(to)
              ? { ok: true, edit: { commands: [] } }
              : { ok: false, reason: 'No room in ' + (to.parent ?? 'page') };
          },
        },
        90,
      );

    expect(settle((to) => to.parent === 'right')).toMatchObject({
      type: 'place',
      target: { destination: { page, parent: 'right', before: 'inner' } },
    });

    expect(asked).toEqual(['one', 'inner', 'right']);

    expect(settle(() => false)).toEqual({
      type: 'refused',
      reason: 'No room in one',
    });

    // The real document refuses to move a locked section, wherever it lands.
    const { aim } = board({ locked: true });
    expect(aim('box', 300, 20)).toEqual({ refused: expect.any(String) });
  });

  it('lists every place in reading order for the arrow keys', () => {
    const { scene, moving } = board();

    const list = slots(scene, moving('g')).map((s) =>
      s.type === 'between' ? (s.parent ?? '') + '>' + (s.before ?? '') : s.id,
    );

    expect(list).toEqual([
      '>a',
      '>row',
      'left>b',
      'left>c',
      'left>',
      'right>inner',
      'one>d',
      'one>',
      'two>',
      'right>',
      '>box',
      'box>e',
      'box>f',
      'box>',
      '>duo',
      'lone>solo',
      'lone>',
      'mate>pair',
      'mate>',
      '>',
    ]);
  });
});
