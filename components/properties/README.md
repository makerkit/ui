# Editable Properties

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** TanStack Form (`@tanstack/react-form`) manages form state in `PropertyForm`. Currency fields use `@kit/money-input`, and the other editors use React and `@kit/ui` controls.

Use a few rows for an inspector, a group for related edits and the same controls inside your own forms. Your application owns the page, permissions, persistence and record cache.

Try the full-page [customer account example](https://ui.makerkit.dev/screens/account). Update account health and post an internal note. Filter the activity history to see each kind of entry.

## Installation

The `properties` plugin adds editable source under `packages/ui/src/plugins/properties`. From the kit root, run `npx @makerkit/cli plugins add properties`. The package uses React 19, TanStack React Form 1.33.6, the host's public Button, Input, Calendar, Select and Popover and Tailwind scanning packages. The registry includes the shared Money Input source in this package. No separate plugin install is required. Place callbacks inside a client boundary. Import pure utilities from `@kit/properties/model` in loaders.

## Start with a sidebar

```tsx
'use client';
import { useState } from 'react';

import {
  PropertyList,
  PropertyGroup,
  Property,
  EditableProperty,
} from '@kit/properties';

export function Customer() {
  const [name, rename] = useState('Northstar');
  const [active, change] = useState(false);
  return (
    <PropertyGroup title="Customer" collapsible>
      <PropertyList density="compact" labelWidth="38%">
        <Property label="Website">
          <a href="https://example.com">example.com</a>
        </Property>
        <EditableProperty
          label="Name"
          type="text"
          value={name}
          required
          onSave={rename}
        />
        <EditableProperty
          label="Active"
          type="boolean"
          value={active}
          onSave={change}
        />
      </PropertyList>
    </PropertyGroup>
  );
}
```

Put rows inside a PropertyList. Each row contributes a term and description to a definition list. Supply arbitrary children, an icon, help via description, actions or a string to copy. Use the group's actions slot for an Edit button that replaces the list with a PropertyForm. Expansion is local unless you pass expanded and onExpandedChange. Hidden content stays mounted when collapsed.

## Reuse definitions

```tsx
'use client';
import { useState } from 'react';

import {
  defineProperties,
  PropertyForm,
  PropertyChanges,
  PropertyValue,
  EditableProperty,
  PropertyList,
  PropertyGroup,
} from '@kit/properties';
import { Button } from '@kit/ui/button';

type Deal = {
  name: string;
  amount: number;
  close: string | null;
  external: string;
};
const fields = defineProperties<Deal>()({
  name: { type: 'text', label: 'Name', required: true, maxLength: 80 },
  amount: {
    type: 'currency',
    label: 'Amount',
    currency: 'USD',
    units: 'minor',
    min: 0,
  },
  close: { type: 'date', label: 'Close date', clearable: true },
  external: { type: 'text', label: 'Reference', fixedAfterCreate: true },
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
              ? { ok: false, fields: { close: 'Choose a close date' } }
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

## Derive fields from the current draft

An invoice can drive its amount editor from the currency in the same form. Keep the existing storage units. The app still decides whether a currency change needs an exchange rate, a new price or additional validation.

```tsx
'use client';
import { defineProperties, PropertyForm, type Save } from '@kit/properties';

type Invoice = { amount: number; currency: string; version: string };
const invoiceFields = defineProperties<Invoice>()({
  currency: {
    type: 'select',
    label: 'Currency',
    options: ['USD', 'JPY'].map((value) => ({ value, label: value })),
  },
  amount: {
    type: 'currency',
    label: 'Amount',
    currency: 'USD',
    units: 'major',
  },
});

export function InvoiceEditor({
  invoice,
  scope,
  saveInvoice,
}: {
  invoice: Invoice;
  scope: string;
  saveInvoice: Save<Partial<Invoice>, Invoice, keyof Invoice>;
}) {
  return (
    <PropertyForm
      fields={invoiceFields}
      value={invoice}
      version={invoice.version}
      scopeKey={scope}
      derivePresentation={(draft) => ({
        amount: { currency: draft.currency ?? invoice.currency },
      })}
      review
      onSave={saveInvoice}
    />
  );
}
```

`derivePresentation` receives a read-only `PropertyDraft<T>` with declared, visible fields present on the record. Keep it pure. Return a partial `PropertyPresentation<T>` with locale, placeholder, description, options for choice fields or currency for money fields. Omitted entries keep their definitions. Field identity, units, write policy and validation callbacks stay fixed. Choices and currency participate in built-in validation. Reset uses the original draft. Review uses the prior presentation for old values and the current presentation for new ones. Saves still contain only changed editable values. Pass only authorized records to the client and revalidate the final combination on the server.

`PropertyList` and `PropertyForm` append `className` to their roots. Use `data-slot` values `property-list`, `property-row`, `property-group`, `property-form`, `property-fields`, `property-field`, `property-actions` and `property-changes`. Target an individual field with `[data-slot="property-field"][data-field="amount"]`.

## Controlled inputs and custom values

```tsx
'use client';
import { useState } from 'react';

import {
  PropertyEditor,
  EditableProperty,
  PropertyList,
} from '@kit/properties';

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
          renderValue={(n) => n + ' of 5'}
          renderEditor={({
            id,
            label,
            value,
            onChange,
            describedBy,
            error,
          }) => (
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
'use client';
import {
  EditableProperty,
  PropertyList,
  type SaveResult,
  type WriteContext,
} from '@kit/properties';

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
          value.trim().length < 3 ? 'Use at least three characters' : undefined
        }
        onSave={async (name, request) => {
          const result = await props.write(name.trim(), request);
          if (result && !result.ok && result.reason === 'unknown')
            await props.refresh();
          return result;
        }}
      />
    </PropertyList>
  );
}
```

- Set scopeKey from actor, tenant, permission revision and record ID. Replace caches and snapshots at that boundary. Keep ordinary record version separate. Supply immutable snapshots. A changed version or value while editing blocks a stale save. Reload deliberately discards the draft. Supply onReload to refetch before recovery. Cancel leaves the committed record alone.
- For unknown saves, `onReconcile({ requestId, version })` takes precedence over `onReload`. Return `'resolved'` after checking the receipt and refreshing the record. Return `'unknown'` or throw to stay blocked. Closing the inline editor keeps the unresolved request in that mounted property. Keep receipts in the app across navigation or scope changes. Without either callback, recovery requires a changed record snapshot. Custom footers can disable Reload when `actions.canReload === false`. Use the current actions from your render callback after a draft or review change.
- The second argument carries the captured version and a requestId reused on an unchanged retry. Reauthorize the actor, field, related IDs and transition and compare the version in one server transaction. Deduplicate requests. Merge authoritative responses by revision across all views. Resolve void only on confirmed success, or return `{ ok: true, value, version }` with a canonical field or complete group snapshot. The editor uses that result until the owner publishes a changed snapshot.
- Return `{ ok: false, reason: "invalid", message: "Already taken" }` for one field or supply fields keyed by property for a group. A failure on an inaccessible key produces a generic recovery message. Use failed for a confirmed retryable refusal, denied for revoked access and conflict for stale data. Throws and unknown responses require reconciliation. Query the receipt or refetch before allowing another write. A local cancel cannot recall an in-flight write.
- Use hidden to exclude a field, readOnly for display, disabled for unavailable controls, locked for state-dependent restrictions and fixedAfterCreate for creation-only keys. Only PropertyForm with creating enables fixed keys. Never deliver forbidden values to a client. Pass only safe messages and authorized data to renderers. The server must validate the changed fields and enforce all rules again.

## Values and formatting

When an amount is invalid and the currency or locale changes, the editor keeps the rejected text visible until the user corrects it or resets the form. Review and submission stay blocked during correction.

Text, multiline, email, url and phone take strings. Use minLength and maxLength for Unicode code points, allowed for exact choices and validate for synchronous or async rules. URLs link only to HTTP or HTTPS. Number, percentage and currency take numbers. Percentages use points, so 25 displays as 25%. Bounds are inclusive in storage units. Use integer for safe whole numbers. Use boolean with yes and no labels.

MoneyInput defaults to major units. USD 19.99 corresponds to 1999 in minor units. JPY takes zero decimals and KWD takes three. Use a supported uppercase ISO code. The shared Money Input formats values on blur and shows ungrouped digits on focus. It parses localized digits, decimal separators and valid grouping using locale (default en). The model helpers toMinorUnits and parseMoney still expect ungrouped decimal text with a period. Excess decimals, exponent syntax and unsafe conversions are rejected. For accounting use safe integer minor units. Use a custom decimal editor for larger amounts. CurrencySelect searches localized names, codes and symbols, with preferred and currencies lists. It changes only the code. Explicitly decide whether to keep, clear or convert the amount and revalidate precision.

Currency fields and MoneyInput forward `renderControl`, `formatDisplay`, `onFocus`, `onBlur` and `onKeyDown` to the amount input. Render the supplied input once. The second argument to `formatDisplay` is always the integer amount in minor units, even when the property stores major units. Use `preventDefault()` to reserve an arrow key. The **Credit** editor in Playground shows a monthly price and keeps arrow keys from changing it.

Date is a real YYYY-MM-DD calendar day displayed in UTC. A dateTime requires zone and an ISO instant with an offset or Z. Edit YYYY-MM-DDTHH:mm in the field's IANA zone, optionally with seconds and milliseconds. Typed wall times must map to one instant. DST gaps and repeated local times are rejected. Emitted instants use UTC. Bounds use the same stored representation. Supply a valid locale and zone supported by both server and browser.

## Integration and accessibility

Style built-in picker triggers through the public Base UI render contract. Use `selectTriggerRender` on status and select fields, `calendarTriggerRender` on date and dateTime fields, and `pickerTriggerRender` on tag, multiselect and CurrencySelect controls. Forward all props and the ref to one focusable button. These hooks leave the outer Edit button independent.

`matchOption(option, query, matches)` can add local aliases to tag and currency search. Return `undefined` for the default. For tag creation, use `canCreate({ query, items, selected })` to suppress duplicates with `false`, disable creation with a localized reason, or allow it with `true` or `undefined`. The selection limit and read-only policy still apply.

Use select or status for one stable string ID and tags or multiSelect for arrays. Pass options with value and label, plus optional group, icon, description, disabled and color. TagPicker preserves unavailable IDs. The app adds options returned by onCreate to its list. Use maxSelections, limit, loading and loadError as appropriate.

Use EntityPicker for remote records, AssigneePicker for eligible owners, EntityMultiPicker for teams and RelatedEntities for links. Pass a custom renderEditor with value, onChange and error, and renderValue with resolved labels. Scope loaders and batch resolve missing IDs. Keep link mutations outside the field. In Data Table adapt EditableCell.renderInput from strings and guard invalid drafts in validate. Persist only in commit. In Kanban place editors in data-no-drag beside the grip. Use the same mutation for status picks and moves. Keep one useFilters controller and derive both layouts from the same rows. Retain the selected record outside filtered results when it stops matching.

Tab to Edit, press Enter to save ordinary text or Escape to cancel. Multiline Enter inserts a line. Nested menus handle their own keys. Blur never submits. Use commit="immediate" for explicit discrete choices. A popover stays open until save or cancel. Name custom controls, associate errors, preserve focus and test mobile widths and dark mode. Use `translate(label, count?)` for built-in form actions, field prompts, errors and review text. Return the English label for unknown messages. Explicit `labels` override action defaults. Supply localized field labels, choices, custom validation and server messages from the app. Review updates against the original installed base and the new item. Leave deleted files and missing bases for manual review.

## Review and edit controls

Use `PropertyForm.renderFields(rows, defaults)` for a custom grid or sections. Every visible row exposes its key, label, editable and required flags, error, labeled `element` and bound `control`. Render each editor once. Keep read-only values in the supplied controls. The surrounding fieldset still manages busy and blocked states. Omitting an element does not change validation or write permissions. Use the field policy for those.

The **Team meal** example calculates an allowance from the current receipt and attendee count. Narrow a row by `key` to read its typed `value`. This is the last parsed value, so check `row.error` before using it in a calculation. Call `claim.setValue?.(eligibleCents)` from a button to replace that field's draft, including any rejected text. Read-only, blocked and pending rows have no setter. Use the current render's command. Captured commands expire when the layout rerenders. The built-in review, validation and changed-only save still run. Recheck the allowance on the server.

Currency definitions can also provide `normalizeDraft(text)` for input conventions such as parenthesized credits. The locale parser checks the returned text and the field retains its configured storage units.

```tsx
<PropertyForm
  value={record}
  fields={fields}
  onSave={save}
  review
  renderFields={(rows) => (
    <div className="grid gap-4 sm:grid-cols-2">
      {rows.map(({ key, element }) => (
        <div key={key} className={key === 'name' ? 'sm:col-span-2' : ''}>
          {element}
        </div>
      ))}
    </div>
  )}
  renderChange={({ key, previous, next }) =>
    key === 'score' ? (
      <>
        {previous} updated to {next}
      </>
    ) : undefined
  }
