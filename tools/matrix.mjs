import fs from "node:fs";
import { spawn } from "node:child_process";
import { root, run } from "./shared.mjs";
const names = process.argv.slice(2);
if (!names.length) throw Error("Supply hosts");
for (const name of [...names, "upgrade"]) {
  if (!/^[a-z-]+$/.test(name)) throw Error("Invalid host name");
  fs.rmSync("artifacts/" + name + ".json", { force: true });
}
run(root, "node", ["tools/registry.mjs"]);
run(root, "node", ["tools/prepare-cli.mjs"]);
run(root + "/hosts/cli", "pnpm", ["typecheck"]);
run(root + "/hosts/cli", "pnpm", ["test"]);
const failures = [];
for (let i = 0; i < names.length; i += 2) {
  await Promise.all(
    names.slice(i, i + 2).map(async (name, j) => {
      const child = spawn("node", ["tools/verify.mjs", name, String(4520 + i + j)], {
        stdio: "inherit",
      });
      const code = await new Promise((resolve) => child.once("exit", resolve));
      if (code !== 0) failures.push(name);
    }),
  );
}
run(root, "node", ["tools/upgrade.mjs"]);
if (failures.length) throw Error("Failed: " + failures.join(", "));
