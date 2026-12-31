'use client';

import { useState } from 'react';

import { AgentTurnView, SessionNavigation } from '@kit/agentic';
import { Button } from '@kit/ui/button';

const sessions = [
  {
    key: 'north',
    name: 'Quarterly renewals',
    team: 'Accounts',
    note: 'Three customers asked for annual billing.',
  },
  {
    key: 'west',
    name: 'Support handoff',
    team: 'Success',
    note: 'The new owner needs a summary of unresolved tickets.',
  },
  {
    key: 'east',
    name: 'Onboarding checklist',
    team: 'Success',
    note: 'A workspace invitation is waiting for approval.',
  },
  {
    key: 'south',
    name: 'Expansion opportunities',
    team: 'Accounts',
    note: 'Two accounts requested additional seats.',
  },
];

export default function History() {
  const [active, select] = useState('north');
  const [pinned, pin] = useState<string[]>([]);
  const selected = sessions.find((row) => row.key === active)!;

  return (
    <div className="@container">
      <div className="mx-auto grid max-w-2xl gap-4 p-3 @lg:grid-cols-[15rem_1fr]">
        <SessionNavigation
          items={sessions}
          active={active}
          onSelect={select}
          getId={(item) => item.key}
          getLabel={(item) => item.name}
          getProject={(item) =>
            pinned.includes(item.key) ? 'Pinned' : item.team
          }
          defaultExpandedProjects={['Pinned', 'Accounts']}
          heading="Handoffs"
          labels={{ projects: 'Teams', recents: 'Recent handoffs' }}
          className="bg-muted/40 h-80 rounded-xl border"
        />
        <div className="flex flex-col items-start gap-3 p-3 text-sm">
          <h3 className="font-medium">{selected.name}</h3>
          <AgentTurnView
            turn={{
              id: selected.key,
              prompt: 'What needs attention?',
              status: 'completed',
              parts: [{ id: 'note', type: 'text', text: selected.note }],
            }}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              pin(
                pinned.includes(active)
                  ? pinned.filter((id) => id !== active)
                  : [active, ...pinned],
              )
            }
          >
            {pinned.includes(active) ? 'Unpin handoff' : 'Pin handoff'}
          </Button>
        </div>
      </div>
    </div>
  );
}
