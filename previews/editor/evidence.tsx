'use client';
import { useState } from 'react';

import { Composer, type ComposerValue } from '@kit/editor';
import { AttachmentTray } from '@kit/editor/attachments';
import { RichText } from '@kit/editor/render';

export default function Evidence() {
  const [sent, publish] = useState<ComposerValue>();
  const [uploads, count] = useState(0);

  return (
    <section className="mx-auto max-w-xl space-y-4 text-sm">
      <header className="space-y-1">
        <p className="text-muted-foreground text-xs">
          Claim CL-482 · Damaged parcel
        </p>
        <h1 className="text-xl font-semibold">Send evidence to the carrier</h1>
        <p id="evidence-guide">
          Attach photos, PDFs or text notes. Use distinct filenames and keep the
          total under 1 MB.
        </p>
      </header>
      <Composer
        scopeKey="north/lee/CL-482/carrier/1"
        label="Carrier note"
        describedBy="evidence-guide"
        placeholder="Which items arrived damaged?"
        submitLabel="Send evidence"
        attachments={{
          accept: ['image/jpeg', 'image/png', 'application/pdf', 'text/plain'],
          validateFile(file, selected) {
            let bytes = file.size;

            for (const draft of selected) {
              const previous = draft.reference ?? draft.file;

              if (previous?.name.toLowerCase() === file.name.toLowerCase())
                return 'Rename the duplicate file before attaching it.';

              bytes += previous?.size ?? 0;
            }

            if (bytes >= 1_000_000) return 'Keep all evidence under 1 MB.';
          },
          async upload(_file, { signal }) {
            signal.throwIfAborted();
            count((value) => value + 1);
            return crypto.randomUUID();
          },
        }}
        onSubmit={publish}
      />
      <p className="text-muted-foreground text-xs" role="status">
        Simulated uploads · {uploads}
      </p>
      {sent && (
        <article
          aria-label="Last submission"
          className="space-y-2 rounded-xl border p-4"
        >
          <h2 className="font-medium">Evidence sent</h2>
          <RichText value={sent.document} />
          <AttachmentTray
            files={sent.attachments.map((reference) => ({
              key: reference.id,
              reference,
            }))}
          />
        </article>
      )}
    </section>
  );
}
