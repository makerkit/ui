'use client';
import { GripVertical, Plus, X } from 'lucide-react';
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import { flushSync } from 'react-dom';

import { FormFieldRenderer } from '@kit/forms';
import { move, type ChoiceOption } from '@kit/forms/model';

import type { DocumentEdit } from './contracts';
import { Editable } from './journey-editable';
import { appearanceEdit, fieldEdit } from './journey-model';
import { blockSpot, lengthOf, placeCaret } from './journey-text';
import { plainLabel } from './labels';
import { uid, type FlowField, type Studio } from './model';
import { LABEL_HINT, keptLabel, keptOption } from './naming';

export type ChoiceField = Extract<
  FlowField,
  { type: 'choice' | 'multi_choice' }
>;

export function hasChoices(field: FlowField): field is ChoiceField {
  return field.type === 'choice' || field.type === 'multi_choice';
}

type Blank = { id: string; after: string };

function withBlank(
  options: ReadonlyArray<ChoiceOption>,
  { id, after }: Blank,
  label = '',
): Array<ChoiceOption> {
  const at = options.findIndex((o) => o.id === after) + 1;
  return options.toSpliced(at, 0, { id, label });
}

/** Every change to a list of choices, planned from the latest draft. */
export function choiceEdits(
  s: Studio,
  page: string,
  { block, field }: { block: string; field: ChoiceField },
) {
  const caret = (id: string, from: number, to = from) =>
    blockSpot(page, block, `choice:${id}`).select(from, to);

  function save(
    options: ReadonlyArray<ChoiceOption>,
    selection?: DocumentEdit['selection'],
  ) {
    return s.commit({
      ...fieldEdit(page, { ...field, options: [...options] } as FlowField),
      ...(selection && { selection }),
    });
  }

  return {
    /** Pasted lines, after a choice. */
    add(after: string, labels: Array<string>) {
      const at = field.options.findIndex((o) => o.id === after) + 1;

      const added = labels.map((label) => ({ id: uid('option'), label }));
      const last = added.at(-1)!;

      return save(
        [...field.options.slice(0, at), ...added, ...field.options.slice(at)],
        caret(last.id, last.label.length),
      );
    },
    remove(id: string) {
      const at = field.options.findIndex((o) => o.id === id);
      const near = field.options[at - 1] ?? field.options[at + 1];

      return save(
        field.options.filter((o) => o.id !== id),
        near && caret(near.id, near.label.length),
      );
    },
    move(id: string, to: number) {
      const from = field.options.findIndex((o) => o.id === id);

      if (from === to || !field.options[to]) {
        return false;
      }

      return save(move(field.options, from, to));
    },
    /** Naming a new choice is what adds it. */
    rename: (id: string, label: string, after = '') =>
      fieldEdit(page, {
        ...field,
        options: field.options.some((o) => o.id === id)
          ? field.options.map((o) => (o.id === id ? { ...o, label } : o))
          : withBlank(field.options, { id, after }, label),
      } as FlowField),
  };
}

const typed = ['text', 'email', 'url', 'number', 'decimal'];

