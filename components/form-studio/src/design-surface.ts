// How the Design canvas answers the pointer, the keyboard and the store.
import {
  useEffect,
  useLayoutEffect,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from 'react';

import { pick } from './block-actions';
import { blockKeys, walk } from './block-keys';
import {
  blocks,
  focusOf,
  type BlockRef,
  type DocumentSelection,
} from './contracts';
import { keepSelection, useCaretHandover } from './design-caret';
import { useDesign } from './design-context';
import { useDropSurface } from './drag-provider';
import { blockElement } from './geometry';
import type { Studio } from './model';
import { wantsCaret } from './plan';
import { documentPage } from './studio-document';
import { shownAt } from './writing-recall';

const typing = 'input,textarea,select,[contenteditable=true],[role=slider]';

/** Controls with text of their own to select. */
const writes =
  'textarea,[contenteditable=true],input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=button])';

export function refAt(target: EventTarget | null): BlockRef | undefined {
  const el = (target as HTMLElement | null)?.closest<HTMLElement>(
    '[data-block]',
  );

  const page = el?.closest<HTMLElement>('[data-page]')?.dataset.page;
  return el && page ? { page, id: el.dataset.block! } : undefined;
}

/** Typing continues where an edit put the caret. Returns a way to stop waiting,
 * because the editor of a new text can still be loading. */
function openText(
  surface: HTMLElement,
  { anchor, focus }: Extract<DocumentSelection, { type: 'text' }>,
) {
  const block = blockElement(surface, focus);

  if (!block || anchor.id !== focus.id || focus.field) {
    return;
  }

  const before = document.activeElement;
  let opened: HTMLElement | undefined;

  const take = (el: HTMLElement) => {
    const range = document.createRange();
    range.selectNodeContents(el);

    if (anchor.offset === focus.offset) {
      range.collapse(false);
    }

    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    keepSelection(el);
  };

  /** The same words are still selected, or the caret is still behind them. */
  const kept = (el: HTMLElement) => {
    const selection = window.getSelection();

    if (!selection?.rangeCount || !el.contains(selection.anchorNode)) {
      return false;
    }

    if (anchor.offset !== focus.offset) {
      return !selection.isCollapsed;
    }

    const after = document.createRange();
    after.selectNodeContents(el);
    after.setStart(selection.focusNode!, selection.focusOffset);
    return !after.toString();
  };

  const open = () => {
    if (focus.part === 'label') {
      const el = block.querySelector<HTMLTextAreaElement>(
        'textarea[data-question-label]',
      );

      if (!el) {
        return false;
      }

      el.focus({ preventScroll: true });

      // A name shown for an earlier answer is shorter or longer than its token.
      el.setSelectionRange(
        shownAt(el, anchor.offset),
        shownAt(el, focus.offset),
      );

      return true;
    }

    const el = block.querySelector<HTMLElement>('[contenteditable=true]');

    if (!el || el.closest('[aria-busy=true]')) {
      return false;
    }
    // Text that is being split or joined keeps the caret it already has.
    if (el === document.activeElement) {
      return true;
    }

    el.focus({ preventScroll: true });
    take(el);
    opened = el;
    return true;
  };

  if (open() && !opened) {
    return;
  }

  const observer = new MutationObserver(() => {
    // An editor that just loaded can draw its text again and lose the place.
    if (opened) {
      if (opened !== document.activeElement) {
        stop();
      } else if (!kept(opened)) {
        take(opened);
      }

      return;
    }

    // The author went on somewhere else in the meantime.
    const moved =
      document.activeElement !== before &&
      document.activeElement !== document.body;

    if (moved || (open() && !opened)) {
      stop();
    }
  });

  observer.observe(block, {
    attributes: true,
    childList: true,
    subtree: true,
  });

  // From the first key or click on, the caret is the author's.
  const events = ['keydown', 'beforeinput', 'pointerdown'];

  function stop() {
    observer.disconnect();

    for (const type of events) {
      document.removeEventListener(type, stop, true);
    }
  }

  for (const type of events) {
    document.addEventListener(type, stop, true);
  }

  return stop;
}

export function useDesignSurface(
  s: Studio,
  surface: RefObject<HTMLElement | null>,
  /** The page is drawn at its final zoom. */
  ready: boolean,
) {
  const design = useDesign();
  const { store } = s;
  const { focus, scroll } = store.get();
  useDropSurface(surface, { beside: true, size: design.size });
  useCaretHandover(s, surface);

  useEffect(
    () =>
      store.surface(() => {
        const el = surface.current;

        if (!el) {
          return;
        }

        const top = el.getBoundingClientRect().top;

        for (const block of el.querySelectorAll<HTMLElement>(
          '[data-page] [data-block]',
        )) {
          const r = block.getBoundingClientRect();

          if (r.bottom > top && !block.querySelector('[data-block]')) {
            return { ...refAt(block)!, offset: r.top - top };
          }
        }

        return;
      }),
    [store, surface],
  );

  // Code moved the selection, by undo, an insert or a menu: follow it.
  useLayoutEffect(() => {
    const el = surface.current;

    if (!focus || !el) {
      return;
    }

    const { selection } = store.get();

    if (scroll) {
      const block = blockElement(el, scroll);

      if (block) {
        const r = block.getBoundingClientRect();
        el.scrollTop += r.top - el.getBoundingClientRect().top - scroll.offset;
      }
    } else {
      const ref =
        focusOf(selection) ??
        (selection.type === 'blocks' ? selection.blocks[0] : undefined);

      if (ref) {
        blockElement(el, ref)?.scrollIntoView({ block: 'nearest' });
      }
    }

    if (!scroll && selection.type === 'text' && wantsCaret(selection)) {
      const stop = openText(el, selection);

      if (stop || el.contains(document.activeElement)) {
        return stop;
      }
    }

    // A menu, a drag or a deletion can leave focus nowhere. Shortcuts need it.
    if (document.activeElement === document.body) {
      el.focus({ preventScroll: true });
    }

    return;
    // Only a new number asks the surface to move.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  // Also from a panel, a slider or the header, where the browser would mark the
  // whole app as text.
  useEffect(() => {
    const all = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement;

      if (
        e.defaultPrevented ||
        !(e.metaKey || e.ctrlKey) ||
        e.altKey ||
        e.shiftKey ||
        e.key.toLowerCase() !== 'a' ||
        el.closest(writes + ',[role=dialog],[role=menu],[role=listbox]') ||
        (el !== document.body && !el.closest('[aria-label="Form Studio"]'))
      ) {
        return;
      }

      e.preventDefault();
      const { roots } = documentPage(s.step, s.presentation);

      store.select(
        blocks(
          s.step.id,
          roots.map((b) => b.id),
        ),
      );
    };

    window.addEventListener('keydown', all);
    return () => window.removeEventListener('keydown', all);
  }, [s.step, s.presentation, store]);

  // Coming from another mode or size, the selection can be far down the page.
  // It stays in view while the page finds its layout, until the author moves.
  useEffect(() => {
    const el = surface.current;
    const page = el?.querySelector('[data-stage]');

    if (!ready || !el || !page) {
      return;
    }

    const reveal = () => {
      const { selection } = store.get();

      const ref =
        focusOf(selection) ??
        (selection.type === 'blocks' ? selection.blocks[0] : undefined);

      const block = ref && blockElement(el, ref);

      if (!block) {
        return;
      }

      const view = el.getBoundingClientRect();
      const r = block.getBoundingClientRect();
      const tall = r.height > view.height;

      const seen = tall
        ? r.top < view.bottom - 80 && r.bottom > view.top + 80
        : r.top >= view.top && r.bottom <= view.bottom;

      if (!seen) {
        block.scrollIntoView({ block: tall ? 'start' : 'center' });
      }
    };

    const observer = new ResizeObserver(reveal);
    const moves = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;

    const stop = () => {
      observer.disconnect();

      for (const type of moves) {
        window.removeEventListener(type, stop, true);
      }
    };

    observer.observe(page);

    for (const type of moves) {
      window.addEventListener(type, stop, { capture: true, passive: true });
    }

    return stop;
  }, [store, surface, ready, design.size]);

  function selected() {
    const { selection } = store.get();
    return selection.type === 'blocks' ? selection.blocks : [];
  }

  function keys(e: KeyboardEvent<HTMLElement>) {
    if (e.defaultPrevented || e.nativeEvent.isComposing) {
      return;
    }

    const target = e.target as HTMLElement;
    const refs = selected();

    if (target.closest(typing)) {
      // From text to the block that holds it. A second Escape climbs further.
      const ref = refAt(target);

      if (e.key === 'Escape' && ref && !target.closest('[data-writer]')) {
        e.preventDefault();
        e.stopPropagation();
        surface.current?.focus({ preventScroll: true });
        store.select(blocks(ref.page, [ref.id]));
      }

      return;
    }

    if (target.closest('[data-chrome] button,[role=menu]') && e.key === ' ') {
      return;
    }

    const [first] = refs;

    if (!first) {
      return;
    }

    const at = () => blockElement(surface.current!, first);

    if (
      !blockKeys(s, design, { refs, e, element: at }) &&
      !target.closest('button')
    ) {
      walk(s, first, e);
    }
  }

  function contextMenu(e: MouseEvent<HTMLElement>) {
    const ref = refAt(e.target);
    // Selected text keeps the browser's own menu.
    if (!ref || !window.getSelection()?.isCollapsed) {
      return;
    }

    e.preventDefault();

    if (!selected().some((b) => b.id === ref.id && b.page === ref.page)) {
      store.select(blocks(ref.page, [ref.id]));
    }

    design.openMenu({ x: e.clientX, y: e.clientY, ref });
  }

  /** Focusing text selects its question, which the click would then undo. */
  function press(e: MouseEvent<HTMLElement>) {
    const target = e.target as HTMLElement;

    if (target.closest('[data-chrome]') || !refAt(target)) {
      return;
    }

    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      e.preventDefault();
    }
  }

  function click(e: MouseEvent<HTMLElement>) {
    const target = e.target as HTMLElement;

    if (target.closest('[data-chrome]')) {
      return;
    }

    const ref = refAt(target);

    if (ref && (e.shiftKey || e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      e.stopPropagation();
      surface.current?.focus({ preventScroll: true });
      pick(s, ref, e.shiftKey ? 'extend' : 'toggle');
    } else if (!ref && !target.closest('[data-action],[data-writer],button')) {
      const page = target.closest<HTMLElement>('[data-page]')?.dataset.page;
      store.select({ type: 'page', page: page ?? s.step.id });
    }
  }

  return {
    onKeyDown: keys,
    onContextMenu: contextMenu,
    onMouseDownCapture: press,
    onClickCapture: click,
  };
}
