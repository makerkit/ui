import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

import { components } from '../../tools/component.mjs';

// Use the public shadcn Base templates and their matching Nova styles. Never
// read the licensed development host or run an installer against the workspace.
const revision = '00d00f6a6c64c5854dcfa5be1351d9f00c57383c';

const upstream =
  'https://raw.githubusercontent.com/shadcn-ui/ui/' + revision + '/';

const output = new URL('./generated/', import.meta.url);

const cache = new URL(
  './node_modules/.cache/shadcn/' + revision + '/',
  import.meta.url,
);

async function source(path) {
  const file = new URL(path.split('/').at(-1), cache);
  if (existsSync(file)) return readFile(file, 'utf8');

  for (let n = 0; ; n++) {
    try {
      const response = await fetch(upstream + path, {
        signal: AbortSignal.timeout(20000),
      });

      if (!response.ok) throw Error(path + ': HTTP ' + response.status);
      const text = await response.text();
      const temp = new URL(file.href + '.' + process.pid);
      await writeFile(temp, text);
      await rename(temp, file);
      return text;
    } catch (error) {
      if (n === 2) throw error;
      await delay(500 * (n + 1));
    }
  }
}

// Base templates use registry paths and offer an icon for each supported
// library. Select Lucide while retaining the original JSX props.
function control(text) {
  const icons = new Set();

  const code = text
    .replaceAll('@/registry/bases/base/ui/', './')
    .replace(
      /<IconPlaceholder\s+lucide="(\w+)"(?:\s+(?:tabler|hugeicons|phosphor|remixicon)="\w+")+/g,
      (_, icon) => {
        icons.add(icon);
        return '<' + icon;
      },
    )
    .replace(
      'import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"',
      'import { ' + [...icons].join(', ') + ' } from "lucide-react"',
    );

  assert(!code.includes('IconPlaceholder') && !code.includes('from "@/'));
  return code;
}

export async function prepareControls() {
  await mkdir(cache, { recursive: true });
  await mkdir(output, { recursive: true });
  const base = 'apps/v4/registry/';
  // Field uses Label internally.
  const names = new Set([
    'label',
    ...components.flatMap((entry) => entry.uiExports),
  ]);

  const files = [...names].map(
    (name) => base + 'bases/base/ui/' + name + '.tsx',
  );

  files.push(base + 'styles/style-nova.css', 'LICENSE.md');

  async function worker() {
    for (let path = files.pop(); path; path = files.pop()) {
      const raw = await source(path);

      const file =
        path === 'LICENSE.md'
          ? new URL('../public/shadcn-license.txt', import.meta.url)
          : new URL(path.split('/').at(-1), output);

      const content = path.endsWith('.tsx') ? control(raw) : raw;

      if (!existsSync(file) || (await readFile(file, 'utf8')) !== content)
        await writeFile(file, content);
    }
  }

  await Promise.all(Array.from({ length: 6 }, worker));
}
