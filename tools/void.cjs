// The staged CLI runs this file inline via node -e. The local installer
// prepares the entire batch before creating any workspace directories.
const fs = require('node:fs');
const path = require('node:path');

function planVoid(cwd, ids, dependencies) {
  const vite = path.join(cwd, 'apps/web/vite.config.ts');
  const css = path.join(cwd, 'apps/web/styles/globals.css');
  const config = fs.readFileSync(vite, 'utf8');
  const styles = fs.readFileSync(css, 'utf8');
  const missing = dependencies.filter((dep) => !config.includes(dep));
  const edits = new Map();

  if (missing.length) {
    const match = /const (clientDeps|compilerRuntime) = \[/;

    if (!match.test(config))
      throw Error(
        'Include ' +
          missing.join(', ') +
          ' in client and void_worker optimizeDeps',
      );

    const entries = missing
      .map((name) => "  '" + name.replaceAll("'", "\\'") + "',")
      .join('\n');

    edits.set(
      vite,
      config
        .replace(
          "['react/compiler-runtime'];",
          "[\n  'react/compiler-runtime',\n];",
        )
        .replace(match, (start) => start + '\n' + entries),
    );
  }

  // Tailwind wildcard sources skip gitignored workspaces.
  const sources = ids
    .map((id) => {
      if (!id || !/^[a-z][a-z-]*$/.test(id))
        throw Error('Invalid workspace name');

      return "@source '../../../packages/" + id + "/src';";
    })
    .filter((source) => !styles.includes(source));

  if (sources.length) edits.set(css, styles + '\n' + sources.join('\n') + '\n');

  return edits;
}

module.exports = planVoid;

if (require.main === module || process.argv[1] === 'optimize') {
  const edits = planVoid('.', [process.argv[2]], process.argv.slice(3));
  for (const [file, content] of edits) fs.writeFileSync(file, content);
}
