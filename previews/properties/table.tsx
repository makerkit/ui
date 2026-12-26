import { useMemo, useRef, useLayoutEffect } from "react";
import { DataTable, EditableCell, type ColumnDef } from "@kit/data-table";
import { PropertyValue, PropertyEditor } from "@kit/properties";
import { fields, type Deal, type GridProps } from "./workspace";
type Column = "stage" | "amount" | "close" | "tags" | "owner";
function DraftLifetime({ error }: { error: { current: string | undefined } }) {
  useLayoutEffect(
    () => () => {
      error.current = undefined;
    },
    [error],
  );
  return null;
}
function Cell({ row, column, save }: { row: Deal; column: Column; save: GridProps["save"] }) {
  const invalid = useRef<string | undefined>(undefined);
  const value = row[column];
  const encoded = Array.isArray(value) ? JSON.stringify(value) : String(value ?? "");
  const field = fields[column];
  return (
    <EditableCell
      label={field.label}
      version={row.revision}
      value={encoded}
      renderInput={(text, change) => (
        <>
          <DraftLifetime error={invalid} />
          {(() => {
            const options = {
              autoFocus: true,
              onDraftError: (message: string | undefined) => {
                invalid.current = message;
              },
            };
            switch (column) {
              case "amount":
                return (
                  <PropertyEditor
                    {...fields.amount}
                    {...options}
                    value={Number(text)}
                    onChange={(amount) => change(String(amount))}
                  />
                );
              case "close":
                return (
                  <PropertyEditor {...fields.close} {...options} value={text} onChange={change} />
                );
              case "tags":
                return (
                  <PropertyEditor
                    {...fields.tags}
                    {...options}
                    value={JSON.parse(text)}
                    onChange={(ids) => change(JSON.stringify(ids))}
                  />
                );
              case "stage":
                return (
                  <PropertyEditor {...fields.stage} {...options} value={text} onChange={change} />
                );
              case "owner":
                return (
                  <PropertyEditor
                    {...fields.owner}
                    value={text || null}
                    autoFocus
                    onChange={(id) => change(id ?? "")}
                  />
                );
            }
          })()}
        </>
      )}
      validate={() => invalid.current}
      commit={async (text, version) => {
        const next =
          column === "amount" ? Number(text) : column === "tags" ? JSON.parse(text) : text || null;
        if (row.revision !== version || !save(row, { [column]: next }))
          throw Error("Record changed. Reload the deal.");
      }}
    >
      {column === "owner" ? (
        fields.owner.renderValue(row.owner)
      ) : column === "amount" ? (
        <PropertyValue {...fields.amount} value={row.amount} />
      ) : column === "tags" ? (
        <PropertyValue {...fields.tags} value={row.tags} />
      ) : (
        <PropertyValue {...fields[column]} value={encoded} />
      )}
    </EditableCell>
  );
}
export function DealsTable({ inspecting, rows, open, save }: GridProps) {
  const handlers = useRef({ save, open });
  handlers.current = { save, open };
  const columns = useMemo<ColumnDef<Deal>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Opportunity",
        size: 255,
        cell: ({ row }) => (
          <button
            type="button"
            className="max-w-full truncate font-medium hover:underline"
            onClick={() => handlers.current.open(row.original)}
          >
            {row.original.name}
          </button>
        ),
      },
      ...(inspecting
        ? (["stage", "amount", "close"] as const)
        : (["stage", "amount", "close", "owner", "tags"] as const)
      ).map((column): ColumnDef<Deal> => ({
        accessorKey: column,
        header: fields[column].label,
        size: { tags: 196, owner: 144, stage: 122, amount: 112, close: 148 }[column],
        cell: ({ row }) => (
          <Cell
            column={column}
            row={row.original}
            save={(...args) => handlers.current.save(...args)}
          />
        ),
      })),
    ],
    [inspecting],
  );
  return (
    <DataTable
      data={rows}
      columns={columns}
      controls={false}
      caption="Sales opportunities"
      pagination={false}
      getRowId={(r) => r.id}
      onRowClick={open}
    />
  );
}
