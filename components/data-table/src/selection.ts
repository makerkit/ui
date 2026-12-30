// Which rows a bulk action runs over: ids picked on this page, or every row
// matching the list's filters except those unticked. "Matching" carries no
// ids to include: the server runs the list's where clause again, so rows the
// browser never saw are included and rows that stopped matching aren't.

export type BulkSelection =
  | { mode: 'ids'; ids: Array<string> }
  | { mode: 'matching'; except: Array<string> };

export type SelectionState =
  | { mode: 'ids'; ids: ReadonlySet<string> }
  | { mode: 'matching'; except: ReadonlySet<string> };

export type SelectionAction =
  | { type: 'toggle'; id: string }
  | { type: 'togglePage'; pageIds: ReadonlyArray<string> }
  | { type: 'selectMatching' }
  | { type: 'clear' };

export const NOTHING_SELECTED: SelectionState = { mode: 'ids', ids: new Set() };

function toggled(ids: ReadonlySet<string>, id: string) {
  const next = new Set(ids);

  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }

  return next;
}

export function selectionReducer(
  state: SelectionState,
  action: SelectionAction,
): SelectionState {
  switch (action.type) {
    case 'clear':
      return NOTHING_SELECTED;
    case 'selectMatching':
      return { mode: 'matching', except: new Set() };
    case 'toggle':
      return state.mode === 'matching'
        ? { mode: 'matching', except: toggled(state.except, action.id) }
        : { mode: 'ids', ids: toggled(state.ids, action.id) };
    case 'togglePage': {
      const all = pageState(state, action.pageIds) === 'all';

      const ids = new Set(state.mode === 'ids' ? state.ids : state.except);

      for (const id of action.pageIds) {
        if (all === (state.mode === 'ids')) {
          ids.delete(id);
        } else {
          ids.add(id);
        }
      }

      return state.mode === 'ids'
        ? { mode: 'ids', ids }
        : { mode: 'matching', except: ids };
    }
  }
}

export function isSelected(state: SelectionState, id: string) {
  return state.mode === 'matching' ? !state.except.has(id) : state.ids.has(id);
}

/** Whether the page's rows are all, some or none of the selection. */
export function pageState(
  state: SelectionState,
  pageIds: ReadonlyArray<string>,
): 'none' | 'some' | 'all' {
  const picked = pageIds.filter((id) => isSelected(state, id)).length;

  if (!picked) {
    return 'none';
  }

  return picked === pageIds.length ? 'all' : 'some';
}

/** How many rows the selection covers (all matching: the total less those left out). */
export function selectedCount(state: SelectionState, total: number) {
  return state.mode === 'matching'
    ? Math.max(0, total - state.except.size)
    : state.ids.size;
}

/** What a bulk action receives. */
export function toBulkSelection(state: SelectionState): BulkSelection {
  return state.mode === 'matching'
    ? { mode: 'matching', except: [...state.except] }
    : { mode: 'ids', ids: [...state.ids] };
}
