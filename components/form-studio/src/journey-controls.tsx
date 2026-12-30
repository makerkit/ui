'use client';
import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Input } from '@kit/ui/input';

export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="grid min-w-0 gap-3 border-b px-4 py-4 last:border-b-0"
    >
      <div className="flex min-h-6 items-center justify-between gap-2">
        <h2 className="font-medium">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A setting this screen can inherit. Reset appears once it has its own. */
export function Setting({
  label,
  own,
  reset,
  children,
}: {
  label: string;
  /** Undefined when nothing is inherited here. */
  own?: boolean | undefined;
  reset?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <div className="text-muted-foreground flex min-h-5 items-center justify-between gap-2 text-xs">
        <span>{label}</span>
        {own ? (
          <button
            type="button"
            aria-label={'Reset ' + label.toLowerCase()}
            title="Use the setting for all screens"
            className="hover:text-foreground focus-visible:ring-ring flex items-center gap-1 rounded px-1 text-indigo-700 focus-visible:ring-2 dark:text-indigo-300"
            onClick={reset}
          >
            <RotateCcw size={11} />
            Reset
          </button>
        ) : (
          own === false && <span>All screens</span>
        )}
      </div>
      {children}
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string; icon?: ReactNode }>;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-muted flex min-w-0 rounded-lg p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          aria-label={o.icon ? o.label : undefined}
          title={o.icon ? o.label : undefined}
          className="text-foreground/75 hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground focus-visible:ring-ring grid min-h-8 min-w-0 flex-1 place-items-center rounded-md px-2 text-xs focus-visible:ring-2 aria-pressed:shadow-xs"
          onClick={() => onChange(o.value)}
        >
          {o.icon ?? <span className="truncate">{o.label}</span>}
        </button>
      ))}
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="flex min-h-8 cursor-pointer items-center justify-between gap-3">
      {label}
      <input
        type="checkbox"
        role="switch"
        className="bg-muted-foreground/35 h-5 w-8 shrink-0 cursor-pointer appearance-none rounded-full p-0.5 before:block before:size-4 before:rounded-full before:bg-white before:shadow-xs checked:bg-indigo-600 checked:before:translate-x-3 motion-safe:before:transition-transform rtl:checked:before:-translate-x-3"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        aria-label={label}
        className="h-8 min-w-0 flex-1 accent-indigo-600 dark:scheme-dark"
        {...{ min, max, step, value }}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
      <span className="w-10 text-end text-xs tabular-nums">
        {value}
        {unit}
      </span>
    </div>
  );
}

export function Color({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string;
  value: string | undefined;
  fallback: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="hover:bg-muted/60 focus-within:ring-ring relative flex h-9 cursor-pointer items-center gap-2 rounded-md border px-2 focus-within:ring-2">
      <span
        aria-hidden
        className="size-5 rounded-full border"
        style={{ background: value ?? 'transparent' }}
      />
      <span className="text-xs">{value ? value.toUpperCase() : 'None'}</span>
      <input
        type="color"
        aria-label={label}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        value={value ?? fallback}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

/** Text that is only worth saving when the author is done with it. */
export function Entry({
  label,
  value,
  placeholder,
  invalid,
  save,
}: {
  label: string;
  value: string;
  placeholder?: string;
  /** Why this text can’t be used, or nothing. */
  invalid?: (value: string) => string | undefined;
  save: (value: string) => void;
}) {
  const [text, write] = useState(value);
  const [problem, explain] = useState<string>();
  const latest = useRef(value);

  useEffect(() => {
    if (latest.current === value) {
      return;
    }

    latest.current = value;
    write(value);
    explain(undefined);
  }, [value]);

  function submit() {
    const next = text.trim();
    const reason = next ? invalid?.(next) : undefined;
    explain(reason);

    if (reason || next === value) {
      return;
    }

    latest.current = next;
    save(next);
  }

  return (
    <div className="grid min-w-0 gap-1">
      <Input
        aria-label={label}
        aria-invalid={!!problem || undefined}
        value={text}
        placeholder={placeholder}
        className="h-9 text-[13px]"
        onChange={(e) => {
          write(e.target.value);
          explain(undefined);
        }}
        onBlur={submit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            submit();
          }
        }}
      />
      {problem && (
        <p role="alert" className="text-destructive text-xs">
          {problem}
        </p>
      )}
    </div>
  );
}
