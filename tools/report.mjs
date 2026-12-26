import fs from "node:fs";
import assert from "node:assert/strict";
import { write } from "./shared.mjs";
import { components } from "./component.mjs";
for (const { id, reports } of components) {
  const dir = "dist/components/" + id + "/src/";
  const declarations = reports
    .map((file) =>
      fs
        .readFileSync(dir + file + ".d.ts", "utf8")
        .split("export declare function available")[0]
        .trim(),
    )
    .join("\n\n");
  const report =
    "# @kit/" + id + "\n\nGenerated with pnpm api-report.\n\n```ts\n" + declarations + "\n```\n";
  const target = "docs/api/" + id + ".md";
  if (process.argv.includes("--check"))
    assert.equal(fs.readFileSync(target, "utf8"), report, "Refresh the public report");
  else write(target, report);
}
