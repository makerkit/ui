import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { prepareControls } from '../../site/ui/prepare.mjs';
import { components } from '../component.mjs';

// Pull requests use the site's public controls without access to licensed kits.
await prepareControls();

const controls = new Set(components.flatMap((entry) => entry.uiExports));

const paths = Object.fromEntries(
  [...controls].map((control) => {
    const name = '@kit/ui/' + control;
    return [name, [fileURLToPath(import.meta.resolve(name))]];
  }),
);

// Never replace a developer's active explorer mapping.
await writeFile(
  'tsconfig.host.json',
  JSON.stringify({ compilerOptions: { paths } }),
  {
    flag: 'wx',
  },
);
