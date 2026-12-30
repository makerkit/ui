// A question title is a native text control, which can only show plain text.
// The form stores an earlier answer as `{{question}}`, the control shows the
// name of that question, and everything that crosses between them maps here.
import type { FlowDefinition } from '@kit/forms/model';

import { plainLabel, recallParts } from './labels';

export type Piece = { raw: string; shown: string; answer: boolean };

export const piecesOf = (
  definition: FlowDefinition,
  text: string,
): Array<Piece> =>
  recallParts(text).map((part) =>
    part.type === 'text'
      ? { raw: part.text, shown: part.text, answer: false }
      : {
          raw: part.raw,
          shown: '@' + plainLabel(definition, part.raw),
          answer: true,
        },
  );

export const shownOf = (pieces: ReadonlyArray<Piece>) =>
  pieces.map((p) => p.shown).join('');

/** An offset in the shown text as one in the stored text. An answer is one
 * thing, so a position inside it is its start or its end. */
export function toRaw(
  pieces: ReadonlyArray<Piece>,
  offset: number,
  edge: 'start' | 'end' = 'end',
) {
  let raw = 0;
  let left = offset;

  for (const piece of pieces) {
    if (left <= 0) {
      return raw;
    }

    if (left < piece.shown.length) {
      if (!piece.answer) {
        return raw + left;
      }

      return edge === 'start' ? raw : raw + piece.raw.length;
    }

    raw += piece.raw.length;
    left -= piece.shown.length;
  }

  return raw;
}

export function toShown(pieces: ReadonlyArray<Piece>, offset: number) {
  let shown = 0;
  let left = offset;

  for (const piece of pieces) {
    if (left < piece.raw.length) {
      if (!piece.answer) {
        return shown + left;
      }

      return left > 0 ? shown + piece.shown.length : shown;
    }

    shown += piece.shown.length;
    left -= piece.raw.length;
  }

  return shown;
}

/** The stored text after the shown one was edited. A change that reaches into
 * an answer takes all of it away. Typing inside one continues after it. */
export function rewrite(pieces: ReadonlyArray<Piece>, next: string) {
  const shown = shownOf(pieces);
  const raw = pieces.map((p) => p.raw).join('');
  const shorter = Math.min(shown.length, next.length);
  let from = 0;

  while (from < shorter && shown[from] === next[from]) {
    from++;
  }

  let end = 0;

  while (
    end < shorter - from &&
    shown[shown.length - 1 - end] === next[next.length - 1 - end]
  ) {
    end++;
  }

  const to = shown.length - end;
  const text = next.slice(from, next.length - end);
  const start = toRaw(pieces, from, from === to ? 'end' : 'start');
  const stop = toRaw(pieces, to);

  return {
    raw: raw.slice(0, start) + text + raw.slice(stop),
    /** Where the caret belongs in the stored text. */
    at: start + text.length,
  };
}

type Control = {
  pieces: ReadonlyArray<Piece>;
  /** Put stored text in the place of a range of the shown text. */
  insert: (from: number, to: number, raw: string) => void;
};

const controls = new WeakMap<Element, Control>();

export function connect(el: Element, control: Control) {
  controls.set(el, control);
}

export const controlOf = (el: Element) => controls.get(el);

export const rawAt = (el: Element, offset: number) => {
  const pieces = controls.get(el)?.pieces;
  return pieces ? toRaw(pieces, offset) : offset;
};

export const shownAt = (el: Element, offset: number) => {
  const pieces = controls.get(el)?.pieces;
  return pieces ? toShown(pieces, offset) : offset;
};
