import { it, expect } from "vite-plus/test";
import { renderToStaticMarkup } from "react-dom/server";
import { DataTable, LinkCell, type DataTableProps } from "../src";
const props = {
  data: [
    { id: "b", value: 3 },
    { id: "a", value: 9 },
  ],
  columns: [
    { accessorKey: "value", header: "Price", cell: (ctx) => <b>{ctx.row.original.value}</b> },
  ],
  getRowId: (r) => r.id,
} satisfies DataTableProps<{ id: string; value: number }>;
it("sorts and pages local data", () => {
  const html = renderToStaticMarkup(
    <DataTable
      {...props}
      caption="Prices"
      sorting={[{ id: "value", desc: true }]}
      pagination={{ mode: "client", initialSize: 1 }}
    />,
  );
  expect(html).toContain("Prices</caption>");
  expect(html).toContain('aria-sort="descending"');
  expect(html).toContain("<b>9</b>");
  expect(html).not.toContain("<b>3</b>");
});
it("never sorts, filters or pages server data twice", () => {
  const html = renderToStaticMarkup(
    <DataTable
      {...props}
      sorting={[{ id: "value", desc: true }]}
      onSortingChange={() => {}}
      search="absent"
      pagination={{
        mode: "offset",
        page: { pageIndex: 9, pageSize: 1 },
        total: 90,
        estimated: true,
        next: "?p=11",
      }}
    />,
  );
  expect(html).toMatch(/<b>3<\/b>.*<b>9<\/b>/);
  expect(html).toContain('href="?p=11"');
  expect(html).toContain("About 90");
});
it("keeps rows through refresh and failure", () => {
  const html = renderToStaticMarkup(
    <DataTable {...props} loading error="Retry later" retry={() => {}} />,
  );
  expect(html).toContain("Refreshing");
  expect(html).toContain("Retry later");
  expect(html).toContain("<b>3</b>");
});
it("renders custom states and no invented cursor destinations", () => {
  const html = renderToStaticMarkup(
    <DataTable {...props} data={[]} empty="New ledger" pagination={{ mode: "cursor" }} />,
  );
  expect(html).toContain("New ledger");
  expect(html).not.toContain("href=");
  expect(renderToStaticMarkup(<DataTable {...props} data={[]} loading />)).toContain(
    "Loading records",
  );
});
it("escapes untrusted content and rejects executable links", () => {
  expect(renderToStaticMarkup(<LinkCell value="javascript:alert(1)" />)).not.toContain("href");
  expect(
    renderToStaticMarkup(
      <DataTable
        data={[{ id: "<script>" }]}
        getRowId={(r) => r.id}
        columns={[{ accessorKey: "id" }]}
      />,
    ),
  ).toContain("&lt;script&gt;");
});
