import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { root, json, write, run } from "./shared.mjs";
import { install } from "./install.mjs";
const file = "r/next-supabase/v4/timeline.json";
const stage = root + "/artifacts/timeline-a";
const candidate = json("artifacts/" + file);
const model = candidate.files.find((part) => part.target.endsWith("/model.ts"));
assert(model.content.includes('timeZone = "UTC"'));
model.content = model.content.replace('timeZone = "UTC"', 'timeZone = "America/New_York"');
const manifest = candidate.files.find((part) => part.target.endsWith("/package.json"));
manifest.content = manifest.content.replace('"0.1.0"', '"0.0.9"');
write(stage + "/" + file, candidate);
write(stage + "/catalog.json", json("artifacts/catalog.json"));
const releaseA = createHash("sha256")
  .update(fs.readFileSync(stage + "/" + file))
  .digest("hex");
write(stage + "/hashes.json", { [file]: releaseA });
const folder = "timeline-upgrade-" + Date.now();
const { cwd, env } = install("next-supabase", folder, stage, "timeline");
run(cwd, "node", ["--import", root + "/tools/stage.mjs", root + "/tools/timeline-decisions.mjs"], {
  ...env,
  RELEASE_B: root + "/artifacts",
});
run(cwd + "/apps/web", "pnpm", ["typecheck"]);
write("artifacts/timeline-upgrade.json", {
  folder,
  releaseA,
  releaseB: json("artifacts/hashes.json")[file],
});
