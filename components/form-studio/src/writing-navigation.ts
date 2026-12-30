// Moving the caret by what is on screen. Prose lives in one editor and question
// parts are native controls, so arrows, Tab and merges all go through here.
import {
  $addUpdateTag,
  $createRangeSelectionFromDom,
  $setSelection,
  SKIP_SCROLL_INTO_VIEW_TAG,
  type LexicalEditor,
} from '@kit/editor/extensions';

type Caret = { left: number; top: number; bottom: number };

const LINES = 'p,h1,h2,h3,h4,h5,h6,li,pre,textarea[data-part]';

const isControl = (el: Element): el is HTMLTextAreaElement =>
  el instanceof HTMLTextAreaElement;

/** Everything a caret can rest in, in reading order. */
export function stopsIn(root: ParentNode): Array<HTMLElement> {
  return [...root.querySelectorAll<HTMLElement>(LINES)].filter((el) => {
    if (!isControl(el) && el.closest('[data-leaf],[data-chrome]')) {
      return false;
    }

    if (el.tagName === 'LI' && el.querySelector('li')) {
      return false;
    }

    return el.getClientRects().length > 0;
  });
}

export function currentStop(host: HTMLElement): HTMLElement | undefined {
  const active = document.activeElement;

  if (!active || !host.contains(active)) {
    return;
  }

  if (isControl(active) && active.dataset.part) {
    return active;
  }

  const node = window.getSelection()?.focusNode;
  const el = node instanceof Element ? node : node?.parentElement;
  const line = el?.closest<HTMLElement>(LINES);
  return line && host.contains(line) ? line : undefined;
}

/** Lay the control's text out again where a range can measure it. */
function measure<T>(control: HTMLTextAreaElement, read: (text: Text) => T): T {
  const style = getComputedStyle(control);
  const rect = control.getBoundingClientRect();
  const copy = document.createElement('div');

  for (const key of [
    'fontFamily',
    'fontFeatureSettings',
    'fontKerning',
    'fontSize',
    'fontStretch',
    'fontStyle',
    'fontVariationSettings',
    'fontWeight',
    'letterSpacing',
    'wordSpacing',
    'lineHeight',
    'textAlign',
    'textTransform',
    'direction',
    'overflowWrap',
  ] as const) {
    copy.style[key] = style[key];
  }

  Object.assign(copy.style, {
    position: 'fixed',
    left: rect.left + 'px',
    top: rect.top + 'px',
    // A pixel to spare, or rounding wraps the last word.
    width: rect.width + 1 + 'px',
    whiteSpace: 'pre-wrap',
    visibility: 'hidden',
    pointerEvents: 'none',
  });

  // A trailing character gives an empty last line a box of its own.
  const text = document.createTextNode(control.value + '\u200b');
  copy.append(text);
  document.body.append(copy);

  try {
    return read(text);
  } finally {
    copy.remove();
  }
}

function boxAt(text: Text, offset: number): Caret {
  const range = document.createRange();
  range.setStart(text, offset);
  range.setEnd(text, Math.min(offset + 1, text.length));
  const rect = range.getClientRects()[0] ?? range.getBoundingClientRect();
  return { left: rect.left, top: rect.top, bottom: rect.bottom };
}

function caretBox(stop: HTMLElement): Caret {
  if (isControl(stop)) {
    return measure(stop, (text) =>
      boxAt(
        text,
        stop.selectionDirection === 'backward'
          ? stop.selectionStart
          : stop.selectionEnd,
      ),
    );
  }

  const selection = window.getSelection();

  if (selection?.focusNode && stop.contains(selection.focusNode)) {
    const range = document.createRange();
    range.setStart(selection.focusNode, selection.focusOffset);
    range.collapse(true);
    const rects = range.getClientRects();
    const rect = rects[rects.length - 1];

    if (rect?.height) {
      return { left: rect.left, top: rect.top, bottom: rect.bottom };
    }
  }

  const rect = stop.getBoundingClientRect();
  return { left: rect.left, top: rect.top, bottom: rect.bottom };
}

function textBox(stop: HTMLElement) {
  if (isControl(stop)) {
    return stop.getBoundingClientRect();
  }

  const range = document.createRange();
  range.selectNodeContents(stop);
  const rect = range.getBoundingClientRect();
  return rect.height ? rect : stop.getBoundingClientRect();
}

function onEdgeLine(stop: HTMLElement, down: boolean) {
  const caret = caretBox(stop);
  const box = textBox(stop);
  const half = Math.max(6, (caret.bottom - caret.top) / 2);
  return down ? box.bottom - caret.bottom < half : caret.top - box.top < half;
}

export function atEdge(stop: HTMLElement, end: boolean): boolean {
  if (isControl(stop)) {
    return (
      stop.selectionStart === stop.selectionEnd &&
      stop.selectionEnd === (end ? stop.value.length : 0)
    );
  }

  const selection = window.getSelection();

  if (!selection?.isCollapsed || !selection.focusNode) {
    return false;
  }

  const range = document.createRange();
  range.selectNodeContents(stop);

  if (end) {
    range.setStart(selection.focusNode, selection.focusOffset);
  } else {
    range.setEnd(selection.focusNode, selection.focusOffset);
  }
  // A soft break has no text but is still something to move over.
  return !range.toString() && !range.cloneContents().querySelector('br + br');
}

