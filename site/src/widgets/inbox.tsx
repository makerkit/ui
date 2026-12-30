'use client';

import { useState } from 'react';

import { ReplyReview } from '@kit/inbox/ai';

export default function ReviewSuggestion() {
  const [result, setResult] = useState('');
  if (result) return <p role="status">{result}</p>;

  return (
    <ReplyReview
      scope="studio:ticket-42"
      reviewer="Jo Ellis"
      draft={{
        id: 'draft-1',
        authorId: 'assistant',
        body: 'Hi Ethan, which email address should I use for the new invite?',
        conversationRevision: 1,
      }}
      revision={1}
      ticketRevision={1}
      onDecision={async ({ action, body }) => {
        // Local demo. Authorize and persist decisions on the server in your app.
        setResult(
          action === 'approve' ? 'Approved reply · ' + body : 'Draft rejected',
        );

        return 'applied';
      }}
    />
  );
}
