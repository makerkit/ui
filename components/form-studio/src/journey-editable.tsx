'use client';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';

import { fromText, type EditorDocument } from '@kit/editor/model';
import { RichText } from '@kit/editor/render';

import type { DocumentEdit, DocumentSelection } from './contracts';
import { useAnswers } from './journey-answers';
import {
  answerNode,
  aroundChips,
  difference,
  offsetIn,
  placeCaret,
  plainText,
  rawText,
  spliceDocument,
  visibleText,
  type Spot,
} from './journey-text';
import type { Studio } from './model';
import { answerToken, plainLabel, recallParts } from './recall';
import { retype } from './rich-text';

const editing = '[data-spot]';

export function spotElement(root: ParentNode | null, key: string) {
  return Array.from(root?.querySelectorAll<HTMLElement>(editing) ?? []).find(
    (el) => el.dataset.spot === key,
  );
}

/** The DOM caret, when it is inside one of the editable texts. */
export function domCaret(root: HTMLElement | null) {
  const selection = window.getSelection();

  if (!root || !selection?.anchorNode || !selection.focusNode) {
    return;
  }

  const { anchorNode, focusNode, anchorOffset, focusOffset } = selection;

  const el = (
    focusNode instanceof Element ? focusNode : focusNode.parentElement
  )?.closest<HTMLElement>(editing);

  if (!el || !root.contains(el)) {
    return;
  }

  const focus = offsetIn(el, focusNode, focusOffset);

  return {
    el,
    key: el.dataset.spot!,
    focus,
    anchor: el.contains(anchorNode)
      ? offsetIn(el, anchorNode, anchorOffset)
      : focus,
  };
}

const chip = 'rounded bg-primary/10 px-0.5 font-medium text-primary';

/** Plain text with a chip for every answer it shows. */
function draw(el: HTMLElement, text: string, name: (raw: string) => string) {
  el.replaceChildren(
    ...recallParts(text).map((part) => {
      if (part.type === 'text') {
        return document.createTextNode(part.text);
      }

      const label = name(part.raw);
      // Braces around anything else are the author's own text.
      if (label === part.raw) {
        return document.createTextNode(part.raw);
      }

      const mark = document.createElement('span');
      mark.dataset.token = part.raw;
      mark.contentEditable = 'false';
      mark.className = chip;
      mark.textContent = '@' + label;
      return mark;
    }),
  );
}

/** Text edited on the element respondents read. The document stays the only
 * copy: each input is planned from it, committed, and rendered back. */
