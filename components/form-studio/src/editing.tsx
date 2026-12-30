'use client';
import {
  ArrowDown,
  ArrowUp,
  Columns2,
  Copy,
  Group,
  Layers,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react';

import type { FormLayoutBlock as Block } from '@kit/forms/model';

import {
  act,
  afterBlock,
  insertPiece,
  insertionPoint,
  findBlock,
  isGrid,
  pick,
  run,
  tellLoss,
} from './block-actions';
import { readClipboard, writeClipboard } from './clipboard';
import type { BlockRef, Destination, EditPlan } from './contracts';
import { fragmentOf, type FragmentSource } from './fragments';
import { Mirror } from './mirror';
import type { Studio } from './model';
import { structureOf } from './plan';
import { parseLines, readLines, type DraftLine } from './questionnaire';
import type { Structure } from './structure';
import { documentPage } from './studio-document';
import { elements, findTools } from './tools';
export { Editing, RichBlock, fieldKeys } from './rich-block';
import { Editing, focusNear } from './rich-block';

type Cursor = { at: string; before: boolean; query: string };

/** Inserts written lines and answers with the last one. */
function insertLines(
  s: Studio,
  lines: ReadonlyArray<DraftLine>,
  to: Destination,
) {
  let last: BlockRef | undefined;
  const content = fragmentOf({ lines }, s.draft.getSnapshot().editable.id);

  const done = run(s, (x) => {
    const plan = x.insert(content, to);

    if (plan.ok) {
      last = plan.placed?.at(-1);
    }

    return plan;
  });

  return done ? last : undefined;
}

export function useEditing(s: Studio) {
  const [cursor, set] = useState<Cursor>();
  // Where the next drawn text takes the caret, after a split or a merge.
  const caret = useRef<{ id: string; offset: number }>(undefined);
  const page = s.step.id;

  const [last, remember] = useState(page);

  if (page !== last) {
    remember(page);
    set(undefined);
  }

  const { selection } = s.store.get();
  const refs = selection.type === 'blocks' ? selection.blocks : [];

  // One block chosen by a plain click is inspected, not part of a multi-select.
  const many =
    selection.type === 'blocks' && (!!selection.anchor || refs.length > 1);

  const active = many ? refs : [];
  const clear = () => s.store.select({ type: 'page', page });

  function command(at: string, before = false, query = '') {
    if (many) {
      clear();
    }

    set({ at, before, query });
  }

  /** The selected blocks, or the one that has the keyboard focus. */
  function chosen(target: HTMLElement): ReadonlyArray<BlockRef> {
    const id = target.dataset.block ?? target.dataset.outline;

    if (!id || refs.some((r) => r.id === id)) {
      return refs;
    }

    return [{ page, id }];
  }

  function clipboard(e: ClipboardEvent) {
    const target = e.target as HTMLElement;

    if (
      e.defaultPrevented ||
      !target.closest('[data-design-surface],[data-outline]') ||
      target.closest('input,textarea,select,[contenteditable=true]')
    ) {
      return;
    }

    if (e.type !== 'paste') {
      const [first, ...rest] = chosen(target);

      if (!first) {
        return;
      }

      const all = [first, ...rest] as const;
      const data = structureOf(s).copy({ type: 'blocks', blocks: all });

      if (!data) {
        return;
      }

      e.preventDefault();
      void writeClipboard(data, e.clipboardData);

      if (e.type === 'cut') {
        act(s, 'remove', all);
      }

      return;
    }

    e.preventDefault();
    e.stopPropagation();
    paste(e.clipboardData, pasteTarget(s, chosen(target).at(-1)));
  }

  function paste(data: DataTransfer, to: Destination) {
    try {
      const copied = readClipboard(data);
      const lines = copied ? [] : readLines(data, s.tools);

      if (copied) {
        return run(s, (x) => x.insert(copied, to));
      }

      return !!lines.length && !!insertLines(s, lines, to);
    } catch {
      s.report(
        'This block selection cannot be pasted. Check its references and format.',
      );

      return false;
    }
  }

  function copy() {
    const data = structureOf(s).copy(s.store.get().selection);

    if (!data) {
      return;
    }

    writeClipboard(data)?.then(
      () => s.report('Copied ' + active.length + ' blocks'),
      () => s.report('The browser blocked the clipboard. Press Cmd or Ctrl+C.'),
    );
  }

  function keys(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing || e.defaultPrevented) {
      return;
    }

    const target = e.target as HTMLElement;

    if (
      target.closest(
        'input,textarea,select,[contenteditable=true],[role=dialog],[role=slider]',
      ) ||
      !target.closest('[data-block],[data-outline],[data-design-surface]')
    ) {
      return;
    }

    const mod = e.ctrlKey || e.metaKey;

    if (e.key === 'Escape') {
      clear();
      set(undefined);
      return;
    }

    const id =
      target.closest<HTMLElement>('[data-block]')?.dataset.block ??
      target.closest<HTMLElement>('[data-outline]')?.dataset.outline ??
      refs.at(-1)?.id;

    if (!id || mod) {
      return;
    }

    if (e.key === ' ' && target.matches('[data-block],[data-outline]')) {
      e.preventDefault();
      pick(s, { page, id }, e.shiftKey ? 'extend' : 'toggle');
    }

    if (e.key === '/') {
      e.preventDefault();
      command(id, false, '/');
    }
  }

  /** Commits a change to the text itself and keeps writing where it ends. */
  function write(plan: (structure: Structure) => EditPlan) {
    s.store.flush();
    const result = plan(structureOf(s));

    if (!result.ok) {
      if (!result.unchanged) {
        s.report(result.reason);
      }

      return false;
    }

    if (!s.commit(result.edit)) {
      return false;
    }

    tellLoss(s, result);
    const { selection } = s.store.get();

    if (selection.type === 'text') {
      caret.current = {
        id: selection.focus.id,
        offset: selection.focus.offset,
      };
    }

    return true;
  }

  return {
    active,
    caret,
    clearCaret: () => {
      caret.current = undefined;
    },
    clear,
    clipboard,
    command,
    copy,
    cursor,
    keys,
    paste,
    studio: s,
    write,
    close: () => set(undefined),
  };
}

