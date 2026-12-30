# Optional Editor integrations

The consumer check compiles these files when the app exposes the corresponding dependency. Import them from client routes. Keep authorization, submission and record version checks in the application.

## React Hook Form

```tsx
'use client';
import { Controller, useForm } from 'react-hook-form';

import { RichTextEditor, type EditorDocument } from '@kit/editor';
import { Button } from '@kit/ui/button';
export function Description({
  body,
  save,
}: {
  body: EditorDocument;
  save: (body: EditorDocument) => Promise<void>;
}) {
  const form = useForm({ defaultValues: { body } });
  return (
    <form onSubmit={form.handleSubmit((values) => save(values.body))}>
      <Controller
        control={form.control}
        name="body"
        render={({ field, fieldState }) => (
          <RichTextEditor
            label="Description"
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

Keep the entire document in one string field. TanStack Form derives paths recursively and Lexical nodes can contain other nodes. Serializing this field keeps the form type finite. The editor owns the live selection. Parse and validate the captured JSON on submission and revalidate on the server. Key Note by record and access revision.

```tsx
'use client';
import { useForm } from '@tanstack/react-form';

import { RichTextEditor, type EditorDocument } from '@kit/editor';
import { parseDocument } from '@kit/editor/model';
import { Button } from '@kit/ui/button';
export function Note({
  body,
  save,
}: {
  body: EditorDocument;
  save: (body: EditorDocument) => Promise<void>;
}) {
  const form = useForm({
    defaultValues: { body: JSON.stringify(body) },
    onSubmit: ({ value }) => save(parseDocument(value.body)),
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="body">
        {(field) => (
          <RichTextEditor
            label="Note"
            defaultValue={body}
            onChange={(v) => field.handleChange(JSON.stringify(v))}
          />
        )}
      </form.Field>
      <form.Subscribe selector={(s) => s.isSubmitting}>
        {(busy) => (
          <Button type="submit" disabled={busy}>
            Save
          </Button>
        )}
      </form.Subscribe>
    </form>
  );
}
```

## Hosts with Attachment

Use this application slot only where the UI manifest exports Attachment. The portable tray uses Item and Progress on all seven hosts. Pass the same controls through so retry, cancellation and removal continue to use the upload queue.

```tsx
'use client';
import {
  Composer,
  type AttachmentOptions,
  type ComposerProps,
} from '@kit/editor';
import {
  Attachment,
  AttachmentContent,
  AttachmentTitle,
  AttachmentDescription,
  AttachmentActions,
} from '@kit/ui/attachment';
const renderItem: AttachmentOptions['renderItem'] = (draft, actions) => (
  <Attachment
    state={
      draft.error
        ? 'error'
        : draft.reference
          ? 'done'
          : draft.progress === undefined
            ? 'idle'
            : 'uploading'
    }
  >
    <AttachmentContent>
      <AttachmentTitle>
        {draft.reference?.name ?? draft.file?.name}
      </AttachmentTitle>
      <AttachmentDescription>
        {draft.error ??
          (draft.progress === undefined ? '' : draft.progress + '%')}
      </AttachmentDescription>
    </AttachmentContent>
    <AttachmentActions>{actions}</AttachmentActions>
  </Attachment>
);
export function Reply({
  upload,
  onSubmit,
}: {
  upload: AttachmentOptions['upload'];
  onSubmit: ComposerProps['onSubmit'];
}) {
  return <Composer onSubmit={onSubmit} attachments={{ upload, renderItem }} />;
}
```
