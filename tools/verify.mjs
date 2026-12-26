import { randomBytes } from "node:crypto";
import fs from "node:fs";
import assert from "node:assert/strict";
import { browser } from "./browser.mjs";
import { run, write, json } from "./shared.mjs";
import { mount, database } from "./host.mjs";
import { install } from "./install.mjs";

const name = process.argv[2];
const port = Number(process.argv[3]);
const folder = name + "-" + Date.now();
console.log("Consumer", folder);
const cwd = install(name, folder).cwd;
const web = cwd + "/apps/web";
const next = name.startsWith("next");
if (!next)
  assert.match(fs.readFileSync(web + "/vite.config.ts", "utf8"), /@kit\/kanban > @dnd-kit\/core/);
mount(cwd, name);
const examples = fs
  .readFileSync(cwd + "/packages/kanban/README.md", "utf8")
  .split("```tsx")
  .slice(1);
assert.equal(examples.length, 2);
examples.forEach((block, index) =>
  write(web + "/components/kanban-example-" + index + ".tsx", block.split("```")[0]),
);
const cards = web + "/components/kanban-preview/cards.tsx";
write(
  cards,
  fs
    .readFileSync(cards, "utf8")
    .replace('<div className="space-y-3">', '<div data-customer="deal" className="space-y-3">'),
);
assert.match(fs.readFileSync(cards, "utf8"), /data-customer/);
const stopDb = await database(cwd, name, port);
const env = {
  NEXT_PUBLIC_SITE_URL: "https://preview.invalid",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLIC_KEY: "sb_publishable_00000000000000000000000000000000000",
  BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
  DATABASE_URL: "postgresql://localhost:5432/synthetic",
};
try {
  if (next) run(web, "pnpm", ["typecheck"]);
  else {
    run(cwd, "pnpm", ["exec", "vp", "check", "--no-fmt", "--no-lint"]);
    run(web, "pnpm", ["exec", "tsc", "--noEmit", "--lib", "ESNext,DOM,DOM.Iterable"]);
  }
  run(web, "pnpm", ["exec", next ? "next" : "vp", "build"], next ? env : {});
  await browser(cwd, name, port);
  write("artifacts/" + name + ".json", {
    folder,
    name,
    revision: json("tools/pins.json")[name][1],
    hash: Object.values(json("artifacts/hashes.json"))[0],
  });
} finally {
  stopDb();
}
