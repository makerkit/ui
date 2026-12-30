import type { LexicalEditor } from '@kit/editor/extensions';
import type { EditorDocument } from '@kit/editor/model';

import type { BlockRef, DocumentSelection, Part } from './contracts';
import type { Studio } from './model';
import type { FieldChange } from './writing-fields';
import type { Navigator } from './writing-navigation';
import type { WritingPanel } from './writing-session';
import { createMirror } from './writing-text';

export function createWritingState(studio: () => Studio) {
  const { store } = studio();

  const draftState = {
    store,
    mirror: createMirror(),
    editor: undefined as LexicalEditor | undefined,
    host: undefined as HTMLElement | undefined,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
    since: 0,
    limit: LONGEST,
    joined: undefined as string | undefined,
    texts: new Map<string, { ref: BlockRef; was?: string }>(),
    fresh: new Set<string>(),
    fields: new Map<string, FieldChange>(),
    from: undefined as DocumentSelection | undefined,
    caret: undefined as DocumentSelection | undefined,
    answered: store.get().focus,
    wanted: undefined as
      | { control: string; from: number; to: number; still: boolean }
      | undefined,
    settling: undefined as (BlockRef & { offset: number }) | undefined,
    placing: false,
    held: undefined as string | undefined,
    collapsed: new Set<string>(),
    watchers: new Set<() => void>(),
    revision: 0,
    panel: undefined as WritingPanel | undefined,
    opened: undefined as { key: string; at: number } | undefined,
    nav: undefined as Navigator | undefined,
    menuKeys: undefined as ((e: KeyboardEvent) => boolean) | undefined,
    armMenu: undefined as (() => void) | undefined,
    onText: undefined as (() => void) | undefined,
    marked: undefined as HTMLElement | undefined,
    nodes: new Map<string, string>(),
  };

  const live = () => draftState.editor!;

  function changed() {
    draftState.revision++;

    for (const watch of draftState.watchers) {
      watch();
    }
  }

  function schedule() {
    const now = performance.now();

    if (!draftState.timer) {
      draftState.since = now;
    } else {
      clearTimeout(draftState.timer);
    }

    draftState.timer = setTimeout(
      () => store.flush(),
      Math.min(PAUSE, Math.max(0, draftState.since + draftState.limit - now)),
    );
  }

  return { studio, draftState, live, changed, schedule };
}

export const TAG = 'form-document';

export const stampOf = (rich: EditorDocument) =>
  JSON.stringify(rich.state.root.children);

export const typingKey = (ref: BlockRef) => JSON.stringify([ref.page, ref.id]);

/** Deeper lists do not fit in a stored document. */
export const DEEPEST = 5;

const PAUSE = 250;

export const LONGEST = 2000;

export const partSelector = (point: BlockRef & { part: Part }) =>
  '[data-page="' +
  CSS.escape(point.page) +
  '"] [data-block="' +
  CSS.escape(point.id) +
  '"] textarea[data-part="' +
  CSS.escape(point.part) +
  '"]';

/** What was selected when Writing was last closed. */
export const left = new WeakMap<object, DocumentSelection>();

export const isSame = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
