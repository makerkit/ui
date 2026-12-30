import type { APIRoute } from 'astro';

import { demo } from '../../../../examples/calendar/server.mts';
import { handleAssignment } from '../../../../previews/entity-picker/assignment';
import { directory } from '../../../../previews/filters/service';

export const prerender = false;
export const ALL: APIRoute = async ({ params, request, url }) => {
  const name = params.demo;
  const assignment = name === 'assignment-demo';
  const headers = { 'cache-control': 'no-store' };

  try {
    if (request.method === 'GET') {
      if (name === 'filter-demo')
        return Response.json(directory(url.href), { headers });

      if (assignment) return await handleAssignment(request);
    }

    if (request.method !== 'POST' || (!assignment && name !== 'calendar-demo'))
      return new Response(null, { status: 404 });

    if (
      request.headers.get('origin') !== url.origin ||
      request.headers.get('content-type') !== 'application/json'
    )
      return new Response(null, { status: 403 });

    const length = Number(request.headers.get('content-length'));

    if (
      request.headers.has('content-length') &&
      (!Number.isSafeInteger(length) || length <= 0 || length > 65536)
    )
      return new Response(null, { status: 413 });

    const result = assignment
      ? await handleAssignment(request)
      : await demo(request, { maxSessions: 256, idleMs: 10 * 60_000 });

    result.headers.set('cache-control', 'no-store');
    return result;
  } catch {
    return Response.json(
      { error: 'Invalid example request' },
      { status: 400, headers },
    );
  }
};
