'use client';
import { ArrowUp, ArrowDown, Plus } from 'lucide-react';

import { Button } from '@kit/ui/button';
import { Field, FieldLabel, FieldDescription, FieldError } from '@kit/ui/field';
import { Input } from '@kit/ui/input';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@kit/ui/select';
import { Textarea } from '@kit/ui/textarea';

import { readAppearance } from './appearance';
import {
  move,
  controlId,
  fieldKey,
  answerProblem,
  surveyFields,
  type AnswerValue,
  type ChoiceOption,
  type Appearance,
  type FormRenderField,
  type FormSession,
} from './model';
import type { FieldControl } from './model';
import { Paint, paintStyle, useFormSize } from './surface';
export {
  type FieldContext,
  ChoiceCards,
  RatingInput,
  RankingInput,
  MatrixInput,
  FormAttachment,
} from './field-options';
import {
  type FieldContext,
  KeyHint,
  scheme,
  ChoiceCards,
  RatingInput,
  RankingInput,
  MatrixInput,
  FormAttachment,
} from './field-options';

export type { UploadAdapter, FieldControl, FieldOptions } from './model';

export function RepeatGroup({
  control: c,
  context,
}: {
  control: FieldControl;
  context: FieldContext;
}) {
  const rows = c.rows ?? [];
  const name = context.label?.(c.field.label) ?? c.field.label;
  const order = rows.map((r) => r.id);

  const edit = (action: Parameters<FormSession['editRepeat']>[1]) =>
    context.session?.editRepeat(c.path, action);

  return (
    <div className="grid gap-3">
      {rows.map((row, i) => (
        <fieldset
          className="grid min-w-0 gap-4 rounded-xl border p-3"
          key={row.id}
        >
          <legend className="px-1 text-sm font-medium">
            {name} {i + 1}
          </legend>
          {row.fields.map((node) => (
            <FormFieldRenderer
              key={node.field.id}
              node={node}
              context={context}
            />
          ))}
          <div className="flex justify-end gap-1">
            {[-1, 1].map((d) => (
              <Button
                key={d}
                type="button"
                size="sm"
                variant="outline"
                aria-label={'Move ' + name + (d < 0 ? ' up' : ' down')}
                disabled={!rows[i + d] || c.disabled}
                onClick={() =>
                  edit({ op: 'reorder', itemIds: move(order, i, i + d) })
                }
              >
                {d < 0 ? <ArrowUp /> : <ArrowDown />}
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={c.disabled}
              onClick={() => edit({ op: 'remove', itemId: row.id })}
            >
              Remove
            </Button>
          </div>
        </fieldset>
      ))}
      <Button
        type="button"
        variant="outline"
        disabled={
          c.disabled ||
          c.field.type !== 'repeat' ||
          rows.length >= c.field.maxItems
        }
        onClick={() =>
          edit({
            op: 'append',
            item: { id: 'r_' + crypto.randomUUID(), values: {} },
          })
        }
      >
        <Plus />
        Add {name}
      </Button>
    </div>
  );
}

function input(c: FieldControl, context: FieldContext, style: Appearance) {
  const { value: v, field: f, onChange: set } = c;

  const common = {
    'data-answer-control': '',
    id: c.id,
    disabled: c.disabled,
    'aria-describedby': c.describedBy,
    'aria-required': c.required,
    'aria-invalid': Boolean(
      context.issues.some((i) => controlId(context.prefix, i.path) === c.id),
    ),
    name: c.id,
    autoComplete: f.type === 'email' ? 'email' : 'off',
    className: context.conversation
      ? 'h-12 px-3.5 text-lg shadow-none md:text-lg'
      : 'h-10 shadow-none',
    placeholder: style.placeholder,
  };

  const value = typeof v === 'string' || typeof v === 'number' ? v : '';

  switch (f.type) {
    case 'repeat':
      return <RepeatGroup control={c} context={context} />;
    case 'boolean':
      return (
        <div
          className={
            context.conversation ? 'grid gap-2 @xs:grid-cols-2' : 'flex gap-5'
          }
        >
          {[true, false].map((b) => (
            <label
              key={String(b)}
              data-answer-control={context.conversation ? '' : undefined}
              className={
                context.conversation
                  ? 'border-input has-checked:border-primary has-checked:bg-primary/5 hover:border-foreground/40 flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-start text-base has-focus-visible:ring-2'
                  : 'flex items-center gap-2 py-2'
              }
            >
              <input
                className={scheme}
                type="radio"
                name={c.id}
                data-key={b ? 'y' : 'n'}
                checked={b === v}
                onChange={() => set(b)}
              />
              {b ? 'Yes' : 'No'}
              {context.conversation && <KeyHint value={b ? 'y' : 'n'} />}
            </label>
          ))}
        </div>
      );
    case 'choice':
      if (style.variant === 'dropdown') {
        return (
          <Select
            value={typeof value === 'string' && value ? value : null}
            disabled={c.disabled}
            onValueChange={(v) => set(v ?? undefined)}
          >
            <SelectTrigger
              id={c.id}
              className="w-full"
              aria-label={context.label?.(f.label) ?? f.label}
              aria-describedby={c.describedBy}
              aria-invalid={common['aria-invalid']}
            >
              <SelectValue>
                {c.options?.find((o) => o.id === value)?.label ?? 'Select…'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {c.options?.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      }

      return (
        <ChoiceCards
          control={c}
          keys={!!context.conversation}
          asset={context.renderAsset}
          style={style}
          option={context.editing?.option}
          preview={context.editing?.optionPreview}
        />
      );
    case 'multi_choice':
      return (
        <ChoiceCards
          control={c}
          keys={!!context.conversation}
          asset={context.renderAsset}
          style={style}
          option={context.editing?.option}
          preview={context.editing?.optionPreview}
        />
      );
    case 'rating':
      return (
        <RatingInput
          control={c}
          max={f.max}
          variant={style.variant ?? 'stars'}
        />
      );
    case 'number': {
      const { min = 0, max = 10 } = f.constraints ?? {};

      if (style.variant === 'scale' && max - min <= 20 && min <= max) {
        return <RatingInput control={c} min={min} max={max} />;
      }

      return (
        <Input
          {...common}
          type="number"
          step="any"
          value={value}
          onChange={(e) =>
            set(e.target.value === '' ? undefined : e.target.valueAsNumber)
          }
        />
      );
    }
    case 'calculated':
    case 'calculated_decimal':
      return (
        <output className="text-2xl font-semibold tabular-nums" id={c.id}>
          {value === '' ? '—' : value}
        </output>
      );
    case 'lookup':
    case 'multi_lookup':
      return <p role="status">Record picker unavailable</p>;
    case 'attachment':
      return context.upload ? (
        <FormAttachment
          control={c}
          adapter={context.upload}
          busy={context.busy}
        />
      ) : (
        <p>Upload unavailable</p>
      );
    case 'custom': {
      const cfg = f.config as unknown as {
        options: Array<ChoiceOption>;
        count?: number;
        rows: Array<ChoiceOption>;
        columns: Array<ChoiceOption>;
      };

      if (
        surveyFields.some(
          (x) =>
            x.id === f.extension &&
            x.version === f.version &&
            x.validateConfig(f.config),
        )
      ) {
        if (f.extension === 'matrix') {
          return (
            <MatrixInput control={c} rows={cfg.rows} columns={cfg.columns} />
          );
        }

        return (
          <RankingInput
            control={c}
            options={cfg.options}
            {...(cfg.count && { count: cfg.count })}
          />
        );
      }

      return <p role="status">Question unavailable</p>;
    }
    default: {
      const change = (s: string) => set(s || undefined);

      if (f.type === 'text' && style.variant === 'long') {
        return (
          <Textarea
            {...common}
            className={
              'min-h-28 resize-y shadow-none ' +
              (context.conversation ? 'px-3.5 py-2.5 text-lg md:text-lg' : '')
            }
            value={value}
            onChange={(e) => change(e.target.value)}
          />
        );
      }

      let type: string = f.type;

      if (type === 'decimal') {
        type = 'text';
      }

      if (style.variant === 'telephone' && f.type === 'text') {
        type = 'tel';
      }

      return (
        <Input
          {...common}
          type={type}
          inputMode={f.type === 'decimal' ? 'decimal' : undefined}
          value={value}
          onChange={(e) => change(e.target.value)}
        />
      );
    }
  }
}

/** Erasing the text already clears these. */
const written = ['text', 'email', 'url', 'number', 'decimal'];

/** An optional answer that cannot be taken back in the control itself. */
export function clearable({ field, value, required }: FormRenderField) {
  return (
    !required &&
    value !== undefined &&
    !['calculated', 'calculated_decimal', 'attachment', 'repeat'].includes(
      field.type,
    ) &&
    !written.includes(field.type)
  );
}

/** One control says its own name. A group around it would say it again. */
function alone({ field }: FormRenderField, variant: string | undefined) {
  if (field.type === 'choice') {
    return variant === 'dropdown';
  }

  return (
    ['calculated', 'calculated_decimal'].includes(field.type) ||
    (written.includes(field.type) && variant !== 'scale')
  );
}

const captions = {
  page: 'text-sm font-medium',
  medium:
    'text-[clamp(1.1875rem,3cqi,1.375rem)] leading-snug font-semibold tracking-[-.015em] text-balance',
  large:
    'text-[clamp(1.375rem,4.5cqi,1.875rem)] leading-snug font-semibold tracking-[-.02em] text-balance',
};

/** Sits in the gap below what it belongs to, so nothing moves under the
 * pointer that just picked an answer. */
export function ClearAnswer({
  clear,
  disabled,
}: {
  clear: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute start-0 top-full flex h-5 items-center rounded text-xs underline underline-offset-4 focus-visible:ring-2 @md:h-6"
      onClick={(e) => {
        // The button goes with the answer, so the focus goes to the question.
        const { currentTarget: button } = e;

        const answer =
          button.closest('[data-answer]') ??
          button.closest('form')?.querySelector('[data-answer]');

        answer
          ?.querySelector<HTMLElement>(
            '[data-answer-control] input:not(:disabled),input:not(:disabled),button:not(:disabled)',
          )
          ?.focus();

        clear();
      }}
    >
      Clear answer
    </button>
  );
}

export function FormFieldRenderer({
  node,
  context,
  number,
}: {
  node: FormRenderField;
  context: FieldContext;
  number?: number;
}) {
  const id = controlId(context.prefix, node.path);
  const size = useFormSize();
  const base = readAppearance(context.appearance?.[fieldKey(node.path)] ?? {});

  const style = {
    ...base,
    ...(size !== 'desktop' && base.tabletLayout),
    ...(size === 'mobile' && base.mobileLayout),
  };

  const error = context.issues.find(
    (i) => controlId(context.prefix, i.path) === id,
  );

  const helped = style.description || context.editing?.help;
  const info = id + '-info';

  const advances = context.advances === id;

  const describedBy =
    (context.conversation && helped ? id + '-help ' : '') +
    (advances ? id + '-go ' : '') +
    info;

  const c = {
    ...node,
    id,
    describedBy,
    disabled: context.disabled,
    onChange: (v: AnswerValue | undefined) =>
      context.session?.setAnswerAt(node.path, v),
  };

  const label = context.label?.(node.field.label) ?? node.field.label;
  const Caption = style.reverse ? 'div' : 'legend';
  const below = context.conversation ? ' mb-3' : ' mb-2';

  const custom = context.renderControl?.(c);
  const single = custom === undefined && alone(node, style.variant);
  const caption = single ? <label htmlFor={id}>{label}</label> : label;
  const answer = custom === undefined ? input(c, context, style) : custom;

  const help = helped && (
    <FieldDescription
      id={context.conversation ? id + '-help' : undefined}
      style={paintStyle(style.help, size)}
      className={
        context.conversation
          ? 'mt-0! -translate-y-2 text-base whitespace-pre-wrap'
          : undefined
      }
    >
      {context.editing?.help ??
        context.label?.(style.description ?? '') ??
        style.description}
    </FieldDescription>
  );

  return (
    <Field
      data-invalid={!!error}
      className={'data-[invalid=true]:text-foreground min-w-0 gap-2'}
      data-answer={id}
    >
      <fieldset
        disabled={context.disabled}
        role={single ? 'presentation' : undefined}
        aria-describedby={single ? undefined : describedBy}
        aria-invalid={(!single && !!error) || undefined}
        className="relative grid min-w-0 gap-2"
      >
        {style.reverse && (
          <legend aria-hidden={single || undefined} className="sr-only">
            {label}
            {node.required && ' (required)'}
          </legend>
        )}
        <Caption
          aria-hidden={
            (style.reverse && !single && !context.editing) || undefined
          }
          data-question-label={context.editing ? undefined : ''}
          style={paintStyle(style.label, size)}
          className={
            'max-w-full wrap-anywhere ' +
            captions[context.conversation ?? 'page'] +
            (style.reverse ? ' order-1' : below)
          }
        >
          {number && (
            <span className="text-muted-foreground me-2">{number}.</span>
          )}
          {context.editing?.label ?? caption}
          {node.required && (
            <>
              <span
                aria-hidden
                className="text-(--control-alert,var(--color-rose-700)) in-data-[tone=light]:text-inherit dark:text-(--control-alert,var(--color-rose-300))"
              >
                {' '}
                *
              </span>
              <span className="sr-only">{' (required)'}</span>
            </>
          )}
        </Caption>
        {(custom !== undefined ||
          !!context.editing ||
          ['attachment', 'lookup', 'multi_lookup'].includes(
            node.field.type,
          )) && (
          <FieldLabel className="sr-only" htmlFor={id}>
            {label}
          </FieldLabel>
        )}
        {context.conversation && help}
        <Paint skin={style.skin} preview={context.editing?.preview}>
          {context.editing ? context.editing.answer(answer) : answer}
        </Paint>
        {advances && (
          <span id={id + '-go'} className="sr-only">
            Choosing an answer continues.
          </span>
        )}
        <div id={info} className="empty:hidden">
          {!context.conversation && help}
          {error && (
            <FieldError className="text-(--control-alert,var(--color-red-800)) in-data-[tone=light]:text-red-200 dark:text-(--control-alert,var(--color-red-300))">
              {answerProblem(error, node.field.type, context.messages)}
            </FieldError>
          )}
        </div>
        {!context.conversation &&
          !node.required &&
          node.value !== undefined &&
          !['calculated', 'calculated_decimal', 'attachment'].includes(
            node.field.type,
          ) &&
          !context.disabled && (
            <button
              type="button"
              className="text-muted-foreground justify-self-start text-xs underline"
              onClick={() => c.onChange(undefined)}
            >
              Clear answer
            </button>
          )}
        {context.conversation === 'medium' && clearable(node) && (
          <ClearAnswer
            disabled={context.disabled}
            clear={() => c.onChange(undefined)}
          />
        )}
      </fieldset>
    </Field>
  );
}
