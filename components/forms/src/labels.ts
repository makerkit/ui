// Labels as staff read them. A question, a heading or a paragraph can show an
// earlier answer. Stack stores it in plain text as `{{question}}`, or as
// `{{question|text}}` with the text for respondents who skipped it.
import { listFields, type Definition } from '@makerkit/forms-core';

export type RecallPart =
  | { type: 'text'; text: string }
  /** `raw` is what the document stores. Offsets into the text count it. */
  | { type: 'answer'; id: string; fallback: string; raw: string };

const token = /\{\{([^{}|]+)(?:\|([^{}]*))?\}\}/g;

export const answerToken = (id: string, fallback = '') =>
  '{{' + id + (fallback && '|' + fallback.replace(/[{}|]/g, '')) + '}}';

export function recallParts(text: string): Array<RecallPart> {
  const parts: Array<RecallPart> = [];
  let at = 0;

  for (const match of text.matchAll(token)) {
    if (match.index > at) {
      parts.push({ type: 'text', text: text.slice(at, match.index) });
    }

    parts.push({
      type: 'answer',
      id: match[1]!.trim(),
      fallback: match[2] ?? '',
      raw: match[0],
    });

    at = match.index + match[0].length;
  }

  if (at < text.length) {
    parts.push({ type: 'text', text: text.slice(at) });
  }

  return parts;
}

/** The questions whose answers this text shows. */
export const recalled = (text: string) =>
  text.includes('{{')
    ? recallParts(text).flatMap((p) => (p.type === 'answer' ? [p.id] : []))
    : [];

/**
 * Text with the name of every question it shows, for authors and reviewers.
 * It never holds an answer, so a redacted one cannot appear in a title.
 */
export function plainLabel(
  definition: Definition,
  text: string,
  depth = 0,
): string {
  if (!text.includes('{{')) {
    return text;
  }

  const fields = listFields(definition);

  return recallParts(text)
    .map((part) => {
      if (part.type === 'text') {
        return part.text;
      }

      const label = fields.find((f) => f.id === part.id)?.label;

      if (label === undefined) {
        return part.raw;
      }
      // A question can show an answer whose own title shows another one.
      return depth < 3 ? plainLabel(definition, label, depth + 1) : '…';
    })
    .join('');
}
