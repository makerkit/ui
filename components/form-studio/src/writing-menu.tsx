'use client';
import { FileText, Rows2, type LucideIcon } from 'lucide-react';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import { $createMention, type LexicalNode } from '@kit/editor/extensions';

import { fragmentOf, type FragmentSource } from './fragments';
import { naming } from './naming';
import { answersBefore, answerToken } from './recall';
import { documentPage } from './studio-document';
import { elements, groupTools, icon, toolEntries, toolWords } from './tools';
import { useWriting } from './writing-context';
import { insertAtCaret, originOf } from './writing-keys';
import { controlOf } from './writing-recall';
import type { WritingSession } from './writing-session';

export type Command = {
  id: string;
  name: string;
  words: string;
  group: string;
  Icon: LucideIcon;
  run: () => void;
};

type Trigger = {
  char: '/' | '@';
  query: string;
  /** Which control or line it was typed in, so moving away closes it. */
  owner: Element;
  left: number;
  top: number;
  bottom: number;
};

const recent: Array<string> = [];

const remember = (id: string) => {
  const at = recent.indexOf(id);

  if (at >= 0) {
    recent.splice(at, 1);
  }

  recent.unshift(id);
  recent.length = Math.min(recent.length, 4);
};

/** Everything that can be added at the caret. */
export function insertCommands(session: WritingSession): Array<Command> {
  const s = session.studio();

  const add = (source: FragmentSource) => () =>
    insertAtCaret(
      session,
      fragmentOf(source, originOf(session)),
      'tool' in source ? naming : undefined,
    );

  const command = (
    id: string,
    name: string,
    {
      words,
      group,
      Icon,
      run,
    }: { words: string; group: string; Icon: LucideIcon; run: () => void },
  ): Command => ({ id, name, words, group, Icon, run });

  const extra: Record<string, string> = {
    columns: 'two columns side by side grid table',
    three: 'columns side by side grid table',
    section: 'group box container',
    paragraph: 'text prose statement',
    heading: 'title',
    divider: 'line separator',
    feature: 'image text side by side',
  };

  return [
    ...groupTools(toolEntries(s.tools)).flatMap(({ name, tools }) =>
      tools.map((tool) =>
        command('question:' + tool.command, tool.name, {
          words: toolWords(tool) + ' question',
          group: name,
          Icon: icon(tool.command),
          run: add({ tool }),
        }),
      ),
    ),
    ...elements.map(([kind, name, Icon]) =>
      command('layout:' + kind, name, {
        words: kind + ' ' + (extra[kind] ?? ''),
        group: 'Layout and content',
        Icon,
        run:
          kind === 'heading' || kind === 'paragraph'
            ? add({ lines: [{ kind, text: '' }] })
            : add({ element: kind }),
      }),
    ),
    command('page', 'New page', {
      words: 'page break split step',
      group: 'Layout and content',
      Icon: Rows2,
      run: () => breakPage(session),
    }),
  ];
}

export function breakPage(session: WritingSession) {
  const now = session.where();
  session.track();
  const { selection } = session.store.get();

  if (selection.type === 'text' && now?.prompt !== 'page') {
    session.act((x) => x.splitPage(selection.focus));
    return;
  }

  // From the end of a page, everything stays and an empty page follows.
  const page = now?.to.page ?? session.studio().step.id;
  const { definition, presentation } = session.store.get();
  const step = definition.steps.find((v) => v.id === page);
  const last = step && documentPage(step, presentation).roots.at(-1);

  if (!last) {
    return;
  }

  session.act((x) =>
    x.splitPage({ page, id: last.id, part: 'text', offset: Infinity }),
  );
}

export function matchCommands(commands: ReadonlyArray<Command>, query: string) {
  const words = query.trim().toLowerCase();

  if (!words) {
    return [...commands];
  }

  const rank = (c: Command) => {
    const name = c.name.toLowerCase();

    if (name.startsWith(words) || c.id.endsWith(':' + words)) {
      return 0;
    }

    if (name.includes(' ' + words)) {
      return 1;
    }

    if (name.includes(words)) {
      return 2;
    }

    return (' ' + c.words).includes(' ' + words) ? 3 : 4;
  };

  return commands
    .map((c) => ({ c, order: rank(c) }))
    .filter(({ order }) => order < 4)
    .sort((a, b) => a.order - b.order)
    .map(({ c }) => c);
}

/** Questions a respondent has passed before reaching the caret. */
function answersHere(session: WritingSession, query: string) {
  const control = document.activeElement;
  const now = session.where();
  let page = now?.to.page;
  let block = now?.ref?.id ?? now?.to.before;

  if (control instanceof HTMLTextAreaElement) {
    page = control.closest<HTMLElement>('[data-page]')?.dataset.page;
    block = control.closest<HTMLElement>('[data-block]')?.dataset.block;
  }

  return page ? answersBefore(session.store.get(), page, { block, query }) : [];
}

