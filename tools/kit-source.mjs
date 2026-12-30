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

async function pluginSource(file, content) {
  const installed = content.replace(/@kit\/[a-z0-9-]+\b/g, (name) =>
    packages.has(name) ? name.replace('@kit/', '@kit/ui/plugins/') : name,
  );

  if (installed === content && !content.includes("'./money-input"))
    return content;

  const { code, errors } = await format(file, installed, {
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
