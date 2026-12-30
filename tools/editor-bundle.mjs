import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';

import { build } from 'vite-plus';

import { write } from './shared.mjs';

const results = {};

for (const [name, symbol, file] of [
  ['renderer', 'RichText', 'render'],
  ['composer', 'Composer', 'index'],
  ['compact', 'RichTextEditor', 'index'],
  ['document', 'RichTextEditor', 'index'],
  ['source', 'EditorSource', 'source'],
  ['extensions', '*', 'extensions'],
]) {
  const entry = 'virtual:editor';

  const result = await build({
    configFile: false,
    logLevel: 'error',
    plugins: [
      {
        name: 'editor-review',
        resolveId(id) {
          if (id === entry) return '\0' + entry;
        },
        load(id) {
          if (id === '\0' + entry)
            return (
              'export ' +
              (symbol === '*' ? '*' : '{' + symbol + '}') +
              ' from ' +
              JSON.stringify(
                process.cwd() + '/components/editor/src/' + file + '.ts',
              )
            );
        },
      },
    ],
    build: {
      write: false,
      minify: true,
      target: 'es2023',
      rolldownOptions: {
        input: entry,
        external: [/^react(-dom)?(\/|$)/, /^@kit\/ui\//],
        output: { format: 'es' },
        preserveEntrySignatures: 'strict',
      },
    },
  });

  const chunks = result.output.filter((c) => c.type === 'chunk');
  const graph = chunks.flatMap((c) => Object.keys(c.modules));

  assert(
    !graph.some((id) =>
      /\/(shiki|prismjs|@lexical\/(code-shiki|code-prism))\//.test(id),
    ),
    name,
  );

  if (name === 'renderer')
    assert(
      !graph.some(
        (id) =>
          id.includes('lexical') ||
          id.includes('lucide-react') ||
          id.includes('htmlparser2'),
      ),
    );

  const pick = (id) => chunks.find((c) => c.fileName === id);
  const main = chunks.find((c) => c.isEntry);

  const measure = (extra = []) => {
    const seen = new Set();

    function visit(chunk) {
      if (!chunk || seen.has(chunk)) return;
      seen.add(chunk);
      for (const dep of chunk.imports) visit(pick(dep));
    }

    visit(main);
    for (const chunk of extra) visit(chunk);
    const bytes = [...seen].reduce((n, c) => n + Buffer.byteLength(c.code), 0);
    const gzip = [...seen].reduce((n, c) => n + gzipSync(c.code).length, 0);
    return { bytes, gzip };
  };

  const runtime = chunks.filter((c) =>
    c.facadeModuleId?.endsWith('/runtime.tsx'),
  );

  if (file === 'index') assert.equal(runtime.length, 1);

  results[name] = {
    initial: measure(),
    mounted: measure(runtime),
    all: measure(chunks),
    optional: chunks
      .filter((c) => c.isDynamicEntry && !runtime.includes(c))
      .map((c) => ({ file: c.fileName, gzip: gzipSync(c.code).length })),
    tableModules: graph.filter((id) => id.includes('/@lexical/table/')).length,
  };
}

console.log(JSON.stringify(results, null, 2));
write('artifacts/editor-bundle.json', results);
