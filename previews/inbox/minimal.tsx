'use client';
import {
  Conversation,
  ConversationHeader,
  ConversationThread,
} from '@kit/inbox/conversation';
export default function Minimal() {
  return (
    <div className="mx-auto h-[min(32rem,80dvh)] max-w-xl rounded-xl border">
      <Conversation
        header={
          <ConversationHeader
            title="Website redesign"
            subtitle="Project discussion"
          />
        }
      >
        <ConversationThread
          messages={[
            {
              id: 'm1',
              author: { id: 'mia', name: 'Mia', role: 'customer' },
              at: '2026-12-02T10:00:00Z',
              visibility: 'shared',
              parts: [
                {
                  type: 'text',
                  text: 'Can we review the new homepage on Friday?',
                },
              ],
            },
          ]}
        />
      </Conversation>
    </div>
  );
}
