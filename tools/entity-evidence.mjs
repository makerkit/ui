import fs from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { json, write } from "./shared.mjs";
import { selected } from "./component.mjs";
const results = [];
const pins = json("tools/pins.json");
const hashes = json("artifacts/hashes.json");
const properties = process.argv[2] === "--properties";
const editor = process.argv[2] === "--editor";
const slug = editor ? "editor" : properties ? "properties" : "entity";
const [picker] = selected(editor ? "editor" : properties ? "properties" : "entity-picker");
for (const name of process.argv.slice(editor || properties ? 3 : 2)) {
  for (const alone of [true, false]) {
    const receipt = json("artifacts/" + name + (alone ? "-" + slug + "-only" : "") + ".json");
    assert.equal(receipt.name, name);
    assert.equal(receipt.revision, pins[name][1]);
    const expected = selected(alone ? picker.id : undefined, name)
      .map((c) => c.id)
      .sort();
    assert.deepEqual(
      Object.keys(receipt.hashes)
        .map((file) => file.split("/").pop().replace(".json", ""))
        .sort(),
      expected,
    );
    for (const [file, installed] of Object.entries(receipt.hashes)) {
      assert.equal(installed, hashes[file]);
      if (!file.endsWith("/" + picker.id + ".json")) continue;
      const path = "artifacts/" + file;
      assert.equal(createHash("sha256").update(fs.readFileSync(path)).digest("hex"), installed);
      const item = json(path);
      const source = [
        "README.md",
        "package.json",
        ...fs.readdirSync(picker.source + "/src").map((name) => "src/" + name),
      ];
      assert.deepEqual(
        item.files.map((f) => f.target).sort(),
        source.map((name) => picker.destination + "/" + name).sort(),
      );
      for (const part of item.files) {
        assert.equal(
          part.content,
          fs.readFileSync("hosts/" + receipt.folder + "/" + part.target, "utf8"),
        );
        assert.equal(
          part.content,
          fs.readFileSync(part.target.replace(picker.destination, picker.source), "utf8"),
        );
      }
      results.push({
        name,
        alone,
        folder: receipt.folder,
        revision: receipt.revision,
        hash: installed,
      });
    }
  }
}
assert.ok(results.length && new Set(results.map((r) => r.hash)).size === 1);
write("artifacts/" + slug + "-evidence.json", results);
console.log("Matched installed " + picker.title + " source in", results.length, "checkouts");
