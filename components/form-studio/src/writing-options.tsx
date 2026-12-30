'use client';
import { GripVertical, Plus, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';

import type { FlowField } from '@kit/forms/model';

import type { BlockRef, FieldPath, TextPoint } from './contracts';
import { uid } from './model';
import { isSampleOption, keptOption } from './naming';
import { useStoreValue, useWriting } from './writing-context';
import { WritingText } from './writing-control';
import { writeFields } from './writing-fields';
import type { WritingSession } from './writing-session';

type Choice = Extract<FlowField, { type: 'choice' | 'multi_choice' }>;
type Option = Choice['options'][number];

const FOLD = 9;
const SHOWN = 6;

export const isChoice = (field: FlowField): field is Choice =>
  field.type === 'choice' || field.type === 'multi_choice';

/** Pasted lines without their bullets, numbers and boxes. */
const optionLines = (text: string) =>
  text
    .split(/\r?\n|\t/)
    .map((line) =>
      line.replace(/^\s*(?:[-*•◦]|\d+[.)]|\[[ x]?\]|\(\s?\))\s+/i, '').trim(),
    )
    .filter(Boolean);

function editOptions(
  session: WritingSession,
  at: BlockRef,
  {
    path,
    edit,
    next,
  }: {
    path: FieldPath;
    edit: (options: ReadonlyArray<Option>) => Array<Option> | undefined;
    next?:
      | ((options: ReadonlyArray<Option>) => {
          id: string;
          from: number;
          to: number;
        })
      | undefined;
  },
) {
  session.store.flush();
  let options: Array<Option> | undefined;

  const change = writeFields(session.store.get(), [
    {
      key: '',
      ref: at,
      path,
      field(field) {
        if (!isChoice(field)) {
          return field;
        }

        options = edit(field.options);
        return options ? { ...field, options } : field;
      },
    },
  ]);

  if (!change || !options) {
    return false;
  }

  const { typing: _, ...one } = change;
  const target = next?.(options);

  const point = (offset: number): TextPoint => ({
    ...at,
    part: `choice:${target!.id}`,
    field: path,
    offset,
  });

  return session.studio().commit({
    ...one,
    ...(target && {
      selection: {
        type: 'text',
        anchor: point(target.from),
        focus: point(target.to),
      },
    }),
  });
}

/** Name an option, which adds it when it is not in the list yet. */
function put(
  options: ReadonlyArray<Option>,
  { id, label }: Option,
  after?: string,
): Array<Option> {
  if (options.some((o) => o.id === id)) {
    return options.map((o) => (o.id === id ? { ...o, label } : o));
  }

  const i = options.findIndex((o) => o.id === after) + 1 || options.length;
  return options.toSpliced(i, 0, { id, label });
}

