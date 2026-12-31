'use client';

import { ArrowRight, List, LoaderCircle, Pencil } from 'lucide-react';
import {
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import { Textarea } from '@kit/ui/textarea';

import { checkAgentChoices } from './planning';

export interface AgentQuestionOption<Value extends string = string> {
  value: Value;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}

export interface QuestionTextDraft {
  active: boolean;
  text: string;
}

interface Presentation {
  /** Include request identity, actor, access scope and revision. */
  requestKey: string;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  pending?: boolean;
  disabled?: boolean;
  error?: ReactNode;
  onError?: (error: unknown, requestKey: string) => void;
  submitLabel?: string;
  /** Skip without validating or submitting the current answer. */
  onSkip?: (requestKey: string) => void | Promise<void>;
  /** An alternative to a preset answer. Keep its draft scoped to the request. */
  customText?: {
    draft: QuestionTextDraft | null;
    onChange: (draft: QuestionTextDraft) => void;
    onSubmit: (text: string, requestKey: string) => void | Promise<void>;
    validate?: (text: string) => string | undefined;
    placeholder?: string;
    submitLabel?: string;
  };
  renderActions?: (submit: ReactNode, busy: boolean) => ReactNode;
  className?: string;
  translate?: (text: string) => string;
}

type Submission<Answer> = Presentation & {
  validate?: (answer: Answer) => string | undefined;
  onSubmit: (answer: Answer, requestKey: string) => void | Promise<void>;
};

type ChoiceFields<Value extends string> = {
  custom?: false;
  options: ReadonlyArray<AgentQuestionOption<Value>>;
  renderOption?: (
    option: AgentQuestionOption<Value>,
    selected: boolean,
  ) => ReactNode;
};

export type SingleQuestionProps<Value extends string = string> =
  Submission<Value> &
    ChoiceFields<Value> & {
      multiple?: false;
      value: Value | null;
      onChange: (next: Value) => void;
    };

export type MultipleQuestionProps<Value extends string = string> = Submission<
  Array<Value>
> &
  ChoiceFields<Value> & {
    multiple: true;
    value: ReadonlyArray<Value>;
    onChange: (next: Array<Value>) => void;
    min?: number;
    max?: number;
  };

export type CustomQuestionProps<Answer> = Submission<Answer> & {
  custom: true;
  value: Answer;
  onChange: (next: Answer) => void;
  renderAnswer: (props: {
    value: Answer;
    onChange: (next: Answer) => void;
    disabled: boolean;
    error: string | undefined;
  }) => ReactNode;
};

export type AgentQuestionProps<
  Value extends string = string,
  Answer = unknown,
> =
  | SingleQuestionProps<Value>
  | MultipleQuestionProps<Value>
  | CustomQuestionProps<Answer>;

const identity = (text: string) => text;

function ChoiceFieldsView<Value extends string>({
  props,
  disabled,
  clearFailure,
}: {
  props: SingleQuestionProps<Value> | MultipleQuestionProps<Value>;
  disabled: boolean;
  clearFailure: () => void;
}) {
  const name = useId();
  const selected = new Set(selectedValues(props));
  const max = props.multiple ? props.max : undefined;
  const full = max !== undefined && selected.size >= max;
  const t = props.translate ?? identity;

  function choose(id: Value) {
    if (disabled) {
      return;
    }

    const item = props.options.find((option) => option.value === id);

    if (!item || item.disabled) {
      return;
    }

    clearFailure();

    if (!props.multiple) {
      props.onChange(id);
    } else if (selected.has(id)) {
      props.onChange(props.value.filter((value) => value !== id));
    } else if (!full) {
      props.onChange([...props.value, id]);
    }
  }

  return (
    <div data-slot="question-options" className="grid gap-1.5">
      {props.options.map((option, index) => {
        const checked = selected.has(option.value);
        const locked = disabled || !!option.disabled || (!checked && full);
        const custom = props.renderOption?.(option, checked);
        const labelId = name + '-label-' + index;
        const detailsId = name + '-details-' + index;

        return (
          <label
            key={option.value + '-' + String(index)}
            data-selected={checked}
            className="hover:bg-muted/40 data-[selected=true]:bg-muted/70 data-[selected=true]:border-foreground/25 flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 has-disabled:cursor-not-allowed has-disabled:opacity-60"
          >
            <input
              className="accent-foreground mt-1 size-3.5 shrink-0"
              name={name}
              type={props.multiple ? 'checkbox' : 'radio'}
              value={option.value}
              aria-labelledby={custom === undefined ? labelId : undefined}
              aria-describedby={
                custom === undefined && option.description
                  ? detailsId
                  : undefined
              }
              disabled={locked}
              checked={checked}
              onChange={() => choose(option.value)}
            />
            <span className="min-w-0 flex-1 wrap-anywhere">
              {custom === undefined ? (
                <>
                  <span id={labelId} className="block font-medium">
                    {option.label}
                  </span>
                  {option.description && (
                    <span
                      id={detailsId}
                      className="text-muted-foreground mt-0.5 block text-xs leading-relaxed"
                    >
                      {option.description}
                    </span>
                  )}
                </>
              ) : (
                custom
              )}
            </span>
          </label>
        );
      })}
      {props.multiple && max !== undefined && (
        <p role="status" className="text-muted-foreground text-xs tabular-nums">
          {selected.size} / {max} {t('selected')}
        </p>
      )}
    </div>
  );
}

function selectedValues<Value extends string>(
  props: SingleQuestionProps<Value> | MultipleQuestionProps<Value>,
) {
  if (props.multiple) {
    return props.value;
  }

  return props.value === null ? [] : [props.value];
}

function validation<Value extends string, Answer>(
  props: AgentQuestionProps<Value, Answer>,
) {
  const t = props.translate ?? identity;

  if (props.customText?.draft?.active) {
    const text = props.customText.draft.text.trim();
    const issue = text ? props.customText.validate?.(text) : undefined;
    return { invalid: !text || !!issue, issue };
  }

  if (props.custom) {
    const issue = props.validate?.(props.value);
    return { invalid: !!issue, issue };
  }

  const values = selectedValues(props);

  const result = checkAgentChoices(values, {
    options: props.options,
    min: props.multiple ? (props.min ?? 1) : 1,
    max: props.multiple ? (props.max ?? props.options.length) : 1,
  });

  if (result) {
    const messages = {
      duplicate: t('Duplicate choices. Refresh this request.'),
      limits: t('No valid selection is available.'),
      many: t('Remove choices to continue.'),
      unavailable: t('A choice is no longer available. Update your answer.'),
      few: undefined,
    };

    return { invalid: true, issue: messages[result], reason: result };
  }

  let issue: string | undefined;

  if (props.multiple) {
    issue = props.validate?.([...props.value]);
  } else if (props.value !== null) {
    issue = props.validate?.(props.value);
  }

  return { invalid: !!issue, issue };
}

export function AgentQuestion<const Value extends string>(
  props: SingleQuestionProps<Value>,
): ReactElement;
export function AgentQuestion<const Value extends string>(
  props: MultipleQuestionProps<Value>,
): ReactElement;
export function AgentQuestion<Answer>(
  props: CustomQuestionProps<Answer>,
): ReactElement;
export function AgentQuestion<Value extends string, Answer>(
  props: AgentQuestionProps<Value, Answer>,
): ReactElement;
export function AgentQuestion<Value extends string, Answer>(
  props: AgentQuestionProps<Value, Answer>,
) {
  return <QuestionView<Value, Answer> key={props.requestKey} {...props} />;
}

function QuestionView<Value extends string, Answer>(
  props: AgentQuestionProps<Value, Answer>,
) {
  const {
    title,
    requestKey,
    description,
    disabled,
    pending,
    children,
    submitLabel,
    customText,
    onSkip,
    renderActions,
    className = '',
    translate: t = identity,
  } = props;

  const heading = useId();
  const [submitting, setSubmitting] = useState<'skip' | 'answer' | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const writing = !!customText?.draft?.active;
  const text = customText?.draft?.text ?? '';
  const [failure, setFailure] = useState(false);
  const lock = useRef(false);
  const busy = !!pending || submitting !== null;
  const locked = !!disabled || busy;
  const { invalid, issue, reason } = validation(props);

  function changeMode(active: boolean) {
    if (locked || !customText) {
      return;
    }

    setFailure(false);
    customText.onChange({ active, text });

    if (!active) {
      toggle.current?.focus();
    }
  }

  async function send(action: 'skip' | 'answer') {
    if (
      lock.current ||
      locked ||
      (action === 'skip' ? !onSkip : validation(props).invalid)
    ) {
      return;
    }

    lock.current = true;
    setSubmitting(action);
    setFailure(false);

    try {
      if (action === 'skip') {
        await onSkip?.(requestKey);
      } else if (writing && customText) {
        await customText.onSubmit(text.trim(), requestKey);
      } else if (props.custom) {
        await props.onSubmit(props.value, requestKey);
      } else if (props.multiple) {
        await props.onSubmit([...props.value], requestKey);
      } else if (props.value !== null) {
        await props.onSubmit(props.value, requestKey);
      }
    } catch (error) {
      setFailure(true);
      props.onError?.(error, requestKey);
    } finally {
      lock.current = false;
      setSubmitting(null);
    }
  }

  const message =
    props.error ??
    issue ??
    (failure &&
      t('Could not confirm your answer. Check this request before retrying.'));

  const submit = (
    <Button
      type="button"
      size="sm"
      disabled={locked || invalid}
      onClick={() => void send('answer')}
    >
      {busy && submitting !== 'skip' ? (
        <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
      ) : (
        <ArrowRight aria-hidden />
      )}
      {writing
        ? (customText?.submitLabel ?? t('Continue'))
        : (submitLabel ?? t('Continue'))}
    </Button>
  );

  const primary = renderActions ? renderActions(submit, busy) : submit;

  return (
    <section
      aria-labelledby={heading}
      aria-busy={busy}
      data-slot="agent-question"
      className={
        'bg-background/60 min-w-0 space-y-3 rounded-2xl border p-3.5 text-sm ' +
        className
      }
    >
      <h3 id={heading} className="font-semibold wrap-anywhere">
        {title}
      </h3>
      {description && (
        <div className="text-muted-foreground text-[13px] leading-relaxed">
          {description}
        </div>
      )}
      <fieldset
        aria-labelledby={heading}
        disabled={locked}
        className="grid min-w-0 gap-3"
      >
        {writing && customText && (
          <Textarea
            autoFocus
            aria-label={t('Custom answer')}
            aria-invalid={!!issue}
            disabled={locked}
            className="max-h-40 min-h-20 resize-y"
            placeholder={customText.placeholder ?? t('Enter custom text')}
            value={text}
            onChange={(event) => {
              setFailure(false);

              customText.onChange({
                active: true,
                text: event.currentTarget.value,
              });
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || event.keyCode === 229) {
                return;
              }

              if (event.key === 'Escape') {
                event.stopPropagation();
                event.preventDefault();
                changeMode(false);
              } else if (
                event.key === 'Enter' &&
                (event.metaKey || event.ctrlKey)
              ) {
                event.preventDefault();
                void send('answer');
              }
            }}
          />
        )}
        {!writing &&
          props.custom &&
          props.renderAnswer({
            value: props.value,
            disabled: locked,
            error: issue,
            onChange: (next) => {
              if (!locked) {
                setFailure(false);
                props.onChange(next);
              }
            },
          })}
        {!writing && !props.custom && (
          <ChoiceFieldsView
            props={props}
            disabled={locked}
            clearFailure={() => setFailure(false)}
          />
        )}
        {!props.custom &&
          props.multiple &&
          reason === 'few' &&
          (props.min ?? 1) > 1 && (
            <p className="text-muted-foreground text-xs">
              {t('Choose at least')} {props.min}
            </p>
          )}
        {!props.custom && props.multiple && reason === 'unavailable' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={locked}
            onClick={() => {
              const allowed = new Set(
                props.options
                  .filter((option) => !option.disabled)
                  .map((option) => option.value),
              );

              props.onChange(props.value.filter((id) => allowed.has(id)));
            }}
          >
            {t('Remove unavailable choices')}
          </Button>
        )}
        {children}
      </fieldset>
      {message && (
        <div role="alert" className="text-destructive text-xs">
          {message}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {customText && (
          <Button
            ref={toggle}
            variant="ghost"
            type="button"
            size="sm"
            className="text-muted-foreground me-auto gap-1.5 px-1.5 text-xs"
            disabled={locked}
            onClick={() => changeMode(!writing)}
          >
            {writing ? <List aria-hidden /> : <Pencil aria-hidden />}
            {writing ? t('Back to choices') : t('Enter custom text')}
          </Button>
        )}
        {onSkip ? (
          <div className="flex flex-wrap items-center justify-end gap-1">
            <Button
              variant="ghost"
              type="button"
              size="sm"
              disabled={locked}
              className="px-2"
              onClick={() => void send('skip')}
            >
              {submitting === 'skip' && (
                <LoaderCircle
                  aria-hidden
                  className="motion-safe:animate-spin"
                />
              )}
              {t('Skip')}
            </Button>
            {primary}
          </div>
        ) : (
          primary
        )}
      </div>
    </section>
  );
}
