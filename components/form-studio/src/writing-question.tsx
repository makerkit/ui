'use client';
import { Asterisk, GitBranch, Plus, TextQuote } from 'lucide-react';
import { useState, type ReactNode, createElement } from 'react';

import { FormFieldRenderer } from '@kit/forms';
import type { Appearance, FlowField } from '@kit/forms/model';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import { focusOf, type BlockRef, type FieldPath } from './contracts';
import { plainLabel } from './labels';
import { describe, uid, type Tool } from './model';
import { keptLabel, LABEL_HINT } from './naming';
import { icon, toolOf } from './tools';
import { useStoreValue, useWriting } from './writing-context';
import { WritingText } from './writing-control';
import { fieldAt, writeFields } from './writing-fields';
import { isChoice, WritingOptions } from './writing-options';
import type { WritingSession } from './writing-session';

const typed = new Set(['text', 'url', 'email', 'decimal', 'number']);

export function WritingQuestion({ at }: { at: BlockRef }) {
  const session = useWriting();
  const root = useStoreValue((state) => fieldAt(state, at)?.id);

  if (!root) {
    return null;
  }

  return (
    <div
      data-question=""
      className="group/question relative"
      onMouseDown={(e) => {
        const target = e.target as HTMLElement;

        if (
          target.closest('textarea,button,a,[data-chrome]') ||
          e.button ||
          e.shiftKey ||
          e.metaKey ||
          e.ctrlKey
        ) {
          return;
        }

        // Whitespace around a question continues in its nearest text.
        e.preventDefault();
        nearestControl(e.currentTarget, e.clientX, e.clientY)?.focus();
        session.track();
      }}
    >
      <Tools at={at} root={root} />
      <Field at={at} path={[root]} />
    </div>
  );
}

function nearestControl(root: HTMLElement, x: number, y: number) {
  let best: { el: HTMLTextAreaElement; distance: number } | undefined;

  for (const el of root.querySelectorAll('textarea')) {
    const r = el.getBoundingClientRect();

    const distance =
      Math.max(r.top - y, y - r.bottom, 0) * 4 +
      Math.max(r.left - x, x - r.right, 0);

    if (!best || distance < best.distance) {
      best = { el, distance };
    }
  }

  if (!best) {
    return;
  }

  const { length } = best.el.value;
  best.el.setSelectionRange(length, length);
  return best.el;
}

