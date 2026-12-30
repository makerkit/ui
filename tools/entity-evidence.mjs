import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';

import { isPublished, selected } from './component.mjs';
import { embedMoneyImports } from './registry-imports.mjs';
import { json, write } from './shared.mjs';
const results = [];
const pins = json('tools/pins.json');
const hashes = json('artifacts/hashes.json');
const properties = process.argv[2] === '--properties';
const editor = process.argv[2] === '--editor';
const timeline = process.argv[2] === '--timeline';

const slug =
  ['timeline', 'editor', 'properties'].find(
    (name) => process.argv[2] === '--' + name,
  ) ?? 'entity';

const [picker] = selected(slug === 'entity' ? 'entity-picker' : slug);
// The Properties registry item owns a local copy of Money Input. Check each
// shipped file against the expected authoring source, including that copy.
/** @type {Map<string, string>} */
const expectedFiles = new Map();

for (const name of [
  'README.md',
  'package.json',
  ...fs.readdirSync(picker.source + '/src').map((name) => 'src/' + name),
]) {
  let content = fs.readFileSync(picker.source + '/' + name, 'utf8');

  if (properties && name === 'package.json') {
    const manifest = JSON.parse(content);
    assert.equal(manifest.dependencies['@kit/money-input'], 'workspace:*');
    delete manifest.dependencies['@kit/money-input'];
    content = JSON.stringify(manifest, null, 2) + '\n';
  }

  if (properties && name.startsWith('src/'))
    content = embedMoneyImports({ target: name, content });

  expectedFiles.set(picker.destination + '/' + name, content);
}

if (properties) {
  const [money] = selected('money-input');

  for (const name of money.files)
    expectedFiles.set(
      picker.destination + '/src/money-input/' + name,
      fs.readFileSync(money.source + '/src/' + name, 'utf8'),
    );
}

for (const name of process.argv.slice(
  timeline || editor || properties ? 3 : 2,
)) {
  for (const alone of [true, false]) {
    const receipt = json(
      'artifacts/' + name + (alone ? '-' + slug + '-only' : '') + '.json',
    );

    assert.equal(receipt.name, name);
    assert.equal(receipt.revision, pins[name][1]);

    const expected = selected(alone ? picker.id : undefined, name)
      .filter(isPublished)
      .map((c) => c.id)
      .sort();

    assert.deepEqual(
      Object.keys(receipt.hashes)
        .map((file) => file.split('/').pop().replace('.json', ''))
        .sort(),
      expected,
    );

    for (const [file, installed] of Object.entries(receipt.hashes)) {
      assert.equal(installed, hashes[file]);
      if (!file.endsWith('/' + picker.id + '.json')) continue;
      const path = 'artifacts/' + file;

      assert.equal(
        createHash('sha256').update(fs.readFileSync(path)).digest('hex'),
        installed,
      );

      const item = json(path);

      assert.deepEqual(
        item.files.map((f) => f.target).sort(),
        [...expectedFiles.keys()].sort(),
      );

      for (const part of item.files) {
        assert.equal(
          part.content,
          fs.readFileSync(receipt.installed + '/' + part.target, 'utf8'),
        );

        assert.equal(part.content, expectedFiles.get(part.target), part.target);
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
write('artifacts/' + slug + '-evidence.json', results);

console.log(
  'Matched installed ' + picker.title + ' source in',
  results.length,
  'checkouts',
);
