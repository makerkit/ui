import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Only mounted in the local explorer. Keep the sibling SDK outside Next's module graph.
export async function handleCalendar(request: Request) {
  if (
    process.env.NODE_ENV !== 'development' ||
    request.method !== 'POST' ||
    request.headers.get('content-type') !== 'application/json' ||
    new URL(request.headers.get('origin') ?? 'http://invalid').host !==
      request.headers.get('host')
  )
    return new Response(null, { status: 403 });

  const url = pathToFileURL(
    resolve(process.cwd(), '../../../../examples/calendar/runtime.mjs'),
  ).href;
  // Register the SDK mappings once. Reload the example on source edits
  // without restarting the shared development server.
  const runtime = new URL(url);
  runtime.searchParams.set('revision', String((await stat(runtime)).mtimeMs));

  const { sdkRevision } = (await import(
    /* webpackIgnore: true */ runtime.href
  )) as { sdkRevision: () => string };

  const server = new URL('./server.mts', url);
  server.searchParams.set('sdk', sdkRevision());
  server.searchParams.set('revision', String((await stat(server)).mtimeMs));

  const api = (await import(/* webpackIgnore: true */ server.href)) as {
    demo: (request: Request) => Promise<Response>;
  };

  return api.demo(request);
}
