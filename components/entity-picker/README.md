# Entity Picker

Choose records, assign owners and manage relationships with stable string IDs. This private React 19 workspace package uses your kit’s Button, Input, Dialog and Popover. The installation command after registry rollout is `npx @makerkit/cli plugins add entity-picker`. The editable source lives under packages/entity-picker. No table, board or form library is required.

## Start with a company field

```tsx
"use client";
import { useState } from "react";
import { EntityPicker, entityOption } from "@kit/entity-picker";

const companies = [{ id: "c1", label: "Acme Studio", description: "London" }];

export function CompanyField() {
  const [id, set] = useState<string | null>(null);
  return (
    <EntityPicker
      {...entityOption}
      options={companies}
      label="Company"
      name="companyId"
      value={id}
      onChange={set}
      clearable
    />
  );
}
```

For an uncontrolled field omit value and supply defaultValue. Controlled fields reset through the parent’s onReset. A cleared value contributes no entry. Multi fields submit repeated IDs under one name, readable with FormData.getAll. Disabled fields are omitted and read-only values submit. Required fields reject clearing and take a non-null callback. Set describedBy to a hint ID and error to the validation message. Keep the server’s validation authoritative.

## Search and resolve people

```tsx
"use client";
import { useState } from "react";
import {
  AssigneePicker,
  EntityDisplay,
  EntityMultiPicker,
  type SearchRequest,
} from "@kit/entity-picker";

type Person = { key: string; name: string; inactive?: boolean };
const people: Person[] = [
  { key: "p1", name: "Ada Lin" },
  { key: "p2", name: "Sara Bell" },
];
const directory = {
  getId: (p: Person) => p.key,
  getLabel: (p: Person) => p.name,
  getDisabled: (p: Person) => (p.inactive ? "Inactive" : undefined),
  scopeKey: "team7:actor3:assign:v2",
  async loadOptions({ search, page, signal }: SearchRequest) {
    signal.throwIfAborted();
    const hits = people.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
    return { options: hits.slice(page - 1, page), more: hits.length > page };
  },
  async resolve(ids: string[], signal: AbortSignal) {
    signal.throwIfAborted();
    return people.filter((p) => ids.includes(p.key));
  },
};

export function Project() {
  const [owner, assign] = useState<string | null>("p2");
  const [members, change] = useState(["p1"]);
  return (
    <>
      <AssigneePicker
        {...directory}
        label="Owner"
        value={owner}
        clearable
        eligibleSelf={people[0]!}
        onChange={assign}
        renderOption={(p) => <EntityDisplay label={p.name} />}
      />
      <EntityMultiPicker
        {...directory}
        label="Members"
        value={members}
        onChange={change}
        locked={["p1"]}
        max={6}
        confirm
      />
    </>
  );
}
```

Replace the example transport with authorized endpoints. Forward signal to fetch. Pages start at one. Return nextCursor for cursor APIs and forward request.cursor unchanged on subsequent calls. A failed append retains earlier rows. Retry repeats the failed request. Debounce defaults to 220 ms for nonempty queries. Set minLength to skip the initial fetch and suggestions to supply recents. Keep loaders stable with module functions or useCallback. A new loader restarts search.

Pass initialItems with already authorized labels. Unknown IDs resolve together, including values outside page one. A partial result shows Unavailable and keeps the ID. A failed batch offers Retry. Change scopeKey whenever actor, workspace, permission revision, resource or purpose changes. Replace snapshots, suggestions, form defaults and app caches at the same boundary. Local options must be complete. Search uses only current pages and selected snapshots. There is no global result cache. For large tables return names in the page loader, render EntityDisplay and mount a picker only while editing.

## Relationships and creation

