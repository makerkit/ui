import type { Row } from '@tanstack/react-table';
import { useState } from 'react';

import {
  NOTHING_SELECTED,
  isSelected,
  pageState,
  selectionReducer,
  selectedCount,
  toBulkSelection,
  type SelectionAction,
} from './selection';
import type { Selection, ScopedSelection } from './types';

export function useSelection<T>(
  config: Selection<T> | undefined,
  rows: Array<Row<T>>,
) {
  const scope =
    config?.pageKey === undefined
      ? (config?.scope ?? '')
      : JSON.stringify([config.scope, config.pageKey]);

  const [local, setLocal] = useState<ScopedSelection>({
    scope,
    state: NOTHING_SELECTED,
  });

  if (scope !== local.scope) {
    setLocal({ scope, state: NOTHING_SELECTED });
  }

  const controlled = config?.value !== undefined;
  const source = controlled ? config?.value : local;

  const matching =
    !!config?.matching && !!config.scope && config.pageKey === undefined;

  const state =
    source?.scope !== scope || (!matching && source.state.mode === 'matching')
      ? NOTHING_SELECTED
      : source.state;

  const eligible = (row: Row<T>) =>
    !row.getIsGrouped() && config?.canSelect?.(row.original) !== false;

  const pageIds = config ? rows.filter(eligible).map((row) => row.id) : [];
  const page = pageState(state, pageIds);

  function dispatch(action: SelectionAction) {
    if (config?.pending) {
      return;
    }

    const next = { scope, state: selectionReducer(state, action) };

    if (!controlled) {
      setLocal(next);
    }

    config?.onChange?.(next);
  }

  const count =
    state.mode === 'matching' && config?.eligibleTotal === undefined
      ? undefined
      : selectedCount(state, config?.eligibleTotal ?? 0);

  return {
    state,
    page,
    count,
    eligible,
    dispatch,
    matching,
    pageIds,
    isSelected: (row: Row<T>) => eligible(row) && isSelected(state, row.id),
    payload: () => toBulkSelection(state),
  };
}
