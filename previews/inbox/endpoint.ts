// Test fixture only. The server process supplies this path, never the request.
export async function handleInbox(req: Request) {
  const source = process.env.MAKERKIT_INBOX_DEMO;

  if (
    process.env.NODE_ENV !== 'development' ||
    !source ||
    req.method !== 'POST' ||
    req.headers.get('content-type') !== 'application/json' ||
    req.headers.get('sec-fetch-site') !== 'same-origin'
  )
    return new Response(null, { status: 404 });

  try {
    const text = await req.text();
    if (text.length > 8192) return new Response(null, { status: 413 });
    const load = process.getBuiltinModule('node:module')!.createRequire(source);

    const demo = load(source) as {
      request: (input: unknown) => Promise<unknown>;
    };

    return Response.json(await demo.request(JSON.parse(text)));
  } catch {
    return Response.json(
      { error: 'Unable to confirm the operation' },
      { status: 400 },
    );
  }
}
