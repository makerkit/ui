// The CLI's supported sequential add path avoids committing fixture files or
// triggering customer git hooks between installations.
import assert from 'node:assert/strict';

import { addPlugin } from '../hosts/cli/dist/pilot.mjs';
const result = await addPlugin({
  projectPath: process.cwd(),
  pluginId: process.argv[2],
  githubUsername: 'local-pilot',
  skipGitCheck: true,
});

assert.ok(result.success, result.reason);
assert.equal(result.codemodWarning, undefined);
console.log(result.codemodOutput);
