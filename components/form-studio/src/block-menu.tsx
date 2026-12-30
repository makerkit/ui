'use client';
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  BetweenVerticalEnd,
  BetweenVerticalStart,
  Columns2,
  CopyPlus,
  CornerLeftUp,
  Eye,
  EyeOff,
  FileInput,
  Focus,
  GitBranch,
  Link2,
  Lock,
  LockOpen,
  PencilLine,
  SquareDashed,
  Trash2,
  Ungroup,
  Unlink2,
  type LucideIcon,
} from 'lucide-react';
import { useRef } from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@kit/ui/dropdown-menu';

import { act, asksQuestion, findBlock, isGrid, toPage } from './block-actions';
import type { BlockAction } from './block-actions';
import type { BlockRef } from './contracts';
import { useDesign } from './design-context';
import { title, type Studio } from './model';
import { editStyle, valueAt } from './responsive';

/** The blocks an action applies to: the selection when it holds this one. */
export function targetsOf(s: Studio, ref: BlockRef): ReadonlyArray<BlockRef> {
  const { selection } = s.store.get();

  return selection.type === 'blocks' &&
    selection.blocks.some((b) => b.page === ref.page && b.id === ref.id)
    ? selection.blocks
    : [ref];
}

/** One menu for the canvas, the outline, right click and the keyboard. */
export function BlockMenu({ studio: s }: { studio: Studio }) {
  const design = useDesign();
  // Set by actions that open a field to type in.
  const { startTyping, finishTyping } = useMenuFocus();
  const { menu, size } = design;
  const found = findBlock(s, menu?.ref);

  if (!menu || !found) {
    return null;
  }

  const { block, parent, siblings, index } = found;
  const { ref } = menu;
  const { styles } = s.presentation.theme;
  const refs = targetsOf(s, ref);
  const single = refs.length === 1;
  const column = isGrid(parent, styles);
  const grid = isGrid(block, styles);
  const question = asksQuestion(block);
  const pages = s.definition.steps;

  const described =
    block.field &&
    s.presentation.appearance[JSON.stringify([block.field])]?.description;

  const hidden = !!valueAt(block, size, styles).hidden;

  const isolated =
    design.isolated?.id === ref.id && design.isolated.page === ref.page;

  const item = (
    label: string,
    Icon: LucideIcon,
    {
      run,
      options: { keys, disabled = false } = {},
    }: {
      run: () => void;
      options?: { keys?: string; disabled?: boolean } | undefined;
    },
  ) => (
    <DropdownMenuItem key={label} disabled={disabled} onClick={run}>
      <Icon />
      {label}
      {keys && <DropdownMenuShortcut>{keys}</DropdownMenuShortcut>}
    </DropdownMenuItem>
  );

  const action = (
    label: string,
    Icon: LucideIcon,
    {
      name,
      options,
    }: {
      name: BlockAction;
      options?: { keys?: string; disabled?: boolean } | undefined;
    },
  ) => item(label, Icon, { run: () => act(s, name, refs), options });

  const where = {
    desktop: '',
    tablet: ' on tablet and mobile',
    mobile: ' on mobile',
  }[size];

  return (
    <DropdownMenu
      open
      onOpenChange={(open) => {
        if (!open) {
          design.openMenu();
        }
      }}
    >
      <DropdownMenuTrigger
        nativeButton={false}
        render={
          <span
            aria-hidden
            className="pointer-events-none fixed size-px"
            style={{ left: menu.x, top: menu.y }}
          />
        }
      />
      <DropdownMenuContent
        aria-label="Block actions"
        className="w-60"
        sideOffset={2}
        // Closing must not take focus back from the name being typed.
        finalFocus={() => {
          const keep = finishTyping();
          return !keep;
        }}
      >
        {block.locked ? (
          action('Unlock', LockOpen, { name: 'lock' })
        ) : (
          <>
            {single &&
              item('Rename', PencilLine, {
                run: () => {
                  startTyping();
                  design.rename(ref, menu.at);
                },
                options: {
                  keys: 'F2',
                },
              })}
            {action('Duplicate', CopyPlus, {
              name: 'duplicate',
              options: { keys: '⌘D' },
            })}
            {block.kind === 'group' &&
              !column &&
              single &&
              action('Duplicate and keep linked', Link2, { name: 'link' })}
            {block.component &&
              single &&
              action('Unlink from other copies', Unlink2, { name: 'detach' })}
            <DropdownMenuSeparator />
            {!column && (
              <>
                {action('Group in a section', SquareDashed, {
                  name: 'section',
                  options: {
                    keys: '⌘G',
                  },
                })}
                {action('Make columns', Columns2, { name: 'columns' })}
              </>
            )}
            {block.kind === 'group' &&
              !column &&
              single &&
              action('Ungroup', Ungroup, { name: 'unwrap' })}
            {(column || grid) && single && (
              <>
                {column &&
                  action('Add column before', BetweenVerticalStart, {
                    name: 'column-before',
                  })}
                {action(
                  column ? 'Add column after' : 'Add column',
                  BetweenVerticalEnd,
                  { name: 'column-after' },
                )}
              </>
            )}
            {!column &&
              parent &&
              action('Move out of section', CornerLeftUp, { name: 'out' })}
            {!column && pages.length > 1 && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <FileInput />
                  Move to page
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="max-h-72 w-56 overflow-y-auto">
                  {pages.map((step, i) => (
                    <DropdownMenuItem
                      key={step.id}
                      disabled={step.id === ref.page}
                      onClick={() => toPage(s, refs, step.id)}
                    >
                      <span className="text-muted-foreground w-4 text-xs tabular-nums">
                        {i + 1}
                      </span>
                      <span className="truncate">
                        {title(step, s.definition)}
                      </span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}
            {action('Move up', ArrowUp, {
              name: 'earlier',
              options: {
                keys: '⌥↑',
                disabled: !index,
              },
            })}
            {action('Move down', ArrowDown, {
              name: 'later',
              options: {
                keys: '⌥↓',
                disabled: index === siblings.length - 1,
              },
            })}
            <DropdownMenuSeparator />
            {block.kind === 'group' &&
              single &&
              item(isolated ? 'Show the whole page' : 'Focus on this', Focus, {
                run: () => design.isolate(isolated ? undefined : ref),
              })}
            {single &&
              block.field &&
              !described &&
              item('Add description', AlignLeft, {
                run: () => {
                  startTyping();

                  s.store.select({
                    type: 'blocks',
                    blocks: [ref],
                    part: 'help',
                  });
                },
              })}
            {question
              ? single &&
                block.field &&
                s.logic &&
                item('Show only when…', GitBranch, { run: () => s.logic?.() })
              : item(
                  (hidden ? 'Show' : 'Hide') + where,
                  hidden ? Eye : EyeOff,
                  {
                    run: () =>
                      s.commit(
                        editStyle(s.store.get(), refs, {
                          size,
                          delta: {
                            // An inherited `hidden` has to be answered, not removed.
                            hidden:
                              hidden && size === 'desktop'
                                ? undefined
                                : !hidden,
                          },
                        }),
                      ),
                  },
                )}
            {action('Lock', Lock, { name: 'lock' })}
            <DropdownMenuSeparator />
            {column && single
              ? action('Remove column', Trash2, { name: 'remove-column' })
              : action('Delete', Trash2, {
                  name: 'remove',
                  options: { keys: '⌫' },
                })}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function useMenuFocus() {
  const typing = useRef(false);

  return {
    startTyping: () => {
      typing.current = true;
    },
    finishTyping: () => {
      const keep = typing.current;
      typing.current = false;
      return keep;
    },
  };
}
