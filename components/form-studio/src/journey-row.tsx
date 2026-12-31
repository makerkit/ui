'use client';
import {
  ChevronDown,
  CornerDownRight,
  Ellipsis,
  Eye,
  Flag,
  GitBranch,
  Group,
  Hand,
  Text,
} from 'lucide-react';
import {
  createElement,
  memo,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';

import { Button } from '@kit/ui/button';

import type { Drop } from './journey-actions';
import { ActionMenu, type MenuItem } from './journey-menu';
import type { JourneyScreen, QuestionScreen } from './journey-model';
import { icon } from './tools';

const edges = {
  before:
    'before:absolute before:inset-x-1 before:-top-0.5 before:h-0.5 before:rounded before:bg-indigo-500',
  after:
    'after:absolute after:inset-x-1 after:-bottom-0.5 after:h-0.5 after:rounded after:bg-indigo-500',
};

export const asks = (x: JourneyScreen | undefined): x is QuestionScreen =>
  x?.kind === 'question';

export type RowActions = {
  select: (id: string, keep: boolean) => void;
  ask: (id: string, block: string, end: number) => void;
  keys: (e: KeyboardEvent<HTMLElement>, id: string) => void;
  drag: (e: PointerEvent<HTMLElement>, id: string) => void;
  menu: (id: string) => Array<MenuItem>;
  toggle: (id: string) => void;
};

type RowView = {
  id: string;
  kind: JourneyScreen['kind'];
  title: string;
  number: number | undefined;
  field: string | undefined;
  primary: boolean;
  condition: string | undefined;
  routes: Array<{ rule: string; to: string }>;
  group: Array<{ block: string; label: string }> | undefined;
  open: boolean;
  current: boolean;
  lit: boolean;
  /** The row that Tab lands on. */
  reachable: boolean;
  moving: boolean;
  edge: Drop['side'] | undefined;
};

/** Every key typed on the canvas renders the list. A long conversation stays
 * quick because only rows that look different are drawn again. */
export const Row = memo(
  function Row({
    act,
    id,
    kind,
    title,
    number,
    field,
    primary,
    condition,
    routes,
    group,
    open,
    current,
    lit,
    reachable,
    moving,
    edge,
  }: RowView & { act: RefObject<RowActions> }) {
    const question = kind === 'question';
    let Icon = Text;

    if (kind === 'welcome') {
      Icon = Hand;
    } else if (kind === 'ending') {
      Icon = Flag;
    } else if (group) {
      Icon = Group;
    } else if (field) {
      Icon = icon(field);
    }

    return (
      <li
        data-screen={id}
        onPointerDown={(e) => act.current.drag(e, id)}
        className={
          'group/row relative rounded-md ' +
          (lit ? 'bg-indigo-500/10 ' : 'hover:bg-muted ') +
          (moving ? 'opacity-45 ' : '') +
          (edge ? edges[edge] : '')
        }
      >
        <button
          type="button"
          aria-current={current}
          tabIndex={reachable ? 0 : -1}
          className={
            'focus-visible:ring-ring flex min-h-9 w-full min-w-0 items-start gap-2 rounded-md py-2 ps-2 text-start text-[13px] leading-5 outline-none select-none focus-visible:ring-2 ' +
            (group ? 'pe-14' : 'pe-9')
          }
          onClick={(e) => act.current.select(id, e.shiftKey)}
          onKeyDown={(e) => act.current.keys(e, id)}
        >
          <span
            data-drag={question ? '' : undefined}
            className={
              'text-muted-foreground flex h-5 shrink-0 items-center gap-1.5 text-xs tabular-nums ' +
              (question ? 'touch-none' : '')
            }
          >
            <span className="w-4 text-end">{number}</span>
            {createElement(Icon, { size: 14, 'aria-hidden': true })}
          </span>
          <span className="grid min-w-0 flex-1">
            <span className="truncate">{title}</span>
            {condition && (
              <span
                className="text-foreground/70 flex min-w-0 items-center gap-1 text-xs"
                title={'Shown if ' + condition}
              >
                <Eye size={11} className="shrink-0" aria-hidden />
                <span className="truncate">Shown if {condition}</span>
              </span>
            )}
            {routes.map((r, index) => (
              <span
                key={index}
                className="text-foreground/70 flex min-w-0 items-center gap-1 text-xs"
                title={'If ' + r.rule}
              >
                <GitBranch
                  size={11}
                  className="shrink-0 text-indigo-600 dark:text-indigo-300"
                  aria-hidden
                />
                <span className="sr-only">If {r.rule}, go to </span>
                <span className="truncate">{r.to}</span>
              </span>
            ))}
            {primary && (
              <span className="text-foreground/70 text-xs">Default</span>
            )}
          </span>
        </button>
        {group && (
          <button
            type="button"
            aria-expanded={open}
            aria-label={(open ? 'Collapse ' : 'Expand ') + title}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute end-8 top-1.5 grid size-6 place-items-center rounded focus-visible:ring-2"
            onClick={() => act.current.toggle(id)}
          >
            <ChevronDown size={14} className={open ? '' : '-rotate-90'} />
          </button>
        )}
        <span
          className={
            'absolute end-1 top-1 opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 has-aria-expanded:opacity-100 [@media(pointer:coarse)]:opacity-100 ' +
            (current ? 'opacity-100' : '')
          }
          onPointerDown={(e) => e.stopPropagation()}
        >
          <ActionMenu
            trigger={
              <Button
                size="icon-xs"
                variant="ghost"
                className="size-7"
                aria-label={'Actions for ' + title}
                title="Actions"
                tabIndex={current ? 0 : -1}
              >
                <Ellipsis />
              </Button>
            }
            items={() => act.current.menu(id)}
          />
        </span>
        {group && open && (
          <ul className="grid pb-1">
            {group.map((q) => (
              <li key={q.block}>
                <button
                  type="button"
                  className="text-foreground/70 hover:text-foreground focus-visible:ring-ring flex min-h-7 w-full min-w-0 items-center gap-1.5 rounded ps-9 pe-2 text-start text-xs focus-visible:ring-2"
                  onClick={() => act.current.ask(id, q.block, q.label.length)}
                >
                  <CornerDownRight size={11} className="shrink-0" aria-hidden />
                  <span className="truncate">{q.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  },
  ({ act: _, ...a }, { act: __, ...b }) =>
    JSON.stringify(a) === JSON.stringify(b),
);
