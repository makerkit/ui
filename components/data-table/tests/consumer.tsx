import { DataTable, EditableCell, type ColumnDef } from '@kit/data-table';
type Item = { id: string; price: number };

const columns: ColumnDef<Item>[] = [
  {
    header: 'Invoice',
    columns: [
      {
        accessorKey: 'price',
        cell: (ctx) => (
          <EditableCell
            label="Amount"
            value={ctx.row.original.price.toFixed(2)}
            commit={async () => {}}
          />
        ),
      },
    ],
  },
];
export const example = (
  <DataTable
    data={[{ id: '1', price: 1 }]}
    columns={columns}
    getRowId={(r) => r.id}
    selection={{ scope: 'list', canSelect: (r) => r.price > 0 }}
    renderExpandedRow={(r) => r.price}
    renderRowActions={(r) => <button>{r.id}</button>}
  />
);
export const invalid = (
  // @ts-expect-error row IDs must be strings
  <DataTable data={[{ price: 2 }]} getRowId={(r) => r.price} columns={[]} />
);
export const missing = (
  <DataTable
    data={[]}
    columns={columns}
    getRowId={(r) => r.id}
    // @ts-expect-error matching needs an application scope
    selection={{ matching: true }}
  />
);