/** Also true for blocks that can’t be read, so the paste can say so. */
function holdsBlocks(data: DataTransfer) {
  try {
    return !!readClipboard(data);
  } catch {
    return true;
  }
}

/** After the selected blocks, or into a column or an empty section. */
function pasteTarget(s: Studio, last: BlockRef | undefined): Destination {
  const { presentation } = s.store.get();

  if (!last) {
    return insertionPoint(s);
  }

  const found = findBlock(s, last);

  const inside =
    isGrid(found?.parent, presentation.theme.styles) ||
    (found?.block.kind === 'group' && !found.block.children?.length);

  return inside ? insertionPoint(s) : afterBlock(s, last);
}

export function SelectionBar() {
  const ed = useContext(Editing);

  if (!ed?.active.length) {
    return null;
  }

  const { active, studio: s } = ed;

  const actions = [
    ['Group selected', Group, () => act(s, 'section', active)],
    ['Make columns', Columns2, () => act(s, 'columns', active)],
    ['Move selected up', ArrowUp, () => act(s, 'earlier', active)],
    ['Move selected down', ArrowDown, () => act(s, 'later', active)],
    ['Copy selected', Copy, ed.copy],
    ['Duplicate selected', Layers, () => act(s, 'duplicate', active)],
    ['Delete selected', Trash2, () => act(s, 'remove', active)],
    ['Clear selection', X, ed.clear],
  ] as const;

  return (
    <div
      role="toolbar"
      aria-label="Selected blocks"
      className="bg-foreground text-background absolute bottom-4 left-1/2 z-40 flex max-w-[96%] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-xl p-1.5 shadow-xl"
    >
      <span className="px-2 text-xs whitespace-nowrap">
        {active.length} selected
      </span>
      {actions.map(([label, Icon, perform]) => (
        <button
          type="button"
          key={label}
          aria-label={label}
          title={label}
          className="hover:bg-background/15 grid size-8 shrink-0 place-items-center rounded-md"
          onClick={() => perform()}
        >
          <Icon size={15} />
        </button>
      ))}
    </div>
  );
}

export function InlineWriter({
  studio: s,
  anchor,
  tail = false,
}: {
  studio: Studio;
  anchor?: Block;
  tail?: boolean;
}) {
  const ed = useContext(Editing);
  const mirror = useContext(Mirror);

  if (!ed || mirror || (!tail && ed.cursor?.at !== anchor?.id)) {
    return null;
  }

  if (!tail && !anchor) {
    return null;
  }

  const page = s.step.id;
  const ref = anchor && { page, id: anchor.id };
  const before = !!ref && !!ed.cursor?.before;
  let to: Destination = { page, parent: null };

  if (ref) {
    to = before
      ? { page, parent: findBlock(s, ref)?.parent?.id ?? null, before: ref.id }
      : afterBlock(s, ref);
  }

  return (
    <Writer
      studio={s}
      to={to}
      split={before ? ref : undefined}
      after={ref}
      initial={tail ? '' : (ed.cursor?.query ?? '')}
      tail={tail}
      done={ed.close}
    />
  );
}

