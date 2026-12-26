import { root, snapshot, write, run, json } from "./shared.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
export function install(name, folder, stage = root + "/artifacts") {
  const cwd = snapshot(name, folder);
  const before = json(cwd + "/apps/web/package.json");
  const tmp = fs.mkdtempSync(root + "/hosts/session-");
  write(tmp + "/makerkit-username", "local-pilot");
  const env = {
    TMPDIR: tmp,

    STAGE: stage,
    MAKERKIT_PACKAGE_RUNNER: "env HOME=" + process.env.HOME + " npx --yes",
    MAKERKIT_CODEMODS_PATH: root + "/hosts/plugins-codemods",
    MAKERKIT_PLUGINS_REGISTRY_URL: "https://makerkit.dev/catalog.json",
    PILOT_HOME: tmp,
  };
  run(
    cwd,
    "node",
    [
      "--import",
      root + "/tools/stage.mjs",
      root + "/hosts/cli/dist/index.mjs",
      "plugins",
      "add",
      "kanban",
    ],
    env,
  );
  const variant = name === "void-internal-tools" ? "void-cloudflare" : name;
  const major = parseInt(json(cwd + "/package.json").version);
  const item = json(stage + "/r/" + variant + "/v" + major + "/kanban.json");
  for (const file of item.files)
    assert.equal(fs.readFileSync(cwd + "/" + file.target, "utf8"), file.content, file.target);
  const web = cwd + "/apps/web/package.json";
  assert.equal(json(web).dependencies["@kit/kanban"], "workspace:*");
  const after = json(web);
  delete after.dependencies["@kit/kanban"];
  assert.deepEqual(after, before);
  const app = createRequire(web);
  assert.equal(app.resolve("@kit/kanban"), cwd + "/packages/kanban/src/index.ts");
  for (const dep of ["react", "react-dom"]) {
    const pkg = createRequire(app.resolve("@kit/kanban"));
    assert.equal(pkg.resolve(dep), app.resolve(dep));
    assert.equal(createRequire(pkg.resolve("@dnd-kit/core")).resolve(dep), app.resolve(dep));
  }
  return { cwd, env };
}
if (process.argv[1] === import.meta.filename) install(process.argv[2], process.argv[3]);
