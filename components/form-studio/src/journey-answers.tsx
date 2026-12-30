'use client';
import { FileText } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import { createPortal } from 'react-dom';

import type { Studio } from './model';
import { answersBefore } from './recall';

type Answer = { id: string; label: string };
type Search = { from: number; query: string };

const typed = /(?:^|\s)@([^@\n]{0,40})$/;

/** The answers offered after `@`. Focus stays in the text, which announces
 * the chosen one. */
export function useAnswers({
  studio: s,
  text,
  at,
  insert,
}: {
  studio: Studio | undefined;
  text: RefObject<HTMLElement | null>;
  /** The page and block the text belongs to, when it can show answers. */
  at: { page: string; block: string } | undefined;
  insert: (answer: Answer, from: number, to: number) => void;
}) {
  const id = useId();
  const [search, look] = useState<Search>();
  const [active, focus] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  const items =
    s && search && at
      ? answersBefore(s.store.get(), at.page, {
          block: at.block,
          query: search.query,
        })
      : [];

  const shown = !!items.length;
  const index = Math.min(active, Math.max(0, items.length - 1));

  useLayoutEffect(() => {
    const el = text.current;

    if (!shown || !el) {
      return;
    }

    el.setAttribute('aria-controls', id);
    el.setAttribute('aria-activedescendant', id + index);

    list.current
      ?.querySelector('[aria-selected=true]')
      ?.scrollIntoView({ block: 'nearest' });

    return () => {
      el.removeAttribute('aria-controls');
      el.removeAttribute('aria-activedescendant');
    };
  }, [shown, index, id, text]);

  const close = () => look(undefined);

  function choose(answer: Answer | undefined) {
    if (!answer || !search) {
      return;
    }

    close();
    insert(answer, search.from, search.from + search.query.length + 1);
  }

  return {
    close,
    /** Read the text up to the caret after an edit. Only a typed `@` opens
     * the list, so an address in older text never does. */
    read(before: string, inserted: string) {
      if (!at || (!search && inserted !== '@')) {
        return;
      }

      const query = typed.exec(before)?.[1];

      if (query === undefined) {
        return close();
      }

      look({ from: before.length - query.length - 1, query });

      if (query !== search?.query) {
        focus(0);
      }
    },
    keys(e: KeyboardEvent): boolean {
      if (!search || !shown || e.metaKey || e.ctrlKey || e.altKey) {
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
          close();
        }

        return false;
      }

      const move = { ArrowDown: 1, ArrowUp: items.length - 1 }[e.key];

      if (move) {
        focus((index + move) % items.length);
      } else if (e.key === 'Escape') {
        close();
      } else if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey) {
        choose(items[index]);
      } else {
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
          close();
        }

        return false;
      }

      e.preventDefault();
      return true;
    },
    menu: shown && (
      <List
        id={id}
        ref={list}
        text={text}
        items={items}
        active={index}
        focus={focus}
        choose={choose}
      />
    ),
  };
}

function List({
  id,
  ref,
  text,
  items,
  active,
  focus,
  choose,
}: {
  id: string;
  ref: RefObject<HTMLDivElement | null>;
  text: RefObject<HTMLElement | null>;
  items: ReadonlyArray<Answer>;
  active: number;
  focus: (index: number) => void;
  choose: (answer: Answer) => void;
}) {
  const width = 256;

  // Measured once, so the list stays put while the search is typed.
  const [box] = useState(() => {
    const range = window.getSelection();
    const caret = range?.rangeCount ? range.getRangeAt(0) : undefined;
    const exact = caret?.getClientRects()[0];
    return exact ?? text.current!.getBoundingClientRect();
  });

  const below = window.innerHeight - box.bottom;
  const above = below < 220 && box.top > below;

  return createPortal(
    <div
      ref={ref}
      id={id}
      role="listbox"
      aria-label="Show an answer"
      className="bg-popover text-popover-foreground ring-foreground/10 fixed z-50 overflow-y-auto overscroll-contain rounded-lg p-1 text-sm shadow-md ring-1"
      style={{
        width,
        left: Math.max(
          8,
          Math.min(box.left - 8, window.innerWidth - width - 8),
        ),
        maxHeight: Math.min(320, (above ? box.top : below) - 16),
        ...(above
          ? { bottom: window.innerHeight - box.top + 6 }
          : { top: box.bottom + 6 }),
      }}
      onMouseDown={(e) => e.preventDefault()}
    >
      <span
        aria-hidden
        className="text-muted-foreground block px-2 pt-1.5 pb-1 text-[11px] font-medium"
      >
        Show an answer
      </span>
      {items.map((item, i) => (
        <div
          key={item.id}
          id={id + i}
          role="option"
          aria-selected={i === active}
          className="aria-selected:bg-muted flex cursor-default items-center gap-2.5 rounded-md px-2 py-1.5"
          onPointerMove={() => i !== active && focus(i)}
          onClick={() => choose(item)}
        >
          <FileText className="text-muted-foreground size-4 shrink-0" />
          <span className="truncate">{item.label}</span>
        </div>
      ))}
    </div>,
    document.body,
  );
}
