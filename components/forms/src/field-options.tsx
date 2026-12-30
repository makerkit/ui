'use client';
import { ArrowUp, ArrowDown, Star, Trash2, Upload } from 'lucide-react';
import {
  useState,
  useEffect,
  useRef,
  type ReactNode,
  useLayoutEffect,
} from 'react';

import { Button } from '@kit/ui/button';

import {
  move,
  ids,
  type ChoiceOption,
  type Appearance,
  type Issue,
  type FormSession,
} from './model';
import type { UploadAdapter, FieldControl, FieldOptions } from './model';
import { Paint } from './surface';

export type FieldContext = FieldOptions & {
  prefix: string;
  issues: ReadonlyArray<Issue>;
  session: Pick<FormSession, 'setAnswerAt' | 'editRepeat'> | null;
  editing?: {
    label: ReactNode;
    help?: ReactNode;
    answer: (control: ReactNode) => ReactNode;
    preview?: keyof import('./model').ControlSkin;
    optionPreview?: { id: string; state: keyof import('./model').ControlSkin };
    option?: (o: ChoiceOption) => ReactNode;
  };
  /** One question at a time, in larger type with keys printed on choices. */
  conversation?: 'large' | 'medium';
  /** The question on this page that continues once it is answered. */
  advances?: string | undefined;
  disabled: boolean;
  busy?: (id: string, pending: boolean) => void;
  label?: (label: string) => string;
};

export function KeyHint({ value }: { value: string }) {
  return (
    <kbd
      aria-hidden
      className="text-muted-foreground ms-auto hidden size-5 shrink-0 place-items-center rounded border font-sans text-[11px] font-medium uppercase group-has-checked/button:border-current/40 group-has-checked/button:text-inherit [@media(pointer:fine)]:grid"
    >
      {value}
    </kbd>
  );
}

// Over a picture or a color the page says which scheme can be seen there.
export const scheme =
  '[color-scheme:var(--control-scheme,inherit)] dark:[color-scheme:var(--control-scheme,dark)]';

const optionKey = (i: number) =>
  i < 26 ? String.fromCodePoint(97 + i) : undefined;

export function ChoiceCards({
  keys = false,
  control: c,
  asset,
  style,
  option,
  preview,
}: {
  /** Print the letter that picks each choice. */
  keys?: boolean;
  preview?:
    | { id: string; state: keyof import('./model').ControlSkin }
    | undefined;
  style?: Appearance;
  option?: ((o: ChoiceOption) => ReactNode) | undefined;
  control: FieldControl;
  asset?: FieldOptions['renderAsset'];
}) {
  const multi = c.field.type === 'multi_choice';
  const selected = ids(c.value);
  const buttons = style?.variant === 'buttons';

  const card = buttons
    ? 'group/button border-primary/25 bg-primary/[.06] dark:border-primary/50 dark:bg-primary/20 relative flex min-h-12 items-center gap-3 rounded-lg border px-4 py-2.5 text-center font-medium transition-colors has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground dark:has-checked:border-primary dark:has-checked:bg-primary motion-reduce:transition-none '
    : 'group/option border-input has-checked:border-primary has-checked:bg-primary/5 relative flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-start ';

  const over = buttons
    ? // A pointer left behind by the last tap is not pointing at anything.
      '[&:hover:not(:has(:checked)):not([data-still]_*)]:border-primary/60 [&:hover:not(:has(:checked)):not([data-still]_*)]:bg-primary/[.14] dark:[&:hover:not(:has(:checked)):not([data-still]_*)]:bg-primary/35 '
    : 'hover:border-foreground/40 ';

  return (
    <div
      className={
        {
          row: 'flex flex-wrap gap-2 [&_[data-option]]:grow',
          stack: 'grid gap-2',
          auto: keys
            ? // Side by side as well when a phone lies on its side.
              'grid gap-2 @md:grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] [@media(max-height:30rem)]:grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))]!'
            : 'grid gap-2 @md:grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))]',
        }[style?.choiceLayout ?? 'auto']
      }
    >
      {c.options?.map((o, i) => {
        const letter = keys ? optionKey(i) : undefined;
        const Card = option ? 'div' : 'label';
        const checked = multi ? selected.includes(o.id) : c.value === o.id;

        return (
          <Paint
            key={o.id}
            part="option"
            preview={preview?.id === o.id ? preview.state : undefined}
            skin={style?.choices?.[o.id]}
          >
            <Card
              data-answer-control=""
              data-option={o.id}
              className={
                card +
                (keys ? 'text-base ' : 'text-sm ') +
                (option
                  ? 'hover:not-focus-within:border-foreground/30 cursor-text focus-within:border-indigo-500'
                  : over +
                    'has-focus-visible:ring-ring cursor-pointer has-focus-visible:ring-2')
              }
              onClick={
                option
                  ? (e) => {
                      e.stopPropagation();

                      e.currentTarget
                        .querySelector<HTMLElement>(
                          'textarea,[contenteditable]',
                        )
                        ?.focus();
                    }
                  : undefined
              }
            >
              <input
                inert={!!option}
                className={buttons ? 'sr-only' : scheme}
                disabled={c.disabled}
                type={multi ? 'checkbox' : 'radio'}
                name={c.id}
                data-key={letter}
                value={o.id}
                checked={checked}
                onChange={() => {
                  if (!multi) {
                    return c.onChange(o.id);
                  }

                  const next = checked
                    ? selected.filter((x) => x !== o.id)
                    : [...selected, o.id];

                  c.onChange(next.length ? next : undefined);
                }}
              />
              {o.image && asset?.(o.image.assetId, o.image.alt)}
              {buttons ? (
                <span className="min-w-0 flex-1 [&_textarea]:text-center">
                  {option?.(o) ?? o.label}
                </span>
              ) : (
                (option?.(o) ?? o.label)
              )}
              {letter && <KeyHint value={letter} />}
            </Card>
          </Paint>
        );
      })}
    </div>
  );
}