export function Editable({
  studio: s,
  spot,
  label,
  value,
  rich,
  richClass,
  required,
  answers,
  formats,
  empty,
  multiline = false,
  placeholder = '',
  faint = false,
  className = '',
  change,
  onEnter,
  onLines,
  onErase,
  onKeyDown,
}: {
  studio: Studio;
  spot: Spot;
  label: string;
  value: string;
  rich?: EditorDocument | undefined;
  richClass?: string;
  /** Cannot be saved empty. The text the author found returns when they leave,
   * and this says why. */
  required?: (kept: string) => string;
  /** Typing `@` offers the answers given before this block. */
  answers?: { page: string; block: string };
  /** Answers need formatted text here. A question label stores them as text. */
  formats?: 'heading' | 'paragraph';
  /** Instead of `required`: what to do when the author leaves it empty. */
  empty?: () => void;
  multiline?: boolean;
  placeholder?: string;
  /** Show the placeholder as a hint instead of as inherited text. */
  faint?: boolean;
  className?: string;
  change: (text: string, rich?: EditorDocument) => DocumentEdit;
  onEnter?: () => void;
  /** Several pasted lines. Return true when they were handled. */
  onLines?: (lines: Array<string>) => boolean;
  /** Backspace at the start. */
  onErase?: () => void;
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const composing = useRef(false);
  const composed = useRef('');
  // Undo takes back one run of typing. Moving the caret starts another.
  const run = useRef({ id: 0, at: -1 });
  // An empty required text is shown while typing but never committed.
  const [cleared, clear] = useState(false);
  const shown = cleared ? '' : value;
  const entered = useRef(value);
  const kept = !!required || !!empty;
  // The browser needs a second line break to show an empty last line.
  const drawn = shown.endsWith('\n') ? shown + '\n' : shown;
  const plain = !rich || cleared;

  function read() {
    const text = ref.current ? rawText(ref.current) : '';

    return shown.endsWith('\n') && text.endsWith('\n\n')
      ? text.slice(0, -1)
      : text;
  }

  useLayoutEffect(() => {
    const el = ref.current;

    if (!plain || !el || composing.current) {
      return;
    }

    const name = (raw: string) => plainLabel(s.definition, raw);
    // Renaming a question changes what its chips say.
    const stale = [...el.querySelectorAll<HTMLElement>('[data-token]')].some(
      (mark) => mark.textContent !== '@' + name(mark.dataset.token!),
    );

    if (stale || rawText(el) !== drawn) {
      draw(el, drawn, name);
    }
  });

  const menu = useAnswers({
    studio: s,
    text: ref,
    at: answers,
    insert({ id, label }, from, to) {
      // Taking an answer back is an undo step of its own.
      run.current.at = -1;

      if (!formats) {
        act.current.replace(from, to, { insert: answerToken(id) });
        run.current.at = -1;
        return;
      }

      // The first answer turns the text into formatted text.
      const base = rich ?? retype(fromText(shown), formats);

      const doc = spliceDocument(base, from, {
        to,
        insert: answerNode(id, label),
      });

      const at = from + label.length + 1;

      s.commit({
        ...change(plainText(doc), doc),
        selection: spot.select(at, at),
      });
    },
  });

  function replace(
    from: number,
    to: number,
    {
      insert,
      before,
    }: { insert: string; before?: DocumentSelection | undefined },
  ) {
    const doc =
      rich && !cleared ? spliceDocument(rich, from, { to, insert }) : undefined;

    const text = doc
      ? plainText(doc)
      : shown.slice(0, from) + insert + shown.slice(to);

    if (kept && !text.trim()) {
      clear(true);
      menu.close();
      return;
    }

    const at = from + insert.length;

    if (run.current.at !== to) {
      run.current = { id: run.current.id + 1, at };
    } else {
      run.current.at = at;
    }

    const ok = s.commit({
      ...change(text, doc),
      selection: spot.select(at, at),
      typing: ['journey', spot.key, run.current.id].join(':'),
      ...(before && { from: before }),
    });

    if (ok) {
      clear(false);
      menu.read(text.slice(0, at), insert);
    }
    // Put back what the draft refused, with the caret where it was.
    else if (ref.current) {
      if (plain) {
        draw(ref.current, drawn, (raw) => plainLabel(s.definition, raw));
      }

      placeCaret(ref.current, from, to);
    }
  }

  function settle() {
    composing.current = false;
    const before = plain ? shown : composed.current;
    const text = plain ? read() : visibleText(ref.current!);

    if (text === before) {
      return;
    }

    const { from, to, insert } = difference(before, text);
    replace(from, to, { insert });
  }

  const act = useRef({ replace, settle });

  useLayoutEffect(() => {
    act.current = { replace, settle };
  });

  const lines = useRef(onLines);

  useLayoutEffect(() => {
    lines.current = onLines;
  });

  const erase = useRef(onErase);

  useLayoutEffect(() => {
    erase.current = onErase;
  });

  useEffect(() => {
    const el = ref.current!;

    function input(e: InputEvent) {
      if (e.isComposing || e.inputType.includes('Composition')) {
        return;
      }

      e.preventDefault();

      if (/^(format|history)/.test(e.inputType)) {
        return;
      }

      const range = e.getTargetRanges()[0];
      const caret = domCaret(el.parentElement);

      if (!range || !caret) {
        return;
      }

      const from = offsetIn(el, range.startContainer, range.startOffset);
      const to = offsetIn(el, range.endContainer, range.endOffset);
      const before = spot.select(caret.anchor, caret.focus);

      if (e.inputType.startsWith('delete')) {
        const whole = aroundChips(el, from, {
          to,
          backward: e.inputType.endsWith('Backward'),
        });

        if (whole.from !== whole.to) {
          act.current.replace(whole.from, whole.to, { insert: '', before });
        } else if (from !== to) {
          act.current.replace(from, to, { insert: '', before });
        } else if (!from && e.inputType.endsWith('Backward')) {
          erase.current?.();
        }

        return;
      }

      let text = e.data ?? e.dataTransfer?.getData('text/plain') ?? '';

      if (/^insert(LineBreak|Paragraph)$/.test(e.inputType)) {
        text = '\n';
      }

      text = text.replaceAll('\r', '');

      if (e.inputType.startsWith('insertFrom')) {
        const rows = text
          .split('\n')
          .map((row) => row.trim())
          .filter(Boolean);

        if (rows.length > 1 && lines.current?.(rows)) {
          return;
        }

        text = text.replace(/\n+$/, '');
      }

      if (!multiline) {
        text = text.replace(/\s*\n\s*/g, ' ');
      }

      if (text || from !== to) {
        act.current.replace(from, to, { insert: text, before });
      }
    }

    el.addEventListener('beforeinput', input);
    return () => el.removeEventListener('beforeinput', input);
  }, [spot, multiline]);

  // Undo, saving and changing mode must include a word still being composed.
  useEffect(
    () =>
      s.store.writer(() => {
        if (composing.current) {
          act.current.settle();
        }
      }),
    [s.store],
  );

  /** An empty text was never saved, so the last letters are still stored. */
  function leave() {
    clear(false);

    if (empty) {
      return empty();
    }

    if (!required) {
      return;
    }

    const text = entered.current;

    if (text !== value) {
      s.commit(change(text));
    }

    s.report(required(plainLabel(s.definition, text)));
  }

  const field = (
    <span
      ref={ref}
      data-spot={spot.key}
      role="textbox"
      aria-label={label}
      aria-multiline={multiline || undefined}
      aria-required={!!required || undefined}
      tabIndex={0}
      // Chromium reports no target ranges for `plaintext-only`. Formatting
      // commands are refused below instead.
      contentEditable
      suppressContentEditableWarning
      spellCheck
      data-placeholder={placeholder}
      className={
        'cursor-text rounded-sm whitespace-pre-wrap outline-none empty:before:pointer-events-none empty:before:content-[attr(data-placeholder)] hover:bg-indigo-500/5 focus:bg-indigo-500/8 ' +
        (faint ? 'empty:before:opacity-50 ' : '') +
        (plain ? '' : 'block ') +
        className
      }
      onClick={(e) => e.stopPropagation()}
      onCompositionStart={(e) => {
        composing.current = true;
        composed.current = visibleText(e.currentTarget);
      }}
      onCompositionEnd={settle}
      onInput={() => {
        if (!composing.current && plain) {
          settle();
        }
      }}
      onFocus={() => {
        entered.current = value;
      }}
      onMouseDown={menu.close}
      onBlur={() => {
        if (composing.current) {
          settle();
        }
        // Another window took the focus, not another control.
        if (document.activeElement === ref.current) {
          return;
        }

        menu.close();

        if (cleared) {
          leave();
        }
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || menu.keys(e)) {
          return;
        }

        onKeyDown?.(e);

        if (e.defaultPrevented) {
          return;
        }

        if (e.key === 'Enter' && !(e.shiftKey && multiline)) {
          e.preventDefault();
          onEnter?.();
        }
      }}
    >
      {plain ? undefined : (
        <RichText
          value={rich}
          {...(richClass && { className: richClass })}
          renderMention={(ref) => {
            const text = ref.trigger + ref.label;
            const token = answerToken(ref.id);
            const name = plainLabel(s.definition, token);

            return (
              <span data-token={text} contentEditable={false} className={chip}>
                {ref.entityType === 'answer' && name !== token
                  ? ref.trigger + name
                  : text}
              </span>
            );
          }}
          fallback={value}
        />
      )}
    </span>
  );

  return (
    <>
      {field}
      {menu.menu}
    </>
  );
}
