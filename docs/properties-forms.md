# Use your own form

Use an adapter only when the host app declares its form library. Keep one owner of submission. Both examples block incomplete drafts.

## React Hook Form

```tsx
'use client';
import { Controller, useForm } from 'react-hook-form';

import { MoneyInput } from '@kit/properties';
import { Button } from '@kit/ui/button';

export function Budget({ save }: { save: (cents: number) => Promise<void> }) {
  const form = useForm({ defaultValues: { cents: 1999 } });
  return (
    <form onSubmit={form.handleSubmit(({ cents }) => save(cents))}>
      <Controller
        name="cents"
        control={form.control}
        render={({ field, fieldState }) => (
          <MoneyInput
            label="Budget"
            name={field.name}
            currency="USD"
            units="minor"
            value={field.value}
            onChange={field.onChange}
            disabled={form.formState.isSubmitting}
            error={fieldState.error?.message}
          />
        )}
      />
      <Button type="submit" disabled={form.formState.isSubmitting}>
        Save
      </Button>
    </form>
  );
}
```

## TanStack Form

```tsx
'use client';
import { useForm } from '@tanstack/react-form';

import { PropertyEditor } from '@kit/properties';
import { Button } from '@kit/ui/button';

export function DueDate({ save }: { save: (date: string) => Promise<void> }) {
  const form = useForm({
    defaultValues: { due: '2027-04-15' },
    onSubmit: async ({ value }) => save(value.due),
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="due">
        {(field) => (
          <PropertyEditor
            type="date"
            label="Due date"
            name={field.name}
            required
            value={field.state.value}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(pending) => (
          <Button disabled={pending} type="submit">
            Save
          </Button>
        )}
      </form.Subscribe>
    </form>
  );
}
```
