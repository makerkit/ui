import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
export async function handleWorkflows(request: Request) {
  if (
    process.env.NODE_ENV !== 'development' ||
    request.method !== 'POST' ||
    request.headers.get('content-type') !== 'application/json' ||
    new URL(request.headers.get('origin') ?? 'http://invalid').host !==
      request.headers.get('host')
  )
    return new Response(null, { status: 403 });

  const url = pathToFileURL(
    resolve(process.cwd(), '../../../../examples/workflow-builder/runtime.mjs'),
  );

  await import(/* webpackIgnore: true */ url.href);
  const server = new URL('./server.mts', url);
  const source = new URL('./north.mts', url);
  server.searchParams.set('source', String((await stat(source)).mtimeMs));
  server.searchParams.set('server', String((await stat(server)).mtimeMs));

  const api = (await import(/* webpackIgnore: true */ server.href)) as {
    demo: (req: Request) => Promise<Response>;
  };

  return api.demo(request);
}
