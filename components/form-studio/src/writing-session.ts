import {
  $addUpdateTag,
  $getNodeByKey,
  $getRoot,
  $getSelection,
  $isDecoratorNode,
  $isRangeSelection,
  $isTextNode,
  SKIP_SCROLL_INTO_VIEW_TAG,
  type LexicalEditor,
  type LexicalNode,
} from '@kit/editor/extensions';
import type { FlowField } from '@kit/forms/model';

import {
  blocks as selectBlocks,
  type BlockRef,
  type Destination,
  type DocumentSelection,
  type FieldPath,
  type TextPoint,
} from './contracts';
import { outermost, structureOf } from './drag-provider';
import type { Studio } from './model';
import { fieldAt } from './writing-fields';
import { createNavigator } from './writing-navigation';
import {
  $idOf,
  $isContainer,
  $lineOf,
  $pageOf,
  $refOf,
  $setId,
} from './writing-nodes';
import { createWritingState, TAG, stampOf } from './writing-state';
import { $readText } from './writing-text';
export { partSelector } from './writing-state';
import { createBatch } from './writing-batch';
import { createFocus } from './writing-focus';
import { createReading } from './writing-read';
import { createViewport } from './writing-viewport';

export type WritingSession = ReturnType<typeof createWritingSession>;

/** What the caret is on, read once at the moment a key is pressed. */
export type Where = {
  selection: DocumentSelection;
  /** Where new content goes. The line itself can be missing from the form. */
  to: Destination;
  ref?: BlockRef;
  /** The writing prompt of an empty container or at the end of a page. */
  prompt?: BlockRef | 'page';
  type: string;
  empty: boolean;
  collapsed: boolean;
  /** The range leaves the block it started in. */
  across: boolean;
  start: boolean;
  end: boolean;
};

/** A small panel opened from the text, anchored to what opened it. */
export type WritingPanel = {
  kind: 'logic' | 'type' | 'block';
  at: BlockRef;
  path?: FieldPath;
  anchor: Pick<Element, 'getBoundingClientRect'>;
};

