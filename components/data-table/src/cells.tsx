import { useState, type ReactNode } from 'react';

import {
  formatValue,
  type ValueFormat,
  type ValueFormatLabels,
} from './value-format';
export function ValueCell({
  empty = '—',
  ...props
}: {
  value: unknown;
  format: ValueFormat;
  locale?: string;
  labels?: ValueFormatLabels;
  empty?: ReactNode;
}) {
  return formatValue(props) ?? empty;
}
export function TextCell({ value }: { value: string }) {
  return (
    <details data-interactive="">
      <summary className="cursor-pointer truncate" title={value}>
        {value}
      </summary>
      <div className="wrap-anywhere whitespace-pre-wrap">{value}</div>
    </details>
  );
}
export function CopyCell({ value }: { value: string }) {
  const [message, setMessage] = useState('');

  return (
    <button
      type="button"
      className="font-mono text-xs hover:underline"
      aria-label={'Copy ' + value}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setMessage('Copied');
        } catch {
          setMessage('Copy unavailable');
        }
      }}
    >
      {value} <span aria-live="polite">{message || '⧉'}</span>
    </button>
  );
}
export function PersonCell({ name, src }: { name: string; src?: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-2 align-middle">
      <span
        aria-hidden
        className="bg-secondary text-secondary-foreground grid size-6 shrink-0 place-items-center overflow-hidden rounded-full text-[10px] font-semibold"
      >
        {src ? (
          <img src={src} alt="" />
        ) : (
          name
            .split(' ')
            .map((s) => s[0])
            .slice(0, 2)
            .join('')
        )}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}
export function StatusCell({
  children,
  dot = 'bg-current',
  badge = false,
}: {
  children: ReactNode;
  dot?: string;
  badge?: boolean;
}) {
  return (
    <span
      className={
        'inline-flex items-center gap-2 whitespace-nowrap ' +
        (badge ? 'bg-muted rounded-md px-2 py-1 text-xs' : '')
      }
    >
      <span className={'size-2 rounded-full ' + dot} />
      {children}
    </span>
  );
}
export function LinkCell({
  value,
  email = false,
}: {
  value: string;
  email?: boolean;
}) {
  const safe = email
    ? /^[^\s@?&#]+@[^\s@?&#]+$/.test(value)
    : /^https?:\/\//i.test(value);

  return safe ? (
    <a
      className="underline underline-offset-4"
      href={email ? 'mailto:' + value : value}
      target="_blank"
      rel="noopener noreferrer"
    >
      {value}
    </a>
  ) : (
    value
  );
}
export function ProgressCell({
  value,
  max = 100,
  label,
}: {
  value: number;
  max?: number;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-2 tabular-nums">
      <span
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemax={max}
        className="bg-secondary h-1.5 w-12 overflow-hidden rounded-full"
      >
        <span
          className="bg-primary/70 block h-full rounded-full"
          style={{
            width: Math.max(0, Math.min(100, (100 * value) / max)) + '%',
          }}
        />
      </span>
      {Math.round((100 * value) / max)}%
    </span>
  );
}
