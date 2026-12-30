import type { Dispatch, SetStateAction } from 'react';

import { Pipeline } from '../data-table-preview/crm';
import type { RecordItem } from '../kanban-preview/fixtures';
export function Sales({
  rows,
  changeRows,
  board,
}: {
  rows: RecordItem[];
  changeRows: Dispatch<SetStateAction<RecordItem[]>>;
  board: boolean;
}) {
  return (
    <Pipeline
      controls={{
        rows,
        changeRows,
        board,
        scope: 'renewal',
        matches: () => true,
        toolbar: null,
        navigation: null,
        switcher: null,
        hideTools: true,
      }}
    />
  );
}

export const tableAvailable = true;