function Writer({
  studio: s,
  to,
  split,
  after,
  initial,
  tail,
  done,
}: {
  studio: Studio;
  to: Destination;
  /** A page break goes before this block, or else after `after`. */
  split: BlockRef | undefined;
  after: BlockRef | undefined;
  initial: string;
  tail: boolean;
  done: () => void;
}) {
  const ed = useContext(Editing);
  const [text, write] = useState(initial);
  const [index, pick] = useState(0);
  const ref = useRef<HTMLTextAreaElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const listId = useId();
  const search = text.startsWith('/');
  const query = text.slice(1).trim().toLowerCase();

  const commands: Array<{
    name: string;
    key: string;
    piece: FragmentSource | 'page';
  }> = [
    ...findTools(s.tools, query).map((tool) => ({
      key: tool.command,
      name: tool.name,
      piece: { tool },
    })),
    ...[
      { key: 'page', name: 'Page break', piece: 'page' as const },
      ...elements.map(([element, name]) => ({
        key: element,
        name,
        piece: { element },
      })),
    ].filter((x) => (x.key + ' ' + x.name).toLowerCase().includes(query)),
  ].sort((a, b) => Number(b.key === query) - Number(a.key === query));

  const current = commands[index];

  useLayoutEffect(() => {
    if (!tail) {
      ref.current?.focus();
      ref.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [tail]);

  useLayoutEffect(() => {
    menu.current
      ?.querySelector('[aria-selected=true]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [index, search]);

  function clear() {
    write('');
    pick(0);

    if (!tail) {
      done();
    }
  }

  function breakPage() {
    if (split) {
      return run(s, (x) => x.splitPage(split));
    }

    const last =
      after?.id ?? documentPage(s.step, s.presentation).roots.at(-1)?.id;

    return (
      !!last &&
      run(s, (x) =>
        x.splitPage({
          page: to.page,
          id: last,
          part: 'text',
          offset: Infinity,
        }),
      )
    );
  }

  function submit(item = current, advance = false) {
    if (search && item) {
      if (
        !(item.piece === 'page' ? breakPage() : insertPiece(s, item.piece, to))
      ) {
        return;
      }
    } else if (text.trim() && !search) {
      const last = insertLines(s, parseLines(text, s.tools), to);

      if (!last) {
        return;
      }

      if (advance && !tail) {
        ed?.command(last.id);
        write('');
        pick(0);
        return;
      }
    } else {
      return;
    }

    clear();
  }

  return (
    <div
      data-edit-action=""
      className={
        'min-w-0 text-start font-sans text-sm font-normal tracking-normal ' +
        (tail
          ? 'relative mt-1'
          : 'bg-card text-foreground relative z-40 my-2 rounded-lg border shadow-sm')
      }
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex min-w-0 items-start gap-1">
        <button
          type="button"
          title="Browse blocks"
          aria-label="Browse blocks"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            write('/');
            pick(0);
            ref.current?.focus();
          }}
          className="text-muted-foreground hover:bg-muted mt-1 grid size-7 shrink-0 place-content-center rounded"
        >
          <Plus size={16} />
        </button>
        <textarea
          ref={ref}
          rows={1}
          data-writer=""
          aria-autocomplete="list"
          aria-controls={search ? listId : undefined}
          aria-activedescendant={
            search && current ? listId + '-' + index : undefined
          }
          aria-label={tail ? 'Slash command' : 'Insert here'}
          placeholder="Write something, or type / for blocks…"
          className="text-foreground placeholder:text-muted-foreground field-sizing-content min-h-9 min-w-0 flex-1 resize-none bg-transparent px-1 py-2 text-sm outline-none"
          value={text}
          onBlur={() => {
            if (text.trim() && !search) {
              submit();
            } else {
              clear();
            }
          }}
          onPaste={(e) => {
            const { clipboardData: data } = e;

            const blocks = holdsBlocks(data);

            const lines =
              !text && data.getData('text/plain').trim().includes('\n');

            if (!blocks && !lines) {
              return;
            }

            e.preventDefault();
            e.stopPropagation();

            if (ed?.paste(data, to)) {
              clear();
            }
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) {
              return;
            }

            if (
              e.key === 'Escape' ||
              (e.key === 'Backspace' && !text && !tail)
            ) {
              e.preventDefault();

              if (e.key === 'Backspace') {
                focusNear(e.currentTarget, -1);
              }

              clear();
              return;
            }

            if (
              e.key === 'Backspace' &&
              !text &&
              tail &&
              focusNear(e.currentTarget, -1)
            ) {
              e.preventDefault();
            }

            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit(current, true);
            }

            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              const dir = e.key === 'ArrowUp' ? -1 : 1;

              if (search && commands.length) {
                e.preventDefault();
                pick((index + dir + commands.length) % commands.length);
              } else if (!text && focusNear(e.currentTarget, dir)) {
                e.preventDefault();
              }
            }
          }}
          onChange={(e) => {
            write(e.target.value);
            pick(0);
          }}
        />
      </div>
      {search && (
        <div
          ref={menu}
          id={listId}
          role="listbox"
          aria-label="Insert a block"
          className={
            'bg-popover text-popover-foreground absolute start-0 z-50 grid max-h-60 w-64 overflow-auto rounded-xl border p-1.5 text-sm shadow-xl ' +
            (tail ? 'bottom-full' : 'top-full')
          }
          onMouseDown={(e) => e.preventDefault()}
        >
          {!commands.length && <p className="p-3">No matching blocks</p>}
          {commands.map((x, i) => (
            <button
              key={x.key}
              id={listId + '-' + i}
              tabIndex={-1}
              type="button"
              role="option"
              aria-selected={index === i}
              className="hover:bg-muted aria-selected:bg-muted flex items-center justify-between gap-4 rounded-md px-2 py-2 text-start"
              onClick={() => submit(x)}
            >
              <span>{x.name}</span>
              <span className="text-muted-foreground font-mono text-xs">
                /{x.key}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