```tsx
"use client";
import { useState } from "react";
import { RelatedEntities, entityOption, type EntityOption } from "@kit/entity-picker";

export function Contacts() {
  const [directory, store] = useState<EntityOption[]>([{ id: "a", label: "Ada" }]);
  const [ids, change] = useState<string[]>([]);
  return (
    <RelatedEntities
      {...entityOption}
      title="Contacts"
      options={directory}
      items={directory.filter((item) => ids.includes(item.id))}
      onLink={(added) => change((old) => [...new Set([...old, ...added])])}
      onUnlink={(item) => change((old) => old.filter((id) => id !== item.id))}
      confirmUnlink
      onCreate={async (label) => {
        if (directory.some((item) => item.label === label)) throw Error("Already exists");
        const item = { id: crypto.randomUUID(), label };
        store((old) => [...old, item]);
        return item;
      }}
    />
  );
}
```

Unlink only removes the association. Supply total and loadMore for an independent relationship page. Disable existing links outside the page through getDisabled. Use canUnlink for item capabilities. Omit actions without permission. onCreate receives search text on an explicit click. Resolve with a record after creation or null on cancellation. Reject with a safe message. Creation can precede Apply. For atomic creation and linking launch an app dialog and commit both in one server operation. Recheck duplicates on the server.

## Integration recipes

- React Hook Form Controller passes field.value and field.onChange. Use field.name for native submission and fieldState.error?.message for errors. In a TanStack Form Field use field.state.value and field.handleChange. Mark touched when the picker interaction completes. Initialize nullable fields with null.
- Data Table EditableCell.renderInput receives a draft string and change callback. Map the empty draft to null and map null back to the empty draft. Save only in commit with the captured version. For a single click, set presentation="popover" on EditableCell and render EntitySearch directly inside renderInput. Pass selected IDs and call change with the selected record ID. Keep links and chip actions outside the edit button.
- Kanban renderCard can return sibling detail and assignment controls. Use getId for drag identity, retain a dedicated handle and change application rows after acceptance. Reapply the shared filter to those rows.
- Filters decorators.editor receives field, condition and change. Pass the field loader and resolver, getId returning option.value and getLabel returning option.label. Use condition.values for multi and the first value for single. Return undefined for unrelated fields. Save IDs and resolve labels on reload.
- Mention drafts can keep an independent array of unique IDs in EntityMultiPicker. For inline suggestions pass the active text after @ to useEntitySearch, pause during composition, and replace only the active range. Never infer recipients from saved names.

## Safe writes and customization

Supply eligibleSelf only when authorized. Set pending while assigning and error on refusal. Preserve the current owner, including former members, until the authoritative response arrives. Recheck membership, field visibility, purpose, both records, expected revision and capabilities transactionally. Deduplicate with a request ID, preserve it across retries, reconcile by revision and refetch ambiguous outcomes. Disabled options and scopeKey provide no server authorization.

Use noninteractive renderOption, renderValue and renderTrigger content. Use getGroup for consecutive headings. Arrow keys and Home/End navigate, Enter chooses an active option, Escape dismisses and Tab reaches separate actions. Chip removal buttons support keyboard activation. Supply distinct descriptions for identical names. Review touch, zoom and screen reader output in your host. Keep application adapters outside the package. Compare installed source, its original base and the update. Review conflicts and local deletions explicitly. Recover missing bases before merging.

## API reference

| Export            | Purpose                                                                                                                |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------- |
| EntityPicker      | Local options or scoped loadOptions, value/defaultValue, onChange, required or clearable                               |
| EntityMultiPicker | Array values, min/max, locked IDs, limit, closeOnSelect, confirm for Apply and Cancel                                  |
| AssigneePicker    | Single picker with Unassigned placeholder and optional eligibleSelf                                                    |
| EntityDisplay     | label, description, avatar or icon, compact through comfortable sizes, status, href, children, unavailable and loading |
| EntityChip        | Display with onRemove, disabled and locked                                                                             |
| EntityGroup       | Ordered items with IDs, avatars or chips, limit, total, overflow and add slot                                          |
| RelatedEntities   | items, title, renderItem, onLink, onUnlink, confirmUnlink, loading, retry and readOnly                                 |
| EntitySearch      | Inline searchable list with selected IDs and onSelect(record)                                                          |
| useEntitySearch   | (source, query, enabled) returns items, status, tooShort, more, loadMore and retry                                     |
| entityOption      | Standard EntityOption accessors. Custom records require getId and getLabel                                             |
