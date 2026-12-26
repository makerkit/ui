import { TableSelect } from "./table-select";
import type { Table } from "@tanstack/react-table";
import type { DataTableProps, Destination } from "./types";
export function Pager<T>({ table, props }: { table: Table<T>; props: DataTableProps<T> }) {
  "use no memo";
  const { pagination: config, pageLabels: labels, loading } = props;
  if (config === false) return null;
  const server = config && config.mode !== "client" ? config : undefined;
  const page = server ? server.page : table.getState().pagination;
  const total = server ? server.total : table.getFilteredRowModel().rows.length;
  const size = server ? server.onSizeChange : table.setPageSize;
  function control(key: "first" | "previous" | "next" | "last", action: Destination | undefined) {
    const name = labels?.[key] ?? key[0]?.toUpperCase() + key.slice(1);
    const style = "rounded-md border bg-background px-2 py-1.5 hover:bg-muted disabled:opacity-50";
    if (server && !action && (key === "first" || key === "last")) return null;
    return typeof action === "string" && !loading ? (
      <a className={style} href={action}>
        {name}
      </a>
    ) : (
      <button
        type="button"
        className={style}
        disabled={loading || typeof action !== "function"}
        onClick={typeof action === "function" ? action : undefined}
      >
        {name}
      </button>
    );
  }
  const prev = table.getCanPreviousPage(),
    next = table.getCanNextPage();
  return (
    <nav
      aria-label={(props.caption ?? "Records") + " pagination"}
      className="flex flex-wrap items-center gap-2 py-3 text-xs tabular-nums"
    >
      <span className="me-auto text-muted-foreground">
        {server?.summary ?? (
          <>
            {page && total !== 0 && <>Page {page.pageIndex + 1} · </>}
            {total !== undefined ? (
              <>
                {server?.estimated ? "About " : ""}
                {total.toLocaleString("en-US")} records
              </>
            ) : (
              <>{props.data.length} shown</>
            )}
          </>
        )}
      </span>
      {page && size && (
        <div className="flex items-center gap-2">
          {labels?.size ?? "Rows"}{" "}
          <TableSelect
            label={labels?.size ?? "Rows"}
            disabled={!!loading}
            value={String(page.pageSize)}
            onChange={(value) => size(Number(value))}
            options={[...new Set([10, 25, 50, 100, page.pageSize])]
              .sort((a, b) => a - b)
              .map(String)}
          />
        </div>
      )}
      {control("first", server ? server.first : prev ? table.firstPage : undefined)}
      {control("previous", server ? server.previous : prev ? table.previousPage : undefined)}
      {control("next", server ? server.next : next ? table.nextPage : undefined)}
      {control("last", server ? server.last : next ? table.lastPage : undefined)}
    </nav>
  );
}
