'use client';
import {
  ArrowDown,
  ArrowUp,
  BetweenVerticalEnd,
  BetweenVerticalStart,
  Columns2,
  CopyPlus,
  GitBranch,
  Heading,
  Asterisk,
  AlignLeft,
  Repeat2,
  Rows2,
  SquareDashed,
  Trash2,
  Ungroup,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';

import { isColumns, type Condition, type FlowField } from '@kit/forms/model';
import { Button } from '@kit/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@kit/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import { act, findBlock, type BlockAction } from './block-actions';
import type { BlockRef, EditPlan, FieldPath } from './contracts';
import { convertQuestion, typeChange, type Tool } from './model';
import { ConditionEditor } from './rules';
import { askedAs, icon, toolEntries, toolOf, type ToolEntry } from './tools';
import { useSessionRevision, useWriting } from './writing-context';
import { fieldAt, writeFields } from './writing-fields';
import { toggleRequired } from './writing-question';
import type { WritingPanel } from './writing-session';

/** The one open panel. It hangs from what opened it and never moves the text. */
export function WritingPanels() {
  const session = useWriting();
  useSessionRevision();
  const panel = session.panel();

  if (!panel) {
    return null;
  }

  const key = panel.kind + panel.at.page + panel.at.id;

  if (panel.kind === 'block') {
    return <BlockMenu key={key} panel={panel} />;
  }

  const rect = panel.anchor.getBoundingClientRect();

  return (
    <Popover
      key={key}
      open
      onOpenChange={(open) => {
        if (!open) {
          session.show();
        }
      }}
    >
      <PopoverTrigger
        nativeButton={false}
        render={
          <span
            aria-hidden
            className="pointer-events-none fixed"
            style={{
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            }}
          />
        }
      />
      <PopoverContent
        align="end"
        aria-label={panel.kind === 'logic' ? 'Show only when' : 'Turn into'}
        className={
          panel.kind === 'logic'
            ? 'w-80 max-w-[calc(100vw-1rem)] gap-3 p-3'
            : 'max-h-[min(24rem,60dvh)] w-60 gap-0 overflow-y-auto p-1'
        }
      >
        {panel.kind === 'logic' ? (
          <LogicPanel panel={panel} />
        ) : (
          <TypePanel panel={panel} />
        )}
      </PopoverContent>
    </Popover>
  );
}

function LogicPanel({ panel }: { panel: WritingPanel }) {
  const session = useWriting();
  const s = session.studio();
  const field = fieldAt(session.store.get(), panel.at, panel.path);

  if (!field) {
    return null;
  }

  const path = panel.path ?? ([field.id] as FieldPath);
  const groups = path.slice(0, -1);

  const location = {
    stepId: panel.at.page,
    fieldId: path.at(-1)!,
    ...(groups.length && { groups: [...groups] }),
  };

  function rule(name: 'visibleWhen' | 'requiredWhen', value?: Condition) {
    session.store.flush();

    const edit = writeFields(session.store.get(), [
      {
        key: '',
        ref: panel.at,
        path,
        field(now) {
          const next = { ...now, [name]: value };

          if (!value) {
            delete (next as Record<string, unknown>)[name];
          }

          return next as FlowField;
        },
      },
    ]);

    if (!edit) {
      return;
    }

    const { typing: _, ...one } = edit;
    s.commit(one);
  }

  return (
    <>
      <ConditionEditor
        studio={s}
        location={location}
        condition={field.visibleWhen}
        label="Show when"
        onChange={(value) => rule('visibleWhen', value)}
      />
      {!field.type.startsWith('calculated') && (
        <ConditionEditor
          studio={s}
          location={location}
          condition={'requiredWhen' in field ? field.requiredWhen : undefined}
          label="Require when"
          onChange={(value) => rule('requiredWhen', value)}
        />
      )}
      {s.logic && (
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground self-start text-xs underline-offset-2 hover:underline"
          onClick={() => {
            session.show();
            s.logic?.();
          }}
        >
          Open all logic
        </button>
      )}
    </>
  );
}

type Choice = ToolEntry | 'paragraph' | 'heading';

function TypePanel({ panel }: { panel: WritingPanel }) {
  const session = useWriting();

  const [ask, confirm] = useState<{
    into: Choice;
    loses: ReadonlyArray<string>;
  }>();

  const s = session.studio();
  const { at, path } = panel;
  const nested = !!path && path.length > 1;
  const field = fieldAt(session.store.get(), at, path);

  const look =
    session.store.get().presentation.appearance[
      JSON.stringify(path ?? (field && [field.id]))
    ];

  const isSame = (tool: Tool) => tool.create('probe').type === field?.type;

  /** The same type asked another way keeps everything but its look. */
  function restyle(into: ToolEntry) {
    session.store.flush();

    const edit = writeFields(session.store.get(), [
      {
        key: '',
        ref: at,
        path: path ?? [field!.id],
        field: (f) => askedAs(f, look, into),
        style: ({ variant: _, ...rest }) => ({ ...rest, ...into.look }),
      },
    ]);

    session.show();

    if (!edit) {
      return;
    }

    const { typing: _, ...one } = edit;
    s.commit(one);
  }

  function change(into: Choice, sure = false) {
    if (typeof into !== 'string' && isSame(into)) {
      return restyle(into);
    }

    if (nested) {
      const next =
        field && typeof into !== 'string' && convertQuestion(field, into);

      const { definition } = session.store.get();

      if (next) {
        s.commit({
          commands: typeChange(
            definition,
            {
              stepId: at.page,
              fieldId: next.id,
              groups: path.slice(0, -1),
            },
            next,
          ),
        });
      }

      session.show();
      return;
    }

    const plan: EditPlan = session.structure().turnInto(at, into);

    if (plan.ok && plan.loses?.length && !sure) {
      confirm({ into, loses: plan.loses });
      return;
    }

    session.show();
    session.act((x) => x.turnInto(at, into));
  }

  if (ask) {
    return (
      <div className="grid gap-3 p-2" role="alertdialog" aria-label="Confirm">
        <p>
          {ask.loses.join(', ')} will be removed. You can undo this afterwards.
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            autoFocus
            onClick={() => change(ask.into, true)}
          >
            Change type
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => session.show()}
          >
            Keep
          </Button>
        </div>
      </div>
    );
  }

  const row = (
    key: string,
    name: string,
    { Icon, into }: { Icon: LucideIcon; into: Choice },
  ) => (
    <button
      key={key}
      type="button"
      className="hover:bg-muted focus-visible:bg-muted flex items-center gap-2.5 rounded-md px-2 py-1.5 text-start text-sm outline-none"
      onClick={() => change(into)}
    >
      <Icon className="text-muted-foreground size-4" />
      {name}
    </button>
  );

  return (
    <div
      className="grid"
      onKeyDown={(e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') {
          return;
        }

        e.preventDefault();

        const step =
          e.key === 'ArrowDown'
            ? 'nextElementSibling'
            : 'previousElementSibling';

        ((e.target as HTMLElement)[step] as HTMLElement | null)?.focus();
      }}
    >
      {!nested &&
        row('paragraph', 'Text', { Icon: AlignLeft, into: 'paragraph' })}
      {!nested && row('heading', 'Heading', { Icon: Heading, into: 'heading' })}
      {toolEntries(s.tools)
        .filter((t) => {
          if (field && isSame(t)) {
            return t.command !== toolOf(s.tools, field, look)?.command;
          }

          if (t.look || t.rules) {
            return false;
          }

          return !nested || (!!field && !!convertQuestion(field, t));
        })
        .map((t) => row(t.command, t.name, { Icon: icon(t.command), into: t }))}
    </div>
  );
}

