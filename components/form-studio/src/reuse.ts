import type { FlowDefinition } from '@kit/forms/model';

/** `next`, built from the parts of `previous` that did not change. Applying an
 * edit copies the whole form, so without this every question looks new. */
export function reuse(
  previous: FlowDefinition,
  next: FlowDefinition,
): FlowDefinition {
  return share(previous, next) as FlowDefinition;
}

function share(before: unknown, after: unknown): unknown {
  if (Object.is(before, after)) {
    return before;
  }

  if (Array.isArray(before) && Array.isArray(after)) {
    return shareList(before, after);
  }

  return isRecord(before) && isRecord(after)
    ? shareRecord(before, after)
    : after;
}

function shareList(before: Array<unknown>, after: Array<unknown>) {
  // Items with an ID are matched by it, so a move or an insert above keeps them.
  let known: Map<unknown, unknown> | undefined;

  const match = (item: unknown, i: number) => {
    const id = idOf(item);

    if (id === undefined || idOf(before[i]) === id) {
      return before[i];
    }

    known ??= new Map(before.map((x) => [idOf(x), x]));
    return known.get(id);
  };

  const list = after.map((item, i) => share(match(item, i), item));
  const equal = list.length === before.length;
  return equal && list.every((x, i) => Object.is(x, before[i])) ? before : list;
}

function shareRecord(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
) {
  const keys = Object.keys(after);
  let equal = keys.length === Object.keys(before).length;

  const entries = keys.map((key): [string, unknown] => {
    const known = Object.hasOwn(before, key);
    const value = known ? share(before[key], after[key]) : after[key];
    equal &&= known && Object.is(value, before[key]);
    return [key, value];
  });

  return equal ? before : Object.fromEntries(entries);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function idOf(value: unknown) {
  return isRecord(value) && typeof value.id === 'string' ? value.id : undefined;
}
