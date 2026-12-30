import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

import node from '@astrojs/node';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

import { formStudioEnabled } from '../tools/component.mjs';
import { prepareControls } from './ui/prepare.mjs';

const root = resolve(import.meta.dirname, '..');

export default defineConfig({
  site: 'https://ui.makerkit.dev',
  security: {
    allowedDomains: [
      { protocol: 'https', hostname: 'ui.makerkit.dev' },
      { protocol: 'http', hostname: '127.0.0.1' },
      { protocol: 'http', hostname: 'localhost' },
    ],
  },
  adapter:
    process.env.VERCEL === '1'
      ? vercel()
      : node({ mode: 'standalone', bodySizeLimit: 65536 }),
  integrations: [
    react(),
    {
      name: 'makerkit-registries',
      hooks: {
        'astro:config:setup': async ({ command }) => {
          await prepareControls();
          if (command !== 'build' && command !== 'dev') return;

          for (const args of [['--shadcn', '--site'], ['--site-kits']]) {
            execFileSync(process.execPath, ['tools/registry.mjs', ...args], {
              cwd: root,
              stdio: 'inherit',
            });
          }
        },
      },
    },
  ],
  devToolbar: { enabled: false },
  vite: {
    // Apply the site config to shared previews and component sources too.
    tsconfig: './tsconfig.json',
    define: {
      'process.env.NEXT_PUBLIC_ENABLE_FORM_STUDIO': JSON.stringify(
        String(formStudioEnabled),
      ),
      'process.env.NEXT_PUBLIC_MAKERKIT_UI_SITE': JSON.stringify('true'),
    },
    plugins: [tailwindcss()],
    resolve: {
      tsconfigPaths: false,
      dedupe: ['react', 'react-dom', 'lucide-react', 'recharts'],
    },
    server: { fs: { allow: [root] } },
    ssr: {
      noExternal: [/^@makerkit\/booking/, 'temporal-polyfill', 'temporal-spec'],
    },
  },
});
