const fs = require("node:fs");
const file = "apps/web/vite.config.ts";
const config = fs.readFileSync(file, "utf8");
const dependency = "@kit/kanban > @dnd-kit/core";
if (!config.includes(dependency)) {
  const match = /const (clientDeps|compilerRuntime) = \[/;
  if (!match.test(config))
    throw Error("Include " + dependency + " in client and void_worker optimizeDeps");
  fs.writeFileSync(file, config.replace(match, '$&\n  "@kit/kanban > @dnd-kit/core",'));
}