export function WritingOptions({
  at,
  path,
  field,
  buttons,
  describes,
  leave,
}: {
  at: BlockRef;
  path: FieldPath;
  field: Choice;
  /** Drawn as buttons instead of a list. */
  buttons: boolean;
  /** A description follows the options. */
  describes: boolean;
  /** Continue after the question. */
  leave: () => void;
}) {
  const session = useWriting();
  const [open, unfold] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  const [drag, carry] = useState<{ id: string; to: number }>();
  const { options } = field;
  /** An option without a name, which the form cannot store. */
  const [blank, begin] = useState<{ id: string; after: string }>();

  if (blank && options.some((o) => o.id === blank.id)) {
    begin(undefined);
  }

  const long = options.length >= FOLD;

  // A caret sent to an option nobody can see opens the list for good.
  const sought = useStoreValue(({ selection: s }) =>
    s.type === 'text' && s.focus.page === at.page && s.focus.id === at.id
      ? s.focus.part
      : '',
  );

  if (
    long &&
    !open &&
    options.slice(SHOWN).some((o) => sought === `choice:${o.id}`)
  ) {
    unfold(true);
  }

  const shown = long && !open ? options.slice(0, SHOWN) : options;
  const round = field.type === 'choice';

  const edit = (
    change: (options: ReadonlyArray<Option>) => Array<Option> | undefined,
    next?: (options: ReadonlyArray<Option>) => {
      id: string;
      from: number;
      to: number;
    },
  ) => editOptions(session, at, { path, edit: change, next });

  const controlOf = (id: string) =>
    list.current?.querySelector<HTMLTextAreaElement>(
      `textarea[data-part="${CSS.escape('choice:' + id)}"]`,
    );

  useLayoutEffect(() => {
    if (blank) {
      controlOf(blank.id)?.focus({ preventScroll: true });
    }
  }, [blank]);

  function add(after: string) {
    // A name typed a moment ago has to be in the list to be followed.
    session.store.flush();
    unfold(true);
    begin({ id: uid('option'), after });
  }

  function remove(option: Option, focus = true) {
    if (options.length < 3) {
      return session.studio().report('A choice needs at least two options.');
    }

    const i = options.findIndex((o) => o.id === option.id);
    const near = options[i - 1] ?? options[i + 1]!;

    edit(
      (all) => all.filter((o) => o.id !== option.id),
      focus
        ? () => ({
            id: near.id,
            from: near.label.length,
            to: near.label.length,
          })
        : undefined,
    );
  }

  function move(id: string, to: number, focus?: { from: number; to: number }) {
    return edit(
      (all) => {
        const from = all.findIndex((o) => o.id === id);

        if (from < 0 || to < 0 || to >= all.length || from === to) {
          return;
        }

        const next = [...all];
        next.splice(to, 0, ...next.splice(from, 1));
        return next;
      },
      focus && (() => ({ id, ...focus })),
    );
  }

  const order = drag
    ? (() => {
        const next = [...shown];
        const from = next.findIndex((o) => o.id === drag.id);
        next.splice(drag.to, 0, ...next.splice(from, 1));
        return next;
      })()
    : shown;

  const rows = blank
    ? put(order, { id: blank.id, label: '' }, blank.after)
    : order;

  return (
    <div
      ref={list}
      role="group"
      aria-label="Options"
      className={'relative grid gap-0.5 ' + (long || describes ? '' : 'mb-9')}
    >
      {rows.map((option, row) => {
        const i = options.findIndex((o) => o.id === option.id);
        const after = i < 0 ? blank?.after : undefined;

        return (
          <div
            key={option.id}
            data-option-row={option.id}
            data-dragging={drag?.id === option.id || undefined}
            className={
              'group/option data-dragging:bg-muted relative flex items-start gap-2.5 pe-7 text-[15px] leading-6 ' +
              (buttons
                ? 'my-0.5 min-h-10 max-w-md rounded-lg border py-2 ps-3.5'
                : 'min-h-8 rounded-md py-1')
            }
          >
            {!buttons && (
              <span
                aria-hidden
                className={
                  'border-foreground/35 mt-1 size-4 shrink-0 border ' +
                  (round ? 'rounded-full' : 'rounded-[4px]')
                }
              />
            )}
            <WritingText
              at={at}
              path={path}
              part={`choice:${option.id}`}
              label={'Option ' + ((i < 0 ? row : i) + 1)}
              value={option.label}
              placeholder="Option"
              required={keptOption}
              className="grow"
              after={after}
              change={(label) => ({
                field: (f) =>
                  isChoice(f)
                    ? {
                        ...f,
                        options: put(f.options, { ...option, label }, after),
                      }
                    : f,
              })}
              onEmptyBlur={() => {
                begin(undefined);

                edit((all) =>
                  all.length > 2 && all.some((o) => o.id === option.id)
                    ? all.filter((o) => o.id !== option.id)
                    : undefined,
                );
              }}
              onKey={(e) => {
                const { value, selectionStart, selectionEnd } = e.currentTarget;
                const mod = e.metaKey || e.ctrlKey;

                if (e.key === 'Enter' && !mod) {
                  e.preventDefault();

                  const whole =
                    selectionStart === 0 && selectionEnd === value.length;

                  const place = options.findIndex(
                    (o) => o.id === (after ?? option.id),
                  );

                  const next = options[place + 1];

                  // Enter where nothing was typed means the list ends.
                  if (!value || (whole && !next && isSampleOption(value))) {
                    if (after) {
                      begin(undefined);
                    } else if (!value && options.length > 2) {
                      remove(option, false);
                    }

                    leave();
                  } else if (next && isSampleOption(next.label)) {
                    const control = controlOf(next.id);

                    if (control) {
                      session.nav().enter(control, 'start');
                    }
                  } else {
                    add(option.id);
                  }

                  return true;
                }

                if (e.key === 'Backspace' && !mod && !value) {
                  if (after) {
                    e.preventDefault();
                    const control = controlOf(after);

                    if (control) {
                      session.nav().enter(control, 'end');
                    }

                    begin(undefined);
                    return true;
                  }

                  if (options.length < 3) {
                    return false;
                  }

                  e.preventDefault();
                  remove(option);
                  return true;
                }

                if (
                  e.altKey &&
                  !mod &&
                  (e.key === 'ArrowUp' || e.key === 'ArrowDown')
                ) {
                  e.preventDefault();

                  move(option.id, i + (e.key === 'ArrowUp' ? -1 : 1), {
                    from: selectionStart,
                    to: selectionEnd,
                  });

                  return true;
                }

                return false;
              }}
              onPaste={(e) => {
                const lines = optionLines(
                  e.clipboardData.getData('text/plain'),
                );

                if (lines.length < 2) {
                  return;
                }

                e.preventDefault();
                const { value, selectionStart, selectionEnd } = e.currentTarget;

                const whole =
                  !value ||
                  isSampleOption(value) ||
                  (selectionStart === 0 && selectionEnd === value.length);

                const made = lines.map((label) => ({
                  id: uid('option'),
                  label,
                }));

                const last = made.at(-1)!;

                edit(
                  (options) => {
                    // The options that came with the question were examples.
                    const all = options.filter(
                      (o) => o.id === option.id || !isSampleOption(o.label),
                    );

                    const [first, ...rest] = made;

                    // The first line fills an option that is empty or replaced.
                    const filled = whole
                      ? put(all, { ...option, label: first!.label }, after)
                      : all;

                    const at = filled.findIndex((o) => o.id === option.id);

                    return filled.toSpliced(
                      at + 1,
                      0,
                      ...(whole ? rest : made),
                    );
                  },
                  () => ({
                    id: last.id,
                    from: last.label.length,
                    to: last.label.length,
                  }),
                );

                unfold(true);
              }}
            />
            <span
              data-chrome=""
              hidden={!!after}
              className="absolute end-0 top-1 flex opacity-0 group-focus-within/option:opacity-100 focus-within:opacity-100 [[data-writing-host]:not([data-typing])_&]:group-hover/option:opacity-100"
            >
              <button
                type="button"
                tabIndex={-1}
                aria-label={'Remove ' + (option.label || 'option')}
                className="text-muted-foreground hover:text-foreground grid size-6 place-items-center rounded"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => remove(option)}
              >
                <X className="size-3.5" />
              </button>
            </span>
            <button
              type="button"
              tabIndex={-1}
              data-chrome=""
              hidden={!!after}
              aria-label={'Reorder ' + (option.label || 'option')}
              className="text-muted-foreground absolute end-6 top-1 grid h-6 w-5 cursor-grab touch-none place-items-center rounded opacity-0 [[data-writing-host]:not([data-typing])_&]:group-hover/option:opacity-100"
              onPointerDown={(e) => {
                if (e.button) {
                  return;
                }

                e.preventDefault();
                e.stopPropagation();
                const handle = e.currentTarget;
                handle.setPointerCapture(e.pointerId);

                const rows = [
                  ...list.current!.querySelectorAll<HTMLElement>(
                    '[data-option-row]',
                  ),
                ].map((el) => el.getBoundingClientRect());

                let to = i;

                const follow = (event: PointerEvent) => {
                  const under = rows.findIndex(
                    (r) => event.clientY < r.bottom + 1,
                  );

                  to = under < 0 ? rows.length - 1 : under;
                  carry({ id: option.id, to });
                };

                const stop = (event: Event) => {
                  handle.removeEventListener('pointermove', follow);
                  handle.removeEventListener('pointerup', stop);
                  handle.removeEventListener('pointercancel', stop);
                  carry(undefined);

                  if (event.type === 'pointerup') {
                    move(option.id, to);
                  }
                };

                handle.addEventListener('pointermove', follow);
                handle.addEventListener('pointerup', stop);
                handle.addEventListener('pointercancel', stop);
              }}
            >
              <GripVertical className="size-3.5" />
            </button>
          </div>
        );
      })}
      <div
        data-chrome=""
        className={
          'flex flex-wrap gap-x-3 ' +
          (buttons ? '' : 'ps-6 ') +
          // In the margin below, so that it takes no room while it is hidden.
          (long || describes ? '' : 'absolute start-0 top-full z-10')
        }
      >
        {long && (
          <button
            type="button"
            tabIndex={-1}
            aria-expanded={open}
            className="text-muted-foreground hover:text-foreground py-1 text-[13px]"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => unfold(!open)}
          >
            {open ? 'Show fewer' : 'Show all ' + options.length + ' options'}
          </button>
        )}
        <button
          type="button"
          tabIndex={-1}
          className="text-muted-foreground hover:text-foreground flex items-center gap-1 py-1 text-[13px] opacity-0 group-focus-within/question:opacity-100 pointer-coarse:opacity-100 [[data-writing-host]:not([data-typing])_&]:group-hover/question:opacity-100"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => add(options.at(-1)!.id)}
        >
          <Plus className="size-3.5" />
          Add option
        </button>
      </div>
    </div>
  );
}
