import type { ReactNode } from 'react';

import { empty, formatProperty, webLink } from './model';
import type { Kind, PropertyOption, ValueOf, Translate } from './types';
const colors = {
  gray: 'bg-muted-foreground',
  blue: 'bg-blue-500 dark:bg-blue-400',
  green: 'bg-emerald-600 dark:bg-emerald-400',
  amber: 'bg-amber-500 dark:bg-amber-400',
  red: 'bg-destructive',
  purple: 'bg-violet-500 dark:bg-violet-400',
};
export function OptionLabel({
  option,
  chip = false,
  translate: t = (label) => label,
}: {
  option: PropertyOption | undefined;
  chip?: boolean;
  translate?: Translate | undefined;
}) {
  return (
    <span
      className={
        'inline-flex max-w-full min-w-0 items-center gap-1.5 align-middle ' +
        (chip ? 'bg-muted rounded-md px-2 py-0.5 text-xs font-medium' : '')
      }
    >
      {option?.icon ?? (
        <span
          aria-hidden
          className={
            'size-2 shrink-0 rounded-full ' + colors[option?.color ?? 'gray']
          }
        />
      )}
      <span className="truncate">{option?.label ?? t('Unavailable')}</span>
    </span>
  );
}
type Display<F = Kind> = F extends Kind
  ? F & {
      value: ValueOf<F> | null | undefined;
      renderValue?: (value: ValueOf<F>) => ReactNode;
    }
  : never;
export type PropertyValueProps<V> = {
  locale?: string;
  translate?: Translate;
  hidden?: boolean;
  placeholder?: ReactNode;
} & (
  | Display
  | { type: 'custom'; value: V; renderValue: (value: V) => ReactNode }
);
export function PropertyValue<V>(props: PropertyValueProps<V>) {
  return <DisplayValue {...(props as unknown as DisplayProps)} />;
}
type DisplayProps = (Kind | { type: 'custom' }) & {
  value: unknown;
  hidden?: boolean;
  locale?: string;
  translate?: Translate;
  placeholder?: ReactNode;
  renderValue?: (value: unknown) => ReactNode;
};
export function DisplayValue(props: DisplayProps) {
  if (props.hidden) {
    return null;
  }

  const { value, translate: t = (label) => label } = props;

  if (props.renderValue && (value != null || props.type === 'custom')) {
    return <>{props.renderValue(value)}</>;
  }

  if (empty(value)) {
    return (
      <span className="text-muted-foreground">{props.placeholder ?? '—'}</span>
    );
  }

  if (props.type === 'status') {
    return (
      <OptionLabel
        translate={t}
        option={props.options.find((o) => o.value === value)}
      />
    );
  }

  if (
    (props.type === 'tags' || props.type === 'multiSelect') &&
    Array.isArray(value)
  ) {
    return (
      <span className="inline-flex max-w-full flex-wrap gap-1">
        {value.map((id) => (
          <OptionLabel
            key={id}
            translate={t}
            chip
            option={props.options.find((o) => o.value === id)}
          />
        ))}
      </span>
    );
  }

  const text = formatProperty(props, value) ?? '';
  let href;

  if (props.type === 'url') {
    href = webLink(text);
  } else if (props.type === 'email') {
    href = 'mailto:' + text;
  } else if (props.type === 'phone') {
    href = 'tel:' + text;
  } else {
    href = undefined;
  }

  if (href) {
    return (
      <a
        className="text-primary [overflow-wrap:anywhere] underline-offset-4 hover:underline"
        href={href}
      >
        {text}
      </a>
    );
  }

  return (
    <span className="[overflow-wrap:anywhere] whitespace-pre-wrap tabular-nums">
      {text}
    </span>
  );
}
