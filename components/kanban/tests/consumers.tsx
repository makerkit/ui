import { KanbanBoard } from '../src';
export const tickets = (
  <KanbanBoard
    columns={[
      { id: 'open', title: 'Open', items: [{ number: 12, subject: 'Login' }] },
    ]}
    getId={(ticket) => String(ticket.number)}
    getLabel={(ticket) => ticket.subject}
    onMove={async (move, ticket) =>
      move.id === String(ticket.number) ? 'accepted' : 'unknown'
    }
  />
);
export const candidates = (
  <KanbanBoard
    columns={[
      { id: 'pool', title: 'Pool', items: [{ uuid: 'a', skills: ['React'] }] },
    ]}
    getId={(person) => person.uuid}
    getLabel={(person) => person.skills.join(', ')}
    renderCard={(person) => <strong>{person.uuid}</strong>}
  />
);
