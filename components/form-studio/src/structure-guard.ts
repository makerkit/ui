import type { EditorDocument } from '@kit/editor/model';
import {
  flattenBlocks,
  type CustomFields,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import { MAX_COLUMNS, type Placed } from './arrange';
import type {
  BlockRef,
  Destination,
  DocumentSelection,
  EditPlan,
  TextPoint,
} from './contracts';
import type { FragmentData } from './fragments';
import type { Property, Sharing } from './linked';
import type { Tool } from './model';
import type { StudioDocument } from './studio-document';
import { trail } from './tree';
import { refuse, unlock, type Refusal, type Workspace } from './workspace';

export type TextRow = {
  page: string;
  id: string;
  type: 'heading' | 'paragraph';
  rich: EditorDocument;
  /** Create the line here, keeping the given ID. */
  to?: Destination;
};

export type Structure = {
  /** Cheap enough to call for every candidate while a pointer moves. */
  canPlace(blocks: ReadonlyArray<BlockRef>, to: Destination): EditPlan;
  move(blocks: ReadonlyArray<BlockRef>, to: Destination): EditPlan;
  /** Fresh IDs for blocks and questions. Option IDs stay with their question. */
  insert(content: FragmentData, to: Destination): EditPlan;
  /** Swap the selection for other content in one step, for typing or pasting
   * over a range, and for the slash menu replacing an empty line. */
  replace(selection: DocumentSelection, content: FragmentData): EditPlan;
  remove(blocks: ReadonlyArray<BlockRef>): EditPlan;
  duplicate(blocks: ReadonlyArray<BlockRef>): EditPlan;
  /** A second copy of a section that follows every change, with its own
   * questions and answers. `duplicate` makes an independent one. */
  link(section: BlockRef): EditPlan;
  /** Stop following the other copies. Design, content and answers stay. */
  detach(section: BlockRef): EditPlan;
  /** Let this copy keep some settings to itself. */
  override(block: BlockRef, properties: ReadonlyArray<Property>): EditPlan;
  /** Follow the other copies again, for some settings of a block or, without
   * `properties`, for everything in it. */
  reset(block: BlockRef, properties?: ReadonlyArray<Property>): EditPlan;
  sharing(block: BlockRef, property: Property): Sharing;
  wrap(blocks: ReadonlyArray<BlockRef>, as: 'section' | 'columns'): EditPlan;
  /** Leave the contents where they are and drop the container around them. */
  unwrap(container: BlockRef): EditPlan;
  addColumn(grid: BlockRef, before?: string): EditPlan;
  /** The contents join the column beside it. Use `remove` to delete them. */
  removeColumn(column: BlockRef): EditPlan;
  /** Enter. Exits an empty line at the end of a container one level up. */
  split(at: TextPoint): EditPlan;
  /** Backspace at the start, or Delete at the end, of a block. Refuses without
   * a reason when only the caret should move. */
  merge(at: TextPoint, direction: 'back' | 'forward'): EditPlan;
  removeRange(selection: DocumentSelection): EditPlan;
  /** Everything after the point, or from the block on, moves to a new page. */
  splitPage(at: TextPoint | BlockRef): EditPlan;
  mergePage(page: string, into: 'previous' | 'next'): EditPlan;
  /** `loses` names settings the new type cannot keep. */
  turnInto(block: BlockRef, into: Tool | 'paragraph' | 'heading'): EditPlan;
  /** Store typed text. Empty text keeps the line and its ID. */
  write(rows: ReadonlyArray<TextRow>): EditPlan;
  /** The selection as portable content, or undefined when it holds nothing. */
  copy(selection: DocumentSelection): FragmentData | undefined;
};

export type { Property, Sharing };

export type CreateStructure = (
  document: StudioDocument,
  extensions: CustomFields,
  /** This form's ID. Content from another form gets stricter checks. */
  origin: string,
) => Structure;

export const NESTED = 'Linked sections can’t go inside each other.';

export const WIDE = 'A row can have up to ' + MAX_COLUMNS + ' columns.';

export const failed = (
  result: Extract<Placed, { reason: string }>,
): Refusal => ({
  ok: false,
  ...result,
});

/** Locked content neither moves nor accepts anything. */
export function guard(
  work: Workspace,
  groups: ReadonlyArray<{ page: string; blocks: ReadonlyArray<Block> }>,
  to?: Destination,
): Refusal | undefined {
  for (const { page, blocks } of groups) {
    for (const block of blocks) {
      const found = work.locked(page, block.id, true);

      if (found) {
        return unlock(found);
      }
    }
  }

  if (!to) {
    return;
  }

  const found = work.locked(to.page, to.parent);

  if (found) {
    return unlock(found);
  }

  const at = to.parent ?? to.beside?.id;

  const nested =
    at &&
    trail(work.roots(to.page), at).some((b) => b.component) &&
    groups.some(({ blocks }) =>
      flattenBlocks([...blocks]).some((b) => b.component),
    );

  return nested ? refuse(NESTED) : undefined;
}
