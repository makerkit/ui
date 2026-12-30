'use client';

import { useState } from 'react';

import { RichTextEditor } from '@kit/editor';
import { fromText } from '@kit/editor/model';
import { RichText } from '@kit/editor/render';

export default function ProjectNotes() {
  const [doc, edit] = useState(() =>
    fromText('Share the proposal with the design team.'),
  );

  return (
    <div className="grid gap-4 text-sm">
      <RichTextEditor label="Notes" value={doc} onChange={edit} />
      <div className="border-t pt-4">
        <p className="text-muted-foreground mb-2 text-xs font-medium">
          Published view
        </p>
        <RichText value={doc} />
      </div>
    </div>
  );
}
