import { useState } from 'react';

import type { Decorators } from './options';
import {
  emptyQuery,
  validateFilters,
  type Condition,
  type Query,
  type Schema,
  type Limits,
} from './query';
export type FilterTranslate = (label: string, count?: number) => string;

export const english: FilterTranslate = (label) => label;

export interface FilterSettings {
  translate?: FilterTranslate;
  fields: ReadonlyArray<Schema>;
  limits?: Limits;
  decorators?: Decorators;
  context?: string;
  /** Number of individual chips to display before summarizing an inline query. */
  inlineLimit?: number;
  shortcuts?: ReadonlyArray<{ label: string; rule: Condition }>;
}
export interface Filters extends FilterSettings {
  query: Query;
  apply: (query: Query) => void;
}
export function useFilters(
  settings: FilterSettings &
    (
      | { value: Query; onChange: (query: Query) => void }
      | { initial?: Query; value?: never; onChange?: (query: Query) => void }
    ),
): Filters {
  const [local, set] = useState(
    () => ('initial' in settings && settings.initial) || emptyQuery(),
  );

  return {
    ...settings,
    query: settings.value ?? local,
    apply(query) {
      const next = validateFilters(query, settings.fields, settings.limits);

      if (!settings.value) {
        set(next);
      }

      settings.onChange?.(next);
    },
  };
}