/>
```

Both `PropertyChanges` and `PropertyForm` accept `renderChange` after checking visibility and equality. The previous and next elements use the correct field definitions for each snapshot. The second argument is the default comparison. Return `undefined` to keep the defaults or `null` to suppress the comparison content.

For inline and popover editing, `EditableProperty.triggerContent` changes the edit button content. `renderActions({ pending, dirty, canSave, save, cancel }, defaults)` wraps or replaces normal actions. Use `type="button"` for custom buttons. Blocked saves still show built-in recovery. Both editors accept `onEditKeyDown(event, { save, cancel })`. Call `event.preventDefault()` before handling a key. Composition, nested controls and portalled events retain priority. The Playground shows Ctrl/Command + Enter for multiline notes.

`PropertyChanges` and `PropertyForm` show changes in currency or storage units for nonempty amounts, even when the number is unchanged. A change of locale alone does not add a row. Supply `reviewEquals({ key, before, after, beforeField, field })` to compare other units. Return true to omit the row, false to show it or undefined for the default comparison. Hidden fields on either side are excluded before comparison. This affects review only. Writes still use field equality and send changed editable keys.

`EditableProperty` accepts `triggerRender` using the host Button render contract in both inline and popover modes. For example, `triggerRender={(props) => <button {...props}>Change</button>}` preserves the edit session, accessible name and focus return. Use a single focusable control and forward its ref. Read-only fields omit the trigger.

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
