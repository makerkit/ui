import { useState } from "react";
import {
  emptyQuery,
  validateFilters,
  type Condition,
  type Query,
  type Schema,
  type Limits,
} from "./query";
import type { Decorators } from "./options";
export interface FilterSettings {
  fields: readonly Schema[];
  limits?: Limits;
  decorators?: Decorators;
  context?: string;
  shortcuts?: readonly { label: string; rule: Condition }[];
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
  const [local, set] = useState(() => ("initial" in settings && settings.initial) || emptyQuery());
  return {
    ...settings,
    query: settings.value ?? local,
    apply(query) {
      const next = validateFilters(query, settings.fields, settings.limits);
      if (!settings.value) set(next);
      settings.onChange?.(next);
    },
  };
}
