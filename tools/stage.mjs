process.env.HOME = process.env.PILOT_HOME;
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
// Test transport only. Keep the real URL construction, decoding, install and update paths.
import fs from 'node:fs';
globalThis.fetch = async (input) => {
  const dir = process.env.STAGE;
  const url = new URL(input);
  assert.equal(url.origin, 'https://makerkit.dev');

  if (url.pathname === '/catalog.json')
    return new Response(fs.readFileSync(dir + '/catalog.json'));

  assert.equal(url.searchParams.get('username'), 'local-pilot');
  const data = fs.readFileSync(dir + url.pathname);
  const hashes = JSON.parse(fs.readFileSync(dir + '/hashes.json'));

  assert.equal(
    createHash('sha256').update(data).digest('hex'),
    hashes[url.pathname.slice(1)],
  );

  return new Response(data);
};