export function createWritingSession(studio: () => Studio) {
  const shared = createWritingState(studio);
  const { draftState, live, changed, schedule } = shared;
  const reading = createReading(shared);
  const batch = createBatch(shared, { reading });
  const viewport = createViewport(shared);
  const focus = createFocus(shared, { reading, batch, viewport });
  const { readCaret, track, catchUp, where } = reading;
  const { flush, begin, type, act, clear } = batch;

  const {
    unslash,
    leave,
    park,
    elementOf,
    reveal,
    scroller,
    capture,
    restore,
    paint,
    fold,
    between,
    currentRefs,
    after,
    $adopt,
  } = viewport;

  const { follow, stamp, place, placeAtEnd, indent, answerWanted, resume } =
    focus;

  const { store, mirror, texts, fresh, fields, collapsed, watchers } =
    draftState;

  function bind(instance: LexicalEditor, element: HTMLElement) {
    draftState.editor = instance;
    draftState.host = element;
    draftState.nav = createNavigator(instance, element);
    const stops = [store.writer(flush), store.surface(capture)];
    let version = store.get();

    stops.push(
      store.subscribe(() => {
        const next = store.get();

        const same =
          next.definition === version.definition &&
          next.presentation === version.presentation &&
          next.focus === draftState.answered;

        version = next;

        if (same) {
          paint();
        } else {
          follow();
        }
      }),
    );

    stops.push(
      instance.registerUpdateListener(
        ({
          editorState,
          prevEditorState,
          dirtyElements,
          dirtyLeaves,
          tags,
        }) => {
          if (tags.has(TAG)) {
            return;
          }

          const remember = (ref: BlockRef, key: string) => {
            const id = ref.page + '\n' + ref.id;

            if (texts.has(id)) {
              return;
            }

            const was = prevEditorState.read(() => {
              const node = $getNodeByKey(key);
              return node && stampOf($readText(node).rich);
            });

            texts.set(id, { ref, ...(was && { was }) });
          };

          if (dirtyLeaves.size || dirtyElements.size) {
            const lines: Array<LexicalNode> = [];
            let reshaped = false;

            editorState.read(() => {
              for (const key of dirtyElements.keys()) {
                const node = $getNodeByKey(key);

                if (!node || !$isContainer(node.getParent())) {
                  continue;
                }

                if ($isContainer(node) || $isDecoratorNode(node)) {
                  continue;
                }

                const ref = $refOf(node);

                if (ref) {
                  remember(ref, key);
                }

                lines.push(node);
              }

              for (const [key, own] of dirtyElements) {
                if (own && $isContainer($getNodeByKey(key))) {
                  reshaped = true;
                }
              }
            });

            stamp(reshaped ? undefined : lines);

            if (texts.size) {
              begin();
            }
          }

          track();
          draftState.onText?.();
        },
      ),
    );

    const follows = () => {
      if (document.activeElement?.closest('textarea[data-part]')) {
        track();
      }
    };

    document.addEventListener('selectionchange', follows);
    element.addEventListener('focusin', follows);

    stops.push(() => {
      document.removeEventListener('selectionchange', follows);
      element.removeEventListener('focusin', follows);
    });

    draftState.answered = store.get().focus;
    stamp();
    paint();
    changed();

    // Questions and pictures arrive later and change the height. Until the
    // author does something, the page stays where it was left.
    const settle = new ResizeObserver(() => {
      if (draftState.settling) {
        restore(draftState.settling);
      }
    });

    settle.observe(element);

    const settled = () => {
      draftState.settling = undefined;
    };

    const view = scroller();
    const input = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

    for (const type of input) {
      view?.addEventListener(type, settled, { capture: true, passive: true });
    }

    stops.push(() => {
      settle.disconnect();

      for (const type of input) {
        view?.removeEventListener(type, settled, true);
      }
    });

    return () => {
      store.flush();
      clearTimeout(draftState.timer);
      draftState.timer = undefined;

      for (const stop of stops) {
        stop();
      }

      draftState.editor = undefined;
      draftState.host = undefined;
    };
  }

  return {
    store,
    studio,
    editor: live,
    host: () => draftState.host,
    bind,
    $fill: () => mirror.$sync(store.get(), $getRoot()),
    act,
    clear,
    type,
    track,
    place,
    leave,
    indent,
    /** Typed text that the store does not have yet. */
    pending: () => fields.size > 0,
    park,
    paint,
    capture,
    restore,
    reveal,
    answerWanted,
    elementOf,
    currentRefs,
    between,
    where,
    catchUp,
    placeAtEnd,
    resume,
    nav: () => draftState.nav!,
    after,
    readCaret,
    fold,
    folded: (ref: { page: string; id?: string }) =>
      collapsed.has(ref.page + '\n' + (ref.id ?? '')),
    panel: () => draftState.panel,
    show(next?: WritingPanel) {
      draftState.panel = next;
      changed();
    },
    /** The open command menu answers keys before the document does. */
    menu(
      handle?: (e: KeyboardEvent) => boolean,
      arm?: () => void,
      typed?: () => void,
    ) {
      draftState.menuKeys = handle;
      draftState.armMenu = arm;
      draftState.onText = typed;
    },
    /** Open the menu of blocks or answers after the selected text, as if its
     * character had been typed there. */
    slash(char: '/' | '@' = '/') {
      draftState.armMenu?.();

      live().update(
        () => {
          const range = $getSelection();

          if (!$isRangeSelection(range)) {
            return;
          }

          const end = range.isBackward() ? range.anchor : range.focus;
          range.anchor.set(end.key, end.offset, end.type);
          range.focus.set(end.key, end.offset, end.type);
          const text = end.getNode().getTextContent().slice(0, end.offset);
          // Neither character means anything in the middle of a word.
          const joined = end.type === 'text' && /\S$/.test(text);
          range.insertText((joined ? ' ' : '') + char);
          const { key, offset } = range.anchor;

          draftState.opened =
            char === '/' ? { key, at: offset - 1 } : undefined;
        },
        { discrete: true },
      );
    },
    unslash,
    menuKeys: (e: KeyboardEvent) => draftState.menuKeys?.(e) ?? false,
    /** Open the description of a question for writing. */
    describe(at: BlockRef, field: FieldPath) {
      const point: TextPoint = { ...at, part: 'help', field, offset: 0 };
      store.select({ type: 'text', anchor: point, focus: point }, true);
    },
    /** Keep a half-typed command out of the document. */
    hold(id: string | undefined) {
      if (draftState.held === id) {
        return;
      }

      draftState.held = id;

      if (!id && (texts.size || fields.size)) {
        schedule();
      }
    },
    /** Take a typed command such as "/email" out of the text before the caret.
     * A line that held nothing else goes back to being a prompt. */
    take(length: number, instead?: () => Array<LexicalNode>) {
      live().update(
        () => {
          $addUpdateTag(SKIP_SCROLL_INTO_VIEW_TAG);
          const range = $getSelection();

          if (!$isRangeSelection(range)) {
            return;
          }

          const { focus } = range;
          const node = focus.getNode();

          if (!$isTextNode(node)) {
            return;
          }

          const line = $lineOf(node);
          const start = Math.max(0, focus.offset - length);
          node.select(start, focus.offset);
          const chosen = $getSelection();

          if (!$isRangeSelection(chosen)) {
            return;
          }

          if (instead) {
            chosen.insertNodes(instead());
            return;
          }

          chosen.removeText();
          const id = line ? $idOf(line) : '';

          if (!line || !fresh.has(id) || line.getTextContent()) {
            return;
          }

          fresh.delete(id);
          texts.delete($pageOf(line) + '\n' + id);
          $setId(line, '');
        },
        { discrete: true },
      );

      draftState.held = undefined;
    },
    /** Give a visual line an identity the moment it needs one. */
    $adopt,
    selectBlocks(page: string, ids: ReadonlyArray<string>, anchor?: BlockRef) {
      const next = selectBlocks(page, ids);

      store.select(
        next.type === 'blocks' && anchor ? { ...next, anchor } : next,
        true,
      );
    },
    /** Blocks of any page, without those that travel inside another one. */
    selectRefs(refs: ReadonlyArray<BlockRef>, anchor?: BlockRef) {
      const [first, ...rest] = outermost(store.get(), refs);

      if (!first) {
        return;
      }

      store.select(
        {
          type: 'blocks',
          blocks: [first, ...rest],
          ...(anchor && { anchor }),
        },
        true,
      );
    },
    /** Plan without changing anything, after writing what is pending. */
    structure() {
      store.flush();
      return structureOf(studio());
    },
    field: (ref: BlockRef, path?: FieldPath): FlowField | undefined =>
      fieldAt(store.get(), ref, path),
    subscribe: (watch: () => void) => {
      watchers.add(watch);
      return () => void watchers.delete(watch);
    },
    revision: () => draftState.revision,
  };
}
