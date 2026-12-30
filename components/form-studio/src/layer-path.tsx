'use client';
import { ChevronRight, Ellipsis } from 'lucide-react';
import { Fragment } from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@kit/ui/dropdown-menu';

import { pathTo } from './block-actions';
import { blocks, type BlockRef } from './contracts';
import { title, type Studio } from './model';
import { blockName } from './names';

const crumb =
  'hover:text-foreground text-muted-foreground min-w-0 truncate rounded focus-visible:outline-2 focus-visible:outline-indigo-500';

/** Page, parent and block on one line. The levels between are in a menu. */
export function LayerPath({
  studio: s,
  block: ref,
}: {
  studio: Studio;
  block: BlockRef;
}) {
  const step = s.definition.steps.find((x) => x.id === ref.page)!;

  const levels = [
    {
      key: '',
      name: title(step, s.definition),
      select: () => s.store.select({ type: 'page', page: ref.page }),
    },
    ...pathTo(s, ref).map((b) => ({
      key: b.id,
      name: blockName(s, ref.page, b),
      select: () => s.store.select(blocks(ref.page, [b.id]), true),
    })),
  ];

  // Three names are as many as one line can hold and still be read.
  const hidden = levels.length > 3 ? levels.slice(1, -2) : [];
  const shown = levels.filter((level) => !hidden.includes(level));

  return (
    <nav
      aria-label="Layer path"
      className="flex h-5 min-w-0 items-center gap-1 text-xs whitespace-nowrap"
    >
      {shown.map((level, i) => {
        const last = i === shown.length - 1;

        return (
          <Fragment key={level.key}>
            {i > 0 && (
              <ChevronRight
                aria-hidden
                size={12}
                className="text-muted-foreground shrink-0"
              />
            )}
            {i === 1 && hidden.length > 0 && (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    type="button"
                    aria-label={
                      hidden.length === 1
                        ? 'Show the level between'
                        : 'Show ' + hidden.length + ' levels between'
                    }
                    title={hidden.map((x) => x.name).join(' › ')}
                    className="text-muted-foreground hover:bg-muted hover:text-foreground grid size-5 shrink-0 place-items-center rounded focus-visible:outline-2 focus-visible:outline-indigo-500"
                  >
                    <Ellipsis size={13} />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="max-w-72">
                    {hidden.map((x) => (
                      <DropdownMenuItem key={x.key} onClick={x.select}>
                        <span className="truncate" title={x.name}>
                          {x.name}
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <ChevronRight
                  aria-hidden
                  size={12}
                  className="text-muted-foreground shrink-0"
                />
              </>
            )}
            <button
              type="button"
              title={level.name}
              aria-current={last || undefined}
              className={
                crumb +
                (last
                  ? ' text-foreground flex-[0_1_auto] font-medium'
                  : ' flex-[0_2_auto]')
              }
              onClick={level.select}
            >
              {level.name}
            </button>
          </Fragment>
        );
      })}
    </nav>
  );
}