export function JourneyQuestion({
  studio: s,
  page,
  block,
  field,
  number,
  size,
}: {
  studio: Studio;
  page: string;
  block: string;
  field: FlowField;
  number: number;
  size: 'large' | 'medium';
}) {
  const prefix = useId();
  const [describing, describe] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  /** A choice without a name yet, which the form cannot store. */
  const [blank, begin] = useState<Blank>();
  const made = useRef<string>(undefined);
  const options = hasChoices(field) ? field.options : undefined;

  if (blank && options?.some((o) => o.id === blank.id)) {
    begin(undefined);
  }

  useLayoutEffect(() => {
    if (!blank) {
      return;
    }

    const { key } = blockSpot(page, block, `choice:${blank.id}`);

    root.current
      ?.querySelector<HTMLElement>(`[data-spot="${CSS.escape(key)}"]`)
      ?.focus();
  }, [blank, page, block]);

  function addChoice(after = options!.at(-1)!.id) {
    // A name typed a moment ago has to be there to be followed.
    s.store.flush();
    const id = uid('option');
    made.current = id;
    begin({ id, after });
  }

  const appearance = s.presentation.appearance[JSON.stringify([field.id])];
  const path: [string] = [field.id];
  const required = 'required' in field && !!field.required;
  const cards = hasChoices(field) && appearance?.variant !== 'dropdown';

  const custom = s.samples?.renderControl?.({
    type: 'field',
    path,
    field,
    required,
    id: prefix,
    disabled: true,
    describedBy: prefix,
    onChange: () => {},
  });

  const hint =
    typed.includes(field.type) &&
    appearance?.variant !== 'scale' &&
    custom === undefined;

  /** Commit callbacks run after the render that created them. */
  const latest = () => {
    const { definition, presentation } = s.store.get();
    const step = definition.steps.find((x) => x.id === page)!;

    return {
      doc: { definition, presentation },
      field: step.fields.find((f) => f.id === field.id) ?? field,
    };
  };

  const choices = () =>
    choiceEdits(s, page, { block, field: latest().field as ChoiceField });

  function focusChoice() {
    const [first] = hasChoices(field) ? field.options : [];

    if (cards && first) {
      s.store.select(
        blockSpot(page, block, `choice:${first.id}`).select(
          0,
          first.label.length,
        ),
        true,
      );
    }
  }

  // The editable placeholder is drawn over the control, not inside it.
  const { placeholder = '', ...style } = appearance ?? {};
  const long = field.type === 'text' && appearance?.variant === 'long';

  return (
    <div
      ref={root}
      data-journey-question={field.id}
      className="group/question relative min-w-0"
    >
      <FormFieldRenderer
        node={{
          type: 'field',
          path,
          field,
          required,
          ...(options && {
            options: blank ? withBlank(options, blank) : options,
          }),
        }}
        {...(s.presentation.theme.numbered && { number })}
        context={{
          ...s.samples,
          label: (text) => plainLabel(s.definition, text),
          prefix,
          conversation: size,
          disabled: false,
          issues: [],
          session: null,
          appearance: hint
            ? { ...s.presentation.appearance, [JSON.stringify(path)]: style }
            : s.presentation.appearance,
          editing: {
            label: (
              <Editable
                studio={s}
                spot={blockSpot(page, block, 'label')}
                label="Question"
                value={field.label}
                placeholder={LABEL_HINT}
                faint
                required={keptLabel}
                answers={{ page, block }}
                multiline
                onEnter={focusChoice}
                change={(label) =>
                  fieldEdit(page, { ...latest().field, label } as FlowField)
                }
              />
            ),
            help:
              describing || appearance?.description ? (
                <span onBlur={() => describe(false)}>
                  <Editable
                    studio={s}
                    spot={blockSpot(page, block, 'help')}
                    label="Description"
                    value={appearance?.description ?? ''}
                    multiline
                    placeholder="Description"
                    faint
                    answers={{ page, block }}
                    onEnter={focusChoice}
                    change={(text) =>
                      appearanceEdit(latest().doc, field.id, {
                        description: text || undefined,
                      })
                    }
                  />
                </span>
              ) : undefined,
            answer: (control) => (
              <div className="relative min-w-0">
                {!describing && !appearance?.description && (
                  <button
                    type="button"
                    aria-label="Add description"
                    className="text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute start-0 bottom-full flex h-5 items-center gap-1 rounded text-xs opacity-0 group-focus-within/question:opacity-100 group-hover/question:opacity-100 focus-visible:ring-2 [@media(pointer:coarse)]:opacity-100"
                    onClick={() => {
                      // The field must exist before the next key is pressed.
                      flushSync(() => describe(true));

                      s.store.select(
                        blockSpot(page, block, 'help').select(0, 0),
                        true,
                      );
                    }}
                  >
                    <Plus size={12} />
                    Description
                  </button>
                )}
                <div inert={!cards}>{control}</div>
                {hint && (
                  <div
                    className={
                      'text-muted-foreground absolute inset-0 overflow-hidden px-3.5 text-lg ' +
                      (long ? 'py-2.5' : 'flex items-center')
                    }
                  >
                    <Editable
                      studio={s}
                      spot={blockSpot(page, block, 'placeholder')}
                      label="Placeholder"
                      value={placeholder}
                      placeholder="Placeholder"
                      className="block w-full empty:before:opacity-0 group-hover/question:empty:before:opacity-60 focus:empty:before:opacity-60"
                      change={(text) =>
                        appearanceEdit(latest().doc, field.id, {
                          placeholder: text || undefined,
                        })
                      }
                    />
                  </div>
                )}
                {cards && (
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute start-0 top-full flex h-5 items-center gap-1 rounded text-xs opacity-0 group-focus-within/question:opacity-100 group-hover/question:opacity-100 focus-visible:ring-2 [@media(pointer:coarse)]:opacity-100"
                    onClick={() => addChoice()}
                  >
                    <Plus size={12} />
                    Add choice
                  </button>
                )}
              </div>
            ),
            ...(cards && {
              option: (o: ChoiceOption) => (
                <Choice
                  studio={s}
                  page={page}
                  block={block}
                  option={o}
                  blank={blank?.id === o.id ? blank : undefined}
                  fresh={made.current === o.id}
                  count={field.options.length}
                  edits={choices}
                  add={addChoice}
                  drop={() => begin(undefined)}
                />
              ),
            }),
          },
        }}
      />
    </div>
  );
}

