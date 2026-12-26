# Editable Properties

Use a few rows for an inspector, a group for related edits and the same controls inside your own forms. Your application owns the page, permissions, persistence and record cache.

## Installation

The private staged `properties` plugin adds editable source under `packages/properties` and a workspace dependency in the web app. After registry approval the intended command is `npx @makerkit/cli plugins add properties`. The package uses React 19, TanStack React Form 1.33.6, the host's public Button, Input, Calendar, Select and Popover and Tailwind scanning packages. The registry includes the shared Money Input source in this package. No separate plugin install is required. Place callbacks inside a client boundary. Import pure utilities from `@kit/properties/model` in loaders.

## Start with a sidebar

```tsx
"use client";
import { useState } from "react";
import { PropertyList, PropertyGroup, Property, EditableProperty } from "@kit/properties";

export function Customer() {
  const [name, rename] = useState("Northstar");
  const [active, change] = useState(false);
  return (
    <PropertyGroup title="Customer" collapsible>
      <PropertyList density="compact" labelWidth="38%">
        <Property label="Website">
          <a href="https://example.com">example.com</a>
        </Property>
        <EditableProperty label="Name" type="text" value={name} required onSave={rename} />
        <EditableProperty label="Active" type="boolean" value={active} onSave={change} />
      </PropertyList>
    </PropertyGroup>
  );
}
```

Put rows inside a PropertyList. Each row contributes a term and description to a definition list. Supply arbitrary children, an icon, help via description, actions or a string to copy. Use the group's actions slot for an Edit button that replaces the list with a PropertyForm. Expansion is local unless you pass expanded and onExpandedChange. Hidden content stays mounted when collapsed.

## Reuse definitions

```tsx
"use client";
import { useState } from "react";
import {
  defineProperties,
  PropertyForm,
  PropertyChanges,
  PropertyValue,
  EditableProperty,
  PropertyList,
  PropertyGroup,
} from "@kit/properties";
import { Button } from "@kit/ui/button";

type Deal = { name: string; amount: number; close: string | null; external: string };
const fields = defineProperties<Deal>()({
  name: { type: "text", label: "Name", required: true, maxLength: 80 },
  amount: { type: "currency", label: "Amount", currency: "USD", units: "minor", min: 0 },
  close: { type: "date", label: "Close date", clearable: true },
  external: { type: "text", label: "Reference", fixedAfterCreate: true },
});

export function DealEditor({ initial }: { initial: Deal }) {
  const [deal, set] = useState(initial);
  const [editing, edit] = useState(false);
  return (
    <PropertyGroup
      title="Opportunity"
      actions={
        <Button type="button" disabled={editing} onClick={() => edit(true)}>
          Edit group
        </Button>
      }
    >
      {editing ? (
        <PropertyForm
          fields={fields}
          value={deal}
          review
          onCancel={() => edit(false)}
          validate={(draft) =>
            draft.amount > 100000 && !draft.close
              ? { ok: false, fields: { close: "Choose a close date" } }
              : undefined
          }
          onSave={(patch) => {
            set({ ...deal, ...patch });
            edit(false);
          }}
        />
      ) : (
        <PropertyList>
          <EditableProperty
            {...fields.name}
            value={deal.name}
            onSave={(name) => set({ ...deal, name })}
          />
          <EditableProperty
            {...fields.amount}
            value={deal.amount}
            onSave={(amount) => set({ ...deal, amount })}
          />
          <EditableProperty
            {...fields.close}
            value={deal.close}
            onSave={(close) => set({ ...deal, close })}
          />
        </PropertyList>
      )}
      <p>
        Current value <PropertyValue {...fields.amount} value={deal.amount} />
      </p>
      <PropertyChanges fields={fields} before={initial} after={deal} />
    </PropertyGroup>
  );
}
```

PropertyForm uses TanStack Form internally. It renders a group with explicit buttons, so it can sit inside an application form. Use PropertyEditor directly when that parent owns the only submit. For a confirmation dialog supply renderReview(changes, actions), put changes in your host Dialog and call actions.back or actions.save. Use renderActions to replace the footer. Disable dismissal while pending. For history pass two authorized snapshots and the visible definitions. Use beforeFields for previous currency or labels. Arrays of tag or multi-select IDs compare by membership. For custom relationships pass equals and renderValue using authorized labels.

