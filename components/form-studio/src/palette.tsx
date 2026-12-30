'use client';
import { Plus, Search } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';

import { insertionPoint, insertPiece } from './block-actions';
import { useDragHandle } from './drag-provider';
import { fragmentOf, type FragmentSource } from './fragments';
import { type Tool, type Studio, type StudioPlacement, uid } from './model';
import { place } from './place';
import { elements, findTools, groupTools, icon } from './tools';

export function paletteItem(s: Studio, t: Tool, destination: StudioPlacement) {
  if (destination.groups?.length) {
    return place(s, { kind: 'new', field: t.create(uid()) }, { destination });
  }

  insertPiece(s, { tool: t }, insertionPoint(s));
}

const groupTitle = 'text-muted-foreground px-2 pt-3 pb-1 text-xs font-medium';

/** Click to add after the selection, or drag to an exact place. */
export function FormFieldPalette({
  studio: s,
  done,
}: {
  studio: Studio;
  done?: () => void;
}) {
  const [term, filter] = useState('');
  const query = term.trim().toLowerCase().replace(/^\//, '');

  const tools = findTools(s.tools, query);

  const layout = elements.filter(([key, name]) =>
    (key + ' ' + name).toLowerCase().includes(query),
  );

  function add(piece: FragmentSource) {
    if (insertPiece(s, piece, insertionPoint(s))) {
      done?.();
    }
  }

  return (
    <section aria-label="Insert" className="grid min-w-0">
      <div className="relative mb-1">
        <Search
          aria-hidden
          size={14}
          className="text-muted-foreground absolute start-2.5 top-2.5"
        />
        <Input
          type="search"
          className="h-8.5 ps-8 text-[13px]"
          placeholder="Search"
          aria-label="Find a field"
          value={term}
          onChange={(e) => filter(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) {
              return;
            }

            if (tools[0]) {
              add({ tool: tools[0] });
            } else if (layout[0]) {
              add({ element: layout[0][0] });
            }
          }}
        />
      </div>
      {!!layout.length && (
        <div role="group" aria-label="Layout and content" className="grid">
          <span aria-hidden className={groupTitle}>
            Layout and content
          </span>
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            {layout.map(([element, name, Icon]) => (
              <PaletteItem
                key={element}
                studio={s}
                name={name}
                piece={{ element }}
                add={add}
                className="bg-card hover:border-foreground/25 flex min-w-0 flex-col items-center gap-1.5 rounded-lg border py-2.5 text-xs font-medium"
              >
                <Icon size={17} strokeWidth={1.6} />
              </PaletteItem>
            ))}
          </div>
        </div>
      )}
      {groupTools(tools).map((group) => (
        <div
          key={group.name}
          role="group"
          aria-label={group.name}
          className="grid"
        >
          <span aria-hidden className={groupTitle}>
            {group.name}
          </span>
          {group.tools.map((tool) => {
            const Icon = icon(tool.command);

            return (
              <PaletteItem
                key={tool.command}
                studio={s}
                name={tool.name}
                piece={{ tool }}
                add={add}
                className="hover:bg-muted flex h-8 items-center gap-2 rounded-md px-2 text-start text-[13px]"
              >
                <Icon className="text-muted-foreground size-4" />
              </PaletteItem>
            );
          })}
        </div>
      ))}
      {!tools.length && !layout.length && (
        <p className="text-muted-foreground p-2 text-[13px]">
          Nothing matches “{term.trim()}”.
        </p>
      )}
    </section>
  );
}

function PaletteItem({
  studio: s,
  name,
  piece,
  add,
  className,
  children,
}: {
  studio: Studio;
  name: string;
  piece: FragmentSource;
  add: (piece: FragmentSource) => void;
  className: string;
  children: ReactNode;
}) {
  const handle = useDragHandle({
    label: name,
    content: () => fragmentOf(piece, s.draft.getSnapshot().editable.id),
  });

  return (
    <button
      type="button"
      {...handle}
      className={
        className +
        ' focus-visible:outline-2 focus-visible:outline-indigo-500 active:cursor-grabbing'
      }
      onClick={() => add(piece)}
    >
      {children}
      {name}
    </button>
  );
}

export function FieldMenu({
  studio: s,
  destination,
  last = false,
  page,
}: {
  studio: Studio;
  destination: StudioPlacement;
  last?: boolean;
  page?: number;
}) {
  const [open, toggle] = useState(false);
  const [term, filter] = useState('');

  const groups = groupTools(
    s.tools.filter((t) =>
      (t.name + ' ' + t.command)
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
    ),
  );

  const choices = groups.flatMap((g) => g.tools);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  function choose(t: Tool) {
    toggle(false);
    paletteItem(s, t, destination);
  }

  let label = 'Insert field before ' + destination.before;

  let trigger =
    'bg-card absolute start-0 z-10 p-0.5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100';

  if (last) {
    trigger = 'border px-3 py-2';
    label = 'Add field';
  }

  if (page) {
    trigger =
      'w-full px-2 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/10';

    label = 'Add field to page ' + page;
  }

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        toggle(v);
        filter('');
      }}
    >
      <PopoverTrigger
        type="button"
        aria-label={label}
        className={'flex items-center gap-1.5 rounded-md ' + trigger}
      >
        <Plus size={14} />
        {page || last ? 'Add field' : null}
      </PopoverTrigger>
      <PopoverContent
        side={page ? 'right' : 'bottom'}
        align="start"
        className="w-64 gap-1 p-2"
      >
        <Input
          ref={search}
          aria-label="Search field types"
          placeholder="Search field types…"
          value={term}
          onChange={(e) => filter(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) {
              return;
            }

            if (e.key === 'Enter' && choices[0]) {
              choose(choices[0]);
            }

            if (e.key === 'ArrowDown') {
              e.preventDefault();
              list.current?.querySelector('button')?.focus();
            }
          }}
        />
        <div
          ref={list}
          className="grid max-h-[min(21rem,48dvh)] overflow-y-auto overscroll-contain"
        >
          {groups.map((group) => (
            <div key={group.name} className="grid">
              <span className={groupTitle}>{group.name}</span>
              {group.tools.map((t) => {
                const Icon = icon(t.command);

                return (
                  <Button
                    key={t.command}
                    variant="ghost"
                    className="justify-start font-normal"
                    onClick={() => choose(t)}
                    onKeyDown={(e) => {
                      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') {
                        return;
                      }

                      e.preventDefault();

                      const items = Array.from(
                        list.current?.querySelectorAll('button') ?? [],
                      );

                      const index =
                        items.indexOf(e.currentTarget) +
                        (e.key === 'ArrowUp' ? -1 : 1);

                      (items[index] ?? search.current)?.focus();
                    }}
                  >
                    <Icon className="text-muted-foreground" />
                    {t.name}
                  </Button>
                );
              })}
            </div>
          ))}
          {!choices.length && (
            <p className="text-muted-foreground p-3 text-xs">
              No matching fields
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
