import {
  $addUpdateTag,
  $createRangeSelection,
  $getRoot,
  $getSelection,
  $isDecoratorNode,
  $isElementNode,
  $isListItemNode,
  $isListNode,
  $isRangeSelection,
  $setSelection,
  SKIP_SCROLL_INTO_VIEW_TAG,
  type LexicalNode,
  type ListItemNode,
} from '@kit/editor/extensions';

import type { BlockRef, DocumentSelection } from './contracts';
import { uid } from './model';
import { createBatch } from './writing-batch';
import {
  $idOf,
  $isContainer,
  $pageOf,
  PageNode,
  type ContainerNode,
} from './writing-nodes';
import { createReading } from './writing-read';
import { controlOf, shownAt } from './writing-recall';
import {
  createWritingState,
  TAG,
  DEEPEST,
  partSelector,
  left,
  isSame,
} from './writing-state';
import { $setPoint } from './writing-text';
import { createViewport } from './writing-viewport';

export function createFocus(
  shared: ReturnType<typeof createWritingState>,
  {
    reading,
    batch,
    viewport,
  }: {
    reading: ReturnType<typeof createReading>;
    batch: ReturnType<typeof createBatch>;
    viewport: ReturnType<typeof createViewport>;
  },
) {
  const { draftState, live, changed } = shared;
  const { store, mirror, nodes } = draftState;
  const { $read, readCaret, markLine } = reading;
  const { $findLines } = batch;
  const { park, reveal, restore, paint, expand } = viewport;

  // --- Following the store -------------------------------------------------

  function follow() {
    const state = store.get();
    const editing = live();
    const moved = state.focus !== draftState.answered;
    draftState.answered = state.focus;
    // A selection made elsewhere replaces the caret that was being followed.
    if (moved) {
      draftState.caret = undefined;
    }

    const at = moved ? undefined : readCaret();

    editing.update(
      () => {
        $addUpdateTag(TAG);
        $addUpdateTag(SKIP_SCROLL_INTO_VIEW_TAG);
        mirror.$sync(state, $getRoot());

        // A linked copy or an outside edit can replace the line under the
        // caret. Put it back by offset, never by remounting.
        if (at?.type === 'text' && at.focus.part === 'text') {
          const now = $read();

          if (JSON.stringify(now) !== JSON.stringify(at)) {
            $select(at);
          }
        }
      },
      { discrete: true },
    );

    stamp();
    paint();

    if (moved) {
      place(state.selection, state.scroll);
    }

    changed();
  }

  /** Give prose the same address in the DOM that every other block has. */
  function stamp(only?: ReadonlyArray<LexicalNode>) {
    const editing = live();

    const mark = (line: LexicalNode) => {
      const el = editing.getElementByKey(line.getKey());

      if (!el || $isContainer(line) || $isDecoratorNode(line)) {
        return;
      }

      const id = $idOf(line);
      const before = line.getPreviousSibling();
      const first = !!id && !(before && $idOf(before) === id);

      if (first) {
        nodes.set($pageOf(line) + '\n' + id, line.getKey());
      }

      if (first && el.dataset.block !== id) {
        el.dataset.block = id;
      }

      if (!first && el.dataset.block) {
        delete el.dataset.block;
      }

      el.toggleAttribute('data-empty', !line.getTextContent());
      el.toggleAttribute('data-prompt', !id);
    };

    const visit = (parent: ContainerNode) => {
      for (const child of parent.getChildren()) {
        if ($isContainer(child)) {
          visit(child);
        } else {
          mark(child);
        }
      }
    };

    editing.getEditorState().read(() => {
      if (only) {
        return only.forEach(mark);
      }

      nodes.clear();

      for (const page of $getRoot().getChildren()) {
        if ($isContainer(page)) {
          visit(page);
        }
      }
    });
  }

  function $select(selection: DocumentSelection & { type: 'text' }) {
    const anchor = $lineAt(selection.anchor);
    const focus = $lineAt(selection.focus);

    if (!anchor || !focus) {
      return false;
    }

    const range = $createRangeSelection();
    $setPoint(range.anchor, anchor, selection.anchor.offset);
    $setPoint(range.focus, focus, selection.focus.offset);
    range.dirty = true;
    $setSelection(range);
    return true;
  }

  function $lineAt(ref: BlockRef) {
    const page = $getRoot()
      .getChildren()
      .find((n) => n instanceof PageNode && n.__page === ref.page);

    if (!page) {
      return;
    }

    const line = $findLines(page, (id) => id === ref.id)[0];
    return line ?? $promptIn(page, ref.id);
  }

  /** The writing prompt inside an empty container. */
  function $promptIn(parent: LexicalNode, id: string): LexicalNode | undefined {
    if (!$isContainer(parent)) {
      return;
    }

    for (const child of parent.getChildren()) {
      if (!$isContainer(child)) {
        continue;
      }

      const found =
        $idOf(child) === id ? child.getFirstChild() : $promptIn(child, id);

      if (found) {
        return found;
      }
    }

    return;
  }

  /** Place the DOM caret where the document says it is. */
  function place(
    selection: DocumentSelection,
    scroll?: BlockRef & { offset: number },
  ) {
    const root = live().getRootElement();

    if (!root || !draftState.host) {
      return;
    }

    expand(selection);

    if (selection.type === 'text') {
      if (selection.focus.part === 'text' && selection.anchor.part === 'text') {
        root.focus({ preventScroll: true });

        live().update(
          () => {
            $addUpdateTag(TAG);
            $addUpdateTag(SKIP_SCROLL_INTO_VIEW_TAG);
            $select(selection);
          },
          { discrete: true },
        );
      } else {
        want(partSelector(selection.focus), selection.focus.offset, {
          from: selection.anchor.offset,
          still: !!scroll,
        });
      }
    } else if (selection.type === 'blocks') {
      park();
    } else if (selection.type === 'page') {
      const active = document.activeElement;

      if (selection.part) {
        focusAction(selection.page, selection.offset, !!scroll);
      } else if (
        active === root ||
        active === document.body ||
        (draftState.host.contains(active) && active !== draftState.host)
      ) {
        placeAtEnd(selection.page);
      }
    }

    markLine();

    if (scroll) {
      restore(scroll);
    } else {
      reveal(selection);
    }
  }

  const focusAction = (page: string, offset = Infinity, still = false) =>
    want(
      '[data-page="' + CSS.escape(page) + '"] textarea[data-part=action]',
      offset,
      { from: offset, still },
    );

  /** The end of a page has no block, only the line that waits there. */
  function placeAtEnd(id: string) {
    live().getRootElement()?.focus({ preventScroll: true });

    live().update(
      () => {
        $addUpdateTag(TAG);
        $addUpdateTag(SKIP_SCROLL_INTO_VIEW_TAG);

        const page = $getRoot()
          .getChildren()
          .find((n) => n instanceof PageNode && n.__page === id);

        const line = $isContainer(page) ? page.getLastChild() : null;

        if ($isElementNode(line)) {
          line.selectStart();
        }
      },
      { discrete: true },
    );
  }

  /** One item of a list, or all that are selected, a level in or out. */
  function indent(deeper: boolean) {
    store.flush();
    draftState.joined = uid('edit');

    live().update(
      () => {
        const range = $getSelection();

        if (!$isRangeSelection(range)) {
          return;
        }

        const items = new Set<ListItemNode>();

        for (const node of range.getNodes()) {
          const item = [node, ...node.getParents()].find($isListItemNode);
          // An item around a deeper list moves with what is in it.
          if (item && !$isListNode(item.getFirstChild())) {
            items.add(item);
          }
        }

        for (const item of items) {
          const level = item.getIndent();

          if (deeper) {
            if (level < DEEPEST && item.getPreviousSibling()) {
              item.setIndent(level + 1);
            }
          } else if (level) {
            item.setIndent(level - 1);
          }
        }
      },
      { discrete: true },
    );

    store.flush();
    draftState.joined = undefined;
  }

  /** Focus a control now if it exists. Its new text can still arrive with the
   * next render and would move the caret, so it is placed again after that. */
  function want(
    control: string,
    to: number,
    {
      from = to,
      still = false,
    }: { from?: number | undefined; still?: boolean | undefined } = {},
  ) {
    draftState.wanted = { control, from, to, still };
    enterWanted();

    if (!still) {
      reveal(store.get().selection);
    }
  }

  function enterWanted() {
    if (!draftState.wanted || !draftState.host) {
      return false;
    }

    const control = draftState.host.querySelector<HTMLTextAreaElement>(
      draftState.wanted.control,
    );

    if (!control) {
      return false;
    }
    // Another control was drawn first. This title answers when it is ready.
    if (control.dataset.part === 'label' && !controlOf(control)) {
      return false;
    }

    const { length } = control.value;
    const from = Math.min(shownAt(control, draftState.wanted.from), length);
    const to = Math.min(shownAt(control, draftState.wanted.to), length);
    draftState.placing = true;
    control.focus({ preventScroll: true });

    control.setSelectionRange(
      Math.min(from, to),
      Math.max(from, to),
      from > to ? 'backward' : 'forward',
    );

    draftState.placing = false;
    return true;
  }

  /** Every control calls this once it is drawn. */
  function answerWanted() {
    if (!enterWanted()) {
      return;
    }

    const still = draftState.wanted?.still;
    draftState.wanted = undefined;

    if (!still) {
      reveal(store.get().selection);
    }
  }

  /** Continue where the author was when the surface was last open. */
  function resume() {
    const { selection, scroll } = store.get();
    const at = scroll ?? store.scroll.get('writing');
    draftState.settling = at;

    if (
      selection.type === 'text' ||
      selection.type === 'blocks' ||
      (selection.type === 'page' && selection.part)
    ) {
      place(selection, at);
    } else if (at) {
      restore(at);
    } else {
      reveal(selection);
    }

    // Something else was chosen in another mode, so that comes into view.
    if (at && !isSame(left.get(store), selection)) {
      draftState.settling = undefined;
      reveal(selection);
    }
  }

  return { follow, stamp, place, placeAtEnd, indent, answerWanted, resume };
}