function Field({ at, path }: { at: BlockRef; path: FieldPath }): ReactNode {
  const session = useWriting();
  const [describing, addHelp] = useState(false);
  const key = JSON.stringify(path);

  const { field, look, name } = useStoreValue((state) => {
    const field = fieldAt(state, at, path);

    return {
      field,
      look: state.presentation.appearance[key],
      // Renaming a question also changes the titles that show its answer.
      name: field ? plainLabel(state.definition, field.label) : '',
    };
  });

  const asked = useStoreValue(
    ({ selection: s }) =>
      s.type === 'text' &&
      s.focus.part === 'help' &&
      s.focus.page === at.page &&
      s.focus.id === at.id &&
      JSON.stringify(s.focus.field ?? path.slice(0, 1)) === key,
  );

  if (asked && !describing) {
    addHelp(true);
  }

  if (!field) {
    return null;
  }

  const style: Appearance = look ?? {};

  const controlPath = path.flatMap((id, i) =>
    i < path.length - 1 ? [id, 'sample'] : [id],
  ) as unknown as [string, ...Array<string>];

  function answer(control: ReactNode) {
    if (!field) {
      return null;
    }

    if (isChoice(field)) {
      return (
        <WritingOptions
          at={at}
          path={path}
          field={field}
          buttons={style.variant === 'buttons'}
          describes={!!style.description || describing || asked}
          leave={() =>
            session.act((x) =>
              x.split({ ...at, part: 'label', offset: field.label.length }),
            )
          }
        />
      );
    }

    if (field.type === 'repeat') {
      return (
        <div className="border-border ms-1 grid gap-6 border-s ps-5">
          {field.fields.map((child) => (
            <Field key={child.id} at={at} path={[...path, child.id]} />
          ))}
          <AddNested at={at} path={path} />
        </div>
      );
    }

    if (typed.has(field.type) && style.variant !== 'scale') {
      return (
        <div
          className={
            'border-input text-muted-foreground flex max-w-md cursor-text items-start rounded-lg border px-3 py-2 text-sm focus-within:border-indigo-400 ' +
            (style.variant === 'long' ? 'min-h-20' : 'min-h-9')
          }
        >
          <WritingText
            at={at}
            path={path}
            part="placeholder"
            label={'Placeholder for ' + name}
            value={style.placeholder ?? ''}
            placeholder="Add a placeholder"
            className="grow"
            change={(text) => ({
              style: ({ placeholder: _, ...rest }) =>
                text ? { ...rest, placeholder: text } : rest,
            })}
          />
        </div>
      );
    }

    return (
      <div inert className="pointer-events-none max-w-lg opacity-80">
        {control}
      </div>
    );
  }

  const conditional =
    field.visibleWhen ?? ('requiredWhen' in field && field.requiredWhen);

  return (
    <div data-address={key} className="min-w-0">
      <FormFieldRenderer
        node={{
          type: 'field',
          path: controlPath,
          field,
          required: 'required' in field && !!field.required,
          ...('options' in field && { options: field.options }),
        }}
        context={{
          ...session.studio().samples,
          prefix: 'writing-' + at.id,
          disabled: false,
          issues: [],
          session: null,
          appearance: { [key]: style },
          editing: {
            label: (
              <WritingText
                at={at}
                path={path}
                part="label"
                label={path.length > 1 ? 'Nested question' : 'Question'}
                value={field.label}
                placeholder={LABEL_HINT}
                required={keptLabel}
                change={(label) => ({ field: (f) => ({ ...f, label }) })}
              />
            ),
            ...((!!style.description || describing || asked) && {
              help: (
                <WritingText
                  at={at}
                  path={path}
                  part="help"
                  label={'Description for ' + name}
                  value={style.description ?? ''}
                  placeholder="Add a description"
                  className="w-full"
                  change={(text) => ({
                    style: ({ description: _, ...rest }) =>
                      text ? { ...rest, description: text } : rest,
                  })}
                  onEmptyBlur={() => addHelp(false)}
                />
              ),
            }),
            answer,
          },
        }}
      />
      {conditional && <Rules at={at} path={path} field={field} />}
    </div>
  );
}

function Rules({
  at,
  path,
  field,
}: {
  at: BlockRef;
  path: FieldPath;
  field: FlowField;
}) {
  const session = useWriting();

  const text = useStoreValue(({ definition }) => {
    if (field.visibleWhen) {
      return 'Shows when ' + describe(definition, field.visibleWhen);
    }

    return 'requiredWhen' in field && field.requiredWhen
      ? 'Required when ' + describe(definition, field.requiredWhen)
      : '';
  });

  return (
    <button
      type="button"
      data-chrome=""
      className="text-muted-foreground hover:text-foreground mt-2 flex max-w-full items-center gap-1.5 text-start text-xs"
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) =>
        session.show({ kind: 'logic', at, path, anchor: e.currentTarget })
      }
    >
      <GitBranch className="size-3 shrink-0" />
      <span className="truncate">{text}</span>
    </button>
  );
}