## Controlled inputs and custom values

```tsx
"use client";
import { useState } from "react";
import { PropertyEditor, EditableProperty, PropertyList } from "@kit/properties";

export function Allocation() {
  const [cents, set] = useState<number | null>(1999);
  const [risk, update] = useState(2);
  return (
    <>
      <PropertyEditor
        type="currency"
        units="minor"
        currency="EUR"
        label="Budget"
        name="budget"
        min={0}
        clearable
        value={cents}
        onChange={set}
      />
      <PropertyList>
        <EditableProperty
          type="custom"
          label="Risk"
          value={risk}
          onSave={update}
          renderValue={(n) => n + " of 5"}
          renderEditor={({ id, label, value, onChange, describedBy, error }) => (
            <input
              type="range"
              min={1}
              max={5}
              id={id}
              aria-label={label}
              aria-describedby={describedBy}
              aria-invalid={!!error}
              autoFocus
              value={value}
              onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
            />
          )}
        />
      </PropertyList>
    </>
  );
}
```

Inputs change drafts only. Pass label, id, name, autoFocus, description and error as needed. Numeric and date editors keep partial text and report parsing failures through onDraftError. Guard external submit buttons with that error, especially with noValidate. Native validation uses setCustomValidity. Native names use canonical storage values and repeated entries for arrays. Null and empty lists omit entries. Send typed patches when absent, cleared and empty must differ. Default text clears to an empty string. Set clearable for a nullable value. False and zero are present. Use a new React key to explicitly discard partial text when resetting a standalone control to the same value.

## Save safely

```tsx
"use client";
import {
  EditableProperty,
  PropertyList,
  type SaveResult,
  type WriteContext,
} from "@kit/properties";

export function Rename(props: {
  scope: string;
  version: number;
  name: string;
  refresh: () => Promise<void>;
  write: (name: string, request: WriteContext) => Promise<SaveResult<string>>;
}) {
  return (
    <PropertyList>
      <EditableProperty
        label="Name"
        type="text"
        required
        value={props.name}
        scopeKey={props.scope}
        version={props.version}
        onReload={props.refresh}
        validate={(value) =>
          value.trim().length < 3 ? "Use at least three characters" : undefined
        }
        onSave={async (name, request) => {
          const result = await props.write(name.trim(), request);
          if (result && !result.ok && result.reason === "unknown") await props.refresh();
          return result;
        }}
      />
    </PropertyList>
  );
}
```

- Set scopeKey from actor, tenant, permission revision and record ID. Replace caches and snapshots at that boundary. Keep ordinary record version separate. Supply immutable snapshots. A changed version or value while editing blocks a stale save. Reload deliberately discards the draft. Supply onReload to refetch before recovery. Cancel leaves the committed record alone.
- The second argument carries the captured version and a requestId reused on an unchanged retry. Reauthorize the actor, field, related IDs and transition and compare the version in one server transaction. Deduplicate requests. Merge authoritative responses by revision across all views. Resolve void only on confirmed success, or return `{ ok: true, value, version }` with a canonical field or complete group snapshot. The editor uses that result until the owner publishes a changed snapshot.
- Return `{ ok: false, reason: "invalid", message: "Already taken" }` for one field or supply fields keyed by property for a group. A failure on an inaccessible key produces a generic recovery message. Use failed for a confirmed retryable refusal, denied for revoked access and conflict for stale data. Throws and unknown responses require reconciliation. Query the receipt or refetch before allowing another write. A local cancel cannot recall an in-flight write.
- Use hidden to exclude a field, readOnly for display, disabled for unavailable controls, locked for state-dependent restrictions and fixedAfterCreate for creation-only keys. Only PropertyForm with creating enables fixed keys. Never deliver forbidden values to a client. Pass only safe messages and authorized data to renderers. The server must validate the changed fields and enforce all rules again.

## Values and formatting

