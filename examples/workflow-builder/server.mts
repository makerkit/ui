import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import type { Provider } from '@makerkit/workflows';

import type { SaveRequest } from '@kit/workflow-builder';

const source = new URL('./north.mts', import.meta.url);
source.search = new URL(import.meta.url).search;

const { openDatabase, studio } = (await import(
  source.href
)) as typeof import('./north.mts');

type Studio = Awaited<ReturnType<typeof studio>>;
const database = openDatabase();
const sessions = new Map<string, { tenant: string; app: Studio }>();
let runtime: Promise<{ provider: Provider }> | undefined;

async function start() {
  const worker = pathToFileURL(
    resolve(
      process.env.STACK_ROOT ?? '../../../../../stack',
      'libraries/workflows/test/local-worker.mjs',
    ),
  );

  worker.search = source.search;
  const { startWorker } = await import(worker.href);

  return startWorker(
    ({
      tenantId,
      runId,
      generation,
    }: {
      tenantId: string;
      runId: string;
      generation: number;
    }) => {
      const entry = Array.from(sessions.values()).find(
        (s) => s.tenant === tenantId,
      );

      if (!entry) throw Error('Expired workspace');
      return entry.app.client.tick(runId, generation);
    },
  );
}

type Body = {
  op: string;
  token: string;
  runId: string;
  key: string;
  budget: number;
  request: SaveRequest;
  node: string;
  cloud: boolean;
};
export async function demo(req: Request) {
  try {
    const raw = await req.text();
    if (raw.length > 300000) throw Error();

    const { op, token, runId, key, budget, request, node, cloud } = JSON.parse(
      raw,
    ) as Body;

    if (op === 'init') {
      const tenant = crypto.randomUUID();
      const session = crypto.randomUUID();

      const provider = cloud
        ? (await (runtime ??= start())).provider
        : undefined;

      const app = await studio(await database, tenant, provider);
      if (sessions.size >= 32) sessions.delete(sessions.keys().next().value!);
      sessions.set(session, { tenant, app });
      return Response.json({ token: session, ...(await app.data()) });
    }

    const { app } = sessions.get(token) ?? {};
    if (!app) throw Error();

    if (
      ['submit', 'simulate'].includes(op) &&
      (!Number.isFinite(budget) || budget < 0 || budget > 10000000)
    )
      throw Error();

    switch (op) {
      case 'save':
      case 'publish': {
        const { revision } = await app.write(op, request);
        return Response.json({ revision, ...(await app.data()) });
      }
      case 'recover':
        return Response.json({
          receipt: await app.client.recover(key),
          ...(await app.data()),
        });
      case 'simulate':
        return Response.json({
          run: await app.simulate(request.draft, budget),
        });
      case 'submit':
        await app.process(await app.submit(key, budget));
        break;
      case 'inspect':
        return Response.json({
          run: await app.project(await app.client.run(runId)),
        });
      case 'approved':
      case 'rejected':
        await app.decide(runId, node, op);
        await app.process(runId);
        break;
      case 'cancel':
      case 'retry':
        await app.client[op](runId);
        await app.process(runId);
        break;
      case 'refresh':
        await app.refresh();
        break;
      default:
        throw Error();
    }

    return Response.json(await app.data());
  } catch (err) {
    const code = (err as { code?: string })?.code;

    let message =
      'Unable to complete the request. Refresh or check the local Stack runtime.';

    if (code === 'LIMIT')
      message = 'Finish or cancel a pending run before retrying.';

    if (code === 'CONFLICT')
      message =
        'This revision has changed. Reload to review the latest version.';

    if (code === 'INVALID_DEFINITION')
      message = 'Check the CRM steps and supported recipients.';

    return Response.json({ message });
  }
}