function Choice({
  studio: s,
  page,
  block,
  option: o,
  blank,
  fresh,
  count,
  edits,
  add,
  drop,
}: {
  studio: Studio;
  page: string;
  block: string;
  option: ChoiceOption;
  blank: Blank | undefined;
  /** Added just now, so there is no earlier name to go back to. */
  fresh: boolean;
  count: number;
  edits: () => ReturnType<typeof choiceEdits>;
  add: (after: string) => void;
  drop: () => void;
}) {
  /** Take an unnamed choice away and continue where the author came from. */
  function giveUp(from: HTMLElement) {
    const all = from
      .closest('[data-journey-question]')!
      .querySelectorAll<HTMLElement>('[data-option] [data-spot]');

    const near = all[[...all].indexOf(from) - 1];

    if (!near) {
      return drop();
    }
    // Leaving it takes it away.
    near.focus();
    const end = lengthOf(near);
    placeCaret(near, end, end);
  }

  function drag(e: PointerEvent<HTMLButtonElement>) {
    if (e.button) {
      return;
    }

    const grip = e.currentTarget;
    const card = grip.closest<HTMLElement>('[data-option]')!;

    const cards = [
      ...card
        .closest('[data-journey-question]')!
        .querySelectorAll<HTMLElement>('[data-option]'),
    ];

    const from = cards.indexOf(card);
    const start = { x: e.clientX, y: e.clientY };
    let to = from;
    let moving = false;
    grip.setPointerCapture(e.pointerId);

    const track = (event: globalThis.PointerEvent) => {
      const { clientX: x, clientY: y } = event;

      if (!moving && Math.hypot(x - start.x, y - start.y) < 5) {
        return;
      }

      moving = true;

      const over = cards.findIndex((el) => {
        const r = el.getBoundingClientRect();
        return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      });

      if (over >= 0) {
        to = over;
      }

      card.style.opacity = '.45';

      for (const [i, el] of cards.entries()) {
        el.style.boxShadow =
          i === to && to !== from
            ? '0 0 0 2px var(--color-indigo-500,#6366f1)'
            : '';
      }
    };

    const stop = (event?: Event) => {
      grip.removeEventListener('pointermove', track);
      grip.removeEventListener('pointerup', drop);
      grip.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', escape, true);
      card.style.opacity = '';

      for (const el of cards) {
        el.style.boxShadow = '';
      }

      event?.preventDefault();
    };

    const cancel = () => stop();

    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        stop(event);
      }
    };

    const drop = () => {
      stop();

      if (moving) {
        edits().move(o.id, to);
      }
    };

    grip.addEventListener('pointermove', track);
    grip.addEventListener('pointerup', drop);
    grip.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', escape, true);
  }

  const shift = (delta: number) => {
    const { definition } = s.store.get();

    const field = definition.steps
      .find((x) => x.id === page)!
      .fields.find(
        (f) => hasChoices(f) && f.options.some((x) => x.id === o.id),
      ) as ChoiceField;

    const at = field.options.findIndex((x) => x.id === o.id);
    s.store.flush();
    edits().move(o.id, at + delta);
  };

  const quiet =
    'text-muted-foreground bg-background absolute grid size-6 place-items-center rounded opacity-0 group-focus-within/option:opacity-100 group-hover/option:opacity-100 hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring ';

  return (
    <>
      <span className="min-w-0 flex-1" onBlur={blank && drop}>
        <Editable
          studio={s}
          spot={blockSpot(page, block, `choice:${o.id}`)}
          label={blank ? 'New choice' : 'Choice ' + o.label}
          value={o.label}
          placeholder="New choice"
          faint
          {...(fresh
            ? { empty: () => edits().remove(o.id) }
            : { required: keptOption })}
          className="block"
          change={(label) => edits().rename(o.id, label, blank?.after)}
          onEnter={() => add(o.id)}
          onLines={(lines) => edits().add(blank?.after ?? o.id, lines)}
          onKeyDown={(e) => {
            if (blank && ['Enter', 'Backspace'].includes(e.key)) {
              if (e.currentTarget.textContent) {
                return;
              }

              e.preventDefault();
              giveUp(e.currentTarget);
            } else if (blank && e.altKey) {
              e.preventDefault();
            } else if (e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
              e.preventDefault();
              shift(e.key === 'ArrowUp' ? -1 : 1);
            } else if (
              e.key === 'Backspace' &&
              !e.currentTarget.textContent &&
              count > 1
            ) {
              e.preventDefault();
              edits().remove(o.id);
            }
          }}
        />
      </span>
      {!blank && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={'Move ' + o.label}
          title="Drag to reorder"
          className={
            quiet + 'start-1.5 cursor-grab touch-none active:cursor-grabbing'
          }
          onPointerDown={drag}
          onKeyDown={(e) => {
            if (!['ArrowUp', 'ArrowDown'].includes(e.key)) {
              return;
            }

            e.preventDefault();
            shift(e.key === 'ArrowUp' ? -1 : 1);
          }}
        >
          <GripVertical size={14} />
        </button>
      )}
      {!blank && count > 1 && (
        <button
          type="button"
          aria-label={'Delete ' + o.label}
          title="Delete choice"
          className={quiet + 'end-2'}
          onClick={(e) => {
            e.stopPropagation();
            edits().remove(o.id);
          }}
        >
          <X size={14} />
        </button>
      )}
    </>
  );
}
