'use client';
import { useState } from 'react';

import { FormRenderer } from '@kit/forms';
import { createPreviewSession } from '@kit/forms/model';
export default function Minimal() {
  const [demo] = useState(() =>
    createPreviewSession({
      formatVersion: 1,
      fields: [
        { type: 'email', id: 'email', label: 'Your email', required: true },
      ],
    }),
  );

  return (
    <div className="bg-muted/40 grid min-h-[min(100dvh,48rem)] content-center p-4 [&_form]:border [&_form]:shadow-sm">
      <FormRenderer
        {...demo}
        theme={{ cover: 'ember', accent: 'rose' }}
        header={
          <div className="grid gap-2">
            <h2 className="text-3xl font-semibold tracking-tight">
              Join the waitlist
            </h2>
            <p className="text-muted-foreground text-sm">
              Get an invitation when the next round opens.
            </p>
          </div>
        }
        appearance={{ '["email"]': { placeholder: 'you@example.com' } }}
      />
    </div>
  );
}
