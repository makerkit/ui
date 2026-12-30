// Where typing continues after an edit.
import { flattenBlocks, type FormLayoutBlock as Block } from '@kit/forms/model';

import { blocks, caret, type DocumentSelection } from './contracts';
import { findBlock } from './tree';
import { isText, type Workspace } from './workspace';

/** Text, a question label or an empty container that takes the first line. */
function editable(block: Block) {
  return flattenBlocks([block]).filter(
    (b) => isText(b) || b.field || (b.kind === 'group' && !b.children?.length),
  );
}

export function caretAt(
  work: Workspace,
  page: string,
  { block, edge }: { block: Block; edge: 'start' | 'end' },
): DocumentSelection {
  const leaf = editable(block).at(edge === 'start' ? 0 : -1);

  if (!leaf) {
    return blocks(page, [block.id]);
  }

  const { id } = leaf;
  let offset = 0;

  if (edge === 'end' && leaf.field) {
    offset = work.field(leaf.field)?.label.length ?? 0;
  } else if (edge === 'end' && leaf.kind !== 'group') {
    offset = work.length(page, leaf);
  }

  return caret({ page, id, part: leaf.field ? 'label' : 'text', offset });
}

/** One new block starts with typing in it, several continue after the last. */
export function caretInNew(
  work: Workspace,
  page: string,
  ids: ReadonlyArray<string>,
): DocumentSelection {
  const last = findBlock(work.roots(page), ids.at(-1) ?? '');

  if (!last) {
    return { type: 'page', page };
  }

  const [first] = editable(last);

  return caretAt(work, page, {
    block: ids.length > 1 ? last : (first ?? last),
    edge: 'end',
  });
}
