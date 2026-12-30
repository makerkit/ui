// What a press selects: text by default, whole blocks with a modifier, from an
// object, or when a drag leaves the question it started in.
import type { BlockRef } from './contracts';
import { leave } from './writing-keys';
import type { WritingSession } from './writing-session';

const refAt = (target: EventTarget | null): BlockRef | undefined => {
  const el = (target as Element | null)?.closest<HTMLElement>('[data-block]');
  const page = el?.closest<HTMLElement>('[data-page]')?.dataset.page;
  return el && page ? { page, id: el.dataset.block! } : undefined;
};

const same = (a: BlockRef, b: BlockRef) => a.page === b.page && a.id === b.id;

export function bindPointer(
  session: WritingSession,
  host: HTMLElement,
  scroller: HTMLElement,
) {
  let stop = () => {};

  /** Shift-click and drags reach from the first block to this one. */
  function extend(to: BlockRef, from?: BlockRef) {
    const { selection } = session.store.get();
    let anchor = from ?? to;

    if (!from && selection.type === 'blocks') {
      anchor = selection.anchor ?? selection.blocks[0];
    }

    if (!from && selection.type === 'text') {
      anchor = { page: selection.anchor.page, id: selection.anchor.id };
    }

    session.selectRefs(session.between(anchor, to), anchor);
  }

  function toggle(ref: BlockRef) {
    const refs = session.currentRefs();
    const kept = refs.filter((r) => !same(r, ref));

    if (kept.length === refs.length) {
      session.selectRefs([...refs, ref], ref);
    } else if (kept.length) {
      session.selectRefs(kept);
    } else {
      leave(session, ref.page);
    }
  }

  function press(e: MouseEvent) {
    const target = e.target as Element;

    if (e.button) {
      return;
    }

    if (target.closest('[data-chrome=action]') && !target.closest('textarea')) {
      const page = target.closest<HTMLElement>('[data-page]');

      if (page) {
        goOn(e, page);
      }

      return;
    }

    if (target.closest('[data-chrome]')) {
      return;
    }

    if (target.matches('[data-page]')) {
      const end = target.querySelector(':scope > [data-chrome=action]');

      if (end && e.clientY > end.getBoundingClientRect().top) {
        goOn(e, target as HTMLElement);
      }

      return;
    }

    const ref = refAt(target);

    if (!ref) {
      return;
    }

    const leaf = target.closest<HTMLElement>('[data-leaf]');
    const control = target.closest('textarea');

    const claim = () => {
      e.preventDefault();
      e.stopPropagation();
    };

    if (e.metaKey || e.ctrlKey) {
      claim();
      session.track();
      toggle(ref);
      return;
    }

    if (e.shiftKey) {
      const { selection } = session.store.get();
      const active = document.activeElement;
      const prose = active === session.editor().getRootElement();
      // The browser extends a range inside one control or inside prose.
      if (control ? active === control : prose && !leaf) {
        return;
      }

      if (selection.type !== 'text' && selection.type !== 'blocks') {
        return;
      }

      claim();
      session.track();
      extend(ref);
      return;
    }

    if (leaf && leaf.dataset.leaf !== 'question') {
      claim();
      session.selectBlocks(ref.page, [ref.id]);
      return;
    }

    if (control) {
      follow(ref);
    }
  }

  /** A native control keeps its selection to itself, so a drag that leaves the
   * question goes on by whole blocks. */
  function follow(from: BlockRef) {
    stop();
    let last: BlockRef | undefined;

    function move(e: PointerEvent) {
      if (!e.buttons) {
        return stop();
      }

      const box = session.elementOf(from)?.getBoundingClientRect();

      if (!box) {
        return;
      }

      const inside = e.clientY > box.top - 6 && e.clientY < box.bottom + 6;

      if (inside && !last) {
        return;
      }

      const view = scroller.getBoundingClientRect();

      if (e.clientY > view.bottom - 32) {
        scroller.scrollTop += 14;
      }

      if (e.clientY < view.top + 32) {
        scroller.scrollTop -= 14;
      }

      const to = inside
        ? from
        : refAt(document.elementFromPoint(e.clientX, e.clientY));

      if (!to || (last && same(last, to))) {
        return;
      }

      last = to;
      extend(to, from);
    }

    stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  }

  /** A press in the empty space after a page writes on at its end. */
  function goOn(e: MouseEvent, page: HTMLElement) {
    e.preventDefault();
    e.stopPropagation();
    session.track();
    session.placeAtEnd(page.dataset.page!);
  }

  /** Beside the page there is nothing to select. */
  function outside(e: MouseEvent) {
    const target = e.target as Element;

    if (e.button || host.contains(target)) {
      return;
    }

    if (target.closest('button,input,[role=menu]')) {
      return;
    }
    // A press on the scrollbar is not a press on the page.
    if (target === scroller && e.offsetX > scroller.clientWidth) {
      return;
    }

    const last = [...host.querySelectorAll<HTMLElement>('[data-page]')].at(-1);

    if (last && e.clientY > last.getBoundingClientRect().bottom) {
      goOn(e, last);
    } else {
      leave(session, session.studio().step.id);
    }
  }

  // Dragging selected text would move it without a plan or an undo step.
  const drag = (e: DragEvent) => e.preventDefault();

  host.addEventListener('mousedown', press, true);
  host.addEventListener('dragstart', drag, true);
  scroller.addEventListener('mousedown', outside);

  return () => {
    stop();
    host.removeEventListener('mousedown', press, true);
    host.removeEventListener('dragstart', drag, true);
    scroller.removeEventListener('mousedown', outside);
  };
}
