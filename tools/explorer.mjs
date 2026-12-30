import fs from 'node:fs';

import { write } from './shared.mjs';

// Only the disposable development checkout gets a new index route.
// Keep the original outside the router so its layout and loaders don't wrap the canvas.
export function mountExplorer(cwd, host, list, directory) {
  const web = cwd + '/apps/web';
  const start = host.startsWith('tanstack-');
  const next = host.startsWith('next-');

  let routes = web + '/pages';

  if (start) routes = web + '/src/routes';
  else if (next) routes = web + '/app/[locale]';

  const index = next ? 'page.tsx' : 'index.tsx';
  const backup = cwd + '/.makerkit-ui-home';

  if (!fs.existsSync(backup)) {
    const homes = fs.globSync((start ? '_*' : '(*)') + '/' + index, {
      cwd: routes,
    });

    if (homes.length !== 1 || fs.existsSync(routes + '/' + index))
      throw Error('Expected one grouped home route in ' + routes);

    fs.renameSync(routes + '/' + homes[0], backup);
  }

  const dest = directory + '/makerkit-explorer';
  fs.cpSync('previews/explorer', dest, { recursive: true });
  const imports = [];

  const withMoney = ['money-input', 'data-table', 'entity-picker'].every((id) =>
    list.some((entry) => entry.id === id),
  );

  if (withMoney) {
    imports.push("import {DealAmountContext} from './data-table-preview/crm';");

    imports.push(
      "import {renderDealAmount} from './money-input-preview/deal';",
    );
  }

  const entries = list.map(
    ({ id, title, description, packageName, standalone }, i) => {
      const custom =
        !(standalone && list.length === 1) &&
        fs.existsSync(directory + '/' + id + '-preview/stories.tsx');

      imports.push(
        `import Preview${i} from './${id}-preview${custom ? '/stories' : ''}';`,
      );

      const stories = custom
        ? `Preview${i}`
        : `[{name:'Default', render: Preview${i}}]`;

      return `{...${JSON.stringify({ id, title, description, packageName })}, stories:${stories}}`;
    },
  );

  write(
    directory + '/makerkit-home.tsx',
    `"use client";
import Explorer from './makerkit-explorer';
${imports.join('\n')}
const items = [${entries.join(',\n')}];
export default function Home() {
  const explorer = <Explorer host=${JSON.stringify(host)} items={items} />;
  return ${withMoney ? '<DealAmountContext.Provider value={renderDealAmount}>{explorer}</DealAmountContext.Provider>' : 'explorer'};
}
`,
  );

  write(
    routes + '/' + index,
    start
      ? `import { createFileRoute } from '@tanstack/react-router';
import Home from '../components/makerkit-home';
export const Route = createFileRoute('/')({ component: Home });
`
      : `export {default} from '${next ? '../../' : '../'}components/makerkit-home';\n`,
  );

  return ['previews/explorer', dest];
}
