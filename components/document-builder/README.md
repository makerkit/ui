# Document Builder

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

Compose reusable documents with ordered blocks and merge fields.

Try the full-page [production studio example](https://ui.makerkit.dev/screens/studio). Edit the creative brief and preview the client and launch date merged into the copy.

## Installation

Run `npx @makerkit/cli plugins add document-builder` at the kit root.

## Client proposal

Edit the proposal, move a section and preview the client details.

```tsx
'use client';
import { useState } from 'react';

import { DocumentBuilder, type DocumentDraft } from '@kit/document-builder';
const proposal: DocumentDraft = {
  title: 'Launch plan for {{client}}',
  blocks: [
    { id: 'scope', kind: 'heading', text: 'Project scope' },
    {
      id: 'summary',
      kind: 'paragraph',
      text: 'We’ll interview five customers and deliver a tested onboarding prototype for {{client}} by {{deadline}}.',
    },
    {
      id: 'terms',
      kind: 'quote',
      text: 'Includes two rounds of design revisions.',
    },
  ],
};
export default function Proposal() {
  const [draft, change] = useState(proposal);

  return (
    <div className="mx-auto max-w-4xl p-4">
      <DocumentBuilder
        value={draft}
        onChange={change}
        values={{ client: 'Atlas Studio', deadline: '15 April' }}
      />
    </div>
  );
}
```

## Connect your app

Keep the draft in app state. Save against the captured version, reauthorize changes on the server and freeze a copy of the draft and approved values before publishing. Reject unknown merge fields before sending. Render the snapshot with DocumentPreview.

## Commercial proposal

Try **Commercial proposal**. Change the number of days, add an estimate and toggle the letterhead in preview. The terms stay locked and only one signature line is allowed. This example displays a signature line for printing. Signing and verification belong to the application.

For a new block, extend `CustomBlock` with a unique type and serializable data. Use `DocumentDraft<Section>`, `DocumentBuilder<Section>` and `DocumentPreview<Section>` with the same registry. A registry entry creates the initial data, edits a block and renders it for preview. Use immutable updates and preserve the supplied ID, kind and type. The builder gives duplicates new IDs. Reserve heading, paragraph, quote and divider for built-in blocks.

```tsx
import type { BlockDefinition, CustomBlock } from '@kit/document-builder';
import { Input } from '@kit/ui/input';

type Reference = CustomBlock & { type: 'reference'; code: string };
const reference: BlockDefinition<Reference> = {
  type: 'reference',
  label: 'Reference',
  create: (id) => ({ id, kind: 'custom', type: 'reference', code: '' }),
  edit: (block, change) => (
    <Input
      aria-label="Reference"
      value={block.code}
      onChange={(event) => change({ ...block, code: event.target.value })}
    />
  ),
  render: (block) => <strong>{block.code}</strong>,
};
```

- `policy(block, action, draft)` controls edit, duplicate, remove and move. Moving checks both neighbors. `canInsert(type, draft)` governs insertion and duplication. Recheck these rules against the original approved version on the server.
- `renderToolbar` receives the draft, bound count and preview controls, and permitted insertion commands. Render the controls once. `renderInspector` adds content to each block and supplies a bound change callback only when editable. Use current callbacks synchronously, since earlier callbacks expire when the builder receives new props.
- `renderLayout(content, draft)` wraps the merged title and blocks inside the preview. Add a header and footer here. Use `className` and print CSS for page dimensions and typography. For layout and toolbar replacements, `undefined` keeps the default and `null` hides it.
- Use `defineMergeField` from `@kit/document-builder/model` with a key, display label, typed value and formatter. You can also supply a `MergeField` with a synchronous `resolve` function. A resolved field overrides the same key in `values`. Single-line keys may contain spaces, dots and hyphens. Values are plain text and resolve once. Unknown tokens stay visible.
- `className` extends the root. Stable `data-slot` names are `document-builder`, `document-toolbar`, `document-block`, `document-insert`, `document-preview` and `document-custom-block`.

## Spanish notice

Try **Spanish notice**. Activate the reference block, edit the code, deactivate it and activate it again. Missing definitions preserve the payload and display a warning. Restore all definitions before publishing. Validate stored block data against the authorized definition version in the app.

Set `translate(message, count?)` per instance. Keep `{block}` in action labels and `{count}` in count messages, or return the localized count directly. Supply translated labels for custom blocks and fields. Use your own locale, currency units and time zone when formatting values.