Text, multiline, email, url and phone take strings. Use minLength and maxLength for Unicode code points, allowed for exact choices and validate for synchronous or async rules. URLs link only to HTTP or HTTPS. Number, percentage and currency take numbers. Percentages use points, so 25 displays as 25%. Bounds are inclusive in storage units. Use integer for safe whole numbers. Use boolean with yes and no labels.

MoneyInput defaults to major units. USD 19.99 corresponds to 1999 in minor units. JPY takes zero decimals and KWD takes three. Use a supported uppercase ISO code. The shared Money Input formats values on blur and shows ungrouped digits on focus. It parses localized digits, decimal separators and valid grouping using locale (default en). The model helpers toMinorUnits and parseMoney still expect ungrouped decimal text with a period. Excess decimals, exponent syntax and unsafe conversions are rejected. For accounting use safe integer minor units. Use a custom decimal editor for larger amounts. CurrencySelect searches localized names, codes and symbols, with preferred and currencies lists. It changes only the code. Explicitly decide whether to keep, clear or convert the amount and revalidate precision.

Date is a real YYYY-MM-DD calendar day displayed in UTC. A dateTime requires zone and an ISO instant with an offset or Z. Edit YYYY-MM-DDTHH:mm in the field's IANA zone, optionally with seconds and milliseconds. Typed wall times must map to one instant. DST gaps and repeated local times are rejected. Emitted instants use UTC. Bounds use the same stored representation. Supply a valid locale and zone supported by both server and browser.

## Integration and accessibility

Use select or status for one stable string ID and tags or multiSelect for arrays. Pass options with value and label, plus optional group, icon, description, disabled and color. TagPicker preserves unavailable IDs. The app adds options returned by onCreate to its list. Use maxSelections, limit, loading and loadError as appropriate.

Use EntityPicker for remote records, AssigneePicker for eligible owners, EntityMultiPicker for teams and RelatedEntities for links. Pass a custom renderEditor with value, onChange and error, and renderValue with resolved labels. Scope loaders and batch resolve missing IDs. Keep link mutations outside the field. In Data Table adapt EditableCell.renderInput from strings and guard invalid drafts in validate. Persist only in commit. In Kanban place editors in data-no-drag beside the grip. Use the same mutation for status picks and moves. Keep one useFilters controller and derive both layouts from the same rows. Retain the selected record outside filtered results when it stops matching.

Tab to Edit, press Enter to save ordinary text or Escape to cancel. Multiline Enter inserts a line. Nested menus handle their own keys. Blur never submits. Use commit="immediate" for explicit discrete choices. A popover stays open until save or cancel. Name custom controls, associate errors, preserve focus and test mobile widths and dark mode. Localize labels and format options through props and adapt the remaining built-in English strings in your source. Review updates against the original installed base and the new item. Leave deleted files and missing bases for manual review.

## Public API

| Export                                                                                                                  | Role                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| PropertyList, PropertyGroup, Property                                                                                   | Responsive, horizontal or stacked list, compact or comfortable density, dividers, sections and rows |
| EditableProperty                                                                                                        | Inline or popover presentation, typed onSave, optional validation and custom rendering              |
| PropertyEditor, PropertyValue                                                                                           | Controlled input and corresponding display                                                          |
| PropertyForm, PropertyChanges                                                                                           | Changed-only patches, reset, review and formatted comparison                                        |
| MoneyInput, CurrencySelect, DateTimeInput                                                                               | Controlled amounts, code lookup and calendar or instant drafts                                      |
| StatusPicker, TagPicker                                                                                                 | Local single and multiple choice controls                                                           |
| defineProperties, editable, propertyPatch, validateProperty, equalValue, empty, formatProperty                          | Typed fields, policy and pure value operations                                                      |
| currencyOptions, currencyDigits, toMinorUnits, fromMinorUnits, parseMoney                                               | ISO currency discovery and exact conversion                                                         |
| isDay, isInstant, wallTime, parseWallTime                                                                               | Calendar and time-zone helpers                                                                      |
| Properties, PropertyDefinition, PropertyOption, EditorContext, PropertyActions, WriteContext, Save, SaveResult, Failure | Application contracts and extension points                                                          |
