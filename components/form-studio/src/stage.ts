// What a drag shows. The real surface is hidden and stays untouched; a copy of
// its DOM is rearranged into the planned document. Hit testing keeps using the
// real one, so the preview can reflow freely without moving its own targets.
import { blockBox } from '@kit/forms';
import {
  blockStyle,
  flattenBlocks,
  type FormBlockStyle,
  type FormLayoutBlock as Block,
  type FormSize,
  type FormStyles,
} from '@kit/forms/model';

import type { BlockRef } from './contracts';

export const refKey = (page: string, id: string) => page + '\n' + id;

const ACCENT = '#6366f1';

const unitless = new Set([
  'flexGrow',
  'fontWeight',
  'lineHeight',
  'zIndex',
  'opacity',
]);

/** The style an empty container has while something can be dropped in it. */
export const EMPTY =
  'flex min-h-16 min-w-0 items-center justify-center rounded-md border border-dashed border-indigo-400/60';

function paint(el: HTMLElement, style: object) {
  for (const [key, value] of Object.entries(style)) {
    Reflect.set(
      el.style,
      key,
      typeof value === 'number' && value && !unitless.has(key)
        ? value + 'px'
        : String(value ?? ''),
    );
  }
}

/** A lookalike without identity: no IDs, radio names, focus or handles. */
export function lookalike(el: HTMLElement) {
  const copy = el.cloneNode(true) as HTMLElement;
  const typed = 'textarea,input,select';
  const from = el.querySelectorAll<HTMLInputElement>(typed);

  copy.querySelectorAll<HTMLInputElement>(typed).forEach((field, i) => {
    const source = from[i]!;
    field.removeAttribute('name');
    field.value = source.value;

    if (source.checked) {
      field.checked = true;
    }
  });

  for (const node of [copy, ...copy.querySelectorAll<HTMLElement>('[id]')]) {
    node.removeAttribute('id');
  }

  copy.querySelectorAll('[data-chrome]').forEach((node) => node.remove());
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  return copy;
}

function scrollerOf(el: HTMLElement) {
  for (let up = el.parentElement; up; up = up.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(up).overflowY)) {
      return up;
    }
  }

  return;
}

export type Preview = {
  /** Planned blocks for the pages that changed. */
  layouts: Record<string, Array<Block>>;
  /** Blocks being placed, where the plan puts them. */
  placed: ReadonlyArray<BlockRef>;
  /** Planned blocks that came from elsewhere, by `refKey`. */
  origins: ReadonlyMap<string, string>;
  /** The container that receives them. */
  parent: { page: string; id: string | null } | undefined;
  /** Draw the marker beside instead of above. */
  column: boolean;
};

type Page = { host: HTMLElement; anchor: Comment };

export type Stage = ReturnType<typeof createStage>;

