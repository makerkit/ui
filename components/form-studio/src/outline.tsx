'use client';
import { Flag, ListTree, Plus, Search, Settings2, X } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';

import type { FormLayoutBlock as Block } from '@kit/forms/model';
import { Input } from '@kit/ui/input';

import { pathTo, targets } from './block-actions';
import { blockKeys } from './block-keys';
import { focusOf } from './contracts';
import { useDesign } from './design-context';
import { endingName } from './diagnostics';
import { useDropSurface } from './drag-provider';
import { newPage, title, type Studio } from './model';
import { blockName } from './names';
import { quiet, type Tree, none, keyOf, PageRow } from './outline-rows';
import { FormFieldPalette } from './palette';
import { documentPage } from './studio-document';

/** Every page and block of the form. Small enough to scan, and the exact place
 * to reach a block that is hidden, nested deeply or under another one. */
export function FormOutline({
  studio: s,
  surface,
  done = () => {},
}: {
  studio: Studio;
  surface: RefObject<HTMLElement | null>;
  /** Something was chosen. A sheet makes way for the canvas. */
  done?: () => void;
}) {
  const design = useDesign();
  const [term, filter] = useState('');
  const [closed, fold] = useState<ReadonlySet<string>>(new Set());
  useDropSurface(surface, { preview: 'line' });
  const { definition, presentation } = s;
  const query = term.trim().toLowerCase();

  const match = useMemo(() => {
    if (!query) {
      return;
    }

    const doc = { definition, presentation };
    const found = new Set<string>();

    for (const step of definition.steps) {
      const visit = (block: Block): boolean => {
        const own = blockName(doc, step.id, block)
          .toLowerCase()
          .includes(query);

        const inner = (block.children ?? []).map(visit).some(Boolean);

        if (own || inner) {
          found.add(step.id + '\n' + block.id);
        }

        return own || inner;
      };

      const inner = documentPage(step, presentation).roots.map(visit);

      if (
        inner.some(Boolean) ||
        title(step, definition).toLowerCase().includes(query)
      ) {
        found.add(step.id);
      }
    }

    return found;
  }, [query, definition, presentation]);

  const { selection } = s.store.get();
  const focus = focusOf(selection);
  const target = focus && keyOf(focus);

  const [shown, show] = useState<string>();

  // Selecting on the canvas shows the place in the structure as well. Unfold it
  // while rendering, so the row is there when the effect below scrolls to it.
  if ((target || undefined) !== shown) {
    show(target || undefined);

    if (target) {
      const [page = '', id = ''] = target.split('\n');
      const path = pathTo(s, { page, id }).slice(0, -1);
      const above = [page, ...path.map((b) => keyOf({ page, id: b.id }))];

      if (above.some((key) => closed.has(key))) {
        fold(new Set([...closed].filter((key) => !above.includes(key))));
      }
    }
  }

  useEffect(() => {
    if (!target) {
      return;
    }

    const [page = '', id = ''] = target.split('\n');

    const frame = requestAnimationFrame(() =>
      surface.current
        ?.querySelector(
          `[data-page="${CSS.escape(page)}"] [data-row="${CSS.escape(id)}"]`,
        )
        ?.scrollIntoView({ block: 'nearest' }),
    );

    return () => cancelAnimationFrame(frame);
    // Only a new selection moves the outline, not every edit.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  const shownOn = (page: string) => {
    const here = s.step.id === page;

    const chosen =
      selection.type === 'page'
        ? selection.page === page
        : focus?.page === page;

    return here || chosen ? JSON.stringify([here, selection]) : '';
  };

  const tree: Tree = {
    studio: s,
    match,
    closed: query ? none : closed,
    surface,
    done,
    toggle(key, open) {
      fold((old) => {
        const next = new Set(old);

        if (open) {
          next.delete(key);
        } else {
          next.add(key);
        }

        return next;
      });
    },
  };

  function keys(e: KeyboardEvent<HTMLElement>) {
    const target = e.target as HTMLElement;

    if (e.defaultPrevented || target.closest('input')) {
      return;
    }

    const line = target.closest<HTMLElement>('[data-row]');

    if (!line) {
      return;
    }

    const lines = [
      ...e.currentTarget.querySelectorAll<HTMLElement>('[data-row]'),
    ];

    const focus = (el: HTMLElement | undefined) => {
      el?.querySelector<HTMLElement>('[data-row-main]')?.focus();
      e.preventDefault();
      e.stopPropagation();
    };

    // Leaves a sheet. The left arrow climbs one level instead.
    if (e.key === 'Escape') {
      return;
    }

    const plain = !e.altKey && !e.metaKey && !e.ctrlKey;
    const at = lines.indexOf(line);

    if (plain && e.key === 'ArrowDown') {
      return focus(lines[at + 1]);
    }

    if (plain && e.key === 'ArrowUp') {
      return focus(lines[at - 1]);
    }

    const chevron = line.querySelector<HTMLElement>('[aria-expanded]');
    const open = chevron?.getAttribute('aria-expanded') === 'true';

    if (plain && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      if (chevron && open === (e.key === 'ArrowLeft')) {
        chevron.click();
        e.preventDefault();
        return;
      }

      if (e.key === 'ArrowRight') {
        return focus(lines[at + 1]);
      }

      return focus(
        line
          .closest('[data-branch]')
          ?.parentElement?.closest('[data-branch]')
          ?.querySelector<HTMLElement>('[data-row]') ?? undefined,
      );
    }

    const page = line.closest<HTMLElement>('[data-page]')?.dataset.page;
    const id = line.dataset.row;

    if (!page || !id) {
      return;
    }

    const ref = { page, id };

    // Naming and the menu are about one row. Everything else takes them all.
    const one =
      ['F2', 'ContextMenu', 'Escape'].includes(e.key) ||
      (e.shiftKey && e.key === 'F10');

    blockKeys(s, design, {
      refs: one ? [ref] : targets(s, ref),
      e,
      element: () => line,
      place: 'outline',
    });
  }

  return (
    <>
      <div className="relative mb-2">
        <Search
          aria-hidden
          size={14}
          className="text-muted-foreground absolute start-2.5 top-2.5"
        />
        <Input
          type="search"
          aria-label="Search the outline"
          placeholder="Search"
          className="h-8.5 ps-8 text-[13px]"
          value={term}
          onChange={(e) => filter(e.target.value)}
        />
      </div>
      {design.isolated && (
        <button
          type="button"
          className="bg-muted hover:bg-muted/70 mb-2 flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium"
          onClick={() => design.isolate()}
        >
          Show the whole page
          <X size={14} />
        </button>
      )}
      <nav
        aria-label="Page outline"
        className="grid min-w-0 gap-1"
        onKeyDown={keys}
      >
        {definition.steps.map((step, i) =>
          match && !match.has(step.id) ? null : (
            <PageRow
              key={step.id}
              tree={tree}
              step={step}
              index={i}
              selected={shownOn(step.id)}
            />
          ),
        )}
        {match && !match.size && (
          <p className="text-muted-foreground px-2 py-3 text-[13px]">
            Nothing matches “{term.trim()}”.
          </p>
        )}
      </nav>
    </>
  );
}

export function Navigator({
  studio: s,
  manage,
  close,
}: {
  studio: Studio;
  manage?: (() => void) | undefined;
  close: () => void;
}) {
  const [tab, change] = useState<'Outline' | 'Insert'>('Outline');
  const surface = useRef<HTMLDivElement>(null);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        role="group"
        aria-label="Left panel"
        className="bg-muted m-3 mb-2 flex rounded-lg p-1"
      >
        {(
          [
            ['Outline', ListTree],
            ['Insert', Plus],
          ] as const
        ).map(([name, Icon]) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === tab}
            className="text-foreground/75 hover:text-foreground aria-pressed:text-foreground aria-pressed:bg-card flex flex-1 items-center justify-center gap-2 rounded-md px-2 py-1.5 text-[13px] font-medium aria-pressed:shadow-xs"
            onClick={() => change(name)}
          >
            <Icon className="size-4" />
            {name}
          </button>
        ))}
      </div>
      <div
        ref={surface}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-1 pb-6"
      >
        {tab === 'Insert' ? (
          <FormFieldPalette studio={s} done={close} />
        ) : (
          <>
            <FormOutline studio={s} surface={surface} done={close} />
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground hover:bg-muted mt-1 flex h-8 w-full items-center gap-2 rounded-md px-2 text-[13px]"
              aria-label="Add page"
              onClick={() => {
                const step = newPage();
                s.apply([{ type: 'step.insert', step }], { stepId: step.id });
              }}
            >
              <Plus size={14} />
              Page
            </button>
            {(manage || !!s.definition.outcomes?.length) && (
              <div className="mt-3 grid gap-0.5 border-t pt-3">
                <div className="flex h-8 items-center justify-between ps-2">
                  <span className="text-muted-foreground text-xs font-medium">
                    Endings
                  </span>
                  {manage && (
                    <button
                      type="button"
                      aria-label="Manage endings"
                      title="Manage endings"
                      className={quiet}
                      onClick={() => {
                        close();
                        manage();
                      }}
                    >
                      <Settings2 size={14} />
                    </button>
                  )}
                </div>
                {s.definition.outcomes?.map((o) => (
                  <button
                    type="button"
                    key={o.id}
                    disabled={!manage}
                    onClick={() => {
                      close();
                      manage?.();
                    }}
                    className="hover:enabled:bg-muted flex h-8 min-w-0 items-center gap-2 rounded-md px-2 text-start text-[13px]"
                  >
                    <Flag
                      size={14}
                      className="shrink-0 text-teal-600 dark:text-teal-400"
                    />
                    <span className="truncate">{endingName(s, o.id)}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
