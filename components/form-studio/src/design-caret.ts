// Design selects the block that is being typed in. Leaving it hands the caret
// itself over, so that Writing continues where the author was typing.
import { useLayoutEffect, type RefObject } from 'react';

import {
  $createRangeSelectionFromDom,
  $setSelection,
  getNearestEditorFromDOMNode,
  SKIP_SCROLL_INTO_VIEW_TAG,
} from '@kit/editor/extensions';

import type { DocumentSelection, TextPoint } from './contracts';
import type { Studio } from './model';
import { rawAt } from './writing-recall';

function readCaret(root: HTMLElement): DocumentSelection | undefined {
  const el = document.activeElement as HTMLElement;
  const block = el.closest<HTMLElement>('[data-block]');
  const page = block?.closest<HTMLElement>('[data-page]')?.dataset.page;

  if (!block || !page || !root.contains(block)) {
    return;
  }

  const at = { page, id: block.dataset.block! };

  const select = (
    part: 'label' | 'text',
    from: number,
    to: number,
  ): DocumentSelection => {
    const point = (offset: number): TextPoint => ({ ...at, part, offset });
    return { type: 'text', anchor: point(from), focus: point(to) };
  };

  if (el instanceof HTMLTextAreaElement) {
    // The question's own title, not one of a question inside it.
    if (block.querySelector('textarea[data-question-label]') !== el) {
      return;
    }

    return select(
      'label',
      rawAt(el, el.selectionStart),
      rawAt(el, el.selectionEnd),
    );
  }

  const selection = window.getSelection();

  if (!el.isContentEditable || !selection?.rangeCount) {
    return;
  }

  const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;

  if (!el.contains(anchorNode) || !el.contains(focusNode)) {
    return;
  }

  const offset = (node: Node, position: number) => {
    const before = document.createRange();
    before.selectNodeContents(el);
    before.setEnd(node, position);
    return before.toString().length;
  };

  return select(
    'text',
    offset(anchorNode!, anchorOffset),
    offset(focusNode!, focusOffset),
  );
}

/** Tells the text editor what was just selected in its text. It puts that back
 * whenever it draws the text again. A selection only the page knows is lost. */
export function keepSelection(el: HTMLElement) {
  const editor = getNearestEditorFromDOMNode(el);

  editor?.update(
    () => {
      const selection = $createRangeSelectionFromDom(
        window.getSelection(),
        editor,
      );

      if (selection) {
        $setSelection(selection);
      }
    },
    { discrete: true, tag: SKIP_SCROLL_INTO_VIEW_TAG },
  );
}

export function useCaretHandover(
  { store }: Studio,
  surface: RefObject<HTMLElement | null>,
) {
  useLayoutEffect(() => {
    let caret: DocumentSelection | undefined;

    const follow = () => {
      const root = surface.current;
      // The button that leaves Design takes the focus first.
      if (root?.contains(document.activeElement)) {
        caret = readCaret(root);
      }
    };

    const events = ['selectionchange', 'focusin', 'keyup', 'pointerup'];

    for (const type of events) {
      document.addEventListener(type, follow);
    }

    return () => {
      for (const type of events) {
        document.removeEventListener(type, follow);
      }

      const { selection } = store.get();

      if (caret?.type !== 'text' || selection.type === 'text') {
        return;
      }

      const { page, id } = caret.focus;

      const stays =
        selection.type === 'blocks'
          ? selection.blocks.length === 1 &&
            selection.blocks[0].id === id &&
            selection.blocks[0].page === page
          : selection.type === 'page' &&
            selection.page === page &&
            !selection.part;

      // Something else can have been chosen since.
      if (stays) {
        store.select(caret);
      }
    };
  }, [store, surface]);
}