export function createStage(options: {
  /** The real pages, all inside one common container. */
  pages: ReadonlyArray<HTMLElement>;
  /** The document on screen, by page. */
  layouts: Record<string, Array<Block>>;
  size: FormSize;
  styles: FormStyles | undefined;
  /** Rendered content that does not exist in the document yet. */
  stamps: ReadonlyMap<string, HTMLElement>;
}) {
  const { size, styles, stamps } = options;
  const first = options.pages[0]!;

  const source =
    first.closest<HTMLElement>('[data-stage]') ??
    (options.pages.length > 1 ? first.parentElement! : first);

  const scale =
    source.getBoundingClientRect().width / (source.offsetWidth || 1) || 1;

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wrapper = document.createElement('div');

  Object.assign(wrapper.style, {
    position: 'absolute',
    left: source.offsetLeft + 'px',
    top: source.offsetTop + 'px',
    width: source.offsetWidth + 'px',
    pointerEvents: 'none',
    zIndex: '10',
  });

  wrapper.dataset.dragPreview = '';
  const copy = lookalike(source);
  copy.style.margin = '0';
  wrapper.append(copy);

  const parent = mark('parent');
  const line = mark('line');
  parent.style.borderRadius = '10px';
  parent.style.boxShadow = `0 0 0 ${1.5 / scale}px ${ACCENT}99`;
  parent.style.background = ACCENT + '0a';
  line.style.background = ACCENT;
  line.style.borderRadius = '9px';

  function mark(name: string) {
    const el = document.createElement('div');
    el.dataset.dragMark = name;
    el.style.position = 'absolute';
    el.hidden = true;
    wrapper.append(el);
    return el;
  }

  const els = new Map<string, HTMLElement>();
  const pages = new Map<string, Page>();
  /** The style each block has on screen, to repaint only what a plan changes. */
  const known = new Map<string, string>();
  const css = new Map<HTMLElement, string>();
  let origins: Preview['origins'] = new Map();

  const pageEls = copy.matches('[data-page]')
    ? [copy]
    : [...copy.querySelectorAll<HTMLElement>('[data-page]')];

  for (const page of pageEls) {
    const id = page.dataset.page!;

    page.querySelectorAll<HTMLElement>('[data-block]').forEach((el) => {
      const name = refKey(id, el.dataset.block!);

      if (!els.has(name)) {
        els.set(name, el);
      }

      el.removeAttribute('data-block');
    });

    page.removeAttribute('data-page');

    remember(id, options.layouts[id] ?? [], 1);
    const root = options.layouts[id]?.map((b) => els.get(refKey(id, b.id)));
    const host = page.querySelector<HTMLElement>('[data-page-host]');

    const top =
      host?.parentElement ?? root?.find((el) => el)?.parentElement ?? page;

    const anchor = document.createComment('');
    const start = root?.find((el) => el?.parentElement === top);
    top.insertBefore(anchor, host?.nextSibling ?? start ?? top.lastChild);
    pages.set(id, { host: top, anchor });
  }

  for (const el of els.values()) {
    el.dataset.previewed = '';
  }
  // A scroller that is not positioned would neither clip nor carry the copy.
  const view = scrollerOf(source);
  const holder = document.createElement('div');
  holder.style.position = 'relative';
  const loose = view && !view.contains(source.offsetParent);

  if (loose) {
    holder.append(wrapper);
  }

  source.parentElement!.append(loose ? holder : wrapper);
  align();
  // Transparent, not hidden: hiding would drop the author's caret.
  source.style.opacity = '0';

  /** Offsets are whole pixels and ignore borders around the containing block. */
  function align() {
    const a = source.getBoundingClientRect();
    const b = wrapper.getBoundingClientRect();
    wrapper.style.left = source.offsetLeft + (a.left - b.left) / scale + 'px';
    wrapper.style.top = source.offsetTop + (a.top - b.top) / scale + 'px';
  }

  function look(block: Block, columns: number) {
    return JSON.stringify([blockStyle(block, size, styles), columns]);
  }

  function remember(
    page: string,
    blocks: ReadonlyArray<Block>,
    columns: number,
  ) {
    for (const block of blocks) {
      known.set(refKey(page, block.id), look(block, columns));

      if (block.children) {
        remember(
          page,
          block.children,
          columnsOf(blockStyle(block, size, styles)),
        );
      }
    }
  }

  const shown = (block: Block) =>
    !blockStyle(block, size, styles).hidden ||
    flattenBlocks([block]).some((b) => b.field);

  function visible(blocks: ReadonlyArray<Block>) {
    const order = (b: Block) => blockStyle(b, size, styles).order ?? 0;
    return blocks.filter(shown).sort((a, b) => order(a) - order(b));
  }

  function columnsOf(style: FormBlockStyle) {
    return !style.flow || style.flow === 'grid' ? (style.columns ?? 1) : 1;
  }

  function elementOf(page: string, block: Block) {
    const own = refKey(page, block.id);
    const name = origins.get(own) ?? own;
    let el = els.get(name);

    if (!el) {
      const stamp = stamps.get(name.slice(name.indexOf('\n') + 1));
      el = stamp ? lookalike(stamp) : document.createElement('div');
      el.dataset.previewed = '';
      el.style.position = 'relative';
      els.set(name, el);
    }

    return { el, before: known.get(name) };
  }

  function arrange({
    page,
    host,
    anchor,
    blocks,
    columns,
  }: {
    page: string;
    host: HTMLElement;
    anchor: Node | null;
    blocks: ReadonlyArray<Block>;
    columns: number;
  }) {
    let cursor = anchor ? anchor.nextSibling : host.firstChild;
    const wanted = new Set<Node>();

    const vacant =
      anchor &&
      host.querySelector<HTMLElement>(':scope > [data-preview-empty]');

    if (vacant) {
      vacant.style.display = visible(blocks).length ? 'none' : '';
    }

    for (const block of visible(blocks)) {
      const { el, before } = elementOf(page, block);
      const group = block.kind === 'group';
      const style = blockStyle(block, size, styles);
      wanted.add(el);

      if (el !== cursor) {
        host.insertBefore(el, cursor);
      }

      if (before === look(block, columns)) {
        if (css.has(el)) {
          el.style.cssText = css.get(el)!;
        }

        css.delete(el);
      } else {
        if (before && !css.has(el)) {
          css.set(el, el.style.cssText);
        }

        paint(el, blockBox(style, group, columns));
      }

      if (!group) {
        cursor = el.nextSibling;
        continue;
      }

      const children = block.children ?? [];
      const empty = el.querySelector(':scope > [data-preview-empty]');

      if (visible(children).length) {
        empty?.remove();
      } else if (!empty) {
        const space = document.createElement('div');
        space.className = EMPTY;
        space.dataset.previewEmpty = '';
        el.append(space);
      }

      if (style.flow === 'row') {
        el.dataset.flow = 'row';
      }

      arrange({
        page,
        host: el,
        anchor: null,
        blocks: children,
        columns: columnsOf(style),
      });
      // Read afterwards: filling this group may have taken the next sibling.
      cursor = el.nextSibling;
    }

    for (const el of Array.from(host.children)) {
      if (
        el instanceof HTMLElement &&
        el.dataset.previewed !== undefined &&
        !wanted.has(el)
      ) {
        el.remove();
      }
    }
  }

  function rects() {
    const list = new Map<HTMLElement, DOMRect>();

    for (const el of els.values()) {
      if (el.isConnected) {
        list.set(el, el.getBoundingClientRect());
      }
    }

    return list;
  }

  function glide(before: Map<HTMLElement, DOMRect>) {
    const after = rects();

    const offset = (el: HTMLElement) => {
      const a = before.get(el);
      const b = after.get(el);
      return a && b ? { x: a.left - b.left, y: a.top - b.top } : undefined;
    };

    for (const [el, rect] of after) {
      if (rect.bottom < 0 || rect.top > innerHeight) {
        continue;
      }

      const own = offset(el);

      if (!own) {
        continue;
      }

      const outer = el.parentElement?.closest<HTMLElement>('[data-previewed]');
      const carried = (outer && offset(outer)) || { x: 0, y: 0 };
      const x = (own.x - carried.x) / scale;
      const y = (own.y - carried.y) / scale;

      if (Math.abs(x) < 1 && Math.abs(y) < 1) {
        continue;
      }

      el.animate(
        [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }],
        { duration: 160, easing: 'cubic-bezier(.2,.8,.2,1)' },
      );
    }
  }

  function put(
    el: HTMLElement,
    r: { x: number; y: number; w: number; h: number },
  ) {
    const base = wrapper.getBoundingClientRect();

    Object.assign(el.style, {
      left: (r.x - base.left) / scale + 'px',
      top: (r.y - base.top) / scale + 'px',
      width: r.w / scale + 'px',
      height: r.h / scale + 'px',
    });

    el.hidden = false;
  }

  let changed = new Set<string>();
  let faded: Array<HTMLElement> = [];

  return {
    scale,
    element: wrapper,
    show(preview: Preview | undefined) {
      const before = calm ? undefined : rects();

      if (before) {
        for (const el of els.values()) {
          for (const a of el.getAnimations()) {
            a.cancel();
          }
        }
      }

      const next = preview?.layouts ?? {};
      origins = preview?.origins ?? new Map();

      for (const page of new Set([...changed, ...Object.keys(next)])) {
        const target = pages.get(page);

        if (!target) {
          continue;
        }

        arrange({
          page,
          host: target.host,
          anchor: target.anchor,
          blocks: next[page] ?? options.layouts[page] ?? [],
          columns: 1,
        });
      }

      changed = new Set(Object.keys(next));

      for (const el of faded) {
        el.style.opacity = '';
      }

      faded = (preview?.placed ?? []).flatMap(({ page, id }) => {
        const name = refKey(page, id);
        const el = els.get(origins.get(name) ?? name);
        return el?.isConnected ? [el] : [];
      });

      for (const el of faded) {
        el.style.opacity = '0.4';
      }

      parent.hidden = true;
      line.hidden = true;

      const box = faded[0]?.getBoundingClientRect();

      if (preview?.parent && box) {
        const thin = 3;

        put(
          line,
          preview.column
            ? { x: box.left - 6, y: box.top, w: thin, h: box.height }
            : { x: box.left, y: box.top - 6, w: box.width, h: thin },
        );

        const into =
          preview.parent.id &&
          els.get(refKey(preview.parent.page, preview.parent.id));

        if (into && into.isConnected) {
          const r = into.getBoundingClientRect();
          put(parent, { x: r.left, y: r.top, w: r.width, h: r.height });
        }
      }

      if (before) {
        glide(before);
      }
    },
    destroy() {
      source.style.opacity = '';
      wrapper.remove();
      holder.remove();
    },
  };
}
