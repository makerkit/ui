import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';

import { build } from 'vite-plus';

import { root, write } from './shared.mjs';
const report = {};

for (const [name, symbols, rich, compose] of [
  ['history', 'ActivityTimeline,ActivityItem', false, false],
  ['plain', 'ActivityTimeline,Comment,CommentThread', false, false],
  ['rich', 'ActivityTimeline,Comment,CommentThread', true, false],
  ['composer', 'ActivityTimeline,Comment,CommentThread', true, true],
]) {
  const entry = 'virtual:timeline';

  const result = await build({
    configFile: false,
    logLevel: 'error',
    plugins: [
      {
        name: 'measure-timeline',
        resolveId(id) {
          if (id === entry) return '\0' + entry;
        },
        load(id) {
          if (id === '\0' + entry)
            return [
              `export {${symbols}} from "${root}/components/timeline/src/index.ts"`,
              rich
                ? `export {RichText} from "${root}/components/editor/src/render.ts"`
                : '',
              compose
                ? `export {Composer} from "${root}/components/editor/src/index.ts"`
                : '',
            ].join('\n');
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
  const lexical = (id) => id.includes('/lexical/') || id.includes('/@lexical/');
  assert.equal(graph.some(lexical), compose);
  if (!rich) assert(!graph.some((id) => id.includes('/editor/')));
  const initial = new Set();

  function visit(chunk) {
    if (!chunk || initial.has(chunk)) return;
    initial.add(chunk);

    for (const child of chunk.imports)
      visit(chunks.find((c) => c.fileName === child));
  }

  visit(chunks.find((c) => c.isEntry));
  assert(![...initial].flatMap((c) => Object.keys(c.modules)).some(lexical));

  const size = (parts) => ({
    bytes: parts.reduce((n, c) => n + Buffer.byteLength(c.code), 0),
    gzip: parts.reduce((n, c) => n + gzipSync(c.code).length, 0),
  });

  report[name] = {
    initial: size([...initial]),
    all: size(chunks),
    lexicalModules: graph.filter(lexical).length,
  };

  write('artifacts/timeline-graph-' + name + '.json', graph);
}

console.log(report);
write('artifacts/timeline-bundle.json', report);
