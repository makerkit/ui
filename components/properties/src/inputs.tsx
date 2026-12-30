import { useState, useEffect, useRef, useLayoutEffect } from 'react';

import { MoneyInput as AmountInput } from '@kit/money-input';
import { Button } from '@kit/ui/button';
import { Calendar } from '@kit/ui/calendar';
import { Input } from '@kit/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';

import {
  type Base,
  type Clearable,
  useControl,
  translateError,
} from './control';
import {
  formatProperty,
  validateProperty,
  toMinorUnits,
  fromMinorUnits,
  parseMoney,
  isDay,
  parseWallTime,
  wallTime,
  isInstant,
} from './model';
import type { Bounds, DateField, Money } from './types';

type Numeric = Bounds & { type: 'number' | 'percentage' };
export type MoneyInputProps = Base & Bounds & Money & Clearable<number>;
export type DateTimeInputProps = Base & DateField & Clearable<string>;
export function MoneyInput(props: MoneyInputProps) {
  const field = { ...props, type: 'currency' as const };
  const { value, currency, units = 'major' } = props;
  const format = JSON.stringify([currency, units, props.locale]);
  const raw = useRef('');
  // Keep invalid input editable without writing it to the record or the hidden form control.
  const [rejected, reject] = useState<{
    original: number | null;
    format: string;
    text: string;
    minor: number | null;
    error: string;
  }>();

  const current = rejected?.original === value ? rejected : undefined;
  const changedFormat = current && current.format !== format;

  const correction = changedFormat
    ? translateError(
        props,
        'Check the amount after changing currency or format.',
      )
    : current?.error;

  const [previous, remember] = useState({ format, original: value });
  const [notice, notify] = useState<{ message: string | undefined }>();

  if (previous.format !== format || !Object.is(previous.original, value)) {
    remember({ format, original: value });

    if (previous.format !== format || (rejected && !current)) {
      notify({ message: correction });
    }

    if (!current && rejected) {
      reject(undefined);
    }
  }

  const inform = useRef(props.onDraftError);

  useLayoutEffect(() => {
    inform.current = props.onDraftError;
  }, [props.onDraftError]);

  useEffect(() => {
    if (notice) {
      inform.current?.(notice.message);
    }
  }, [notice]);

  let stored;

  if (value === null) {
    stored = null;
  } else if (units === 'minor') {
    if (Number.isSafeInteger(value)) {
      stored = value;
    } else {
      stored = null;
    }
  } else {
    stored = toMinorUnits(String(value), currency);
  }

  const error =
    correction ??
    translateError(props, validateProperty(field, value)) ??
    props.error;

  const { attrs, wrap } = useControl({ ...props, error: undefined });

  function change(minor: number | null, parseError?: string) {
    const next =
      minor === null || units === 'minor'
        ? minor
        : parseMoney(fromMinorUnits(minor, currency), field);

    const conversionError = () => {
      if (minor !== null && next === null) {
        return 'Check currency precision';
      }

      if (next === null && !props.clearable) {
        return 'Required';
      }

      return validateProperty(field, next);
    };

    const problem = parseError ?? translateError(props, conversionError());

    props.onDraftError?.(problem);

    if (problem) {
      reject({
        original: value,
        format,
        minor,
        error: problem,
        text: raw.current,
      });

      return;
    }

    reject(undefined);

    if (next !== null) {
      props.onChange(next);
    } else if (props.clearable) {
      props.onChange(null);
    }
  }

  const draftMinor = current ? current.minor : stored;

  return wrap(
    <AmountInput
      key={format}
      {...attrs}
      label={props.label}
      {...(props.renderControl && { renderControl: props.renderControl })}
      {...(props.formatDisplay && { formatDisplay: props.formatDisplay })}
      {...(props.normalizeDraft && { normalizeDraft: props.normalizeDraft })}
      onKeyDown={props.onKeyDown}
      onFocus={props.onFocus}
      onBlur={props.onBlur}
      {...(props.translate ? { translate: props.translate } : {})}
      currency={currency}
      locale={props.locale ?? 'en'}
      invalidText={
        current?.text ??
        (stored === null && value !== null ? String(value) : undefined)
      }
      placeholder={props.placeholder}
      required={!!props.required}
      readOnly={!!(props.readOnly || props.fixedAfterCreate || props.locked)}
      allowNegative
      value={changedFormat ? null : draftMinor}
      onDraftChange={(text) => {
        raw.current = text;
      }}
      onValueChange={change}
      error={error}
    />,
    error || value === null ? [] : [value],
  );
}
export function DateTimeInput(props: DateTimeInputProps) {
  return <DraftInput {...props} />;
}
type DraftProps = Base &
  ((Numeric & Clearable<number>) | (DateField & Clearable<string>));

function initial(p: DraftProps) {
  if (p.value === null) {
    return '';
  }

  if (p.type === 'dateTime' && isInstant(p.value)) {
    return wallTime(p.value, p.zone)
      .replace(/(\.000)$/, '')
      .replace(/:00$/, (match, offset) => (offset === 16 ? '' : match));
  }

  return String(p.value);
}

function numeric(p: DraftProps): p is Base & Numeric & Clearable<number> {
  return p.type !== 'date' && p.type !== 'dateTime';
}

