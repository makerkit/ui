// What an author would call a block. Never an ID or an internal kind.
import { isColumns, type FormLayoutBlock as Block } from '@kit/forms/model';

import { plainLabel } from './labels';
import { title } from './model';
import { documentPage, type StudioDocument } from './studio-document';
import { locate } from './tree';

const kinds = {
  group: 'Section',
  image: 'Image',
  divider: 'Divider',
  spacer: 'Space',
  slot: 'Text',
};

/** Older documents and new layouts store "Column 2" or "3 columns". Reading the
 * position instead keeps the label true after a move. */
const stock = /^(Column \d+|\d+ columns)$/;

/** The name an author gave a block, if any. */
export const givenName = (block: Block) =>
  block.name && !stock.test(block.name) ? block.name : undefined;

export function blockName(doc: StudioDocument, page: string, block: Block) {
  const given = givenName(block);

  if (given) {
    return given;
  }

  const step = doc.definition.steps.find((s) => s.id === page);

  if (!step) {
    return kinds[block.kind];
  }

  const found = documentPage(step, doc.presentation);
  const plain = (text: string) => plainLabel(doc.definition, text);

  if (block.field) {
    return plain(found.fields.get(block.field)?.label || 'Question');
  }

  if (block.kind === 'group') {
    const { styles } = doc.presentation.theme;

    if (isColumns(block, styles)) {
      return (block.children?.length ?? 0) + ' columns';
    }

    const { siblings, parent } = locate(found.roots, block.id) ?? {};
    const outer = parent && found.byId.get(parent);

    if (outer && isColumns(outer, styles)) {
      return 'Column ' + (siblings!.findIndex((b) => b.id === block.id) + 1);
    }
  }

  const copy = found.layout[found.index.get(block.id) ?? -1];

  if (copy && copy.type !== 'field' && copy.text) {
    return plain(copy.text);
  }

  return kinds[block.kind];
}

export function nameOf(doc: StudioDocument, page: string, id: string | null) {
  const step = doc.definition.steps.find((s) => s.id === page);

  if (!step) {
    return '';
  }

  if (id === null) {
    return title(step, doc.definition);
  }

  const block = documentPage(step, doc.presentation).byId.get(id);
  return block ? blockName(doc, page, block) : '';
}
