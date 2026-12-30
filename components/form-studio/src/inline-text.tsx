'use client';
import {
  useEffect,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
} from 'react';
import { flushSync } from 'react-dom';

import { useAnswers } from './journey-answers';
import { answerToken } from './labels';
import { Mirror } from './mirror';
import type { Studio, FlowDefinition } from './model';
import {
  connect,
  piecesOf,
  rewrite,
  shownOf,
  toRaw,
  toShown,
  type Piece,
} from './writing-recall';

/** Text a form cannot be without. It may be empty while the caret is in it;
 * leaving brings back what it said when the author came. */
export function InlineText({
  value,
  write,
  required,
  sample = false,
  onEmptyBackspace,
  buffered,
  definition,
  answers,
  ...props
}: Omit<ComponentProps<'textarea'>, 'value' | 'onChange' | 'required'> & {
  value: string;
  write: (text: string) => void;
  /** Says why the old text is back. */
  required: (kept: string) => void;
  /** Nobody has named it yet, so typing replaces it. */
  sample?: boolean;
  /** Removes the whole block. False when it had to stay. */
  onEmptyBackspace?: (e: KeyboardEvent<HTMLTextAreaElement>) => boolean;
  buffered?: boolean;
  /** Given where earlier answers can show inside the text. The form stores a
   * token for them, an author sees the name of the question. */
  definition?: FlowDefinition;
  /** Typing `@` offers the answers given before this block. */
  answers?: { studio: Studio; page: string; block: string } | undefined;
}) {
  const mirror = useContext(Mirror);
  const [buffer, set] = useState<string>();
  const pending = useRef<() => void>(undefined);
  // Letters deleted one by one are stored before the text is empty.
  const entered = useRef(value);
  const removing = useRef(false);
  const fresh = useRef(false);

  const control = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<number>(undefined);
  const text = buffer ?? value;

  const pieces: ReadonlyArray<Piece> = definition
    ? piecesOf(definition, text)
    : [{ raw: text, shown: text, answer: false }];

  const shown = shownOf(pieces);

  /** Stored text in the place of a range of the shown text. */
  function insert(from: number, to: number, raw: string) {
    const start = toRaw(pieces, from);
    caret.current = start + raw.length;
    pending.current = undefined;
    set(undefined);
    write(text.slice(0, start) + raw + text.slice(toRaw(pieces, to)));
  }

  const menu = useAnswers({
    studio: answers?.studio,
    text: control,
    at: answers,
    insert: ({ id }, from, to) => insert(from, to, answerToken(id)),
  });

  useLayoutEffect(() => {
    const el = control.current;

    if (!el || !definition) {
      return;
    }

    connect(el, { pieces, insert });

    if (caret.current === undefined) {
      return;
    }

    const at = toShown(pieces, caret.current);
    caret.current = undefined;
    el.setSelectionRange(at, at);
  });

  function flush() {
    pending.current?.();
    pending.current = undefined;
  }

  function restore() {
    set(undefined);

    if (entered.current !== value) {
      write(entered.current);
    }
  }

  useEffect(() => {
    if (!buffered || buffer === undefined) {
      return;
    }

    const timer = window.setTimeout(flush, 250);

    const commit = () => {
      if (pending.current) {
        flushSync(flush);
      }
    };

    function key(e: globalThis.KeyboardEvent) {
      if (
        e.key === 'Enter' ||
        e.key === '/' ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey
      ) {
        commit();
      }
    }

    window.addEventListener('keydown', key, true);
    window.addEventListener('pointerdown', commit, true);
    window.addEventListener('blur', commit);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('pointerdown', commit, true);
      window.removeEventListener('blur', commit);
    };
  }, [buffer, buffered]);

  const area = (
    <textarea
      ref={control}
      rows={1}
      readOnly={mirror}
      {...props}
      {...(mirror && { 'aria-label': undefined, tabIndex: -1 })}
      value={shown}
      onFocus={(e) => {
        // The window came back, not the author.
        if (buffer === undefined) {
          entered.current = value;
        }

        fresh.current = true;

        if (sample) {
          e.currentTarget.select();
        }

        props.onFocus?.(e);
      }}
      onClick={(e) => {
        // The click that opened it has just put a caret in it.
        if (sample && fresh.current) {
          e.currentTarget.select();
        }

        fresh.current = false;
        props.onClick?.(e);
      }}
      onKeyDown={(e) => {
        fresh.current = false;

        if (!e.nativeEvent.isComposing && menu.keys(e)) {
          return;
        }

        if (
          onEmptyBackspace &&
          e.key === 'Backspace' &&
          !e.nativeEvent.isComposing &&
          !e.currentTarget.value
        ) {
          removing.current = true;
          const gone = onEmptyBackspace(e);
          removing.current = false;

          if (!gone) {
            restore();
          }

          return;
        }

        props.onKeyDown?.(e);
      }}
      onBlur={(e) => {
        // The window lost the focus, not this text.
        if (document.activeElement === e.currentTarget) {
          return;
        }

        menu.close();
        flush();

        if (buffer?.trim() !== '' || removing.current) {
          return set(undefined);
        }

        restore();
        required(entered.current);
      }}
      onChange={(e) => {
        const typed = e.target.value;
        let text = typed;

        menu.read(
          typed.slice(0, e.target.selectionEnd),
          (e.nativeEvent as InputEvent).data ?? '',
        );

        if (definition && pieces.some((x) => x.answer)) {
          const edit = rewrite(pieces, typed);
          text = edit.raw;
          // Taking an answer away changes more than was typed. Anything else
          // leaves the caret, and a word being composed, to the browser.
          if (shownOf(piecesOf(definition, text)) !== typed) {
            caret.current = edit.at;
          }
        }

        pending.current = undefined;

        if (!text.trim()) {
          return set(text);
        }

        if (!buffered) {
          set(undefined);
        } else {
          set(text);

          pending.current = () => {
            set(undefined);
            write(text);
          };

          return;
        }

        write(text);
      }}
    />
  );

  if (!definition) {
    return area;
  }

  return (
    <span
      data-label-text=""
      className="inline-grid max-w-full align-top [&>*]:col-start-1 [&>*]:row-start-1"
    >
      {shown !== text && (
        <span
          aria-hidden
          className="pointer-events-none max-w-full wrap-break-word whitespace-pre-wrap text-transparent"
        >
          {pieces.map((piece, i) =>
            piece.answer ? (
              <span
                key={i}
                data-recall=""
                className="rounded bg-indigo-500/15 box-decoration-clone"
              >
                {piece.shown}
              </span>
            ) : (
              piece.shown
            ),
          )}
        </span>
      )}
      {area}
      {menu.menu}
    </span>
  );
}
