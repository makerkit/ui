'use client';
import { useState } from 'react';

import { KanbanBoard } from '@kit/kanban';

const stages = ['Lead', 'Qualified', 'Lost'];

const seed = [
  { id: '1', company: 'Haven', amount: 4000, stage: 'Lead', locked: false },
  {
    id: '2',
    company: 'Fieldwork',
    amount: 8200,
    stage: 'Qualified',
    locked: true,
  },
];

export default function Deals() {
  const [deals, setDeals] = useState(seed);

  return (
    <KanbanBoard
      columns={stages.map((id) => ({
        id,
        title: id,
        items: deals.filter((d) => d.stage === id),
      }))}
      getId={(deal) => deal.id}
      getLabel={(deal) => deal.company}
      renderCard={(deal) => (
        <div>
          <strong>{deal.company}</strong>
          <p>USD {deal.amount}</p>
        </div>
      )}
      renderColumnHeader={(stage) => (
        <span>
          {stage.title} · USD {stage.items.reduce((n, d) => n + d.amount, 0)}
        </span>
      )}
      canMove={(deal) => !deal.locked}
      beforeMove={async (move, deal) =>
        move.to !== 'Lost' || confirm('Close ' + deal.company + '?')
      }
      onMove={async (move, deal) => {
        setDeals((current) => {
          const next = current.filter((d) => d.id !== move.id);

          const index =
            move.beforeId === null
              ? next.length
              : next.findIndex((d) => d.id === move.beforeId);

          if (index < 0) return current;
          next.splice(index, 0, { ...deal, stage: move.to });
          return next;
        });

        return 'accepted';
      }}
    />
  );
}
