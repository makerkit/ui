import fs from "node:fs";
import assert from "node:assert/strict";
import { write } from "./shared.mjs";
const dir = "dist/components/kanban/src/";
const declarations = ["index", "kanban-board", "model"]
  .map((file) =>
    fs
      .readFileSync(dir + file + ".d.ts", "utf8")
      .split("export declare function available")[0]
      .trim(),
  )
  .join("\n\n");
const report =
  "# @kit/kanban\n\nGenerated with pnpm api-report.\n\n```ts\n" + declarations + "\n```\n";
const target = "docs/api/kanban.md";
if (process.argv.includes("--check"))
  assert.equal(fs.readFileSync(target, "utf8"), report, "Refresh the public report");
else write(target, report);
