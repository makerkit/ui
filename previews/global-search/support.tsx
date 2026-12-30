'use client';
import { BookOpen, Ticket } from 'lucide-react';
import { useMemo, useState } from 'react';

import { GlobalSearch, type SearchSource } from '@kit/global-search';
import { Button } from '@kit/ui/button';

export default function SupportLookup() {
  const [team, setTeam] = useState('Billing');
  const [opened, setOpened] = useState('');

  const sources = useMemo<SearchSource[]>(() => {
    let unavailable = true;

    const tickets = [
      {
        id: '104',
        title: team + ' · Receipt missing',
        description: '#104 · Riley Wu',
      },
      {
        id: '172',
        title: team + ' · Refund pending',
        description: '#172 · Priya Singh',
      },
    ];

    return [
      {
        id: 'help',
        label: 'Guides',
        items: [
          { id: 'help-1', title: 'Find a receipt' },
          { id: 'help-2', title: 'Refund policy' },
        ],
      },
      {
        id: 'tickets',
        label: 'Tickets',
        async load({ query, signal, limit }) {
          await new Promise((resolve) =>
            setTimeout(resolve, query === 'slow' ? 900 : 200),
          );

          signal.throwIfAborted();

          if (unavailable) {
            unavailable = false;
            throw new Error('Unavailable');
          }

          return tickets
            .filter((ticket) =>
              (ticket.title + ' ' + ticket.description)
                .toLowerCase()
                .includes(query.toLowerCase()),
            )
            .slice(0, limit);
        },
      },
    ];
  }, [team]);

  return (
    <section className="mx-auto grid max-w-xl gap-4 p-6 sm:p-10">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-semibold">{team} support</h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setTeam(team === 'Billing' ? 'Renewals' : 'Billing');
            setOpened('');
          }}
        >
          Switch team
        </Button>
      </div>
      <GlobalSearch
        scopeKey={team + ':staff:v3'}
        label="Search support"
        trigger={
          <Button
            type="button"
            variant="outline"
            className="h-11 justify-start"
          />
        }
        sources={sources}
        renderIcon={({ sourceId }) =>
          sourceId === 'tickets' ? <Ticket /> : <BookOpen />
        }
        getActions={({ sourceId }) =>
          sourceId === 'tickets' ? [{ id: 'reply', label: 'Draft reply' }] : []
        }
        onSelect={({ item }, action) =>
          setOpened((action === 'reply' ? 'Reply to ' : 'Opened ') + item.title)
        }
      />
      <p className="text-muted-foreground text-sm">
        The ticket service fails once per team. Retry the search or open a guide
        while tickets are offline.
      </p>
      {opened && (
        <output className="rounded-lg border p-4 text-sm">{opened}</output>
      )}
    </section>
  );
}
