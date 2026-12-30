'use client';

import { DataTable } from '@kit/data-table';

const customers = [
  { id: 'fjord', name: 'Fjord Labs', seats: 12 },
  { id: 'acme', name: 'Acme Studio', seats: 24 },
  { id: 'north', name: 'Northstar', seats: 8 },
];

export default function Customers() {
  return (
    <DataTable
      caption="Customers"
      getRowId={(row) => row.id}
      data={customers}
      pagination={false}
      columns={[
        { accessorKey: 'name', header: 'Customer', enableHiding: false },
        {
          accessorKey: 'seats',
          header: 'Seats',
          meta: { makerkit: { numeric: true } },
        },
      ]}
    />
  );
}
