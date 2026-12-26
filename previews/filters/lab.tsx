import { useMemo, useState } from "react";
import {
  defineFilters,
  SavedViews,
  compileFilters,
  FilterBuilder,
  ActiveFilters,
  useFilters,
} from "@kit/filters";
import { options, builtIn, condition, useCollection, clock } from "./minimal";
import { people } from "./people";
const fields = defineFilters<{ id: number }>([
  { id: "owner", label: "Owner", type: "user", get: (r) => "Colleague " + r.id, ...people },
  {
    id: "priority",
    label: "Priority level from international enterprise agreements for distributed operations",
    type: "select",
    options: options(Array.from({ length: 1000 }, (_, i) => "Level " + i)),
    get: (r) => "Level " + (r.id % 1000),
  },
  {
    id: "retired",
    label: "Legacy code",
    type: "text",
    disabled: "Access revoked",
    get: (r) => r.id,
  },
  ...Array.from({ length: 97 }, (_, i) => ({
    id: "metric" + i,
    type: "number" as const,
    label: "Metric " + i,
    get: (r: { id: number }) => r.id + i,
  })),
]);
const views = [
  builtIn("Everything"),
  builtIn("One filter", condition("metric0", "gt", "500")),
  builtIn(
    "Many filters",
    ...Array.from({ length: 8 }, (_, i) => condition("metric" + i, "gt", "100")),
  ),
  {
    ...builtIn("Old property", condition("gone", "eq", "x")),
    unavailable: "Field removed",
    actions: [],
  },
  {
    ...builtIn("Deleted owner", condition("owner", "eq", "removed")),
    unavailable: "Relation unavailable",
    actions: [],
  },
  ...Array.from({ length: 45 }, (_, i) =>
    builtIn("Segment " + (i + 1), condition("metric0", "gt", String(i * 200))),
  ),
];
const rows = Array.from({ length: 10000 }, (_, id) => ({ id }));
export function Lab() {
  const state = useCollection("lab", fields, views);
  const filters = useFilters({ fields, limits: { flat: true, conditions: 10 } });
  const [alternate, set] = useState(false);
  const query = state.query;
  const matching = useMemo(
    () =>
      rows.filter(
        compileFilters(fields, query, { ...clock, search: (r, q) => String(r.id).includes(q) }),
      ),
    [query],
  );
  if (state.issue)
    return (
      <>
        {state.navigation}
        <p role="alert">{state.issue}</p>
      </>
    );
  return (
    <section
      className={
        "grid gap-5 p-3 " + (alternate ? "rounded-2xl bg-secondary text-secondary-foreground" : "")
      }
    >
      <h1 className="text-xl font-medium">Filter scenarios</h1>
      <label className="text-sm">
        <input type="checkbox" checked={alternate} onChange={(e) => set(e.target.checked)} />{" "}
        Alternate surface
      </label>
      <SavedViews {...state.viewProps} filters={state.filters} />
      <p role="status">{matching.length} records · 100 fields · 50 views</p>
      <p className="text-sm">
        Search Owner for “slow” or “fail” to test cancellation and retry. Priority has 1,000
        options. Manage views lists unavailable definitions.
      </p>
      <h2>Flat conditions only</h2>
      <div>
        <FilterBuilder filters={filters} />
      </div>
      <ActiveFilters filters={filters} />
    </section>
  );
}
