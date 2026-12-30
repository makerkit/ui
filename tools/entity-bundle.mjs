import { gzipSync } from 'node:zlib';

import { build } from 'vite-plus';

import { write } from './shared.mjs';

// Compare the full family against the common single-field import with the
// existing React and host components external in both measurements.
const measurements = {};

for (const [name, symbols] of Object.entries({
  family: '*',
  single: '{EntityPicker,entityOption}',
})) {
  const entry = 'virtual:entity-consumer';

  const output = await build({
    configFile: false,
    logLevel: 'error',
    plugins: [
      {
        name: 'measure-entity-imports',
        resolveId(id) {
          if (id === entry) return '\0' + entry;
        },
        load(id) {
          if (id === '\0' + entry)
            return (
              'export ' +
              symbols +
              ' from ' +
              JSON.stringify(
                process.cwd() + '/components/entity-picker/src/index.ts',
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
        external: [/^react(?:\/|$)/, /^@kit\/ui\//],
        output: { format: 'es', preserveModules: false },
        preserveEntrySignatures: 'strict',
      },
    },
  });

  const code = output.output
    .filter((chunk) => chunk.type === 'chunk')
    .map((chunk) => chunk.code)
    .join('\n');

  if (!code.includes('EntityPicker')) throw Error('Missing picker export');

  measurements[name] = {
    bytes: Buffer.byteLength(code),
    gzip: gzipSync(code).length,
  };
}

write('artifacts/entity-bundle.json', measurements);
console.log(measurements);
