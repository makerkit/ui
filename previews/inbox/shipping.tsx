'use client';
import { useState } from 'react';

import {
  ConversationComposer,
  SavedReplies,
  createDrafts,
  stackBody,
  type SavedReply,
} from '@kit/inbox/composer';

const replies: SavedReply[] = [
  {
    id: 'replacement',
    owner: 'team',
    title: 'Offer a replacement',
    body: 'Hi {{name}}, we can send a replacement for order {{order}}.',
    category: 'Damage',
  },
  {
    id: 'tracking',
    owner: 'team',
    title: 'Dispatch update',
    body: 'Track your replacement with {{tracking}}.',
    category: 'Shipping',
  },
];

export function ShippingReplies() {
  const [verified, setVerified] = useState(false);
  const [drafts] = useState(createDrafts);
  const [reply, sent] = useState('');

  return (
    <section className="space-y-4">
      <article className="bg-muted space-y-1 rounded-xl p-4">
        <h2 className="font-medium">Mina Lee · Order 482</h2>
        <p>The parcel was crushed. Can you send a replacement?</p>
      </article>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={verified}
          onChange={(e) => setVerified(e.target.checked)}
        />
        Shipping address verified
      </label>
      <ConversationComposer
        drafts={drafts}
        scope={{
          tenantId: 'north',
          actorId: 'lee',
          conversationId: 'CL-482',
          accessRevision: 1,
        }}
        channel={{
          id: 'sms',
          name: 'SMS',
          features: ['text', 'templates'],
          maxLength: 160,
        }}
        recipient="mina"
        mode="reply"
        renderEmoji={() => null}
        editor={{
          actions: ({ insertText }) => (
            <SavedReplies
              trigger={(props, state) => (
                <button
                  {...props}
                  type="button"
                  className="rounded-md border px-2 py-1 text-xs font-medium"
                >
                  {state.open ? 'Close templates' : 'Shipping templates'}
                </button>
              )}
              items={replies}
              fields={{ name: 'Mina', order: '482' }}
              getDisabled={(item) =>
                item.id === 'replacement' && !verified
                  ? 'Verify the address before offering a replacement.'
                  : undefined
              }
              onInsert={insertText}
            />
          ),
        }}
        onSubmit={({ value }) => sent(stackBody(value))}
      />
      {reply && (
        <p role="status" className="rounded-xl border p-3">
          Sent to Mina · {reply}
        </p>
      )}
    </section>
  );
}
