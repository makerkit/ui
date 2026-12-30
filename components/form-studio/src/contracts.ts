// The vocabulary every authoring surface shares. Writing, Design and Journey
// render one document, point at it with one selection and change it with one
// kind of edit. Types and pure helpers only: no React, no DOM.
import type { FormSize } from '@kit/forms/model';

import type { Presentation, StudioCommand } from './model';
import type { StudioDocument } from './studio-document';

/** Block IDs are unique within a page, not across the form. */
export type BlockRef = { page: string; id: string };

/** An editable or stylable part of a block. Plain prose blocks only have text. */
export type Part =
  | 'text'
  | 'label'
  | 'help'
  | 'input'
  | 'placeholder'
  | `choice:${string}`;

/** Fields nested in a repeat are addressed below the block that holds it. */
export type FieldPath = readonly [string, ...Array<string>];

/** `offset` counts characters of the rendered text of that part. */
export type TextPoint = BlockRef & {
  part: Part;
  offset: number;
  field?: FieldPath;
};

/** Journey screens that have no block in the document. */
export type ScreenId = 'welcome' | 'ending' | `outcome:${string}`;

/**
 * The only selection. Exactly one of these is current, so two rings can never
 * compete: a caret and a selected block are different states, not two layers.
 */
export type DocumentSelection =
  /** Nothing inside the page is selected. `action` is the page's button. */
  | {
      type: 'page';
      page: string;
      part?: 'action';
      /** The question that opens the Journey screen this button belongs to. */
      screen?: string;
      /** The caret in that part, while its text is being edited. */
      offset?: number;
    }
  /** A caret when both points match, otherwise a range across any blocks. */
  | { type: 'text'; anchor: TextPoint; focus: TextPoint }
  /** Whole blocks, containers included, in document order. */
  | {
      type: 'blocks';
      blocks: readonly [BlockRef, ...Array<BlockRef>];
      /** Where a Shift extension started. */
      anchor?: BlockRef;
      /** The inspected part, only with a single block. */
      part?: Part;
      field?: FieldPath;
    }
  | {
      type: 'screen';
      screen: ScreenId;
      part?: 'title' | 'text' | 'action';
      /** Where a selected range starts. Omit for a caret. */
      anchor?: number;
      offset?: number;
    };

/** A position between siblings, before anything has been changed. */
export type Destination = {
  page: string;
  /** The container, or null for the page itself. */
  parent: string | null;
  /** The sibling to precede. Omit to append. */
  before?: string;
  /** Place next to a sibling, creating columns or adding one to its grid. */
  beside?: { id: string; side: 'left' | 'right' };
  /** Reorder peers at one size only. Reading order and other sizes stay put. */
  visual?: { size: FormSize; after?: string };
};

/**
 * A planned change. Structural commands return one without touching the draft,
 * so a drag preview and the committed drop come from the same calculation.
 */
export type DocumentEdit = {
  commands: ReadonlyArray<StudioCommand>;
  /** The matching design. Omit to derive it from the commands alone. */
  presentation?: Presentation;
  /** Where the author continues. Omit to keep the current selection. */
  selection?:
    | DocumentSelection
    | ((after: StudioDocument) => DocumentSelection);
  /** The selection undo returns to, if the surface already moved the caret. */
  from?: DocumentSelection;
  /** Consecutive edits with the same key within a pause undo together. */
  typing?: string;
};

export type EditPlan =
  | {
      ok: true;
      edit: DocumentEdit;
      /** The moved or inserted top-level blocks, with their final IDs. */
      placed?: ReadonlyArray<BlockRef>;
      /** Settings that cannot come along, in words. Ask before committing. */
      loses?: ReadonlyArray<string>;
    }
  /** `unchanged` is a drop onto itself: ignore it silently. */
  | { ok: false; reason: string; unchanged?: boolean };

/** What an undo step or a mode switch returns the author to. */
export type EditingContext = {
  selection: DocumentSelection;
  /** The first visible block and its distance from the top of the surface. */
  scroll?: BlockRef & { offset: number };
};

export function pageOf(selection: DocumentSelection): string | undefined {
  if (selection.type === 'page') {
    return selection.page;
  }

  if (selection.type === 'text') {
    return selection.focus.page;
  }

  if (selection.type === 'blocks') {
    return selection.blocks.at(-1)!.page;
  }

  return;
}

/** The single block an inspector or a toolbar follows. */
export function focusOf(selection: DocumentSelection): BlockRef | undefined {
  if (selection.type === 'text') {
    return { page: selection.focus.page, id: selection.focus.id };
  }

  if (selection.type === 'blocks' && selection.blocks.length === 1) {
    return selection.blocks[0];
  }

  return;
}

/** Only whole-block selections draw a ring. */
export function selectedIds(
  selection: DocumentSelection,
  page: string,
): ReadonlyArray<string> {
  if (selection.type !== 'blocks') {
    return [];
  }

  return selection.blocks.flatMap((b) => (b.page === page ? [b.id] : []));
}

export function caret(point: TextPoint): DocumentSelection {
  return { type: 'text', anchor: point, focus: point };
}

export function blocks(
  page: string,
  ids: ReadonlyArray<string>,
): DocumentSelection {
  const [first, ...rest] = ids.map((id) => ({ page, id }));

  return first
    ? { type: 'blocks', blocks: [first, ...rest] }
    : { type: 'page', page };
}

/** The host's own storage or asset library. Both parts are optional. */
export type MediaAdapter = {
  accept?: string;
  maxBytes?: number;
  upload?: (
    file: File,
    signal: AbortSignal,
    progress: (percent: number) => void,
  ) => Promise<string>;
  select?: () => Promise<{ source: string; alt?: string } | undefined>;
};

export type StudioView = 'writing' | 'design' | 'journey' | 'logic' | 'preview';
