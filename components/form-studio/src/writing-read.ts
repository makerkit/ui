import {
  $addUpdateTag,
  $createRangeSelectionFromDom,
  $getSelection,
  $isDecoratorNode,
  $isListItemNode,
  $isRangeSelection,
  $setSelection,
  SKIP_SCROLL_INTO_VIEW_TAG,
  type LexicalNode,
  type PointType,
} from '@kit/editor/extensions';

import type {
  Destination,
  DocumentSelection,
  FieldPath,
  Part,
  TextPoint,
} from './contracts';
import {
  $idOf,
  $isContainer,
  $lineOf,
  $pageOf,
  $refOf,
  BlockNode,
  SectionNode,
} from './writing-nodes';
import { rawAt } from './writing-recall';
import type { Where } from './writing-session';
import { createWritingState } from './writing-state';
import { $offsetOf, $textLength } from './writing-text';

export function createReading(shared: ReturnType<typeof createWritingState>) {
  const { draftState, live, schedule } = shared;
  const { store, texts, fresh, fields } = draftState;

  // --- Reading -----------------------------------------------------------

  function $destination(line: LexicalNode): Destination {
    const parent = line.getParent();
    let next = line.getNextSibling();

    while (next && (!$idOf(next) || fresh.has($idOf(next)))) {
      next = next.getNextSibling();
    }

    return {
      page: $pageOf(line),
      parent: $isContainer(parent) ? $idOf(parent) || null : null,
      ...(next && { before: $idOf(next) }),
    };
  }

  function $where(): Where | undefined {
    const range = $getSelection();

    if (!$isRangeSelection(range)) {
      return;
    }

    const node = range.focus.getNode();
    const line = $lineOf(node);
    const from = $lineOf(range.anchor.getNode());
    const selection = $read();

    if (!line || !from || !selection) {
      return;
    }

    const ref = $refOf(line);
    const parent = line.getParent();
    const collapsed = range.isCollapsed();
    const offset = $offsetOf(line, range.focus);

    const list =
      $isListItemNode(node) || node.getParents().some($isListItemNode);

    return {
      selection,
      to: $destination(line),
      ...(ref
        ? { ref }
        : {
            prompt:
              parent instanceof SectionNode
                ? { page: $pageOf(line), id: $idOf(parent) }
                : ('page' as const),
          }),
      type: list ? 'list' : line.getType(),
      empty: !line.getTextContent(),
      collapsed,
      across: !line.is(from) && $idOf(line) !== $idOf(from),
      start: collapsed && offset === 0,
      end: collapsed && offset === $textLength(line),
    };
  }

  function $pointOf(point: PointType, end: boolean): TextPoint | undefined {
    let node: LexicalNode | null = point.getNode();
    let line = $lineOf(node);

    if ($isContainer(node)) {
      const child: LexicalNode | null =
        node.getChildAtIndex(end ? point.offset - 1 : point.offset) ??
        node.getChildAtIndex(point.offset) ??
        node.getLastChild();

      line = child ?? undefined;
      node = null;
    }

    while (line && !$idOf(line)) {
      line = end
        ? (line.getPreviousSibling() ?? undefined)
        : (line.getNextSibling() ?? line.getPreviousSibling() ?? undefined);

      node = null;
    }

    const ref = line && $refOf(line);

    if (!line || !ref) {
      return;
    }

    if ($isDecoratorNode(line) || $isContainer(line)) {
      return {
        ...ref,
        part:
          line instanceof BlockNode && line.__kind === 'question'
            ? 'label'
            : 'text',
        offset: end ? 1 : 0,
      };
    }

    let offset = end ? $textLength(line) : 0;

    if (node) {
      offset = $offsetOf(line, point);
    }

    return { ...ref, part: 'text', offset };
  }

  function $read(): DocumentSelection | undefined {
    const selection = $getSelection();

    if (!$isRangeSelection(selection)) {
      return;
    }

    const backward = selection.isBackward();
    const { anchor, focus } = selection;

    if (selection.isCollapsed()) {
      const line = $lineOf(anchor.getNode());

      if (!line) {
        return;
      }

      if (!$idOf(line)) {
        const parent = line.getParent();
        const page = $pageOf(line);

        if (!(parent instanceof SectionNode)) {
          return { type: 'page', page };
        }
        // An empty container holds the caret until its first line exists.
        const id = $idOf(parent);
        const inside: TextPoint = { page, id, part: 'text', offset: 0 };
        return { type: 'text', anchor: inside, focus: inside };
      }

      const point = $pointOf(anchor, false);
      return point && { type: 'text', anchor: point, focus: point };
    }

    const start = $pointOf(anchor, backward);
    const end = $pointOf(focus, !backward);
    return start && end && { type: 'text', anchor: start, focus: end };
  }

  function readControl(): DocumentSelection | undefined {
    const control = document.activeElement;

    if (
      !(control instanceof HTMLTextAreaElement) ||
      !control.dataset.part ||
      !draftState.host?.contains(control)
    ) {
      return;
    }

    const id = control.closest<HTMLElement>('[data-block]')?.dataset.block;
    const page = control.closest<HTMLElement>('[data-page]')?.dataset.page;

    if (!page) {
      return;
    }

    if (control.dataset.part === 'action') {
      return {
        type: 'page',
        page,
        part: 'action',
        offset: control.selectionEnd,
      };
    }

    if (!id) {
      return;
    }

    // An option without a name is not in the form yet, so the form has the
    // author at the end of the one before it.
    if (control.dataset.after) {
      const near: TextPoint = {
        page,
        id,
        part: `choice:${control.dataset.after}`,
        field: JSON.parse(control.dataset.path!) as FieldPath,
        offset: Number.MAX_SAFE_INTEGER,
      };

      return { type: 'text', anchor: near, focus: near };
    }

    const at = (offset: number): TextPoint => ({
      page,
      id,
      part: control.dataset.part as Part,
      offset: rawAt(control, offset),
      ...(control.dataset.path && {
        field: JSON.parse(control.dataset.path) as FieldPath,
      }),
    });

    const { selectionStart, selectionEnd, selectionDirection } = control;
    const back = selectionDirection === 'backward';

    return {
      type: 'text',
      anchor: at(back ? selectionEnd : selectionStart),
      focus: at(back ? selectionStart : selectionEnd),
    };
  }

  const readCaret = () =>
    readControl() ??
    (draftState.editor &&
    document.activeElement === draftState.editor.getRootElement()
      ? draftState.editor.getEditorState().read($read)
      : undefined);

  /** Follow the author's caret. Within one text only the pause is written. */
  function track() {
    markLine();

    if (draftState.placing) {
      return;
    }

    const next = readCaret();

    if (!next) {
      return;
    }

    const now = store.get().selection;
    draftState.wanted = undefined;

    const target = (s: DocumentSelection) =>
      s.type === 'text' &&
      JSON.stringify([
        s.anchor.page,
        s.anchor.id,
        s.focus.id,
        s.focus.part,
        s.focus.field,
      ]);

    if (now.type === 'text' && target(now) === target(next)) {
      draftState.caret = next;
      schedule();
      return;
    }

    draftState.caret = undefined;

    // What was typed in another block is an edit of its own.
    const here =
      next.type === 'text' ? next.focus.page + '\n' + next.focus.id : '';

    const elsewhere =
      [...texts.keys()].some((id) => id !== here) ||
      [...fields.values()].some(({ ref }) => ref.page + '\n' + ref.id !== here);

    if (elsewhere) {
      store.flush();
    }

    store.select(next);
  }

  /** The line under the caret shows what it can become. */
  function markLine() {
    let next: HTMLElement | undefined;

    if (
      draftState.editor &&
      document.activeElement === draftState.editor.getRootElement()
    ) {
      const key = draftState.editor.getEditorState().read(() => {
        const range = $getSelection();

        if (!$isRangeSelection(range) || !range.isCollapsed()) {
          return;
        }

        return $lineOf(range.focus.getNode())?.getKey();
      });

      next = (key && draftState.editor.getElementByKey(key)) || undefined;
    }

    if (draftState.marked === next) {
      return;
    }

    draftState.marked?.removeAttribute('data-caret');
    next?.setAttribute('data-caret', '');
    draftState.marked = next;
  }

  /** Keys can arrive before the browser reports where the caret has gone. */
  function catchUp() {
    const editing = live();
    const root = editing.getRootElement();
    // Undo returns to where the caret was before the key, not before the move.
    if (document.activeElement?.closest('textarea[data-part]')) {
      track();
    }

    if (!root || document.activeElement !== root || editing.isComposing()) {
      return;
    }

    editing.update(
      () => {
        const next = $createRangeSelectionFromDom(
          window.getSelection(),
          editing,
        );

        const now = $getSelection();

        if (!next) {
          return;
        }

        if (
          $isRangeSelection(now) &&
          now.anchor.is(next.anchor) &&
          now.focus.is(next.focus)
        ) {
          return;
        }

        $addUpdateTag(SKIP_SCROLL_INTO_VIEW_TAG);
        $setSelection(next);
      },
      { discrete: true },
    );
  }

  const where = () =>
    draftState.editor &&
    document.activeElement === draftState.editor.getRootElement()
      ? draftState.editor.read($where)
      : undefined;

  return { $destination, $read, readCaret, track, markLine, catchUp, where };
}
