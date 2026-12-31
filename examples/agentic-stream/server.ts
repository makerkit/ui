import { createServer } from 'vite-plus';

import { createApi } from './api.ts';

export async function startServer(port = 4217) {
  const api = createApi();

  const server = await createServer({
    root: import.meta.dirname,
    configFile: false,
    oxc: { jsx: { runtime: 'automatic' } },
    resolve: {
      tsconfigPaths: true,
      dedupe: ['react', 'react-dom', 'lucide-react'],
    },
    server: {
      host: '127.0.0.1',
      port,
      strictPort: true,
      cors: false,
      hmr: false,
    },
    plugins: [
      {
        name: 'checklist-api',
        configureServer(vite) {
          vite.middlewares.use((req, res, next) => {
            if (!req.url?.startsWith('/api/')) {
              next();
              return;
            }

            void api(req, res).catch(() => {
              if (!res.headersSent) res.writeHead(400);
              res.end();
            });
          });
        },
      },
    ],
  });

  await server.listen();
  return server;
}

if (import.meta.main) {
  const server = await startServer();
  server.printUrls();
}
