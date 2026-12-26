import { object, queryKey, validateFilters, type Query, type Schema, type Limits } from "./query";
export type ViewAction =
  | "update"
  | "rename"
  | "delete"
  | "duplicate"
  | "share"
  | "default"
  | "pin"
  | "earlier"
  | "later";
export type Failure =
  | "duplicate"
  | "invalid"
  | "limit"
  | "conflict"
  | "deleted"
  | "denied"
  | "unavailable"
  | "failed";
export class ViewError extends Error {
  constructor(
    public code: Failure,
    message: string,
  ) {
    super(message);
  }
}
export interface Definition<P> {
  version: 1;
  query: Query;
  includeSearch: boolean;
  presentation?: P;
}
export interface SavedView<P> {
  id: string;
  name: string;
  revision: string;
  visibility: "personal" | "team" | "system";
  owner?: string;
  description?: string;
  icon?: string;
  definition: Definition<P>;
  actions: readonly ViewAction[];
  pinned?: boolean;
  isDefault?: boolean;
  unavailable?: string;
}
export interface Write<P> {
  action: ViewAction | "create";
  source?: SavedView<P>;
  name: string;
  definition: Definition<P>;
  visibility: "personal" | "team";
}
export function validateDefinition<P>(
  raw: unknown,
  fields: readonly Schema[],
  presentation: (value: unknown) => P,
  limits?: Limits,
): Definition<P> {
  if (
    !object(raw) ||
    raw.version !== 1 ||
    typeof raw.includeSearch !== "boolean" ||
    Object.keys(raw).some((k) => !["version", "query", "presentation", "includeSearch"].includes(k))
  )
    throw new ViewError("invalid", "Unsupported saved definition");
  const query = validateFilters(raw.query, fields, limits);
  if (!raw.includeSearch && query.search) throw Error("Unexpected saved search");
  return {
    version: 1,
    query,
    includeSearch: raw.includeSearch,
    ...(raw.presentation === undefined ? {} : { presentation: presentation(raw.presentation) }),
  };
}
function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (object(value))
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, stable(value[k])]),
    );
  return value;
}
export function modified<P>(saved: Definition<P>, query: Query, presentation?: P) {
  return (
    queryKey(saved.query) !== queryKey(saved.includeSearch ? query : { ...query, search: "" }) ||
    (saved.presentation !== undefined &&
      JSON.stringify(stable(saved.presentation)) !== JSON.stringify(stable(presentation)))
  );
}
export function checkRevision(expected: string, current?: { revision: string }) {
  if (!current) throw new ViewError("deleted", "This view was deleted. Save a copy.");
  if (current.revision !== expected)
    throw new ViewError("conflict", "This view changed elsewhere. Reload or save a copy.");
}
