import { createRequire } from 'node:module';
import { resolve } from 'node:path';

import node from '@astrojs/node';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

import { components } from '../tools/component.mjs';

const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, '..');
const host = resolve(root, 'hosts/next-supabase/packages/ui');
const stack = process.env.STACK_ROOT || resolve(root, '../stack');
const booking = resolve(stack, 'libraries/booking/packages/booking');
const aliases = [];
function addExports(dir, allowed) {
  const pkg = require(resolve(dir, 'package.json'));
  for (const [path, entry] of Object.entries(pkg.exports)) {
    if (allowed && !allowed.has(path)) continue;
    const name = pkg.name + path.slice(1);
    aliases.push({
      find: name,
      replacement: resolve(
        dir,
        typeof entry === 'string' ? entry : entry.default,
      ),
    });
  }
}
addExports(
  host,
  new Set([
    ...components.flatMap((c) => c.uiExports.map((name) => './' + name)),
    './sonner',
  ]),
);
for (const c of components) addExports(resolve(root, c.source));
addExports(booking, new Set(['.', './memory']));
aliases.sort((a, b) => b.find.length - a.find.length);

export default defineConfig({
  site: 'https://ui.makerkit.dev',
  security: {
    allowedDomains: [
      { protocol: 'https', hostname: 'ui.makerkit.dev' },
      { protocol: 'http', hostname: '127.0.0.1' },
      { protocol: 'http', hostname: 'localhost' },
    ],
  },
  adapter: node({ mode: 'standalone', bodySizeLimit: 65536 }),
  integrations: [react()],
  devToolbar: { enabled: false },
  vite: {
    define: {
      'process.env.NEXT_PUBLIC_MAKERKIT_UI_SITE': JSON.stringify('true'),
    },
    plugins: [tailwindcss()],
    resolve: {
      tsconfigPaths: false,
      alias: aliases,
      dedupe: ['react', 'react-dom', 'lucide-react', 'recharts'],
    },
    server: { fs: { allow: [root, resolve(stack, 'libraries/booking')] } },
    ssr: {
      noExternal: [/^@makerkit\/booking/, 'temporal-polyfill', 'temporal-spec'],
    },
  },
});
