const fs = require("node:fs");
const file = "apps/web/vite.config.ts";
const config = fs.readFileSync(file, "utf8");
const missing = process.argv.slice(2).filter((dependency) => !config.includes(dependency));
if (missing.length) {
  const match = /const (clientDeps|compilerRuntime) = \[/;
  if (!match.test(config))
    throw Error("Include " + missing.join(", ") + " in client and void_worker optimizeDeps");
  const entries = missing.map((name) => "  " + JSON.stringify(name) + ",").join("\n");
  fs.writeFileSync(
    file,
    config.replace(match, (start) => start + "\n" + entries),
  );
}
