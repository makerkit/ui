import fs from 'node:fs';
import { dirname, resolve } from 'node:path';

import { json, root } from './shared.mjs';

// Resolve the unpublished SDK via its package exports. Only link existing
// installs in the shared development checkout, never a registry consumer.
export function linkForms(cwd, packages) {
  const web = cwd + '/apps/web/node_modules/';

  function link(from, to) {
    if (fs.existsSync(to)) return;
    fs.mkdirSync(dirname(to), { recursive: true });
    fs.symlinkSync(fs.realpathSync(from), to, 'dir');
  }

  for (const { id, destination, packageName } of packages) {
    if (
      ![
        'file-manager',
        'logic-engine',
        'integration-center',
        'document-builder',
        'global-search',
        'agentic',
        'approvals',
        'custom-dashboard',
        'forms',
        'form-studio',
        'form-review',
      ].includes(id)
    )
      continue;

    const dir = cwd + '/' + destination;
    link(dir, web + packageName);
    const pkg = json(dir + '/package.json');

    for (const dep of Object.keys({
      ...pkg.dependencies,
      ...pkg.peerDependencies,
    })) {
      let path = web + dep;

      if (dep === 'react-grid-layout')
        path = root + '/components/custom-dashboard/node_modules/' + dep;

      if (dep.startsWith('@kit/')) path = cwd + '/packages/' + dep.slice(5);

      if (dep.startsWith('@makerkit/')) {
        path = resolve(
          root,
          '../stack/libraries/forms/packages',
          dep.slice(10).replace('forms-', ''),
        );

        link(path, web + dep);
      }

      if (dep === '@xyflow/react')
        path = cwd + '/packages/workflow-builder/node_modules/' + dep;

      if (dep === '@dnd-kit/core')
        path = cwd + '/packages/kanban/node_modules/' + dep;

      link(path, dir + '/node_modules/' + dep);
    }
  }
}
