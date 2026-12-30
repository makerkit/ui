'use client';
import { useRef, useState, type ReactElement, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import type { Tool } from './model';
import { findTools, groupTools, icon, type ToolEntry } from './tools';

export type MenuItem = {
  key: string;
  label: string;
  /** What else authors may call it. */
  words?: string;
  icon: ReactNode;
  disabled?: boolean;
  /** Why it is disabled. */
  hint?: string;
  run: () => void;
};

const row =
  'h-9 w-full justify-start gap-2 px-2 text-[13px] font-normal disabled:opacity-50';

/** Arrow keys walk through a popover's buttons and its search field. */
function walk(e: React.KeyboardEvent<HTMLElement>) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') {
    return;
  }

  const items = [
    ...e.currentTarget.querySelectorAll<HTMLElement>(
      'input,button:not(:disabled)',
    ),
  ];

  const at = items.indexOf(document.activeElement as HTMLElement);
  e.preventDefault();
  e.stopPropagation();

  items[
    (at + (e.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length
  ]?.focus();
}

export function ActionMenu({
  trigger,
  items,
}: {
  trigger: ReactElement;
  /** Read when the menu opens. */
  items: () => ReadonlyArray<MenuItem>;
}) {
  const [open, toggle] = useState(false);

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger render={trigger} />
      <PopoverContent
        aria-label="Actions"
        align="end"
        className="w-52 gap-0.5 p-1.5"
        onKeyDown={walk}
      >
        <Items items={items} close={() => toggle(false)} />
      </PopoverContent>
    </Popover>
  );
}

/** Mounted with the popover, so closed menus cost nothing. */
function Items({
  items,
  close,
}: {
  items: () => ReadonlyArray<MenuItem>;
  close: () => void;
}) {
  return items().map((item) => (
    <Button
      key={item.key}
      variant="ghost"
      className={row}
      disabled={item.disabled}
      title={item.disabled ? item.hint : undefined}
      onClick={() => {
        close();
        item.run();
      }}
    >
      {item.icon}
      <span className="flex-1 text-start">{item.label}</span>
    </Button>
  ));
}

/** Question types, and any other kind of screen that can be added here. */
export function QuestionPicker({
  tools,
  extra = [],
  trigger,
  choose,
}: {
  tools: Array<Tool>;
  extra?: ReadonlyArray<MenuItem>;
  trigger: ReactElement;
  choose: (tool: ToolEntry) => void;
}) {
  const [open, toggle] = useState(false);

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger render={trigger} />
      <PopoverContent
        aria-label="Question types"
        align="start"
        className="w-64 gap-1 p-2"
        onKeyDown={walk}
      >
        <Choices
          tools={tools}
          extra={extra}
          choose={choose}
          close={() => toggle(false)}
        />
      </PopoverContent>
    </Popover>
  );
}

function Choices({
  tools,
  extra,
  choose,
  close,
}: {
  tools: Array<Tool>;
  extra: ReadonlyArray<MenuItem>;
  choose: (tool: ToolEntry) => void;
  close: () => void;
}) {
  const [term, filter] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const query = term.trim().toLowerCase();
  const found = findTools(tools, term);

  // Without a search, types keep the order authors know. With one, the best
  // match comes first, because Enter picks it.
  const groups = query ? [{ name: '', tools: found }] : groupTools(found);

  const screens = extra.filter((x) =>
    (' ' + x.label + ' ' + (x.words ?? ''))
      .toLowerCase()
      .includes(query && ' ' + query),
  );

  const pick = (run: () => void) => () => {
    close();
    run();
  };

  const others = !!screens.length && (
    <div key="screens" role="group" aria-label="Screens">
      {screens.map((x) => (
        <Button
          key={x.key}
          variant="ghost"
          className={row}
          disabled={x.disabled}
          title={x.disabled ? x.hint : undefined}
          onClick={pick(x.run)}
        >
          {x.icon}
          {x.label}
        </Button>
      ))}
    </div>
  );

  const heading =
    'text-muted-foreground px-2 pt-2.5 pb-1 text-[11px] font-medium';

  return (
    <>
      <Input
        aria-label="Search question types"
        placeholder="Search"
        value={term}
        className="h-9"
        onChange={(e) => filter(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) {
            return;
          }

          e.preventDefault();
          list.current?.querySelector<HTMLElement>('button')?.click();
        }}
      />
      <div
        ref={list}
        className="max-h-[min(24rem,52dvh)] overflow-y-auto overscroll-contain"
      >
        {!query && others}
        {groups.map((group) => (
          <div
            key={group.name}
            role="group"
            aria-label={group.name || 'Question types'}
          >
            {group.name && <h2 className={heading}>{group.name}</h2>}
            {group.tools.map((t) => {
              const Icon = icon(t.command);

              return (
                <Button
                  key={t.command}
                  variant="ghost"
                  className={row}
                  onClick={pick(() => choose(t))}
                >
                  <Icon className="text-muted-foreground" />
                  {t.name}
                </Button>
              );
            })}
          </div>
        ))}
        {!!query && others}
        {!found.length && !screens.length && (
          <p className="text-muted-foreground p-3 text-xs">Nothing found</p>
        )}
      </div>
    </>
  );
}
