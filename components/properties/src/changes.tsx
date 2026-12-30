import type { ReactNode } from 'react';

import { entries, equalValue, empty } from './model';
import type { Properties, RuntimeField, Translate } from './types';
import { DisplayValue } from './value';

export type PropertyChange<T extends object> = {
  key: keyof T & string;
  label: string;
  previous: ReactNode;
  next: ReactNode;
};

export type ChangesProps<T extends object> = {
  /** Replace the comparison within each visible row, after filtering and equality checks. */
  renderChange?:
    | ((change: PropertyChange<NoInfer<T>>, defaults: ReactNode) => ReactNode)
    | undefined;
  fields: Properties<NoInfer<T>>;
  beforeFields?: Properties<NoInfer<T>>;
  before: T;
  after: T;
  /** Review only. Return undefined to use the default semantic comparison. */
  reviewEquals?:
    | ((change: {
        key: keyof NoInfer<T> & string;
        before: unknown;
        after: unknown;
        beforeField: Readonly<RuntimeField>;
        field: Readonly<RuntimeField>;
      }) => boolean | undefined)
    | undefined;
  emptyLabel?: ReactNode;
  translate?: Translate | undefined;
};

export function PropertyChanges<T extends object>({
  fields,
  beforeFields,
  before,
  after,
  reviewEquals,
  renderChange,
  translate: t = (label) => label,
  emptyLabel = t('No changes'),
}: ChangesProps<T>) {
  const prior = new Map(entries<T>(beforeFields ?? {}));

  const differences = entries<T>(fields).filter(([key, field]) => {
    if (beforeFields?.[key]?.hidden || !Object.hasOwn(after, key)) {
      return false;
    }

    const beforeField = prior.get(key) ?? field;
    const a = before[key];
    const b = after[key];

    const same = reviewEquals?.({
      key,
      before: a,
      after: b,
      beforeField,
      field,
    });

    if (same !== undefined) {
      return !same;
    }

    if (
      field.type === 'currency' &&
      beforeField.type === 'currency' &&
      (!empty(a) || !empty(b)) &&
      (field.currency !== beforeField.currency ||
        (field.units ?? 'major') !== (beforeField.units ?? 'major'))
    ) {
      return true;
    }

    return !(field.equals?.(a, b) ?? equalValue(field.type, a, b));
  });

  if (!differences.length) {
    return <span className="text-muted-foreground text-sm">{emptyLabel}</span>;
  }

  return (
    <dl data-slot="property-changes" className="divide-y text-sm">
      {differences.map(([key, field]) => {
        const previous = (
          <div className="text-muted-foreground max-w-full min-w-0">
            <span className="sr-only">{t('Previous')} </span>
            <DisplayValue
              translate={t}
              {...(prior.get(key) ?? field)}
              value={before[key]}
              placeholder={t('Empty')}
            />
          </div>
        );

        const next = (
          <div className="max-w-full min-w-0 font-medium">
            <span className="sr-only">{t('New')} </span>
            <DisplayValue
              translate={t}
              {...field}
              value={after[key]}
              placeholder={empty(after[key]) ? t('Cleared') : '—'}
            />
          </div>
        );

        const defaults = (
          <>
            {previous}{' '}
            <span aria-hidden className="text-muted-foreground">
              →
            </span>
            {next}
          </>
        );

        const content = renderChange?.(
          { key, label: field.label, previous, next },
          defaults,
        );

        return (
          <div key={key} className="grid min-w-0 gap-1.5 py-3">
            <dt className="text-muted-foreground text-xs font-medium">
              {field.label}
            </dt>
            <dd className="flex min-w-0 flex-wrap items-center gap-2 [overflow-wrap:anywhere]">
              {content === undefined ? defaults : content}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
