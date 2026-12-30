'use client';
import { useState } from 'react';

import { Composer, RichTextEditor, type ComposerValue } from '@kit/editor';
import {
  $getSelection,
  $isRangeSelection,
  defineExtension,
} from '@kit/editor/extensions';
import { fromText } from '@kit/editor/model';
import { RichText } from '@kit/editor/render';
import { Button } from '@kit/ui/button';
const extension = defineExtension({ name: 'demo/notes' });
export default function Minimal() {
  const [comments, save] = useState<ComposerValue[]>([]);

  const [doc, edit] = useState(() =>
    fromText('Bring the research team into the pilot.'),
  );

  return (
    <section className="mx-auto max-w-2xl space-y-5 p-5 text-sm">
      <h1 className="text-xl font-semibold">Launch notes</h1>
      <RichTextEditor
        label="Description"
        value={doc}
        onChange={edit}
        toolbar="both"
        extensions={[extension]}
        commands={[]}
        codeBlocks
      />
      <RichText value={doc} />
      {comments.map((c, i) => (
        <RichText key={i} value={c.document} />
      ))}
      <Composer
        label="Comment"
        submitLabel="Comment"
        onSubmit={async (value) => {
          await new Promise((r) => setTimeout(r, 500));
          save((list) => [...list, value]);
        }}
        mentions={{
          search: async () => [
            { id: '1', entityType: 'user', label: 'Sarah Chen' },
          ],
        }}
        configureBlockCommands={() => []}
        commands={[
          {
            id: 'thanks',
            label: 'Thank team',
            onSelect: () => {
              const selection = $getSelection();

              if ($isRangeSelection(selection))
                selection.insertText('Thanks, team!');
            },
          },
        ]}
        actions={({ insertText }) => (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => insertText('Thanks!')}
          >
            Thanks
          </Button>
        )}
      />
    </section>
  );
}