function parse(p: DraftProps, text: string) {
  if (text === '' && p.clearable && !p.required) {
    return { value: null };
  }

  if (!text) {
    return { error: 'Required' };
  }

  let value: string | number | null;

  if (numeric(p)) {
    if (!/^[+-]?(?:\d+|\d*\.\d+)$/.test(text)) {
      return { error: 'Enter a complete number' };
    }

    value = Number(text);
  } else {
    value = p.type === 'date' ? text : parseWallTime(text, p.zone);

    if (!value && p.type === 'dateTime') {
      return {
        error:
          'Enter a unique local time in ' +
          p.zone +
          '. Check the date and daylight saving changes.',
      };
    }
  }

  const error = validateProperty(p, value);
  return error ? { error } : { value };
}

function localDay(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
export function DraftInput(p: DraftProps) {
  const [draft, set] = useState<{
    text: string;
    expected: DraftProps['value'];
    format: string;
  }>();

  const [open, toggle] = useState(false);
  const format = p.type === 'dateTime' ? p.zone : p.type;

  const active =
    draft && draft.expected === p.value && draft.format === format
      ? draft
      : undefined;

  if (draft && !active) {
    set(undefined);
  }

  const text = active?.text ?? initial(p);

  const error = translateError(
    p,
    active ? parse(p, text).error : validateProperty(p, p.value),
  );

  const t = p.translate ?? ((label: string) => label);
  const previousFormat = useRef(format);
  const onDraftError = p.onDraftError;

  useEffect(() => {
    if (previousFormat.current !== format) {
      previousFormat.current = format;
      onDraftError?.(undefined);
    }
  }, [format, onDraftError]);

  const { attrs, wrap, message } = useControl(p, error);

  function change(text: string) {
    const result = parse(p, text);

    set({
      text,
      format,
      expected: 'value' in result ? (result.value ?? null) : p.value,
    });

    p.onDraftError?.(translateError(p, result.error));

    if (result.error) {
      return;
    }

    const next = result.value;

    if (next === null && p.clearable) {
      p.onChange(null);
    } else if (numeric(p) && typeof next === 'number') {
      p.onChange(next);
    } else if (!numeric(p) && typeof next === 'string') {
      p.onChange(next);
    }
  }

  const day = text.slice(0, 10);
  const selected = isDay(day) ? new Date(day + 'T12:00:00') : undefined;
  const suffix = p.type === 'percentage' ? '%' : undefined;
  const readOnly = p.readOnly || p.fixedAfterCreate || p.locked;
  const timed = p.type === 'dateTime';

  const placeholderText = () => {
    if (timed) {
      return 'YYYY-MM-DDTHH:mm';
    }

    if (numeric(p)) {
      return '0';
    }

    return 'YYYY-MM-DD';
  };

  const placeholder = p.placeholder ?? placeholderText();

  return wrap(
    <>
      <div className="flex min-w-0 items-center gap-1">
        <Input
          {...attrs}
          value={text}
          placeholder={placeholder}
          required={p.required}
          readOnly={readOnly}
          ref={(node) => {
            node?.setCustomValidity(message ?? '');
          }}
          inputMode={numeric(p) ? 'decimal' : 'text'}
          className="min-w-0 flex-1 tabular-nums"
          onChange={(e) => change(e.currentTarget.value)}
        />
        {suffix && (
          <span className="text-muted-foreground text-xs font-medium">
            {suffix}
          </span>
        )}
        {!numeric(p) && !readOnly && (
          <Popover open={open} onOpenChange={toggle}>
            <PopoverTrigger
              type="button"
              disabled={!!p.disabled}
              aria-label={t('Calendar for {field}').replace(
                '{field}',
                () => p.label,
              )}
              render={
                p.calendarTriggerRender ?? (
                  <Button type="button" variant="outline" size="icon" />
                )
              }
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
              >
                <rect x="3" y="5" width="18" height="16" rx="3" />
                <path d="M7 2v6m10-6v6M3 11h18" />
              </svg>
            </PopoverTrigger>
            <PopoverContent
              aria-label={t('{field} calendar').replace(
                '{field}',
                () => p.label,
              )}
              align="end"
              className="w-auto max-w-[95vw] overflow-auto p-0"
            >
              <Calendar
                mode="single"
                {...(selected ? { selected, defaultMonth: selected } : {})}
                disabled={(date) => {
                  if (timed) {
                    return false;
                  }

                  return !!(
                    (p.min && localDay(date) < p.min) ||
                    (p.max && localDay(date) > p.max)
                  );
                }}
                onSelect={(date) => {
                  if (date) {
                    change(
                      localDay(date) +
                        (timed ? 'T' + (text.split(/[ T]/)[1] ?? '') : ''),
                    );

                    toggle(false);
                  }
                }}
              />
            </PopoverContent>
          </Popover>
        )}
      </div>
      {(timed ||
        (!error &&
          p.value !== null &&
          p.type !== 'number' &&
          p.type !== 'percentage')) && (
        <span className="text-muted-foreground text-xs">
          {timed ? p.zone + ' · ' : ''}
          {!error && formatProperty(p, p.value)}
        </span>
      )}
    </>,
    error || p.value === null ? [] : [p.value],
  );
}