function readTrigger(session: WritingSession): Trigger | undefined {
  const active = document.activeElement;
  let text: string;
  let box: { left: number; top: number; bottom: number };
  let owner: Element;

  if (active instanceof HTMLTextAreaElement) {
    if (active.dataset.part !== 'label') {
      return;
    }

    if (active.selectionStart !== active.selectionEnd) {
      return;
    }

    text = active.value.slice(0, active.selectionEnd);
    owner = active;
    box = active.getBoundingClientRect();
  } else {
    const range = window.getSelection();
    const node = range?.focusNode;

    if (!range?.isCollapsed || !(node instanceof Text)) {
      return;
    }

    if (active !== session.editor().getRootElement()) {
      return;
    }

    text = node.data.slice(0, range.focusOffset);
    owner = node.parentElement!.closest('p,h1,h2,h3,h4,li') ?? active!;
    const rect = document.createRange();
    rect.setStart(node, range.focusOffset);
    rect.collapse(true);
    box = rect.getBoundingClientRect();
  }

  const found = /(?:^|\s)([/@])([^/@\n]{0,40})$/.exec(text);

  if (!found) {
    return;
  }

  const char = found[1] as '/' | '@';
  const { left, top, bottom } = box;
  return { char, query: found[2]!, owner, left, top, bottom };
}

/** Remove the typed command, then continue where it stood. */
function take(
  session: WritingSession,
  trigger: Trigger,
  instead?: () => Array<LexicalNode>,
) {
  const length = trigger.query.length + 1;
  const control = document.activeElement;

  if (!(control instanceof HTMLTextAreaElement)) {
    session.take(length, instead);
    return;
  }

  const end = control.selectionEnd;
  control.setRangeText('', end - length, end, 'end');
  control.dispatchEvent(new InputEvent('input', { bubbles: true }));
  session.hold(undefined);
}

