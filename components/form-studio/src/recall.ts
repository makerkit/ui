// Earlier answers an author can show inside a question or a text.
import { plainLabel } from './labels';
import { documentPage, type StudioDocument } from './studio-document';

export * from './labels';

const unreadable = new Set(['lookup', 'multi_lookup', 'attachment', 'repeat']);

/** Questions a respondent has passed before reaching a block, latest last. */
export function answersBefore(
  doc: StudioDocument,
  page: string,
  {
    block,
    query = '',
  }: { block: string | undefined; query?: string | undefined },
) {
  const words = query.trim().toLowerCase();
  const list: Array<{ id: string; label: string }> = [];

  for (const step of doc.definition.steps) {
    const { all, fields } = documentPage(step, doc.presentation);

    for (const b of all) {
      if (step.id === page && b.id === block) {
        return list;
      }

      const field = b.field && fields.get(b.field);

      if (
        !field ||
        unreadable.has(field.type) ||
        (field.type === 'custom' && !('projection' in field))
      ) {
        continue;
      }

      const label = plainLabel(doc.definition, field.label);

      if (label.toLowerCase().includes(words)) {
        list.push({ id: field.id, label });
      }
    }

    if (step.id === page) {
      return list;
    }
  }

  return list;
}
