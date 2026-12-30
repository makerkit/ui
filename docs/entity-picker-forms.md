# Form library examples

Use these adapters in the web app only where its manifest already includes the relevant library. The picker accepts the same controlled ID as your form field. Give the trigger an accessible label and forward a safe validation message. The server must authorize even a valid form submission.

## React Hook Form in the Next kits

```tsx
'use client';
import { Controller, useForm } from 'react-hook-form';

import { EntityPicker, entityOption } from '@kit/entity-picker';
import { Button } from '@kit/ui/button';

export function CompanyForm({ save }: { save: (id: string) => Promise<void> }) {
  const form = useForm<{ company: string | null }>({
    defaultValues: { company: null },
  });
  return (
    <form
      onSubmit={form.handleSubmit(async ({ company }) => {
        if (company !== null) await save(company);
      })}
    >
      <Controller
        control={form.control}
        name="company"
        rules={{ required: 'Choose a company' }}
        render={({ field, fieldState }) => (
          <EntityPicker
            {...entityOption}
            options={[{ id: 'c1', label: 'Fjord Labs' }]}
            label="Company"
            name={field.name}
            value={field.value}
            error={fieldState.error?.message ?? ''}
            onChange={(id) => {
              field.onChange(id);
              field.onBlur();
            }}
            pending={form.formState.isSubmitting}
          />
        )}
      />
      <Button type="submit">Save</Button>
      <Button type="button" onClick={() => form.reset()}>
        Reset
      </Button>
    </form>
  );
}
```

## TanStack Form in TanStack Supabase

```tsx
'use client';
import { useForm } from '@tanstack/react-form';

import { EntityMultiPicker, entityOption } from '@kit/entity-picker';
import { Button } from '@kit/ui/button';

export function ParticipantsForm({
  save,
}: {
  save: (ids: string[]) => Promise<void>;
}) {
  const defaultValues: { participants: string[] } = { participants: [] };
  const form = useForm({
    defaultValues,
    onSubmit: ({ value }) => save(value.participants),
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="participants">
        {(field) => (
          <EntityMultiPicker
            {...entityOption}
            label="Participants"
            options={[{ id: 'p1', label: 'Ada Lin' }]}
            value={field.state.value}
            name={field.name}
            onChange={(ids) => {
              field.handleChange(ids);
              field.handleBlur();
            }}
            confirm
          />
        )}
      </form.Field>
      <Button type="submit">Save</Button>
      <Button type="button" onClick={() => form.reset()}>
        Reset
      </Button>
    </form>
  );
}
```
