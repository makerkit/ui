import { format } from 'vite-plus/fmt';

import { components } from './component.mjs';

const voidKits = new Set([
  'void-cloudflare',
  'internal-tools',
  'void-internal-tools',
]);

// Void pages share browser and Worker modules. Preserve Next's client boundary
// everywhere else, including the standalone registry and the original source.
export function kitSource(kit, path, content) {
  if (!voidKits.has(kit) || !/\.tsx?$/.test(path)) return content;

  return content.replace(
    /^((?:\s*\/\/[^\n]*\n)*\s*)['"]use client['"];?[ \t]*(?:\r?\n|$)\s*/,
    '$1',
  );
}

// Format with the installed specifiers so sorting and wrapping survive the
// CLI rewrite. Store the original names for older workspace installers.
const packages = new Set(components.map((entry) => entry.packageName));

async function formatSource(file, content) {
  const { code, errors } = await format(file, content, {
    singleQuote: true,
    printWidth: 80,
    sortImports: {
      internalPattern: ['@kit/'],
      groups: [
        'builtin',
        'external',
        'internal',
        'subpath',
        ['parent', 'sibling', 'index'],
        'style',
        'unknown',
      ],
    },
  });

  if (errors.length)
    throw new Error('Could not format ' + file + ': ' + JSON.stringify(errors));

  return code;
}

async function pluginSource(file, content) {
  const installed = content.replace(/@kit\/[a-z0-9-]+\b/g, (name) =>
    packages.has(name) ? name.replace('@kit/', '@kit/ui/plugins/') : name,
  );

  if (installed === content && !content.includes("'./money-input"))
    return content;

  const code = await formatSource(file, installed);

  return code.replace(/@kit\/ui\/plugins\/([a-z0-9-]+)\b/g, (name, id) =>
    packages.has('@kit/' + id) ? '@kit/' + id : name,
  );
}

export async function kitItem(kit, item) {
  if (!voidKits.has(kit)) return item;

  const files = await Promise.all(
    item.files.map(async (file) => {
      const content = kitSource(kit, file.target, file.content);

      return {
        ...file,
        content: /\.tsx?$/.test(file.target)
          ? await pluginSource(file.target, content)
          : content,
      };
    }),
  );

  return { ...item, files };
}

// The CLI installs under packages/ui, which already has a TypeScript setup. The
// workspace installer adds separate packages, so each one brings its own, keeps
// its @kit/<id> imports and documents the folder it was written to.
export async function workspaceFiles({ item, destination }) {
  const files = await Promise.all(
    item.files.map(async ({ target, content }) => {
      if (/\.tsx?$/.test(target))
        return { target, content: await formatSource(target, content) };

      if (target === destination + '/package.json') {
        const manifest = JSON.parse(content);

        manifest.devDependencies = {
          '@kit/tsconfig': 'workspace:*',
          ...manifest.devDependencies,
        };

        return { target, content: JSON.stringify(manifest, null, 2) + '\n' };
      }

      if (target === destination + '/README.md')
        return { target, content: workspaceReadme(item.name, content) };

      return { target, content };
    }),
  );

  const tsconfig = {
    extends: '@kit/tsconfig/isomorphic.json',
    compilerOptions: {
      jsx: 'react-jsx',
      tsBuildInfoFile: 'node_modules/.cache/tsbuildinfo.json',
    },
    include: ['src'],
  };

  const target = destination + '/tsconfig.json';

  const content = await formatSource(target, JSON.stringify(tsconfig, null, 2));

  return [...files, { target, content }];
}

function workspaceReadme(id, content) {
  const note =
    '> Installed as a workspace package in `packages/' +
    id +
    '`. Import from `@kit/' +
    id +
    '`. The `npx @makerkit/cli plugins add` command in this guide is the other way to install it and would add a second copy.';

  return content
    .replaceAll('packages/ui/src/plugins/', 'packages/')
    .replace(/^# .+\n/m, (heading) => heading + '\n' + note + '\n');
}
