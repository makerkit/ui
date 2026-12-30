'use client';
import {
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react';

import type { BlockRef, FieldPath, Part } from './contracts';
import { plainLabel } from './labels';
import { isSampleOption } from './naming';
import { useWriting } from './writing-context';
import type { FieldChange } from './writing-fields';
import { controlKeys } from './writing-keys';
import {
  connect,
  piecesOf,
  rewrite,
  shownOf,
  toRaw,
  toShown,
  type Piece,
} from './writing-recall';

/** The copy after the control gives it its height at any width. */
export const growing =
  'inline-grid max-w-full min-w-0 align-top after:invisible after:col-start-1 after:row-start-1 after:[overflow-wrap:anywhere] after:whitespace-pre-wrap after:content-[attr(data-value)_"_"] [&>textarea]:col-start-1 [&>textarea]:row-start-1';

export const controlText =
  'm-0 block h-full w-0 min-w-full resize-none overflow-hidden border-0 bg-transparent p-0 [letter-spacing:inherit] [overflow-wrap:anywhere] text-inherit outline-none [font:inherit]';

/** Text on its way to the store, shown until it arrives there. */
export function useDraft(value: string) {
  const session = useWriting();
  const [draft, set] = useState<string>();
  const [stored, store] = useState(value);
  const [sent, send] = useState<string>();

  // Something else replaced it, such as an undo or a linked copy.
  if (stored !== value) {
    store(value);

    if (draft !== undefined && value !== sent) {
      set(undefined);
    }
  }

  return {
    text: draft ?? value,
    reset: () => set(undefined),
    write: (next: string, change?: Omit<FieldChange, 'settled'>) => {
      set(next);

      if (!change) {
        return;
      }

      send(next);

      session.type({
        ...change,
        // The store has it or refused it, so from here on it decides. An undo
        // can follow so fast that the value never seems to change.
        settled: () => set((now) => (now === next ? undefined : now)),
      });
    },
  };
}

/**
 * A native text control inside a question. It grows with its text and keeps
 * the browser's own caret, spelling, input methods and accessibility.
 */
export function WritingText({
  at,
  path,
  part,
  value,
  label,
  placeholder,
  required,
  className = '',
  change,
  onKey,
  onPaste,
  onEmptyBlur,
  after,
}: {
  at: BlockRef;
  path: FieldPath;
  part: Part;
  value: string;
  label: string;
  placeholder?: string;
  /** The form cannot store it empty. An emptied one returns as the author
   * found it, with this message. */
  required?: (label: string) => string;
  className?: string;
  change: (text: string) => Pick<FieldChange, 'field' | 'style'>;
  /** Return true when the key was handled. */
  onKey?: (e: KeyboardEvent<HTMLTextAreaElement>) => boolean;
  onPaste?: (e: ClipboardEvent<HTMLTextAreaElement>) => void;
  /** It was empty when the author came, and still is. */
  onEmptyBlur?: () => void;
  /** An option that joins the form once it has a name, and the ID of the one
   * it will follow. */
  after?: string | undefined;
}) {
  const session = useWriting();
  const { text, reset, write } = useDraft(value);
  const entered = useRef(value);
  const pressed = useRef(false);
  const sample = part.startsWith('choice:') && isSampleOption(value);

  const control = useRef<HTMLTextAreaElement>(null);
  /** Where the caret goes once the text it belongs in is drawn. */
  const caret = useRef<number>(undefined);

  // Only a title can show an earlier answer.
  const pieces: ReadonlyArray<Piece> =
    part === 'label' && text.includes('{{')
      ? piecesOf(session.store.get().definition, text)
      : [{ raw: text, shown: text, answer: false }];

  function send(next: string) {
    write(next, {
      key: JSON.stringify([at.page, at.id, path, part]),
      ref: at,
      path,
      ...change(next),
    });
  }

  const shown = shownOf(pieces);

  useLayoutEffect(() => {
    const el = control.current;

    if (!el || part !== 'label') {
      return;
    }

    connect(el, {
      pieces,
      insert(from, to, raw) {
        const start = toRaw(pieces, from);
        caret.current = start + raw.length;
        send(text.slice(0, start) + raw + text.slice(toRaw(pieces, to)));
      },
    });

    if (caret.current === undefined) {
      return;
    }

    const at = toShown(pieces, caret.current);
    caret.current = undefined;
    el.setSelectionRange(at, at);
  });

  // After the title is connected, since a caret is stored as an offset in the
  // text of the form.
  useLayoutEffect(() => session.answerWanted());

  return (
    <span
      data-value={shown || placeholder || ' '}
      className={growing + ' ' + className}
    >
      {pieces.some((p) => p.answer) && (
        <span
          aria-hidden
          className="pointer-events-none col-start-1 row-start-1 [overflow-wrap:anywhere] whitespace-pre-wrap text-transparent"
        >
          {pieces.map((piece, i) =>
            piece.answer ? (
              <span
                key={i}
                data-recall=""
                className="bg-primary/10 rounded box-decoration-clone"
              >
                {piece.shown}
              </span>
            ) : (
              piece.shown
            ),
          )}
        </span>
      )}
      <textarea
        ref={control}
        rows={1}
        data-part={part}
        data-path={JSON.stringify(path)}
        {...(part === 'label' && { 'data-question-label': '' })}
        aria-label={label}
        placeholder={placeholder}
        value={shown}
        className={
          'relative ' +
          controlText +
          ' placeholder:text-muted-foreground/70' +
          // Respondents see no hint here, so it only shows while editing.
          (part === 'placeholder'
            ? ' placeholder:opacity-0 group-focus-within/question:placeholder:opacity-100'
            : '')
        }
        onChange={(e) => {
          const typed = e.target.value;
          let next = typed;

          if (pieces.some((p) => p.answer)) {
            const edit = rewrite(pieces, typed);
            next = edit.raw;
            // Taking an answer away changes more than was typed. Anything else
            // leaves the caret, and a word being composed, to the browser.
            const { definition } = session.store.get();

            if (shownOf(piecesOf(definition, next)) !== typed) {
              caret.current = edit.at;
            }
          }

          if (required && !next.trim()) {
            write(next);
          } else {
            send(next);
          }
        }}
        {...(sample && { 'data-sample': '' })}
        {...(after && { 'data-after': after })}
        onFocus={() => {
          entered.current = value;
        }}
        onMouseDown={(e) => {
          pressed.current = document.activeElement !== e.currentTarget;
        }}
        onClick={(e) => {
          const { selectionStart, selectionEnd } = e.currentTarget;

          // The first click on an example takes all of it, to be replaced.
          if (sample && pressed.current && selectionStart === selectionEnd) {
            e.currentTarget.select();
          }

          pressed.current = false;
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || onKey?.(e)) {
            return;
          }

          controlKeys(session, e);
        }}
        onPaste={onPaste}
        onBlur={(e) => {
          // The window lost the focus, not this text.
          if (document.activeElement === e.target) {
            return;
          }

          if (e.target.value.trim()) {
            return;
          }

          if (required && entered.current) {
            const { current } = entered;
            // Letters deleted one by one have been stored on the way.
            if (value === current && !session.pending()) {
              reset();
            } else {
              send(current);
            }

            const studio = session.studio();
            studio.report(required(plainLabel(studio.definition, current)));
          } else {
            onEmptyBlur?.();
          }
        }}
      />
    </span>
  );
}
