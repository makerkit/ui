'use client';
import {
  EntityPicker,
  EntityMultiPicker,
  entityOption,
  type SearchRequest,
} from '@kit/entity-picker';
import type { FieldOptions, FieldControl } from '@kit/forms';
import { ids } from '@kit/forms/model';
import { MoneyInput, moneyFormat } from '@kit/money-input';
import { Input } from '@kit/ui/input';
const usd = moneyFormat('USD', 'en-US');

const records = [
  { id: 'north', label: 'North Studio' },
  { id: 'lumen', label: 'Lumen Lighting' },
  { id: 'atlas', label: 'Atlas Films' },
];

const catalog = {
  ...entityOption,
  scopeKey: 'north/ada/v1',
  async loadOptions({ search, page, signal }: SearchRequest) {
    signal.throwIfAborted();

    const options = records.filter((x) =>
      x.label.toLowerCase().includes(search.toLowerCase()),
    );

    return {
      options: options.slice(page - 1, page),
      more: page < options.length,
    };
  },
  async resolve(ids: string[], signal: AbortSignal) {
    signal.throwIfAborted();
    return records.filter((r) => ids.includes(r.id));
  },
};
export function FormLookup({ control: c }: { control: FieldControl }) {
  const shared = {
    ...catalog,
    label: c.field.label,
    disabled: c.disabled,
    describedBy: c.describedBy,
  };

  if (c.field.type === 'multi_lookup')
    return (
      <EntityMultiPicker
        {...shared}
        value={ids(c.value)}
        onChange={(v) => c.onChange(v.length ? v : undefined)}
      />
    );

  return (
    <EntityPicker
      {...shared}
      clearable
      value={typeof c.value === 'string' ? c.value : null}
      onChange={(v) => c.onChange(v ?? undefined)}
    />
  );
}
export const sampleFields: FieldOptions = {
  upload: {
    accept: 'application/pdf,image/*',
    maxBytes: 5000000,
    async upload(file, signal, progress) {
      if (!file.type.startsWith('image/') && file.type !== 'application/pdf')
        throw Error('Unsupported');

      for (let n = 1; n <= 4; n++) {
        await new Promise((r) => setTimeout(r, 90));
        signal.throwIfAborted();
        progress(n * 25);
      }

      return 'file_' + crypto.randomUUID();
    },
  },
  renderControl(c) {
    if (c.field.type === 'lookup' || c.field.type === 'multi_lookup')
      return <FormLookup control={c} />;

    if (c.field.type === 'custom' && c.field.extension === 'sku') {
      const v = (c.value as { value?: string })?.value ?? '';

      return (
        <Input
          id={c.id}
          value={v}
          disabled={c.disabled}
          placeholder="SKU-1234"
          onChange={(e) =>
            c.onChange(
              e.target.value
                ? { type: 'custom', value: e.target.value }
                : undefined,
            )
          }
        />
      );
    }

    if (c.field.type === 'decimal' && c.field.id === 'budget') {
      return (
        <MoneyInput
          id={c.id}
          aria-describedby={c.describedBy}
          currency="USD"
          label={c.field.label}
          value={typeof c.value === 'string' ? usd.parse(c.value) : null}
          disabled={c.disabled}
          onValueChange={(v) =>
            c.onChange(v === null ? undefined : usd.edit(v))
          }
        />
      );
    }

    return undefined;
  },
};
