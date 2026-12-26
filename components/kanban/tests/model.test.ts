import { expect, it } from "vite-plus/test";
import { plan, project, type KanbanProps } from "../src/model";

const board: KanbanProps<string> = {
  columns: [
    { id: "a", title: "A", items: ["x", "y", "z"], total: 50 },
    { id: "b", title: "B", items: ["q"] },
    { id: "c", title: "C", items: [] },
  ],
  getId: (value) => value,
  getLabel: (value) => value,
  onMove: async () => "accepted",
};
it("identifies a gap, including the end of the loaded prefix", () => {
  expect(plan(board, "q", "a", "z", "key")?.move).toEqual({
    from: "b",
    to: "a",
    beforeId: "z",
    afterId: "y",
    requestId: "key",
    id: "q",
  });
  expect(plan(board, "q", "a", null, "k")?.move.afterId).toBe("z");
});
it("moves without changing unrelated references or mutating the page", () => {
  const move = plan(board, "y", "b", "q", "1")!.move;
  const shown = project(board, move);
  expect(shown[0]).toMatchObject({ items: ["x", "z"], total: 49 });
  expect(shown[1]).toMatchObject({ items: ["y", "q"], total: 2 });
  expect(shown[2]).toBe(board.columns[2]);
  expect(project(board, null)).toBe(board.columns);
});
it("reorders in place and refuses no-ops, stale anchors and denied moves", () => {
  expect(project(board, plan(board, "z", "a", "x", "2")!.move)[0]).toMatchObject({
    items: ["z", "x", "y"],
    total: 50,
  });
  expect(plan(board, "y", "a", "z", "2")).toBeUndefined();
  expect(plan(board, "x", "b", "removed", "2")).toBeUndefined();
  expect(plan({ ...board, canMove: () => false }, "x", "b", null, "2")).toBeUndefined();
});
it("drops pending projections after deletion, permission revocation or a changed gap", () => {
  const move = plan(board, "x", "b", "q", "3")!.move;
  for (const columns of [
    board.columns.slice(1),
    board.columns.map((c) => (c.id === "b" ? { ...c, items: ["new", "q"] } : c)),
    project(board, move),
  ]) {
    expect(project({ ...board, columns }, move)).toBe(columns);
  }
  expect(project({ ...board, canMove: () => false }, move)).toBe(board.columns);
});
it("rolls back over fresh data and preserves concurrent inserts", () => {
  const updated = {
    ...board,
    columns: board.columns.map((c) => ({ ...c, items: [...c.items, "new-" + c.id] })),
  };
  expect(project(updated, plan(board, "x", "b", "q", "1")!.move)[1]?.items).toEqual([
    "x",
    "q",
    "new-b",
  ]);
  expect(project(updated, null)[0]?.items).toEqual(["x", "y", "z", "new-a"]);
});
