'use client';
import { DataTable } from '@kit/data-table';
export default function Minimal() {
  return (
    <DataTable
      controls={false}
      pagination={false}
      data={[{ id: '42', name: 'Fjord Labs' }]}
      columns={[{ accessorKey: 'name', header: 'Customer' }]}
      getRowId={(row) => row.id}
    />
  );
}
