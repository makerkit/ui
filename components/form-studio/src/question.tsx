'use client';
import { ArrowDown, ArrowUp, Copy, Trash2 } from 'lucide-react';
import { useContext, useId, useState, type ReactNode } from 'react';

import { FormFieldRenderer } from '@kit/forms';
import { Button } from '@kit/ui/button';

import { act, afterBlock, insertPiece } from './block-actions';
import { PreviewState } from './design';
import { Editing, fieldKeys } from './editing';
import { InlineText } from './inline-text';
import { plainLabel } from './labels';
import { Mirror } from './mirror';
import {
  type Studio,
  type StudioFieldAddress,
  type FlowField,
  uid,
  inspectStudioFieldRemoval,
} from './model';
import { isSampleOption, keptLabel, keptOption, LABEL_HINT } from './naming';
import { paletteItem } from './palette';
import { place } from './place';
import { ownerName } from './question-inspector';
import { documentPage } from './studio-document';

export function FormBlock({
  studio: s,
  field: f,
  target,
  order,
  nested: children,
}: {
  studio: Studio;
  field: FlowField;
  target: StudioFieldAddress;
  order: Array<string>;
  /** The questions of a repeat group, drawn below it. */
  nested?: ReactNode;
}) {
  const mirror = useContext(Mirror);
  const { fieldId, ...scope } = target;
  const i = order.indexOf(fieldId);

  const active =
    s.selection.stepId === s.step.id &&
    s.selection.fieldId === f.id &&
    JSON.stringify(s.selection.groups ?? []) ===
      JSON.stringify(target.groups ?? []);

  const item = { kind: 'existing' as const, address: target };
  const key = JSON.stringify([...(target.groups ?? []), f.id]);
  const style = s.presentation.appearance[key];
  const prefix = useId();
  const choices = f.type === 'choice' || f.type === 'multi_choice';
  const [typing, setTyping] = useState(false);

  function updateText(patch: { placeholder?: string; description?: string }) {
    s.style({
      ...s.presentation,
      appearance: {
        ...s.presentation.appearance,
        [key]: { ...style, ...patch },
      },
    });
  }

  const canType =
    !mirror &&
    ['text', 'url', 'email', 'decimal', 'number'].includes(f.type) &&
    style?.variant !== 'scale';

  const editingHint = canType && typing && active && s.layer === 'input';

  function focus(part: Studio['layer']) {
    if (!active || s.layer !== part) {
      s.select(target, part);
    }
  }

  const edits = useContext(Editing);

  /** The block that holds this question, unless it is inside a repeat. */
  function block() {
    if (scope.groups?.length) {
      return;
    }

    const { all } = documentPage(s.step, s.presentation);
    const found = all.find((n) => n.field === f.id);
    return found && { page: s.step.id, id: found.id };
  }

  const here = mirror ? undefined : block();
  const answers = here && { studio: s, page: here.page, block: here.id };

  const { state } = useContext(PreviewState);
  // Repeat children are not blocks, so they keep controls of their own.
  const nested = !!scope.groups?.length;

  const path = [
    ...(target.groups ?? []).flatMap((g) => [g, 'sample']),
    fieldId,
  ];

  const controlPath: [string, ...Array<string>] = [path[0]!, ...path.slice(1)];

  function addOptions(
    el: HTMLTextAreaElement,
    after: string,
    labels: Array<string>,
  ) {
    if (!choices || !labels.length) {
      return;
    }

    const i = f.options.findIndex((x) => x.id === after);

    if (i < 0) {
      return;
    }

    const options = [...f.options];
    const parent = el.closest('[data-question]');

    options.splice(
      i + 1,
      0,
      ...labels.map((label) => ({ id: uid('option'), label })),
    );

    if (
      s.apply([{ type: 'field.replace', target, field: { ...f, options } }])
    ) {
      requestAnimationFrame(() =>
        parent
          ?.querySelectorAll<HTMLTextAreaElement>('[data-option] textarea')
          .item(i + 1)
          ?.select(),
      );
    }
  }

  function shift(delta: number) {
    if (!order[i + delta]) {
      return;
    }

    const before = order[delta < 0 ? i - 1 : i + 2];
    place(s, item, { destination: { ...scope, ...(before && { before }) } });
  }

  const select = () => s.select(target);

  const required =
    'required' in f || !f.type.startsWith('calculated') ? (
      <label className="me-auto flex items-center gap-1 px-1 text-xs">
        <input
          type="checkbox"
          checked={'required' in f && !!f.required}
          onChange={(e) =>
            s.apply([
              {
                type: 'field.replace',
                target,
                field: { ...f, required: e.target.checked } as FlowField,
              },
            ])
          }
        />
        Required
      </label>
    ) : null;

  const actions = (
    <>
      {[-1, 1].map((d) => (
        <Button
          key={d}
          type="button"
          variant="ghost"
          size="sm"
          disabled={!order[i + d]}
          aria-label={d < 0 ? 'Move up' : 'Move down'}
          onClick={() => shift(d)}
        >
          {d < 0 ? <ArrowUp /> : <ArrowDown />}
        </Button>
      ))}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        aria-label="Duplicate question"
        onClick={() => {
          const ref = block();

          if (ref) {
            act(s, 'duplicate', [ref]);
            return;
          }

          const before = order[i + 1];

          place(
            s,
            {
              kind: 'new',
              field: { ...f, id: uid(), label: f.label + ' copy' },
            },
            { destination: { ...scope, ...(before && { before }) } },
          );
        }}
      >
        <Copy />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        aria-label="Delete question"
        onClick={() => {
          const refs = inspectStudioFieldRemoval(
            s.definition,
            target,
            s.extensions,
          );

          if (refs.length) {
            return s.report(
              'Change what uses this question first: ' +
                [
                  ...new Set(
                    refs.map((r) => ownerName(s.definition, r.source)),
                  ),
                ].join(', ') +
                '.',
            );
          }

          s.apply([{ type: 'field.remove', target }], scope);
        }}
      >
        <Trash2 />
      </Button>
    </>
  );

  let frame = '';

  if (nested) {
    frame = active
      ? 'outline-2 outline-offset-4 outline-indigo-500/70'
      : 'outline-offset-4 hover:outline hover:outline-indigo-400/50';
  }

  // The block has the outline. A second one inside it would compete.
  const tint = mirror ? '' : 'bg-indigo-500/10';

  // The other size only says where the same question is.
  if (mirror && active) {
    frame = 'outline outline-offset-4 outline-indigo-400/50';
  }

  const labelStyle = active && s.layer === 'label' ? tint : '';
  const inputStyle = active && s.layer === 'input' ? tint : '';

  return (
    <div
      data-question={mirror ? undefined : f.id}
      data-address={key}
      data-selected={active || undefined}
      className={'group/question relative min-w-0 rounded-md ' + frame}
      onClick={(e) => {
        e.stopPropagation();
        select();
      }}
    >
      <FormFieldRenderer
        node={{
          type: 'field',
          path: controlPath,
          field: f,
          required: 'required' in f && !!f.required,
          ...(choices && { options: f.options }),
        }}
        {...(s.presentation.theme.numbered && { number: i + 1 })}
        context={{
          ...s.samples,
          label: (text) => plainLabel(s.definition, text),
          prefix,
          disabled: false,
          issues: [],
          session: null,
          appearance: s.presentation.appearance,
          editing: {
            ...(active && s.layer === 'input' && { preview: state }),
            ...(active &&
              typeof s.layer === 'string' &&
              s.layer.startsWith('choice:') && {
                optionPreview: { id: s.layer.slice(7), state },
              }),
            label: (
              <InlineText
                className={
                  'field-sizing-content max-w-full min-w-5 resize-none rounded align-top [color:inherit] [font:inherit] focus-visible:outline-none ' +
                  labelStyle
                }
                buffered={order.length > 24}
                data-question-label=""
                aria-label={'Question ' + (i + 1)}
                value={f.label}
                definition={s.definition}
                answers={answers}
                placeholder={LABEL_HINT}
                required={(label) =>
                  s.report(keptLabel(plainLabel(s.definition, label)))
                }
                onFocus={() => focus('label')}
                onClick={(e) => e.stopPropagation()}
                write={(label) =>
                  s.apply([
                    { type: 'field.replace', target, field: { ...f, label } },
                  ])
                }
                {...(!nested && {
                  onEmptyBackspace: (e) => {
                    const ref = block();
                    fieldKeys(e);
                    e.preventDefault();
                    return !!ref && act(s, 'remove', [ref]);
                  },
                })}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) {
                    return;
                  }

                  fieldKeys(e);

                  if (
                    e.key === '/' &&
                    !scope.groups?.length &&
                    e.currentTarget.selectionStart ===
                      e.currentTarget.value.length
                  ) {
                    const ref = block();

                    if (ref) {
                      e.preventDefault();
                      edits?.command(ref.id, false, '/');
                      return;
                    }
                  }

                  if (e.key === 'Enter') {
                    e.preventDefault();

                    const ref = block();

                    if (ref) {
                      insertPiece(s, { tool: s.tools[0]! }, afterBlock(s, ref));
                      return;
                    }

                    const before = order[i + 1];

                    paletteItem(s, s.tools[0]!, {
                      ...scope,
                      ...(before && { before }),
                    });
                  }

                  if (e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
                    e.preventDefault();
                    shift(e.key === 'ArrowUp' ? -1 : 1);
                  }
                }}
              />
            ),
            help:
              !mirror &&
              ((active && s.layer === 'help') || style?.description) ? (
                <textarea
                  rows={1}
                  // The menu opens it empty. A written one waits for a click.
                  autoFocus={!style?.description}
                  onBlur={(e) => {
                    if (!e.target.value && s.layer === 'help') {
                      s.select(target);
                    }
                  }}
                  className="block field-sizing-content w-full resize-none rounded-sm bg-transparent [color:inherit] [font:inherit] placeholder:opacity-60 focus:bg-indigo-500/5 focus-visible:outline-none"
                  aria-label={
                    'Description for ' + plainLabel(s.definition, f.label)
                  }
                  value={style?.description ?? ''}
                  placeholder="Add a description…"
                  onClick={(e) => e.stopPropagation()}
                  onFocus={() => focus('help')}
                  onChange={(e) => updateText({ description: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.currentTarget.blur();
                    }
                  }}
                />
              ) : undefined,
            answer: (control) => (
              <div
                className={
                  'relative min-w-0 cursor-pointer rounded-lg ' + inputStyle
                }
                onClick={(e) => {
                  e.stopPropagation();
                  focus('input');

                  if (canType) {
                    setTyping(true);
                  }
                }}
              >
                <div
                  inert={
                    !(choices && style?.variant !== 'dropdown' && !mirror) ||
                    editingHint
                  }
                  style={editingHint ? { visibility: 'hidden' } : undefined}
                  className="min-w-0"
                >
                  {control}
                </div>
                {editingHint && (
                  <textarea
                    autoFocus
                    rows={1}
                    className="absolute inset-0 size-full resize-none rounded-md bg-transparent px-3 py-2 text-sm [color:inherit] [font:inherit] focus:outline-none"
                    aria-label={
                      'Placeholder for ' + plainLabel(s.definition, f.label)
                    }
                    placeholder="Add a placeholder…"
                    value={style?.placeholder ?? ''}
                    onBlur={() => setTyping(false)}
                    onChange={(e) =>
                      updateText({ placeholder: e.target.value })
                    }
                    onKeyDown={(e) => {
                      if (['Escape', 'Enter'].includes(e.key)) {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                  />
                )}
              </div>
            ),
            ...(choices &&
              !mirror && {
                option: (o) => (
                  <InlineText
                    aria-label={'Option ' + o.label}
                    value={o.label}
                    placeholder="Name this option"
                    sample={isSampleOption(o.label)}
                    required={(label) => s.report(keptOption(label))}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) {
                        return;
                      }

                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        addOptions(e.currentTarget, o.id, ['New option']);
                      }
                    }}
                    onPaste={(e) => {
                      const lines = e.clipboardData
                        .getData('text/plain')
                        .split(/\r?\n/)
                        .map((v) => v.trim())
                        .filter(Boolean);

                      if (lines.length > 1) {
                        e.preventDefault();
                        addOptions(e.currentTarget, o.id, lines);
                      }
                    }}
                    className="field-sizing-content min-w-0 flex-1 resize-none bg-transparent [color:inherit] [font:inherit] focus:outline-none"
                    onFocus={() => focus(('choice:' + o.id) as Studio['layer'])}
                    write={(label) =>
                      s.apply([
                        {
                          type: 'field.replace',
                          target,
                          field: {
                            ...f,
                            options: f.options.map((x) =>
                              x.id === o.id ? { ...x, label } : x,
                            ),
                          },
                        },
                      ])
                    }
                  />
                ),
              }),
          },
        }}
      />
      {nested && active && !mirror && (
        <div
          data-question-toolbar=""
          className="bg-card text-foreground absolute start-0 -top-10 z-30 flex w-max max-w-[calc(100%+2rem)] items-center justify-end gap-0.5 overflow-x-auto rounded-lg border px-1 py-0.5 shadow-md [&_button]:h-7 [&_button]:px-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {required}
          {actions}
        </div>
      )}
      {f.type === 'repeat' && (
        <div
          className="ms-2 border-s ps-2"
          onClick={(e) => e.stopPropagation()}
        >
          {children}
        </div>
      )}
    </div>
  );
}
