'use client';
import { useState } from 'react';

import { FormRenderer } from '@kit/forms';
import {
  createPreviewSession,
  type Appearance,
  type FlowDefinition,
} from '@kit/forms/model';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

export const poll: FlowDefinition = {
  formatVersion: 2,
  steps: [
    {
      id: 'plan',
      fields: [
        {
          id: 'plan',
          type: 'choice',
          label: 'What are you building?',
          required: true,
          options: [
            { id: 'saas', label: 'A SaaS product' },
            { id: 'internal', label: 'An internal tool' },
            { id: 'other', label: 'Something else' },
          ],
        },
      ],
    },
    {
      id: 'team',
      fields: [
        {
          id: 'team',
          type: 'choice',
          label: 'Who is working on it?',
          required: true,
          options: [
            { id: 'solo', label: 'Just me' },
            { id: 'team', label: 'A team' },
          ],
        },
      ],
    },
  ],
};

/** One tap answers the question and moves on. The last tap submits. */
export const tap = { variant: 'buttons', advance: true } satisfies Appearance;

/** Two taps in a dialog. `answered` belongs in a cookie or on the account, so
 * the same person is asked once. */
export function PollPopup() {
  const [open, show] = useState(false);
  const [answered, finish] = useState(false);
  const [demo] = useState(() => createPreviewSession(poll));

  return (
    <div className="grid min-h-64 place-content-center gap-3 text-center text-sm">
      <Button type="button" disabled={answered} onClick={() => show(true)}>
        Ask a quick question
      </Button>
      {answered && <p role="status">Answered in two taps.</p>}
      <Dialog open={open} onOpenChange={show}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto p-2">
          <DialogTitle className="sr-only">Two quick questions</DialogTitle>
          <FormRenderer
            {...demo}
            mode="wizard"
            theme={{ hideProgress: true }}
            appearance={{ '["plan"]': tap, '["team"]': tap }}
            completion={() => (
              <p tabIndex={-1} ref={(el) => el?.focus()} className="p-6">
                Thanks. That helps us a lot.
              </p>
            )}
            onComplete={() => finish(true)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