function BlockMenu({ panel }: { panel: WritingPanel }) {
  const session = useWriting();
  const s = session.studio();
  const { at } = panel;
  const state = session.store.get();
  const { styles } = state.presentation.theme;
  const [open, toggle] = useState(true);
  const [follow, queue] = useState<WritingPanel>();
  // The menu fades out as it was, also when its block has just been deleted.
  const [found] = useState(() => findBlock(s, at));

  if (!found) {
    return null;
  }

  const { block, parent, siblings, index } = found;
  const rect = panel.anchor.getBoundingClientRect();
  const column = !!parent && isColumns(parent, styles);
  const grid = isColumns(block, styles);
  const field = block.field ? fieldAt(state, at) : undefined;
  const text = !field && (block.kind === 'slot' || !!block.rich);

  const chosen: ReadonlyArray<BlockRef> =
    state.selection.type === 'blocks' &&
    state.selection.blocks.some((b) => b.page === at.page && b.id === at.id)
      ? state.selection.blocks
      : [at];

  const item = (
    name: string,
    Icon: LucideIcon,
    {
      run,
      keys,
      disabled = false,
    }: {
      run: () => void;
      keys?: string | undefined;
      disabled?: boolean | undefined;
    },
  ) => (
    <DropdownMenuItem key={name} disabled={disabled} onClick={run}>
      <Icon />
      {name}
      {keys && <DropdownMenuShortcut>{keys}</DropdownMenuShortcut>}
    </DropdownMenuItem>
  );

  const run = (action: BlockAction) => () => void act(s, action, chosen);

  // The next panel opens once this menu has given focus back.
  const next = (kind: 'logic' | 'type') => () => {
    queue({
      kind,
      at,
      anchor: panel.anchor,
      ...(field && { path: [field.id] as FieldPath }),
    });
  };

  return (
    <DropdownMenu
      open={open}
      onOpenChange={toggle}
      onOpenChangeComplete={(shown) => {
        if (!shown && session.panel() === panel) {
          session.show(follow);
        }
      }}
    >
      <DropdownMenuTrigger
        nativeButton={false}
        render={
          <span
            aria-hidden
            className="pointer-events-none fixed"
            style={{
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            }}
          />
        }
      />
      <DropdownMenuContent
        aria-label="Block actions"
        // Selected blocks keep the keyboard. After any other action the caret
        // is already where it belongs. Returning the host instead would focus
        // the first thing inside it that takes the keyboard, the text.
        finalFocus={() => {
          if (session.store.get().selection.type === 'blocks') {
            session.host()?.focus({ preventScroll: true });
          }

          return false;
        }}
        align="start"
        className="w-60"
      >
        {(field || text) && item('Turn into…', Repeat2, { run: next('type') })}
        {field &&
          !field.type.startsWith('calculated') &&
          item(
            'required' in field && field.required ? 'Make optional' : 'Require',
            Asterisk,
            { run: () => toggleRequired(session, at, [field.id]) },
          )}
        {field && item('Show only when…', GitBranch, { run: next('logic') })}
        {(field || text) && <DropdownMenuSeparator />}
        {item('Duplicate', CopyPlus, { run: run('duplicate'), keys: '⌘D' })}
        {item('Move up', ArrowUp, {
          run: run('earlier'),
          keys: '⌥↑',
          disabled: !index,
        })}
        {item('Move down', ArrowDown, {
          run: run('later'),
          keys: '⌥↓',
          disabled: index === siblings.length - 1,
        })}
        <DropdownMenuSeparator />
        {!column &&
          item('Group in a section', SquareDashed, {
            run: run('section'),
            keys: '⌘G',
          })}
        {!column && item('Make columns', Columns2, { run: run('columns') })}
        {column &&
          item('Add column before', BetweenVerticalStart, {
            run: run('column-before'),
          })}
        {(column || grid) &&
          item(column ? 'Add column after' : 'Add column', BetweenVerticalEnd, {
            run: run('column-after'),
          })}
        {block.kind === 'group' &&
          !column &&
          item('Ungroup', Ungroup, { run: run('unwrap'), keys: '⇧⌘G' })}
        {!parent &&
          index > 0 &&
          item('Start a new page here', Rows2, {
            run: () => {
              session.act((x) => x.splitPage(at));
            },
          })}
        <DropdownMenuSeparator />
        {column
          ? item('Remove column', Trash2, { run: run('remove-column') })
          : item('Delete', Trash2, { run: run('remove'), keys: '⌫' })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
