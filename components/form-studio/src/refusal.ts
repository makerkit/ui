// Why an edit cannot be made, in the author's words. Never an ID or a path.
import type { CustomFields, FlowField } from '@kit/forms/model';

import { brokenRule, quote } from './dependencies';
import { endingName } from './diagnostics';
import { plainLabel } from './labels';
import { title, type StudioCommand } from './model';
import { nameOf } from './names';
import type { StudioDocument } from './studio-document';

export type Issues = ReadonlyArray<{
  readonly code: string;
  readonly path: ReadonlyArray<string>;
  readonly reason?: string;
}>;

/** Every page with its questions, in the order the commands would leave them. */
function reorder(doc: StudioDocument, commands: ReadonlyArray<StudioCommand>) {
  let pages = doc.definition.steps.map((s) => ({
    id: s.id,
    fields: s.fields.map((f) => f.id),
  }));

  const insert = <T>(list: Array<T>, item: T, at: number) =>
    list.splice(at < 0 ? list.length : at, 0, item);

  for (const c of commands) {
    if (c.type === 'step.remove') {
      pages = pages.filter((p) => p.id !== c.stepId);
    }

    if (c.type === 'step.insert') {
      insert(
        pages,
        { id: c.step.id, fields: c.step.fields.map((f) => f.id) },
        pages.findIndex((p) => p.id === c.before),
      );
    }

    if (c.type === 'step.move') {
      const page = pages.find((p) => p.id === c.stepId);

      if (!page) {
        continue;
      }

      pages = pages.filter((p) => p !== page);

      insert(
        pages,
        page,
        pages.findIndex((p) => p.id === c.before),
      );
    }

    // Questions inside a repeating group follow their own order.
    if (c.type === 'field.remove' && !c.target.groups?.length) {
      for (const page of pages) {
        if (page.id === c.target.stepId) {
          page.fields = page.fields.filter((id) => id !== c.target.fieldId);
        }
      }
    }
  }

  return pages;
}

export function explain(
  doc: StudioDocument,
  commands: ReadonlyArray<StudioCommand>,
  { issues, extensions }: { issues: Issues; extensions: CustomFields },
): string {
  const fields = new Map(
    doc.definition.steps.flatMap((s) => s.fields.map((f) => [f.id, f])),
  );

  const label = (f: FlowField) => quote(plainLabel(doc.definition, f.label));

  for (const { code, path } of issues) {
    if (code === 'missing_answer') {
      const [page, block, answer] = path;
      const target = fields.get(answer!);
      const step = doc.definition.steps.find((s) => s.id === page);

      const place =
        nameOf(doc, page!, block!) || (step ? title(step, doc.definition) : '');

      // Endings belong to no page.
      const who = step
        ? quote(place, 'This text')
        : 'The ending ' + quote(endingName(doc, block));

      return target
        ? `${who} shows the answer to ${label(target)}, which has to ${step ? 'stay before it' : 'stay in this form'}.`
        : `${who} shows an answer that isn’t in this form.`;
    }

    if (path.length === 1 && path[0] === 'steps') {
      return 'A form needs at least one page.';
    }
  }

  const pages = reorder(doc, commands);
  const rule = brokenRule(doc, pages, { fields, extensions });

  if (rule) {
    return rule;
  }

  for (const { path } of issues) {
    if (path[0] !== 'steps' || path[2] !== 'fields') {
      continue;
    }

    const id = pages[Number(path[1])]?.fields[Number(path[3])];
    const field = id === undefined ? undefined : fields.get(id);

    if (field) {
      return `These settings of ${label(field)} don’t work together. Check its limits and rules.`;
    }
  }

  if (issues.some(({ path }) => path[2] === 'branches' && path[4] === 'to')) {
    return 'A branch can only lead to a later page. Change that branch first.';
  }

  return 'A rule or setting on this form depends on this. Change it first.';
}
