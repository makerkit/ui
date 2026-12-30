'use client';
import { Plus } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';

import { Input } from '@kit/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import { insertPiece } from './block-actions';
import type { Destination } from './contracts';
import type { FragmentSource } from './fragments';
import type { Studio } from './model';
import { elements, findTools, groupTools, icon } from './tools';

/** Everything that can be added, searched and chosen from the keyboard. */
export function InsertList({
  studio: s,
  choose,
}: {
  studio: Studio;
  choose: (piece: FragmentSource) => void;
}) {
  const [term, filter] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const query = term.trim().toLowerCase().replace(/^\//, '');

  const layout = elements.filter(([key, name]) =>
    (key + ' ' + name).toLowerCase().includes(query),
  );

  const groups = groupTools(findTools(s.tools, query));

  const first: FragmentSource | undefined = groups[0]?.tools[0]
    ? { tool: groups[0].tools[0] }
    : layout[0] && { element: layout[0][0] };

  function row({
    key,
    name,
    icon,
    piece,
  }: {
    key: string;
    name: string;
    icon: ReactNode;
    piece: FragmentSource;
  }) {
    return (
      <button
        key={key}
        type="button"
        className="hover:bg-muted focus-visible:bg-muted flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-start text-sm outline-none"
        onClick={() => choose(piece)}
      >
        {icon}
        {name}
      </button>
    );
  }

  const heading =
    'text-muted-foreground block px-2 pt-2.5 pb-1 text-[11px] font-medium';

  return (
    <>
      <Input
        ref={search}
        aria-label="Find a block"
        placeholder="Search questions and blocks"
        value={term}
        onChange={(e) => filter(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) {
            return;
          }

          if (e.key === 'Enter' && first) {
            e.preventDefault();
            choose(first);
          }

          if (e.key === 'ArrowDown') {
            e.preventDefault();
            list.current?.querySelector('button')?.focus();
          }
        }}
      />
      <div
        ref={list}
        className="max-h-[min(22rem,48dvh)] overflow-y-auto overscroll-contain"
        onKeyDown={(e) => {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') {
            return;
          }

          e.preventDefault();

          const items = [
            ...(list.current?.querySelectorAll<HTMLElement>('button') ?? []),
          ];

          const at = items.indexOf(e.target as HTMLElement);

          (
            items[at + (e.key === 'ArrowDown' ? 1 : -1)] ?? search.current
          )?.focus();
        }}
      >
        {groups.map((group) => (
          <div key={group.name} role="group" aria-label={group.name}>
            <span aria-hidden className={heading}>
              {group.name}
            </span>
            {group.tools.map((tool) => {
              const Icon = icon(tool.command);

              return row({
                key: tool.command,
                name: tool.name,
                icon: <Icon className="text-muted-foreground size-4" />,
                piece: { tool },
              });
            })}
          </div>
        ))}
        {!!layout.length && (
          <div role="group" aria-label="Layout and content">
            <span aria-hidden className={heading}>
              Layout and content
            </span>
            {layout.map(([element, name, Icon]) =>
              row({
                key: element,
                name,
                icon: <Icon className="text-muted-foreground size-4" />,
                piece: { element },
              }),
            )}
          </div>
        )}
        {!first && (
          <p className="text-muted-foreground p-3 text-sm">No matches</p>
        )}
      </div>
    </>
  );
}

export function InsertButton({
  studio: s,
  to,
  label,
  className,
  children,
  side = 'bottom',
}: {
  studio: Studio;
  to: () => Destination;
  label: string;
  className?: string;
  children?: ReactNode;
  side?: 'bottom' | 'right';
}) {
  const [open, toggle] = useState(false);

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger
        type="button"
        data-chrome=""
        aria-label={label}
        title={label}
        className={className}
      >
        {children ?? <Plus size={14} />}
      </PopoverTrigger>
      <PopoverContent align="start" side={side} className="w-64 gap-1.5 p-2">
        <InsertList
          studio={s}
          choose={(piece) => {
            toggle(false);
            insertPiece(s, piece, to());
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
