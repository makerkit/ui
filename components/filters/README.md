# Filters and saved views

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** React and `@kit/ui` controls for editing conditions. The package’s own `@kit/filters/model` module validates filters and evaluates them against local records.

Use this package when one collection needs search, conditions or named views. Keep its state above the layout switch. The package works on lists, tables and boards. It does not fetch records, authorize a query, store user data or navigate by itself.

Try the full-page [sales pipeline example](https://ui.makerkit.dev/screens/pipeline). Search for a company, move a deal and switch to the table. Open the company to edit the value and watch the forecast update.

Choose **High value** and create a personal view. Switch between the board, table, close calendar and forecast to see the same matching deals. In the [daily report](https://ui.makerkit.dev/screens/analytics#daily-report), **High traffic** limits both the chart and the CSV download.

## Installation

Run `npx @makerkit/cli plugins add filters` at the kit root. The plugin installs editable source in `packages/ui/src/plugins/filters`. Verify the host supplies React 19, Tailwind scanning the workspace packages and public Button, Input, Dialog, Select, DropdownMenu and Calendar exports. There is no table, board or router dependency. Use the client entry for components and the pure `@kit/filters/model` entry in a loader.

## Start with a complete local collection

```tsx
'use client';
import { useMemo } from 'react';

import {
  ActiveFilters,
  FilterBuilder,
  FilterSearch,
  QuickFilter,
  compileFilters,
  defineFilters,
  useFilters,
} from '@kit/filters';

type Company = { name: string; seats: number; active: boolean };
const fields = defineFilters<Company>([
  { id: 'name', type: 'text', label: 'Company' },
  {
    id: 'seats',
    type: 'number',
    label: 'Seats',
    operators: ['gte', 'between'],
  },
  { id: 'active', type: 'boolean', label: 'Active' },
]);
const companies = [
  { name: 'Fjord Labs', seats: 20, active: true },
  { name: 'Northstar', seats: 5, active: false },
];

export default function Companies() {
  const filters = useFilters({ fields });
  const matches = useMemo(
    () =>
      compileFilters(fields, filters.query, {
        now: new Date('2027-01-15T12:00:00Z'),
        search: (r, q) => r.name.toLowerCase().includes(q.toLowerCase()),
      }),
    [filters.query],
  );
  return (
    <>
      <FilterSearch filters={filters} />
      <FilterBuilder filters={filters} />
      <QuickFilter
        filters={filters}
        rule={{ field: 'active', operator: 'true', values: [] }}
      >
        Active only
      </QuickFilter>
      <ActiveFilters filters={filters} />
      <ul>
        {companies.filter(matches).map((r) => (
          <li key={r.name}>{r.name}</li>
        ))}
      </ul>
    </>
  );
}
```

## Declare the business rules

Use stable field IDs. An ID outside the record requires a `get(row)` accessor. The first allowed operator is the default. Use `operators` to restrict a field to the backend's capabilities. Mark frequent fields with `frequent`, organize others with `group`, or use `disabled` for an explanation. Never send unauthorized fields to the browser. Use `format` for chip values and `validate` to return a failure message. Use `test` to override local matching, including null handling.

| Field type                     | Operators                                            |
| ------------------------------ | ---------------------------------------------------- |
| text                           | contains, notContains, eq, neq, startsWith, endsWith |
| number, currency, percentage   | eq, neq, gt, gte, lt, lte, between                   |
| select, user, relation, status | eq, neq, in, notIn                                   |
| multi, tags                    | any, all, none                                       |
| date, dateTime                 | during, on, before, after, between                   |
| boolean                        | true, false, isNull, notNull                         |
| json                           | hasKey, containsText                                 |

Every field accepts isNull and notNull. Non-booleans also accept empty and notEmpty. Null and absent values match isNull and never satisfy negative comparisons. Empty strings and empty arrays count as empty but remain present. Zero and false are present. The empty array satisfies none. JSON key lookup checks own keys. JSON text search uses the serialized representation. Text comparison ignores case, preserves significant spaces and rejects blank-only conditions. Free search trims its term. Choice IDs compare exactly.

Flags require an empty array, between requires two ordered values, membership requires one to fifty IDs and other comparisons require one string. Use plain decimal strings for money. Supply record values in the same units and use strings for values beyond safe number precision. Never round an amount for comparison. A custom display can call Intl.NumberFormat on safe amounts. Use a string-based formatter for larger amounts.

## Edit and apply

Use `decorators.matchField(field, term, matches)` for synonyms such as “volume” for a metric. Return `undefined` to use the normal label match. Use `decorators.condition(field, rule, defaults)` for non-interactive chip contents, nested rules and AI previews. Return `defaults` to keep resolved names and translations. Unavailable conditions bypass this renderer. The existing buttons still edit and remove the rule. Set `inlineLimit` on the filter settings to change when the compact bar summarizes conditions. The default is two.

Search waits for composition to finish. Enter commits without submitting a surrounding form. If the query changes under an open editor, reopen it before applying a shortcut. Keep option loaders and ID resolvers stable within each access scope. Changing them discards earlier pages and resolved labels.

Search debounces by default. Enter commits and Escape clears. Simple edits stay local until Apply. Changing operator clears the value. Removing a chip or using a quick filter applies directly. Add filter opens property search. In Advanced filter, choose Match all or Match any, add conditions or nested groups, then use Done to return to the draft and Apply to commit it. Duplicate and move controls require no dragging. Cancel inside a condition returns to the group. Escape or outside dismissal abandons the open dialog. A changed applied query invalidates an older draft. Empty nested groups are invalid. An empty root matching all means the full authorized collection.

Set `limits` on both client and server. Defaults allow three levels below the root and 30 conditions. Absolute caps are six and 100. Use `flat: true` to restrict to a single AND group with unique field and operator pairs. Supply `sortKeys` for sortable columns outside the filter schema. The model preserves editor order. Query identity sorts set values and commutative group siblings, preserving sort precedence. Use `queryKey(query, true)` for membership only. Include actor, account, permissions, resource and the relative-date evaluation window when constructing a server selection scope.

The `decorators` hook option accepts icon, option and editor render functions. Return undefined from editor to use the standard control. An editor receives field, condition and change. Invoke change with strings. Put React hooks in a component returned by the render function. Supply your own labels, placeholder, shortcuts, layout icons and saved view icons. Translate the remaining editable strings in the source. Keep named buttons and live announcements intact.

Use `triggerRender` and `triggerContent` on `FilterBuilder` to change the launch button and its contents. `SavedViews` forwards `filterTriggerRender` and `filterTriggerContent` to the same builder. Supply a host Button render element or function that forwards props and ref to one button. For icon-only content give the button an accessible name. The builder still owns draft checks, cancellation and focus return.

## Dates and relations

To customize the operator, match and move-to-group dropdown buttons, provide `decorators.pickerTriggerRender`. Standalone `Picker` accepts the same host Select trigger contract through `triggerRender`. Forward the supplied ref and props so selection, focus and keyboard navigation stay connected.

For precise comparisons, explicitly enable instant operators on a `dateTime` field, for example `operators: ['afterInstant', 'beforeInstant', 'atInstant', 'betweenInstants', 'on', 'during']`. Existing fields keep their civil-day defaults. Use ISO timestamps with Z or a numeric offset, such as `2027-01-10T14:30:00.125Z`. Precision is milliseconds. Earlier and later are strict. Equality compares the instant, and ranges include both endpoints. The field zone and week start affect civil days only.

Validate saved and URL queries against the authorized schema on the server. Use `instantTime(value)` from `@kit/filters/model` to get epoch milliseconds or undefined for malformed input. Bind timestamps to the corresponding database comparisons before paging. The legacy Internal Tools encoding rejects these operators. The Filter lab shows both the timestamp control and a customized launch button.

For date fields with relative presets, choose **Custom date** for one day or **Custom range** for an inclusive interval. These shortcuts appear when the field permits `on` or `between`, respectively. Click two days to select a range, or enter the dates directly. Choose **during** in the operator menu to return to relative presets. Apply commits the selection.

A date is a real YYYY-MM-DD calendar day. A dateTime is a Date or an ISO instant with an explicit offset. Pass a request clock and IANA zone to compileFilters. UTC and Monday are defaults. A field zone takes precedence. Relative tokens include today, yesterday, tomorrow, last7Days, last30Days, next7Days, next30Days, thisWeek, lastWeek, thisMonth, lastMonth, thisYear, lastYear, thisQuarter, lastQuarter, nextQuarter, monthToDate and yearToDate. Rolling windows include today. Store tokens. Resolve with relativeDays on every request. For day pickers and custom presets, supply inclusive start and end days to dayBounds. Its exclusive end is the next civil midnight, even over DST. Use field.presets for additional stable tokens with a label and range(today).

For an owner field, return authorized IDs and labels from loadOptions. Page starts at one. Honor the AbortSignal. Supply resolve for saved IDs outside the page. Missing labels remain unavailable. Supply synchronous validate for locally known revocations. For remote-only authorization validate every ID again on the server before executing a view. Change the context and remount the controller on actor, workspace, or policy changes. The editor keeps at most eight recent request results in memory and a 1,000-option visible window. Narrow a large directory with search. No names are written to a global cache.

## Controlled CRM with saved views

The manager groups personal, shared and built-in views. The current view has a checkmark. Hover or focus a row to reveal its actions. Touch users can tap the three-dot menu directly. Only actions allowed by the application are shown. Use `renderIcon(view, placement)` to supply a compact icon for `"manager"`, `"tab"` or both. The CRM preview keeps its tabs text-only.

The following client receives an authorized, complete list. The application supplies a writer that returns the latest visible views and the active ID. This example runs without either layout package.

```tsx
'use client';
import { useState } from 'react';

import {
  SavedViews,
  validateViewWrite,
  ViewSwitcher,
  useFilters,
  defineFilters,
  compileFilters,
  type SavedView,
  type Write,
  type LoadOptions,
  type Option,
} from '@kit/filters';

type Deal = {
  id: string;
  name: string;
  stage: string;
  amount: string;
  owner: string | null;
  close: string;
};
type Layout = 'table' | 'board';
type Snapshot = { views: SavedView<Layout>[]; activeId: string };

export default function Sales(props: {
  rows: Deal[];
  now: string;
  initial: Snapshot;
  context: string;
  load: LoadOptions;
  resolve: (ids: string[], signal: AbortSignal) => Promise<Option[]>;
  save: (change: Write<Layout>) => Promise<Snapshot>;
}) {
  const fields = defineFilters<Deal>([
    { id: 'name', type: 'text', label: 'Deal' },
    {
      id: 'stage',
      type: 'status',
      label: 'Stage',
      options: ['Lead', 'Won'].map((value) => ({ value, label: value })),
    },
    {
      id: 'owner',
      type: 'user',
      label: 'Owner',
      loadOptions: props.load,
      resolve: props.resolve,
    },
    {
      id: 'amount',
      type: 'currency',
      label: 'Value',
      operators: ['gt', 'between'],
    },
    { id: 'close', type: 'date', label: 'Closing date' },
  ]);
  const [snapshot, setSnapshot] = useState(props.initial);
  const active = snapshot.views.find((v) => v.id === snapshot.activeId)!;
  const [query, setQuery] = useState(active.definition.query);
  const [layout, setLayout] = useState<Layout>(
    active.definition.presentation ?? 'table',
  );
  const filters = useFilters({
    fields,
    context: props.context,
    value: query,
    onChange: setQuery,
  });
  function restore(next: Snapshot) {
    const view = next.views.find((v) => v.id === next.activeId);
    if (!view || view.unavailable) throw Error('View unavailable');
    setSnapshot(next);
    setQuery(view.definition.query);
    setLayout(view.definition.presentation ?? 'table');
  }
  const rows = props.rows.filter(
    compileFilters(fields, query, {
      now: new Date(props.now),
      search: (r, term) => r.name.toLowerCase().includes(term.toLowerCase()),
    }),
  );
  return (
    <>
      <ViewSwitcher
        value={layout}
        onChange={setLayout}
        options={[
          { value: 'table', label: 'Table' },
          { value: 'board', label: 'Board' },
        ]}
      />
      <SavedViews
        filters={filters}
        views={snapshot.views}
        activeId={active.id}
        query={query}
        presentation={layout}
        canCreate
        validateView={(request, views, limit) =>
          validateViewWrite(
            request,
            views.filter((view) => view.visibility === request.visibility),
            limit,
          )
        }
        onSelect={(view) => restore({ ...snapshot, activeId: view.id })}
        onWrite={async (request) => restore(await props.save(request))}
      />
      <p>{rows.length} deals</p>
      {layout === 'table' ? (
        <table>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td>{r.stage}</td>
                <td>{r.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="flex gap-6">
          {['Lead', 'Won'].map((stage) => (
            <section key={stage}>
              <h2>{stage}</h2>
              {rows
                .filter((r) => r.stage === stage)
                .map((r) => (
                  <p key={r.id}>{r.name}</p>
                ))}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
```

## Set the naming and quota policy

### Compose the view switcher

`tabIds` controls which views appear in the toolbar and their order. Unknown IDs and duplicates are ignored. Pass an empty list to show the manager alone or omit it for four automatic tabs. Other views remain available in the manager. `managerTriggerRender` accepts a host Button render element or callback. Forward its ref and props to one button. `searchDelay` controls the connected search debounce in milliseconds.

Use `renderViewLabel(view, placement, name)` to customize names in the tab, current selection or manager. Use `renderViewActions(view, defaults)` to add sibling actions outside the selection button. Include `defaults` for the authorized menu, return `undefined` for the original, or `null` to omit the menu. Keep permissions and writes in the app. The Scenarios example uses these hooks to choose toolbar tabs without changing saved definitions.

Use `scopeKey` on standalone `SavedViews` to discard open dialogs when the account or access scope changes. Connected views default to `filters.context`. Open dialogs check the current revision, permitted actions and creation policy again before selecting or writing. Recheck them on the server as well.

`SavedViews` checks trimmed names of 1–80 characters, case-insensitive uniqueness across visible views and a default limit of 50 non-system views. To allow a personal and a team view called “Follow up”, reuse the checks within each scope. Import `validateViewWrite` from `@kit/filters` or `@kit/filters/model`.

The Sales example above sets the quota per scope. The Customers preview keeps a combined quota. `validateView` replaces the client checks on create, duplicate and rename, including the input length cap. It receives the proposed write with a trimmed name. Return an application message to keep the draft open or `undefined` to continue to `onWrite`. Recheck the name, quota, owner, visibility permissions and revision on the server, including visibility changes. Reject conflicts with a safe `ViewError` message. The draft stays editable.

Use `translate(label, count?)` on `useFilters` for search, chips, condition editors and connected saved views. `FilterBuilder` and `SavedViews` accept per-instance overrides. Return the English label for unknown messages and preserve placeholders such as `{count}`, `{field}` and `{name}`. Supply localized field, view and option labels in the app. `FilterBuilder.className` appends to its trigger. Style the `data-slot` values `filter-builder`, `filter-chip`, `filter-editor`, `saved-views` and `saved-view-form`. Dialog content can render in a portal.

## Host integration

In [Field dispatch](https://ui.makerkit.dev/examples/entity-picker-field-dispatch), turn on **Needs crew**, open the North route and assign two technicians. The visit leaves the filtered board as soon as its crew is confirmed. A derived boolean field reads the current crew IDs and one `useFilters` owner supplies both layouts. Run `compileFilters` on the complete authorized collection. Check conflicts independently across all districts.

With DataTable, pass the matched rows to data, the stable ID to getRowId and the combined SavedViews control to toolbar. Bind sorting and onSortingChange to query.sort. Leave search and columnFilters unset when the app already matched records. For a server result set use offset or cursor pagination. Reset page state on query changes. Clear all-matching selection by membership identity. Keep preferences.value and preferences.onChange in presentation state. Restore the saved snapshot into memory ahead of personal defaults. Do not write through to the personal storage key when exploring a view.

For Kanban derive each column's items from the same match and full ordered records. Return total independently of loaded cards. Invalidate every affected lane cursor on query change. Pass requestId and both neighbor IDs through to the write. Check scope, permissions, current version, stage and allowed gaps transactionally. Disable same-lane reordering under an incompatible sort. Re-evaluate after the move, explain disappearing cards and refetch uncertain results. Keep pending writes above a switchable layout or block switching until settlement.

## Server filtering and links

Rebuild authorized field definitions on the server. Parse the bounded query with parseFilters, validate the requested scope and sort separately, and translate every operator through an explicit application allowlist. Use bound parameters, escape wildcard search, group logical clauses recursively, and reject unsupported rules. Apply authorization and the same predicate before counting, selecting matching IDs and paging. Return rows, exact or labeled estimated totals, eligible counts and cursors. Never trust counts or identities from the browser.

writeFilters accepts existing URLSearchParams, fields, a query or view ID, and a prefix with an explicit list of pagination keys to reset. Pass only view for private searches. The rich format uses prefix.query and prefix.view. Keep the route's hash. readFilters rejects malformed or repeated owned keys. Validate that the view is visible, restore the saved definition and then apply an explicit URL query if present. On popstate restore without pushing. Prefer ID-only links for sensitive filter values, which can otherwise enter history and request logs.

For Internal Tools use fromInternal and toInternal with the existing f prefix. Pass only the filter slice and let the app validate its sort separately. The adapter supports the canonical flat subset, including f.role.in=lead,member and f.created.during=last7Days. It refuses repeated pairs, groups, unsupported operators, noncanonical values and extended dates. Restrict operators up front. Use isNull for missing records and the host's exact field codecs for relation IDs. Keep the existing private create, rename and delete actions. Use Save as for changes. No schema changes are required for this subset.

## Persistence and upgrades

Save only the versioned definition. Keep identity, revision, visibility, capabilities and name on the application envelope. Serialize typed plain presentation data via a whitelist. Never include cursors, selections, drafts, controllers or callbacks. Recheck permissions, revision, name uniqueness and count limits in the same transaction. Treat the source object as untrusted. Use ViewError codes for safe user messages. Leave drafts in place after conflict. Reload or save a new personal copy. Never apply a shared update implicitly. If the service lacks an action, omit it from actions. A view is dirty only for included settings. Omitting search or presentation excludes it from the comparison.

Scope storage to principal, workspace, resource and permission revision. Separate personal display preferences. Browser storage in the fixtures simulates sharing only. Validate every read with validateDefinition and a strict presentation decoder. Retain unsupported versions or missing fields as unavailable definitions. Permit authorized deletion or repair. Never drop a rule on parse failure. Migrate a copy by explicit version, verify membership, then advance the version with a revision check. Review customer edits against the installed base. Preserve deletions and missing bases for manual review.

## Public API

| Export                                                                              | Role                                                             |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| defineFilters, allowed, operators, arity                                            | Typed field vocabulary and restrictions                          |
| useFilters, FilterSearch, FilterBuilder, ActiveFilters, QuickFilter                 | Controlled or local query and draft UI                           |
| SavedViews, ViewSwitcher, Picker                                                    | Optional combined toolbar, typed layout switcher and host Select |
| emptyQuery, validateCondition, validateFilters, compileFilters, queryKey            | Versioned query, matching and identity                           |
| parseFilters, serializeFilters, readFilters, writeFilters, fromInternal, toInternal | JSON, URL and legacy transport                                   |
| presets, relativeDays, dayBounds, dayInZone, isDay                                  | Civil days and instant boundaries                                |
| validateDefinition, validateViewWrite, modified, checkRevision, ViewError           | Persistence helpers                                              |

## Optional AI search

`AiSearch` accepts `triggerRender` and `triggerContent` like `FilterBuilder`. Forward trigger props and the ref to one button. Built-in prompts, actions and errors use `filters.translate`. Proposed filters are checked against current field permissions and limits until applied. Try revoking metric suggestions in Scenarios to see the recovery message.

Pass `AiSearch` through the `searchAction` slot on `SavedViews`, or render it next to a standalone `FilterSearch`. Omit it to keep ordinary search alone.

```tsx
'use client';

import { AiSearch, type AiSearchProps } from '@kit/filters';

export function DealSearch({ filters, onSearch }: AiSearchProps) {
  return (
    <AiSearch
      filters={filters}
      suggestions={['Deals over $40k closing this month', 'Unassigned deals']}
      onSearch={onSearch}
    />
  );
}
```

Your app supplies `onSearch({ prompt, current, signal })`. Pass the abort signal to your transport. Return a complete replacement `Group`, using the current group for refinements, or return `null` for an unsupported prompt. The UI validates the result against field definitions and limits. Users can edit the preview before applying it. Search text, sort order and scope stay intact. Keep provider credentials and model calls on your server. Independently authorize fields and records and validate the query there before execution.

The Deals playground uses a local mock. Try “Deals over $40k”, apply it, then ask “Only those closing this quarter”. The mock ships only with the preview.