/** Sits in the margin above the question that is being edited. */
function Tools({ at, root }: { at: BlockRef; root: string }) {
  const session = useWriting();

  const view = useStoreValue((state) => {
    const { selection } = state;
    const focus = focusOf(selection);

    if (focus?.page !== at.page || focus.id !== at.id) {
      return;
    }

    let path: FieldPath = [root];

    if (selection.type === 'text') {
      if (selection.anchor.id !== at.id) {
        return;
      }

      path = selection.focus.field ?? path;
    }

    const field = fieldAt(state, at, path);
    const look = state.presentation.appearance[JSON.stringify(path)];
    return field && { field, path, look, help: !!look?.description };
  });

  if (!view) {
    return null;
  }

  const { field, path } = view;
  const tool = toolOf(session.studio().tools, field, view.look);
  const Icon = icon(tool?.command ?? field.type);

  const style =
    'text-muted-foreground hover:text-foreground hover:bg-muted aria-pressed:bg-muted aria-pressed:text-foreground flex h-6 items-center gap-1 rounded px-1.5 text-xs';

  // The caret stays in the text while a tool is used.
  const keep = (e: { preventDefault: () => void }) => e.preventDefault();

  return (
    <div
      data-chrome=""
      role="toolbar"
      aria-label="Question"
      className="absolute end-0 bottom-full z-10 flex items-center rounded-md backdrop-blur-sm"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={'Question type, ' + (tool?.name ?? field.type)}
        aria-haspopup="dialog"
        className={style}
        onMouseDown={keep}
        onClick={(e) =>
          session.show({ kind: 'type', at, path, anchor: e.currentTarget })
        }
      >
        {createElement(Icon, { className: 'size-3.5' })}
        <span className="hidden whitespace-nowrap @min-[448px]:inline">
          {tool?.name}
        </span>
      </button>
      {!field.type.startsWith('calculated') && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Required"
          title="Required"
          aria-pressed={'required' in field && !!field.required}
          className={style}
          onMouseDown={keep}
          onClick={() => toggleRequired(session, at, path)}
        >
          <Asterisk className="size-3.5" />
        </button>
      )}
      {!view.help && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Add description"
          title="Add description"
          className={style}
          onMouseDown={keep}
          onClick={() => session.describe(at, path)}
        >
          <TextQuote className="size-3.5" />
        </button>
      )}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Show only when"
        title="Show only when…"
        className={style}
        onMouseDown={keep}
        onClick={(e) =>
          session.show({ kind: 'logic', at, path, anchor: e.currentTarget })
        }
      >
        <GitBranch className="size-3.5" />
      </button>
    </div>
  );
}

export function toggleRequired(
  session: WritingSession,
  at: BlockRef,
  path: FieldPath,
) {
  session.store.flush();

  const edit = writeFields(session.store.get(), [
    {
      key: '',
      ref: at,
      path,
      field(field) {
        if ('required' in field && field.required) {
          const { required: _, ...rest } = field;
          return rest as FlowField;
        }

        return { ...field, required: true } as FlowField;
      },
    },
  ]);

  if (!edit) {
    return;
  }

  const { typing: _, ...one } = edit;
  session.studio().commit(one);
}

function AddNested({ at, path }: { at: BlockRef; path: FieldPath }) {
  const session = useWriting();
  const [open, toggle] = useState(false);

  function add(tool: Tool) {
    toggle(false);
    session.store.flush();
    const field = tool.create(uid());

    const point = (offset: number) => ({
      ...at,
      part: 'label' as const,
      field: [...path, field.id] as unknown as FieldPath,
      offset,
    });

    session.studio().commit({
      commands: [
        {
          type: 'field.insert',
          into: { stepId: at.page, groups: [...path] },
          field,
        },
      ],
      selection: {
        type: 'text',
        anchor: point(0),
        focus: point(field.label.length),
      },
    });
  }

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger
        type="button"
        data-chrome=""
        className="text-muted-foreground hover:text-foreground flex items-center gap-1 justify-self-start text-[13px]"
      >
        <Plus className="size-3.5" />
        Add question
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 gap-0 p-1">
        {session
          .studio()
          .tools.filter((t) => t.command !== 'repeat')
          .map((tool) => {
            const Icon = icon(tool.command);

            return (
              <button
                key={tool.command}
                type="button"
                className="hover:bg-muted flex items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm"
                onClick={() => add(tool)}
              >
                <Icon className="text-muted-foreground size-4" />
                {tool.name}
              </button>
            );
          })}
      </PopoverContent>
    </Popover>
  );
}
