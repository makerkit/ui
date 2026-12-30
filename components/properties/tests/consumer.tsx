import {
  type PropertyDefinition,
  type Save,
  EditableProperty,
  PropertyEditor,
  defineProperties,
  PropertyForm,
  MoneyInput,
  StatusPicker,
} from '@kit/properties';
type Invoice = {
  amount: number;
  stage: string;
  due: string | null;
  active: boolean;
  tags: string[];
};

const fields = defineProperties<Invoice>()({
  amount: {
    type: 'currency',
    currency: 'USD',
    label: 'Total',
    validate: (n) => (n < 0 ? 'Negative' : undefined),
  },
  due: { type: 'date', label: 'Due', clearable: true },
});
export function Consumer({ invoice }: { invoice: Invoice }) {
  return (
    <>
      <EditableProperty
        type="currency"
        currency="JPY"
        label="Total"
        value={0}
        onSave={(n) => {
          n.toFixed();
        }}
      />
      <EditableProperty
        {...fields.amount}
        value={invoice.amount}
        onSave={(n) => {
          n.toFixed();
        }}
      />
      <EditableProperty
        {...fields.due}
        value={invoice.due}
        onSave={(n) => {
          n?.toUpperCase();
        }}
      />
      <EditableProperty
        type="boolean"
        label="Active"
        value={false}
        onSave={(n) => {
          const b: boolean = n;
          void b;
        }}
      />
      <EditableProperty
        type="tags"
        options={[]}
        label="Labels"
        value={[]}
        onSave={(ids) => {
          ids.join();
        }}
      />
      <PropertyEditor
        type="currency"
        currency="USD"
        label="Total"
        value={0}
        onChange={(n) => n.toFixed()}
      />
      <PropertyEditor
        {...fields.amount}
        value={0}
        onChange={(n) => n.toFixed()}
      />
      <MoneyInput
        label="Amount"
        currency="EUR"
        value={0}
        onChange={(n) => n.toFixed()}
      />
      <StatusPicker
        label="Stage"
        options={[]}
        value={invoice.stage}
        onChange={(s) => s.trim()}
      />
      <PropertyForm
        value={invoice}
        fields={fields}
        onSave={(changes) => {
          changes.amount?.toFixed();
        }}
      />
    </>
  );
}
type Project = {
  id: string;
  owner: { id: string };
  points: number;
  archived: boolean;
};
export const project = defineProperties<Project>()({
  owner: {
    type: 'custom',
    label: 'Owner',
    renderEditor: ({ onChange, value }) => (
      <button type="button" onClick={() => onChange({ id: 'new' })}>
        {value.id}
      </button>
    ),
  },
  points: { type: 'number', integer: true, label: 'Points' },
});
// @ts-expect-error amount needs currency
export const invalidMoney: PropertyDefinition<number> = {
  label: 'Total',
  type: 'currency',
};
// @ts-expect-error an instant needs an explicit zone
export const invalidInstant: PropertyDefinition<string> = {
  label: 'Date',
  type: 'dateTime',
};
// @ts-expect-error callback must accept null
export const invalidClear: Save<string | null> = (v: string) => {
  void v;
};
export const invalidBool: PropertyDefinition<boolean> = {
  label: 'Active',
  // @ts-expect-error boolean drafts are not strings
  type: 'text',
};
export const invalidFields = defineProperties<Project>()({
  // @ts-expect-error incompatible property type
  points: { type: 'text', label: 'Points' },
});
export const invalidKeys = defineProperties<Project>()({
  // @ts-expect-error unknown keys
  stuff: { type: 'text', label: 'Stuff' },
});
