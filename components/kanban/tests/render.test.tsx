import { expect, it } from "vite-plus/test";
import { renderToStaticMarkup } from "react-dom/server";
import { KanbanBoard } from "../src";
import { tickets, candidates } from "./consumers";

it("renders different models with useful labels and no implicit actions", () => {
  expect(renderToStaticMarkup(tickets)).toContain("Login");
  expect(renderToStaticMarkup(candidates)).toContain("<strong>a</strong>");
  expect(renderToStaticMarkup(candidates)).not.toContain("data-handle");
});
it("renders localized controls, counts and empty state through the selected host", () => {
  const html = renderToStaticMarkup(
    <KanbanBoard
      columns={[
        { id: "a", title: "Inbox", items: ["One"], total: 8 },
        { id: "b", title: "Archive", items: [] },
      ]}
      getId={(x) => x}
      getLabel={(x) => x}
      onMove={async () => "accepted"}
      labels={{ empty: "Vuoto", move: "Sposta" }}
    />,
  );
  expect(html).toContain("Sposta One");
  expect(html).toContain("Vuoto");
  expect(html).toContain(">8<");
  expect(html).toContain('data-slot="button"');
});
