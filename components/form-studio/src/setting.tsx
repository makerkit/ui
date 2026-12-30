'use client';
// The parts every inspector section is made of: one heading, one row per
// setting, and one way back for each value.
import { ChevronRight, RotateCcw } from 'lucide-react';
import { useContext, useId, useState, type ReactNode } from 'react';

import { Folds } from './design-context';

export function Group({
  title,
  open = false,
  changed = false,
  reset,
  children,
}: {
  title: string;
  open?: boolean;
  /** Holds something an author set, also while it is closed. */
  changed?: boolean;
  reset?: (() => void) | undefined;
  children: ReactNode;
}) {
  // Sections stay as the author left them when the selection changes.
  const folds = useContext(Folds);
  const [shown, show] = useState(folds.get(title) ?? open);
  const id = useId();

  return (
    <section aria-labelledby={id} className="min-w-0 border-t">
      <div className="flex items-center">
        <button
          type="button"
          id={id}
          aria-expanded={shown}
          aria-description={
            changed && !shown ? 'Has its own settings' : undefined
          }
          className="flex h-11 min-w-0 flex-1 items-center gap-1.5 rounded text-start text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-indigo-500"
          onClick={() => {
            folds.set(title, !shown);
            show(!shown);
          }}
        >
          <ChevronRight
            aria-hidden
            size={14}
            className={
              'text-muted-foreground shrink-0 transition-transform ' +
              (shown ? 'rotate-90' : '')
            }
          />
          {title}
          {changed && !shown && (
            <span
              aria-hidden
              title="Has its own settings"
              className="size-1.5 rounded-full bg-indigo-500"
            />
          )}
        </button>
        {reset && (
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground rounded px-1 text-xs"
            aria-label={'Reset ' + title.toLowerCase()}
            onClick={reset}
          >
            Reset
          </button>
        )}
      </div>
      {shown && <div className="grid min-w-0 gap-4 pb-5">{children}</div>}
    </section>
  );
}

/** A setting, where its value comes from and a way back to that. */
export function Setting({
  label,
  own,
  origin,
  inherits,
  reset,
  extra,
  aside,
  children,
}: {
  label: string;
  /** Set at the size being edited. */
  own: boolean;
  /** Where an inherited value was set. */
  origin?: string;
  inherits?: boolean;
  reset: () => void;
  extra?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="group/row grid min-w-0 gap-1.5">
      <div className="flex min-h-5 min-w-0 items-center gap-1.5 text-xs">
        <span className={'min-w-0 ' + (own ? 'font-medium' : '')}>{label}</span>
        {own && (
          <button
            type="button"
            aria-label={'Reset ' + label.toLowerCase()}
            title={
              inherits ? 'Back to the inherited value' : 'Back to the default'
            }
            className="hover:bg-muted grid size-5 shrink-0 place-items-center rounded text-indigo-600 dark:text-indigo-300"
            onClick={reset}
          >
            <RotateCcw size={12} />
          </button>
        )}
        {extra}
        {origin && (
          <span className="text-muted-foreground truncate">{origin}</span>
        )}
        <span className="ms-auto shrink-0">{aside}</span>
      </div>
      {children}
    </div>
  );
}

const slider =
  'h-4 w-full cursor-pointer appearance-none rounded-full bg-transparent focus-visible:outline-none ' +
  '[&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--color-indigo-500)_var(--at),color-mix(in_oklab,currentColor_16%,transparent)_var(--at))] ' +
  '[&::-webkit-slider-thumb]:-mt-1.25 [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-black/15 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-sm ' +
  '[&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-current/15 [&::-moz-range-progress]:h-1 [&::-moz-range-progress]:rounded-full [&::-moz-range-progress]:bg-indigo-500 ' +
  '[&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-black/15 [&::-moz-range-thumb]:bg-white ' +
  'focus-visible:[&::-webkit-slider-thumb]:ring-2 focus-visible:[&::-webkit-slider-thumb]:ring-indigo-500 focus-visible:[&::-moz-range-thumb]:ring-2 focus-visible:[&::-moz-range-thumb]:ring-indigo-500';

/** The exact number, beside the name of a setting. */
export function Amount({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  auto,
  onChange,
}: SlideProps & { unit?: string; auto?: boolean }) {
  return (
    <span className="text-muted-foreground flex items-center gap-1">
      {auto && 'Auto'}
      <input
        type="number"
        aria-label={label + ' value'}
        className="hover:bg-muted focus:bg-muted text-foreground w-12 [appearance:textfield] rounded px-1 text-end tabular-nums outline-none focus-visible:ring-1 focus-visible:ring-indigo-500 [&::-webkit-inner-spin-button]:appearance-none"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const n = e.target.valueAsNumber;

          if (Number.isFinite(n)) {
            onChange(Math.max(min, Math.min(max, n)));
          }
        }}
      />
      {unit}
    </span>
  );
}

type SlideProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
};

export function Slide({ label, value, min, max, step, onChange }: SlideProps) {
  const at = ((Math.max(min, Math.min(max, value)) - min) * 100) / (max - min);

  return (
    <input
      type="range"
      aria-label={label}
      className={slider}
      style={{ ['--at' as string]: at + '%' }}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(e.target.valueAsNumber)}
    />
  );
}

const nothing =
  'bg-[linear-gradient(to_top_right,transparent_46%,#ef4444_46%,#ef4444_54%,transparent_54%)]';

/** The color people see now, or a struck-out swatch where there is none. */
export function ColorPicker({
  label,
  value,
  shown,
  named = true,
  onChange,
}: {
  label: string;
  /** What the author set. */
  value: string | undefined;
  /** What the canvas shows without it. */
  shown?: string | undefined;
  named?: boolean;
  onChange: (value: string) => void;
}) {
  const color = value ?? shown;

  return (
    <span className="text-muted-foreground flex items-center gap-2 text-[11px] tabular-nums">
      {named && (color ? color.toUpperCase() : 'None')}
      <span
        className={
          'relative size-6 overflow-hidden rounded-md border focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-indigo-500 ' +
          (color ? '' : nothing)
        }
        style={color ? { backgroundColor: color } : undefined}
      >
        <input
          type="color"
          aria-label={label}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
          value={color ?? '#ffffff'}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
    </span>
  );
}

/** One of a few, all in view. */
export function Segments({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: string;
  items: ReadonlyArray<readonly [string, string, ReactNode?]>;
  onChange: (value: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-muted flex min-w-0 rounded-lg p-1"
    >
      {items.map(([key, title, icon]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          aria-label={title}
          title={icon ? title : undefined}
          className="aria-pressed:bg-card text-foreground/75 aria-pressed:text-foreground flex min-w-0 flex-1 items-center justify-center rounded-md py-1.5 text-xs aria-pressed:shadow-xs"
          onClick={() => onChange(key)}
        >
          {icon ?? <span className="truncate">{title}</span>}
        </button>
      ))}
    </div>
  );
}

export function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      className="size-4 cursor-pointer accent-indigo-600"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
    />
  );
}