export function RatingInput({
  control: c,
  min = 1,
  max,
  variant,
}: {
  control: FieldControl;
  min?: number;
  max: number;
  variant?: Appearance['variant'];
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {Array.from({ length: max - min + 1 }, (_, i) => i + min).map((n) => {
        let content: ReactNode = n;

        if (variant === 'stars') {
          content = (
            <Star
              className={
                typeof c.value === 'number' && n <= c.value
                  ? 'fill-current'
                  : ''
              }
            />
          );
        }

        if (variant === 'emoji' && max === 5) {
          content = ['😞', '🙁', '😐', '🙂', '😁'][n - 1];
        }

        return (
          <label
            key={n}
            className="has-checked:bg-primary has-checked:text-primary-foreground relative flex size-10 cursor-pointer items-center justify-center rounded-lg border has-focus-visible:ring-2"
          >
            <input
              className="sr-only"
              type="radio"
              aria-label={n + ' of ' + max}
              data-key={n === 10 && min === 1 ? '0' : n}
              name={c.id}
              checked={c.value === n}
              disabled={c.disabled}
              onChange={() => c.onChange(n)}
            />
            {content}
          </label>
        );
      })}
    </div>
  );
}

export function RankingInput({
  control: c,
  options,
  count = options.length,
}: {
  control: FieldControl;
  options: ReadonlyArray<ChoiceOption>;
  count?: number;
}) {
  const order = ids((c.value as { value?: unknown })?.value);

  const change = (value: Array<string>) =>
    c.onChange(value.length ? { type: 'custom', value } : undefined);

  return (
    <div className="grid gap-1">
      {[
        ...order,
        ...options.map((o) => o.id).filter((id) => !order.includes(id)),
      ].map((id, i) => {
        const label = options.find((o) => o.id === id)?.label;

        return (
          <div
            key={id}
            className="flex items-center gap-2 rounded-md border p-1"
          >
            <Button
              type="button"
              variant="ghost"
              disabled={
                c.disabled || (i >= order.length && order.length >= count)
              }
              onClick={() =>
                change(
                  order.includes(id)
                    ? order.filter((x) => x !== id)
                    : [...order, id],
                )
              }
            >
              {i < order.length ? i + 1 : '+'} {label}
            </Button>
            {i < order.length && (
              <>
                <Button
                  type="button"
                  className="ms-auto"
                  variant="ghost"
                  aria-label={'Raise ' + label}
                  disabled={c.disabled || !i}
                  onClick={() => change(move(order, i, i - 1))}
                >
                  <ArrowUp />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={c.disabled || i === order.length - 1}
                  aria-label={'Lower ' + label}
                  onClick={() => change(move(order, i, i + 1))}
                >
                  <ArrowDown />
                </Button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function MatrixInput({
  control: c,
  rows,
  columns,
}: {
  control: FieldControl;
  rows: ReadonlyArray<ChoiceOption>;
  columns: ReadonlyArray<ChoiceOption>;
}) {
  const answers = (c.value as { value?: Record<string, string> })?.value ?? {};

  return (
    <div className="grid gap-3">
      {rows.map((r) => (
        <fieldset key={r.id}>
          <legend>{r.label}</legend>
          <div className="flex flex-wrap gap-3">
            {columns.map((col) => (
              <label className="flex items-center gap-2 py-2" key={col.id}>
                <input
                  className={scheme}
                  type="radio"
                  disabled={c.disabled}
                  name={c.id + r.id}
                  checked={answers[r.id] === col.id}
                  onChange={() =>
                    c.onChange({
                      type: 'custom',
                      value: { ...answers, [r.id]: col.id },
                    })
                  }
                />
                {col.label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

export function FormAttachment({
  control: c,
  adapter,
  busy,
}: {
  control: FieldControl;
  adapter: UploadAdapter;
  busy?: FieldContext['busy'];
}) {
  const [failed, fail] = useState<Array<File>>([]);
  const [percent, progress] = useState<number>();
  const current = useRef<AbortController | null>(null);
  const pending = percent !== undefined;
  const files = ids(c.value);
  const limit = c.field.type === 'attachment' ? c.field.maxFiles : 0;
  const latest = useRef(busy);

  useLayoutEffect(() => {
    latest.current = busy;
  });

  useEffect(
    () => () => {
      current.current?.abort();
      latest.current?.(c.id, false);
    },
    [c.id],
  );

  async function send(batch: Array<File>) {
    if (current.current || c.disabled || !batch.length) {
      return;
    }

    if (
      batch.length + files.length > limit ||
      batch.some(
        (f) => adapter.maxBytes !== undefined && f.size > adapter.maxBytes,
      )
    ) {
      fail(batch);
      return;
    }

    const controller = new AbortController();
    current.current = controller;
    fail([]);
    progress(0);
    busy?.(c.id, true);
    const uploaded = [...files];

    try {
      for (const file of batch) {
        const id = await adapter.upload(file, controller.signal, progress);

        if (controller.signal.aborted) {
          return;
        }

        uploaded.push(id);
        c.onChange([...uploaded]);
      }
    } catch {
      if (!controller.signal.aborted) {
        fail(batch.slice(uploaded.length - files.length));
      }
    } finally {
      if (current.current === controller) {
        current.current = null;
        progress(undefined);
        latest.current?.(c.id, false);
      }
    }
  }

  return (
    <div
      className="space-y-2"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void send(Array.from(e.dataTransfer.files));
      }}
    >
      {files.map((id) => (
        <div className="flex items-center justify-between" key={id}>
          {adapter.display?.(id) ?? id}
          <Button
            type="button"
            variant="ghost"
            disabled={pending || c.disabled}
            aria-label={'Remove ' + id}
            onClick={() =>
              c.onChange(
                files.length === 1 ? undefined : files.filter((x) => x !== id),
              )
            }
          >
            <Trash2 />
          </Button>
        </div>
      ))}
      <label className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed p-4">
        <Upload size={16} /> Drop files or browse
        <input
          className="max-w-full"
          type="file"
          id={c.id}
          accept={adapter.accept}
          multiple={limit > 1}
          disabled={c.disabled || pending || files.length >= limit}
          onChange={(e) => {
            void send(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
      </label>
      {pending && (
        <>
          <progress aria-label="Upload progress" value={percent} max={100} />
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              current.current?.abort();
              current.current = null;
              progress(undefined);
              busy?.(c.id, false);
            }}
          >
            Cancel upload
          </Button>
        </>
      )}
      {failed.length > 0 && (
        <div role="alert">
          Upload failed. Check file type, size and count.{' '}
          <Button
            type="button"
            variant="outline"
            onClick={() => void send(failed)}
          >
            Retry upload
          </Button>
        </div>
      )}
    </div>
  );
}