export function WritingMenu({ commands }: { commands: () => Array<Command> }) {
  const session = useWriting();
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const armed = useRef(false);

  const [trigger, open] = useState<Trigger>();
  const [active, focus] = useState(0);

  function updateMenu() {
    if (!armed.current) {
      return;
    }

    const next = readTrigger(session);

    if (!next) {
      armed.current = false;
      session.unslash();
      open(undefined);
      session.hold(undefined);
      return;
    }

    const block = next.owner.closest<HTMLElement>('[data-block]');
    session.hold(block?.dataset.block);

    if (trigger?.query !== next.query || trigger.owner !== next.owner) {
      focus(0);
      open(next);
    }
  }

  const items = useMemo((): Array<Command> => {
    if (!trigger) {
      return [];
    }

    if (trigger.char === '@') {
      return answersHere(session, trigger.query).map(({ id, label }) => ({
        id,
        name: label,
        words: '',
        group: 'Show an answer',
        Icon: FileText,
        run: () => {},
      }));
    }

    const all = commands();
    const found = matchCommands(all, trigger.query);

    if (trigger.query) {
      return found.map((c) => ({ ...c, group: '' }));
    }

    const used = recent.flatMap((id) => all.find((c) => c.id === id) ?? []);

    return [
      ...used.map((c) => ({ ...c, group: 'Recently used' })),
      ...all.filter((c) => !used.includes(c)),
    ];
  }, [trigger, commands, session]);

  // A sentence that happens to contain a slash is not a search.
  const quiet =
    !items.length && (trigger?.char === '@' || /\s/.test(trigger?.query ?? ''));

  const shown = trigger && !quiet;

  function close() {
    armed.current = false;
    open(undefined);
    session.hold(undefined);
  }

  function choose(item: Command | undefined) {
    if (!item || !trigger) {
      return;
    }

    armed.current = false;
    session.unslash(true);
    open(undefined);

    const control = document.activeElement;

    if (trigger.char === '@' && control instanceof HTMLTextAreaElement) {
      const end = control.selectionEnd;
      const from = end - trigger.query.length - 1;
      controlOf(control)?.insert(from, end, answerToken(item.id));
      session.hold(undefined);
      return;
    }

    if (trigger.char === '@') {
      take(session, trigger, () => [
        $createMention({
          id: item.id,
          label: item.name,
          entityType: 'answer',
          trigger: '@',
        }),
      ]);

      return;
    }

    remember(item.id);
    take(session, trigger);
    item.run();
  }

  const latest = useRef({ items, active, choose, close, shown, updateMenu });

  useLayoutEffect(() => {
    latest.current = { items, active, choose, close, shown, updateMenu };
  });

  useEffect(() => {
    const host = session.host();

    if (!host) {
      return;
    }

    const arm = (e: Event) => {
      const { data } = e as InputEvent;

      if (data === '/' || data === '@') {
        armed.current = true;
      }
    };

    const typed = () => {
      if (armed.current) {
        latest.current.updateMenu();
      }
    };

    // The editor keeps these events to itself, so a title is heard on the way
    // down. The session tells about text of the editor's own.
    const titled = (e: Event) => {
      if (e.target instanceof HTMLTextAreaElement) {
        typed();
      }
    };

    const leave = () => requestAnimationFrame(typed);
    // A click elsewhere in the text moves the caret and not the focus.
    document.addEventListener('selectionchange', typed);
    host.addEventListener('beforeinput', arm, true);
    host.addEventListener('input', titled, true);
    host.addEventListener('focusout', leave);

    return () => {
      host.removeEventListener('beforeinput', arm, true);
      host.removeEventListener('input', titled, true);
      host.removeEventListener('focusout', leave);
      document.removeEventListener('selectionchange', typed);
    };
  }, [session]);

  useEffect(() => {
    const arm = () => {
      armed.current = true;
    };

    const typed = () => {
      if (armed.current) {
        latest.current.updateMenu();
      }
    };

    session.menu(
      (e) => {
        const now = latest.current;

        if (!now.shown || e.metaKey || e.ctrlKey || e.altKey) {
          return false;
        }

        const { length } = now.items;

        if (e.key === 'Escape') {
          now.close();
          session.unslash(false, true);
          return true;
        }

        // Nothing to choose, so the key means what it means without the menu.
        if (!length) {
          if (/^(?:Enter|Tab|Arrow|Home|End|Page)/.test(e.key)) {
            now.close();
          }

          return false;
        }

        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          focus((n) => (n + (e.key === 'ArrowDown' ? 1 : length - 1)) % length);
          return true;
        }

        if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey) {
          now.choose(now.items[now.active]);
          return true;
        }

        return false;
      },
      arm,
      typed,
    );

    return () => session.menu();
  }, [session]);

  // Focus stays in the text, so the text announces the chosen command.
  useLayoutEffect(() => {
    const el = document.activeElement;

    if (!shown || !el || !session.host()?.contains(el)) {
      return;
    }

    el.setAttribute('aria-controls', id);
    el.setAttribute('aria-activedescendant', id + active);

    list.current
      ?.querySelector('[aria-selected=true]')
      ?.scrollIntoView({ block: 'nearest' });

    return () => {
      el.removeAttribute('aria-controls');
      el.removeAttribute('aria-activedescendant');
    };
  }, [shown, active, items, id, session]);

  if (!shown) {
    return null;
  }

  const width = 256;
  const below = window.innerHeight - trigger.bottom;
  const above = below < 280 && trigger.top > below;

  return createPortal(
    <div
      ref={list}
      id={id}
      role="listbox"
      aria-label={trigger.char === '/' ? 'Add a block' : 'Show an answer'}
      className="bg-popover text-popover-foreground ring-foreground/10 fixed z-50 overflow-y-auto overscroll-contain rounded-lg p-1 text-sm shadow-md ring-1"
      style={{
        width,
        left: Math.max(
          8,
          Math.min(trigger.left - 8, window.innerWidth - width - 8),
        ),
        maxHeight: Math.min(320, (above ? trigger.top : below) - 16),
        ...(above
          ? { bottom: window.innerHeight - trigger.top + 6 }
          : { top: trigger.bottom + 6 }),
      }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {items.map((item, i) => {
        const { Icon } = item;
        const head = item.group !== items[i - 1]?.group && item.group;

        return (
          <div key={item.group + item.id} role="presentation">
            {head && (
              <span
                aria-hidden
                className="text-muted-foreground block px-2 pt-2 pb-1 text-[11px] font-medium"
              >
                {head}
              </span>
            )}
            <div
              id={id + i}
              role="option"
              aria-selected={i === active}
              className="aria-selected:bg-muted flex cursor-default items-center gap-2.5 rounded-md px-2 py-1.5"
              onPointerMove={() => i !== active && focus(i)}
              onClick={() => choose(item)}
            >
              <Icon className="text-muted-foreground size-4 shrink-0" />
              <span className="truncate">{item.name}</span>
            </div>
          </div>
        );
      })}
      {!items.length && (
        <p className="text-muted-foreground px-2 py-1.5">No matches</p>
      )}
    </div>,
    document.body,
  );
}
