import fs from "node:fs";
import { snapshot, run, root } from "./shared.mjs";
const cli = snapshot("cli");
const mods = snapshot("plugins-codemods");
const handoff = snapshot("makerkit");
run(handoff, "pnpm", [
  "--filter",
  "@makerkit/handoff",
  "install",
  "--frozen-lockfile",
  "--ignore-scripts",
]);
run(handoff, "pnpm", ["--filter", "@makerkit/handoff", "build"]);
if (fs.existsSync("tools/cli.patch") && !fs.existsSync(cli + "/src/utils/kanban.ts"))
  run(cli, "git", ["apply", root + "/tools/cli.patch"]);
run(cli, "git", ["apply", "--reverse", "--check", root + "/tools/cli.patch"]);
fs.copyFileSync("tools/pilot.ts.template", cli + "/src/pilot.ts");
const config = cli + "/tsdown.config.js";
fs.writeFileSync(
  config,
  fs
    .readFileSync(config, "utf8")
    .replace("entry: ['src/index.ts']", "entry: ['src/index.ts','src/pilot.ts']"),
);
for (const variant of ["next-supabase", "next-drizzle", "void-cloudflare"]) {
  const dir = mods + "/codemods/" + variant + "/kanban";
  fs.mkdirSync(dir, { recursive: true });
  let workflow = fs.readFileSync("tools/workflow.yaml", "utf8");
  if (variant === "void-cloudflare") {
    const code = fs
      .readFileSync("tools/void.cjs", "utf8")
      .trim()
      .replaceAll("'", "'\\''")
      .split("\n")
      .map((line) => "          " + line)
      .join("\n");
    workflow += `      - name: Optimize drag sensors with React on both runtimes
        run: |
          node -e '
${code}
          '
`;
  }
  fs.writeFileSync(dir + "/workflow.yaml", workflow);
  fs.writeFileSync(
    dir + "/codemod.yaml",
    `schema_version: "1.0"
name: "@makerkit/${variant}-kanban"
version: "0.1.0"
description: "Wire the Kanban workspace package"
author: MakerKit
workflow: workflow.yaml
category: migration
targets:
  languages: ["typescript"]
`,
  );
}
const workspace = cli + "/pnpm-workspace.yaml";
if (!fs.readFileSync(workspace, "utf8").includes("allowBuilds:"))
  fs.appendFileSync(workspace, "\nallowBuilds:\n  esbuild: false\n");
run(cli, "pnpm", ["install", "--frozen-lockfile", "--ignore-scripts"]);
run(cli, "pnpm", ["build"]);
