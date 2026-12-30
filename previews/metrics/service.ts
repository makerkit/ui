import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Only mounted in the local explorer. Keep the sibling SDK outside Next's module graph.
export async function handleMetrics(request: Request) {
  if (
    process.env.NODE_ENV !== 'development' ||
    request.method !== 'POST' ||
    request.headers.get('content-type') !== 'application/json' ||
    new URL(request.headers.get('origin') ?? 'http://invalid').host !==
      request.headers.get('host')
  )
    return new Response(null, { status: 403 });

  const url = pathToFileURL(
    resolve(process.cwd(), '../../../../examples/metrics/runtime.mjs'),
  ).href;

  const api = (await import(/* webpackIgnore: true */ url)) as {
    handle: (request: Request) => Promise<Response>;
  };

  return api.handle(request);
}
