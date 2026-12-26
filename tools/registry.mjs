import fs from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { json, write } from "./shared.mjs";
const dir = "components/kanban/";
const pkg = json(dir + "package.json");
assert.ok(
  pkg.private && pkg.name === "@kit/kanban" && pkg.dependencies["@kit/ui"] === "workspace:*",
);
const names = [
  "README.md",
  "package.json",
  ...fs
    .readdirSync(dir + "src")
    .sort()
    .map((name) => "src/" + name),
];
assert.ok(names.includes(pkg.exports["."].slice(2)));
const files = names.map((name) => {
  assert.match(name, /^(README\.md|package\.json|src\/[a-z-]+\.tsx?)$/);
  const content = fs.readFileSync(dir + name, "utf8");
  assert.ok(content.trim() && !fs.lstatSync(dir + name).isSymbolicLink());
  const target = "packages/kanban/" + name;
  return { path: target, target, type: "registry:file", content };
});
const item = {
  $schema: "https://ui.shadcn.com/schema/registry-item.json",
  name: "kanban",
  title: "Kanban",
  description: "Controlled, paginated board for application records",
  type: "registry:block",
  registryDependencies: [],
  files,
  codemodVersion: "0.1.0",
};
const variants = {};
const hashes = {};
for (const [variant, major] of [
  ["next-supabase", 4],
  ["void-cloudflare", 1],
  ["next-drizzle", 2],
]) {
  const file = "r/" + variant + "/v" + major + "/kanban.json";
  write("artifacts/" + file, item);
  variants[variant] = { path: "packages/kanban", envVars: [] };
  hashes[file] = createHash("sha256")
    .update(fs.readFileSync("artifacts/" + file))
    .digest("hex");
}
write("artifacts/catalog.json", {
  plugins: { kanban: { name: item.title, id: item.name, description: item.description, variants } },
});
write("artifacts/hashes.json", hashes);
console.log(pkg.version, hashes);
