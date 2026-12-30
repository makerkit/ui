import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

import type { Provider } from '@makerkit/workflows';
import {
  validateWorkflow as validateStack,
  transition,
} from '@makerkit/workflows-core';

import type { WorkflowRun } from '@kit/workflow-builder';
import { validateWorkflow } from '@kit/workflow-builder/model';

import { approvalFixture } from '../../components/workflow-builder/tests/approval.ts';
import {
  predicate,
  resource,
  fromResource,
  catalog,
} from '../../previews/workflow-builder/domain.ts';
import { studio, openDatabase } from './north.mts';
for (const withFallback of [false, true]) {
  const { workflow, steps } = approvalFixture(withFallback);
  const expected = withFallback ? 0 : 1;
  assert.equal(validateStack(workflow, steps).length, expected);
  assert.equal(validateWorkflow(workflow, steps).length, expected);
}

const db = await openDatabase();

const sequence = (r: WorkflowRun) =>
  r.events.filter((e) => e.status === 'completed').map((e) => e.node);

try {
  const machine = fromResource(resource);

  const states = catalog
    .filter((s) => s.kind === 'state')
    .map(({ type, kind, version }) => ({ type, kind, version }));

  assert.deepEqual(validateStack(machine, states), []);

  assert.equal(
    transition(
      machine,
      'proposal',
      'proposal-qualified',
      (permission) => permission === 'update',
    ),
    'qualified',
  );

  const app = await studio(db, 'north');
  const south = await studio(db, 'south');
  const { draft } = await app.data();
  const preview = await app.simulate(draft, 7500);
  await assert.rejects(app.submit('first', 7500, true), /rollback/);
  assert.equal((await app.data()).runs.length, 0);
  assert.equal((await app.client.commands('pending')).items.length, 0);
  const first = await app.submit('first', 7500);
  await assert.rejects(south.client.run(first));
  assert.equal((await app.process(first)).wait?.kind, 'timer');
  assert.equal((await app.data()).runs[0]?.company, 'Juniper');
  assert.equal(await app.submit('first', 7500), first);
  const secondDraft = structuredClone(draft);
  const nodes = secondDraft.definition.nodes;

  nodes[1]!.config.mapping = {
    ...(nodes[1]!.config.mapping as object),
    company: {
      value: { kind: 'variable', source: 'form-0', field: 'project' },
    },
  };

  nodes[2]!.config = predicate('budget', '9000');

  const request = {
    draft: secondDraft,
    expectedRevision: '1',
    requestId: 'change',
    scopeKey: 'north',
  };

  const result = await app.write('publish', request);
  assert.deepEqual(await app.client.recover('change'), result);
  assert.deepEqual(await app.write('publish', request), result);
  await assert.rejects(app.write('save', { ...request, requestId: 'stale' }));
  assert.equal((await app.client.version('crm', '1')).definition.revision, '1');
  const other = await app.submit('second', 7500);
  assert.equal((await app.process(other)).wait?.kind, 'approval');
  await assert.rejects(app.decide(other, 'approve-10', 'approved', 'guest'));
  await assert.rejects(south.decide(other, 'approve-10', 'approved'));
  const simulated = await app.simulate(secondDraft, 7500);

  assert.deepEqual(
    sequence(await app.project(await app.client.run(other))),
    sequence(simulated),
  );

  await app.decide(other, 'approve-10', 'approved');
  await app.decide(other, 'approve-10', 'approved');
  await assert.rejects(app.decide(other, 'approve-10', 'rejected'));
  assert.equal((await app.process(other)).status, 'completed');
  const high = await app.submit('third', 12000);
  await app.process(high);
  assert.equal((await app.data()).runs[0]?.company, 'Campaign');
  await db.executor.query('UPDATE deals SET open=false WHERE run=$1', [high]);
  await sleep(1250);

  assert.deepEqual(
    sequence(await app.project(await app.process(first))),
    sequence(preview),
  );

  await app.process(high);
  assert.equal(await app.submit('first', 7500), first);
  const runs = (await app.data()).runs;

  assert.deepEqual(
    runs.map((r) => r.tasks),
    [0, 2, 1],
  );

  assert.equal(await app.team.forRecipient('sarah').unreadCount(), 2);
  assert.equal(await app.team.forRecipient('reviewer').unreadCount(), 1);

  if (process.argv.includes('--cloudflare')) {
    const workerPath = pathToFileURL(
      resolve(
        process.env.STACK_ROOT ?? '../stack',
        'libraries/workflows/test/local-worker.mjs',
      ),
    ).href;

    const { startWorker } = await import(workerPath);
    let remote: Awaited<ReturnType<typeof studio>>;

    const worker: { provider: Provider; close: () => Promise<void> } =
      await startWorker(
        ({
          tenantId,
          runId,
          generation,
        }: {
          tenantId: string;
          runId: string;
          generation: number;
        }) => {
          assert.equal(tenantId, 'remote');
          return remote.client.tick(runId, generation);
        },
      );

    try {
      remote = await studio(db, 'remote', worker.provider);

      async function waitFor(runId: string, want: string) {
        for (let i = 0; i < 150; i++) {
          const run = await remote.client.run(runId);
          if (run.status === want) return remote.project(run);
          if (run.status === 'failed') throw Error(run.error);
          await sleep(100);
        }

        throw Error('Timed out waiting for ' + want);
      }

      await assert.rejects(remote.submit('rollback', 7500, true));
      assert.equal((await remote.client.commands('pending')).items.length, 0);
      const live = await remote.submit('first', 7500);
      assert.equal((await remote.client.commands('pending')).items.length, 1);
      await remote.process(live);
      await remote.write('publish', request);
      const review = await remote.submit('second', 7500);
      await remote.process(review);

      assert.deepEqual(
        sequence(await waitFor(review, 'waiting')),
        sequence(simulated),
      );

      await remote.decide(review, 'approve-10', 'approved');
      await remote.process(review);

      assert.deepEqual(
        sequence(await waitFor(review, 'completed')),
        sequence(await app.project(await app.client.run(other))),
      );

      assert.deepEqual(
        sequence(await waitFor(live, 'completed')),
        sequence(preview),
      );

      assert.equal(await remote.submit('first', 7500), live);
      const updated = structuredClone(secondDraft);

      const map = updated.definition.nodes[1]!.config.mapping as Record<
        string,
        Record<string, string>
      >;

      map.company!.transform = 'upper';
      const flow = updated.definition;

      flow.nodes.push({
        id: 'extra',
        type: 'task',
        name: 'Second follow-up',
        version: 1,
        config: { title: 'Discuss scope' },
      });

      flow.edges.push({
        id: 'more',
        source: 'task-6',
        target: 'extra',
        output: 'out',
        input: 'in',
      });

      const expected = await remote.simulate(updated, 10500);

      await remote.write('publish', {
        ...request,
        draft: updated,
        requestId: 'add',
        expectedRevision: '2',
      });

      const third = await remote.submit('third', 10500);
      await remote.process(third);
      const result = await waitFor(third, 'completed');
      assert.deepEqual(sequence(result), sequence(expected));

      const mapped = (r: WorkflowRun) =>
        r.events.find((e) => e.node === 'map-1')?.output;

      assert.equal(mapped(result), mapped(expected));
      assert.equal(mapped(result), 'Organization · CAMPAIGN');
      const { runs: actual } = await remote.data();

      assert.deepEqual(
        actual.map((r) => [r.revision, r.tasks, r.company]),
        [
          ['3', 2, 'CAMPAIGN'],
          ['2', 2, null],
          ['1', 1, 'Juniper'],
        ],
      );

      assert.equal(await remote.team.forRecipient('sarah').unreadCount(), 2);

      console.log(
        'Cloudflare conformance passed · 3 revisions, mapped output, additional action, wait and approval continuation',
      );
    } finally {
      await worker.close();
    }
  }

  const pending: string[] = [];

  for (let i = 0; i < 12; i++) {
    const id = await south.submit('approval-' + i, 100);
    pending.push(id);
    assert.equal((await south.process(id)).wait?.kind, 'approval');
  }

  await assert.rejects(south.submit('over-limit', 100));
  const queue = await south.data();
  assert.equal(queue.runs.length, 12);
  assert.ok(queue.runs.some((r) => r.id === pending[0]));
  await south.decide(pending[0]!, 'approve-10', 'rejected');
  await south.refresh();
  assert.equal((await south.client.run(pending[0]!)).status, 'completed');
  assert.ok(await south.submit('over-limit', 100));
  const current = (await app.data()).draft;
  assert.deepEqual((await app.simulate(current, 7500)).snapshot, current);
  app.setWrite(false);
  await assert.rejects(app.submit('restricted', 7500));
  assert.equal((await app.data()).runs.length, 3);

  console.log(
    'North Studio passed · simulation parity, pinned delay, closed deal suppression, edits, approvals, tenant denial, rollback, replay, actual inbox counts',
  );
} finally {
  await db.close();
}
