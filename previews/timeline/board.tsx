import type { Dispatch, SetStateAction } from 'react';

import { KanbanBoard } from '@kit/kanban';

import { titles, persist, type RecordItem } from '../kanban-preview/fixtures';
export function Sales({
  rows,
  changeRows,
}: {
  rows: RecordItem[];
  changeRows: Dispatch<SetStateAction<RecordItem[]>>;
  board: boolean;
}) {
  return (
    <KanbanBoard
      columns={titles.Pipeline.map((id) => ({
        id,
        title: id,
        items: rows.filter((row) => row.stage === id),
      }))}
      getId={(row) => row.id}
      getLabel={(row) => row.title}
      renderCard={(row) => <strong>{row.title}</strong>}
      onMove={async (move) => {
        changeRows((old) => persist(old, move));
        return 'accepted';
      }}
    />
  );
}

export const tableAvailable = false;