/** Set the DOM caret and tell the editor in the same task. */
export function collapse(editor: LexicalEditor, node: Node, offset: number) {
  editor.getRootElement()?.focus({ preventScroll: true });
  window.getSelection()?.collapse(node, offset);

  editor.update(
    () => {
      $addUpdateTag(SKIP_SCROLL_INTO_VIEW_TAG);
      const range = $createRangeSelectionFromDom(window.getSelection(), editor);

      if (range) {
        $setSelection(range);
      }
    },
    { discrete: true },
  );
}

type Entry = { edge: 'start' | 'end' } | { x: number; from: 'top' | 'bottom' };

export function enter(editor: LexicalEditor, stop: HTMLElement, at: Entry) {
  stop.scrollIntoView({ block: 'nearest' });

  if (isControl(stop)) {
    stop.focus({ preventScroll: true });
    // An example is there to be replaced.
    if ('sample' in stop.dataset) {
      return stop.select();
    }

    let offset = 'edge' in at && at.edge === 'start' ? 0 : stop.value.length;

    if ('x' in at) {
      offset = measure(stop, (text) => {
        const boxes = Array.from({ length: text.length }, (_, i) =>
          boxAt(text, i),
        );

        const line = (at.from === 'top' ? boxes[0] : boxes.at(-1))!;
        let best = at.from === 'top' ? 0 : boxes.length - 1;

        for (const [i, box] of boxes.entries()) {
          if (
            Math.abs(box.top - line.top) < 4 &&
            (Math.abs(boxes[best]!.top - line.top) >= 4 ||
              Math.abs(box.left - at.x) < Math.abs(boxes[best]!.left - at.x))
          ) {
            best = i;
          }
        }

        return best;
      });
    }

    stop.setSelectionRange(offset, offset);
    return;
  }

  if ('x' in at) {
    const box = textBox(stop);
    const lines = getComputedStyle(stop);
    const half = Math.min(box.height, parseFloat(lines.lineHeight) || 24) / 2;
    const y = at.from === 'top' ? box.top + half : box.bottom - half;
    const x = Math.max(box.left + 1, Math.min(at.x, box.right - 1));
    const point = document.caretPositionFromPoint?.(x, y);

    if (point && stop.contains(point.offsetNode)) {
      return collapse(editor, point.offsetNode, point.offset);
    }

    const range = document.caretRangeFromPoint?.(x, y);

    if (range && stop.contains(range.startContainer)) {
      return collapse(editor, range.startContainer, range.startOffset);
    }
  }

  const first = 'edge' in at ? at.edge === 'start' : at.from === 'top';
  const range = document.createRange();
  range.selectNodeContents(stop);
  range.collapse(first);
  collapse(editor, range.startContainer, range.startOffset);
}

const blockOf = (el: Element) =>
  el.closest<HTMLElement>('[data-block]') ?? (el as HTMLElement);

export function createNavigator(editor: LexicalEditor, host: HTMLElement) {
  let column: number | undefined;

  function vertical(down: boolean) {
    const stop = currentStop(host);

    if (!stop) {
      return false;
    }

    if (!onEdgeLine(stop, down)) {
      column ??= caretBox(stop).left;
      return false;
    }

    const caret = caretBox(stop);
    column ??= caret.left;
    const x = column;
    let best: { el: HTMLElement; score: number } | undefined;

    for (const el of stopsIn(host)) {
      if (el === stop) {
        continue;
      }

      const box = el.getBoundingClientRect();
      const reach = blockOf(el).getBoundingClientRect();
      const gap = down ? box.top - caret.bottom : caret.top - box.bottom;

      if (gap < -4) {
        continue;
      }

      const aside = Math.max(reach.left - x, x - reach.right, 0);
      // Stay in the column. Leave it only when nothing else is in the way.
      const score = Math.max(0, gap) + (aside ? 1e5 + aside * 4 : 0);

      if (!best || score < best.score) {
        best = { el, score };
      }
    }

    if (!best) {
      enterEdge(stop, down);
      return true;
    }

    enter(editor, best.el, { x, from: down ? 'top' : 'bottom' });
    return true;
  }

  function enterEdge(stop: HTMLElement, end: boolean) {
    enter(editor, stop, { edge: end ? 'end' : 'start' });
  }

  function step(forward: boolean, from = currentStop(host)) {
    if (!from) {
      return false;
    }

    const all = stopsIn(host);
    const next = all[all.indexOf(from) + (forward ? 1 : -1)];

    if (!next) {
      return false;
    }

    enterEdge(next, !forward);
    return true;
  }

  return {
    vertical,
    step,
    /** Left and Right leave a line only from its very edge. */
    horizontal(forward: boolean) {
      const stop = currentStop(host);
      return !!stop && atEdge(stop, forward) && step(forward, stop);
    },
    /** Tab goes to the next block, and out of the document at either end. */
    tab(forward: boolean) {
      const stop = currentStop(host);

      if (!stop) {
        return false;
      }

      const block = blockOf(stop);
      const all = stopsIn(host);
      const move = forward ? 1 : -1;
      let i = all.indexOf(stop) + move;

      // Every control of a question is a stop of its own, but text is one.
      while (!isControl(stop) && all[i] && blockOf(all[i]!) === block) {
        i += move;
      }

      const next = all[i];

      if (!next) {
        return false;
      }

      enterEdge(next, true);
      return true;
    },
    /** Any key but Up and Down starts a new column. */
    forget() {
      column = undefined;
    },
    enter: (stop: HTMLElement, edge: 'start' | 'end') =>
      enter(editor, stop, { edge }),
  };
}

export type Navigator = ReturnType<typeof createNavigator>;
