import assert from 'node:assert/strict';

import { createApprovals } from '@makerkit/approvals';
import {
  migrations,
  postgresApprovalsStore,
} from '@makerkit/approvals/postgres';
import {
  createForms,
  defineForm,
  type AcceptancePolicy,
} from '@makerkit/forms';
import { postgresFormsStore, migrateForms } from '@makerkit/forms-postgres';
import { createNotifications } from '@makerkit/notifications';
import { postgresNotificationsStore } from '@makerkit/notifications/postgres';
import { createTestNotifications } from '@makerkit/notifications/testing';
import { migrate, type SqlExecutor } from '@makerkit/stack-kit/sql';
import { fakeClock } from '@makerkit/stack-kit/testing';
import { createWorkflows } from '@makerkit/workflows';
import {
  postgresWorkflowsStore,
  migrations as workflows,
} from '@makerkit/workflows-postgres';

import { compileFilters } from '@kit/filters/model';
import {
  parseWorkflow,
  validateWorkflow,
  type Workflow,
  type Variable,
} from '@kit/workflow-builder/model';

import {
  crm,
  catalog,
  evaluate,
  sample,
  answers,
  predicate,
  purchase,
  vendor,
  fields,
  readCondition,
} from '../../previews/workflow-builder/domain.ts';

const clock = fakeClock('2027-01-10T10:00:00Z');
const db = await createTestNotifications({ clock });
const { executor } = db;

try {
  await migrateForms({ executor, tenantIdType: 'text' });
  await migrate({ executor, migrations });

  const notifications = createNotifications({
    store: postgresNotificationsStore(executor),
    clock,
  });

  const approvals = createApprovals({
    store: postgresApprovalsStore(executor),
    clock,
    definitions: {
      purchase: { decisions: ['approved', 'rejected'] },
      vendor: { decisions: ['approved', 'rejected', 'changes'] },
    },
    authorize: ({ actor, operation, target, approval }) =>
      actor.tenantId === 'north' &&
      (operation === 'request'
        ? actor.actorId === 'intake' &&
          ['compliance', 'procurement', 'manager'].includes(target ?? '')
        : approval?.assigneeId === actor.actorId ||
          (operation === 'read' && approval?.requestedBy === actor.actorId)),
  });

  const tenant = approvals.forTenant('north');
  const team = notifications.forTenant('north');
  const inbox = team.forRecipient('sarah');

  await executor.query(
    'CREATE TABLE published_flow (tenant text,revision text,body text NOT NULL,PRIMARY KEY(tenant,revision))',
    [],
  );

  await executor.query(
    'CREATE TABLE wf_run (tenant text,id text,revision text,primary key(tenant,id),foreign key(tenant,revision) references published_flow)',
    [],
  );

  await executor.query(
    'CREATE TABLE wf_effect (tenant text,id text,step text,kind text,recipient text,company text,PRIMARY KEY(tenant,id,step),FOREIGN KEY(tenant,id) REFERENCES wf_run)',
    [],
  );

  await executor.query(
    'CREATE TABLE wf_member (tenant text,actor text,role text,PRIMARY KEY(tenant,actor))',
    [],
  );

  await executor.query(
    "INSERT INTO wf_member VALUES ('north','sarah','sales'),('north','mei','sales'),('north','reviewer','review')",
    [],
  );

  async function publish(
    session: { tenant: string; admin: boolean },
    body: string,
  ) {
    if (!session.admin || session.tenant !== 'north') throw Error('Denied');
    const w = parseWorkflow(body);
    // This application accepts exactly its CRM recipe with editable filter, mapping and owner.
    if (
      w.id !== crm.id ||
      !w.revision ||
      validateWorkflow(w, catalog).length ||
      JSON.stringify(w.edges) !== JSON.stringify(crm.edges) ||
      w.nodes.length !== crm.nodes.length ||
      w.nodes.some((n, i) => {
        const base = crm.nodes[i]!;

        return (
          n.id !== base.id ||
          n.type !== base.type ||
          (!['map', 'condition', 'assign'].includes(n.type) &&
            JSON.stringify(n.config) !== JSON.stringify(base.config))
        );
      })
    )
      throw Error('Unsupported recipe');

    await executor.query('INSERT INTO published_flow VALUES ($1,$2,$3)', [
      session.tenant,
      w.revision,
      body,
    ]);
  }

  await executor.query(
    'CREATE TABLE wf_deal (tenant text,id text,name text NOT NULL,email text NOT NULL,company text NOT NULL,budget numeric NOT NULL,owner text,PRIMARY KEY(tenant,id),FOREIGN KEY(tenant,id) REFERENCES wf_run)',
    [],
  );

  await executor.query(
    "CREATE TABLE wf_task (tenant text,id text,step text,assignee text NOT NULL,title text NOT NULL,status text DEFAULT 'open',PRIMARY KEY(tenant,id,step),FOREIGN KEY(tenant,id) REFERENCES wf_run, FOREIGN KEY(tenant,assignee) REFERENCES wf_member)",
    [],
  );

  const session = { tenant: 'north', admin: true };

  await assert.rejects(
    publish({ ...session, tenant: 'south' }, JSON.stringify(crm)),
    /Denied/,
  );

  await assert.rejects(
    publish({ ...session, admin: false }, JSON.stringify(crm)),
    /Denied/,
  );

  await publish(session, JSON.stringify(crm));
  const changed: Workflow = structuredClone(crm);
  changed.revision = '2';
  changed.nodes[2]!.config = predicate('budget', '9000');

  changed.nodes[1]!.config.mapping = {
    ...(crm.nodes[1]!.config.mapping as object),
    company: {
      value: { kind: 'variable', source: 'form-0', field: 'project' },
    },
  };

  await publish(session, JSON.stringify(changed));
  await assert.rejects(publish(session, JSON.stringify(changed)));

  const policy = (version: number): AcceptancePolicy<SqlExecutor> => ({
    id: 'north-leads',
    version,
    async accept({ tenantId, submission, tx }) {
      const id = submission.ref.id;

      const { rows } = await tx.query<{ body: string }>(
        'SELECT body FROM published_flow WHERE tenant=$1 AND revision=$2 FOR SHARE',
        [tenantId, String(version)],
      );

      if (!rows[0]) throw Error('Workflow unavailable');
      const w = parseWorkflow(rows[0].body);

      const { effects } = evaluate(w, {
        ...sample,
        ...submission.answers,
      } as typeof sample);

      await tx.query('INSERT INTO wf_run VALUES ($1,$2,$3)', [
        tenantId,
        id,
        w.revision,
      ]);

      for (const { step, data, owner } of effects) {
        if (['form', 'condition', 'map'].includes(step.type)) continue;
        const recipient = owner || 'reviewer';

        if (['assign', 'review', 'notify', 'task'].includes(step.type)) {
          const allowed = await tx.query(
            'SELECT 1 FROM wf_member WHERE tenant=$1 AND actor=$2 AND role=$3 FOR SHARE',
            [tenantId, recipient, owner ? 'sales' : 'review'],
          );

          if (!allowed.rows.length) throw Error('Recipient unavailable');
        }

        if (step.type === 'review' || step.type === 'task') {
          const title =
            step.type === 'review'
              ? 'Review project enquiry'
              : step.config.title;

          if (typeof title !== 'string' || !title.trim())
            throw Error('Invalid task');

          await tx.query(
            'INSERT INTO wf_task (tenant,id,step,assignee,title) VALUES ($1,$2,$3,$4,$5)',
            [tenantId, id, step.id, recipient, title],
          );
        }

        if (step.type === 'deal')
          await tx.query(
            'INSERT INTO wf_deal(tenant,id,name,email,company,budget) VALUES ($1,$2,$3,$4,$5,$6)',
            [tenantId, id, data.name, data.email, data.company, data.budget],
          );

        if (step.type === 'assign') {
          const result = await tx.query(
            'UPDATE wf_deal SET owner=$3 WHERE tenant=$1 AND id=$2 RETURNING id',
            [tenantId, id, owner],
          );

          if (result.rows.length !== 1) throw Error('Missing deal');
        }

        await tx.query('INSERT INTO wf_effect VALUES ($1,$2,$3,$4,$5,$6)', [
          tenantId,
          id,
          step.id,
          step.type,
          step.type === 'deal' ? null : recipient,
          data.company,
        ]);

        if (step.type === 'notify')
          await notifications
            .forTenant(tenantId)
            .inTransaction(tx)
            .publish({
              key: id + '/' + step.id,
              recipientId: recipient,
              topic: 'leads',
              defaults: { inbox: true, email: true },
              title: 'New project enquiry',
              body: 'Open the authorized queue.',
            });
      }
    },
  });

  await migrate({ executor, migrations: workflows });

  const vendors = createWorkflows<null>({
    store: postgresWorkflowsStore(executor),
    actorId: 'intake',
    context: null,
    clock,
    authorize: ({ actor, workflowId }) =>
      actor.tenantId === 'north' && (!workflowId || workflowId === vendor.id),
    registry: catalog
      .filter((s) =>
        ['event', 'record', 'condition', 'approve', 'notify', 'task'].includes(
          s.type,
        ),
      )
      .map((s) => ({
        type: s.type,
        kind: s.kind,
        version: s.version,
        transactional: true,
        ...(s.fields ? { fields: s.fields } : {}),
        ...(s.ports ? { ports: s.ports } : {}),
        async execute({ input, config, step, runId, tx, now, executionKey }) {
          if (typeof input.id !== 'string') throw Error('Missing submission');
          const subjectId = input.id;

          switch (step.type) {
            case 'event':
              return { output: input };
            case 'record':
              return {}; // Forms has verified the required certificate.
            case 'condition': {
              const query = readCondition(config, [
                { id: 'international' } as Variable,
              ]);

              const match = compileFilters(fields, query, {
                zone: 'UTC',
                now: new Date(now),
              })({ ...sample, international: input.international === true });

              return { port: match ? 'yes' : 'no' };
            }
            case 'approve': {
              const assigneeId = config.reviewer;

              if (assigneeId !== 'procurement' && assigneeId !== 'compliance')
                throw Error('Reviewer unavailable');

              const { approval } = await tenant.inTransaction(tx!).request({
                type: 'vendor',
                subjectId,
                subjectVersion: '1',
                key: executionKey,
                actorId: 'intake',
                assigneeId,
              });

              await tx!.query('INSERT INTO wf_approval VALUES ($1,$2,$3,$4)', [
                'north',
                subjectId,
                approval.id,
                assigneeId,
              ]);

              return {
                wait: {
                  kind: 'approval',
                  subject: approval.id,
                  revision: approval.subjectVersion,
                  until: new Date(Date.parse(now) + 86400000).toISOString(),
                },
              };
            }
            case 'task':
              await tx!.query('INSERT INTO corrections VALUES ($1,$2)', [
                'north',
                subjectId,
              ]);

              return {};
            case 'notify':
              await team.inTransaction(tx!).publish({
                recipientId: 'vendor-fixture',
                topic: 'vendors',
                key: runId + '/' + step.id,
                title: 'Review complete',
                body: 'Check your vendor application.',
                defaults: { inbox: true, email: false },
              });

              return {};
            default:
              throw Error('Unknown step');
          }
        },
      })),
  }).forTenant('north');

  await vendors.publish({
    draft: { definition: vendor },
    key: 'vendor',
    expectedRevision: '',
  });

  const reviews: AcceptancePolicy<SqlExecutor> = {
    id: 'vendor-review',
    version: 1,
    async accept({ tenantId, tx, submission, previousSubmission }) {
      const international = submission.answers.international === true;
      assert.equal(tenantId, 'north');

      if (previousSubmission) {
        const { rows } = await tx.query(
          'SELECT 1 FROM corrections WHERE tenant=$1 AND id=$2 FOR UPDATE',
          [tenantId, previousSubmission.ref.id],
        );

        if (!rows.length) throw Error('Request a correction first');
      }

      const id = submission.ref.id;

      await vendors.inTransaction(tx).accept({
        key: id,
        type: 'event',
        version: 1,
        sourceId: id,
        input: { id, international },
        eventTime: clock.now().toISOString(),
      });
    },
  };

  await executor.query(
    'CREATE TABLE corrections(tenant text,id text,primary key(tenant,id))',
    [],
  );

  await executor.query(
    'CREATE TABLE wf_approval(tenant text,id text,approval text,reviewer text,primary key(tenant,id))',
    [],
  );

  const service = createForms({
    store: postgresFormsStore(executor, { tenantIdType: 'text' }),
    receiptSecret: crypto.randomUUID(),
    policies: [policy(1), policy(2), reviews],
  });

  const forms = service.forTenant('north'),
    visitor = forms.forCollector('visitor');

  const definition = defineForm({
    formatVersion: 1,
    fields: [
      { type: 'text', id: 'name', label: 'Full name', required: true },
      { type: 'email', id: 'email', label: 'Work email', required: true },
      { type: 'text', id: 'company', label: 'Company', required: true },
      { type: 'text', id: 'project', label: 'Project type', required: true },
      {
        type: 'number',
        id: 'budget',
        label: 'Estimated budget',
        required: true,
      },
      { type: 'date', id: 'date', label: 'Desired date', required: true },
      {
        type: 'text',
        id: 'description',
        label: 'Project description',
        required: true,
      },
    ],
  });

  async function launch(version: number) {
    const form = await forms.createForm({
      key: 'leads-' + version,
      definition,
      policy: { id: 'north-leads', version },
    });

    const published = await forms.publish({ form });

    return {
      form: published.ref,
      answers,
      intent: 'finalize',
      idempotencyKey: crypto.randomUUID(),
    } as const;
  }
  // Forms routing and checkpoints belong to the form itself and do not run the CRM recipe.
  const branching = await forms.createForm({
    key: 'form-routing',
    definition: defineForm({
      formatVersion: 2,
      outcomes: [
        { id: 'demo', label: 'Book a demo' },
        { id: 'followup', label: 'Follow up' },
      ],
      defaultOutcome: 'followup',
      steps: [
        {
          id: 'contact',
          checkpoint: true,
          fields: [
            { type: 'email', id: 'email', label: 'Work email', required: true },
          ],
        },
        {
          id: 'qualification',
          fields: [
            {
              type: 'boolean',
              id: 'ready',
              label: 'Ready for a demo?',
              required: true,
            },
          ],
          branches: [
            { when: { field: 'ready', equals: true }, to: { outcome: 'demo' } },
          ],
        },
      ],
    }),
  });

  const routing = await forms.publish({ form: branching });

  const checkpoint = await visitor.submit({
    intent: 'save',
    form: routing.ref,
    answers: { email: answers.email },
    checkpointStepId: 'contact',
    idempotencyKey: crypto.randomUUID(),
  });

  assert.equal(checkpoint.status, 'draft');

  const routed = await visitor.submit({
    intent: 'finalize',
    submission: checkpoint.submission,
    changes: { set: { ready: true } },
    idempotencyKey: crypto.randomUUID(),
  });

  assert.equal(routed.outcomeId, 'demo');

  assert.equal(
    (await executor.query('SELECT id FROM wf_run', [])).rows.length,
    0,
  );

  const first = await launch(1);

  const effects = async () =>
    (
      await executor.query<{
        kind: string;
        recipient: string;
        company: string;
        revision: string;
      }>(
        'SELECT kind, recipient, company,revision FROM wf_effect JOIN wf_run USING(tenant,id) WHERE tenant=$1',
        ['north'],
      )
    ).rows;

  await assert.rejects(
    visitor.submit({ ...first, answers: { ...answers, email: 'invalid' } }),
  );

  await assert.rejects(
    service.forTenant('south').forCollector('visitor').submit(first),
  );

  await assert.rejects(
    executor.transaction(async (tx) => {
      await forms.inTransaction(tx).forCollector('visitor').submit(first);

      assert.equal(
        await team.inTransaction(tx).forRecipient('sarah').unreadCount(),
        1,
      );

      throw Error('rollback');
    }),
    /rollback/,
  );

  assert.equal((await effects()).length, 0);
  assert.equal(await inbox.unreadCount(), 0);
  const receipt = await visitor.submit(first);
  assert.equal(receipt.status, 'finalized');
  assert.deepEqual(await visitor.submit(first), { ...receipt, replayed: true });

  assert.deepEqual(
    (await effects()).map((e) => e.kind).sort((a, b) => a.localeCompare(b)),
    ['assign', 'deal', 'notify', 'task'],
  );

  assert.equal(
    (await effects()).find((e) => e.kind === 'assign')?.recipient,
    'sarah',
  );

  assert.equal(await inbox.unreadCount(), 1);

  const deals = await executor.query<{
    owner: string;
    company: string;
    email: string;
  }>('SELECT owner,company,email FROM wf_deal WHERE tenant=$1', ['north']);

  assert.deepEqual(deals.rows, [
    { owner: 'sarah', company: answers.company, email: answers.email },
  ]);

  const notice = (await inbox.inbox()).items[0]!;
  assert.ok(!JSON.stringify(notice).includes(answers.email));

  for (const other of [
    team.forRecipient('mei'),
    notifications.forTenant('south').forRecipient('sarah'),
  ]) {
    assert.equal(await other.unreadCount(), 0);
    await assert.rejects(other.markRead(notice.id), { code: 'NOT_FOUND' });
  }

  let key = '';

  assert.equal(
    (
      await notifications.deliverNext(async (d) => {
        key = d.idempotencyKey;
        throw Error('offline');
      })
    ).status,
    'retry',
  );

  clock.advance(30000);

  assert.equal(
    (
      await notifications.deliverNext(async (d) =>
        assert.equal(d.idempotencyKey, key),
      )
    ).status,
    'done',
  );

  const second = await launch(2);
  await executor.query("DELETE FROM wf_member WHERE actor='reviewer'", []);
  await assert.rejects(visitor.submit(second));

  await executor.query(
    "INSERT INTO wf_member VALUES ('north','reviewer','review')",
    [],
  );

  const reviewed = await visitor.submit(second);

  assert.deepEqual(await visitor.submit(second), {
    ...reviewed,
    replayed: true,
  });

  assert.equal(await team.forRecipient('reviewer').unreadCount(), 1);

  assert.equal(
    (await effects()).filter(
      (e) =>
        e.kind === 'review' &&
        e.revision === '2' &&
        e.company === answers.project,
    ).length,
    1,
  );

  assert.equal(
    (await effects()).filter(
      (e) =>
        e.kind === 'deal' &&
        e.revision === '1' &&
        e.company === answers.company,
    ).length,
    1,
  );

  assert.equal((await visitor.submit(first)).replayed, true);
  assert.equal((await effects()).length, 6);

  assert.deepEqual(
    (
      await executor.query(
        "SELECT assignee,title FROM wf_task WHERE tenant=$1 AND status='open' ORDER BY assignee",
        ['north'],
      )
    ).rows,
    [
      { assignee: 'reviewer', title: 'Review project enquiry' },
      { assignee: 'sarah', title: 'Schedule a call' },
    ],
  );

  const vendorForm = await forms.createForm({
    key: 'vendor',
    policy: { id: reviews.id, version: 1 },
    definition: defineForm({
      formatVersion: 2,
      steps: [
        {
          id: 'company',
          fields: [
            { type: 'text', id: 'name', label: 'Legal name', required: true },
            {
              type: 'boolean',
              id: 'international',
              label: 'International vendor',
              required: true,
            },
          ],
        },
        {
          id: 'diligence',
          fields: [
            {
              type: 'text',
              id: 'certificate',
              label: 'Certificate reference',
              required: true,
              visibleWhen: { field: 'international', equals: true },
            },
          ],
        },
      ],
    }),
  });

  const publication = await forms.publish({ form: vendorForm });

  const application = {
    intent: 'finalize',
    form: publication.ref,
    answers: {
      international: true,
      name: 'North',
      certificate: 'verified-fixture',
    },
    idempotencyKey: crypto.randomUUID(),
  } as const;

  await assert.rejects(
    visitor.submit({
      ...application,
      answers: { international: true, name: 'North' },
    }),
  );

  const original = await visitor.submit(application);

  const amendment = {
    ...application,
    idempotencyKey: crypto.randomUUID(),
    amendsSubmissionId: original.submission.id,
    answers: { international: false, name: 'North' },
  };

  await assert.rejects(visitor.submit(amendment));

  async function lookup(id: string) {
    const row = (
      await executor.query<{ approval: string; reviewer: string }>(
        "SELECT * FROM wf_approval WHERE tenant='north' AND id=$1",
        [id],
      )
    ).rows[0]!;

    return tenant.get({
      type: 'vendor',
      subjectId: id,
      id: row.approval,
      actorId: row.reviewer,
    });
  }

  async function reviewVendor(
    id: string,
    actorId: string,
    decision: 'changes' | 'approved' | 'rejected',
  ) {
    const run = (await vendors.runs()).items.find((r) => r.triggerKey === id)!;
    assert.equal((await vendors.drive(run.id)).status, 'waiting');
    const waiting = await vendors.run(run.id);
    const pending = await lookup(id);
    assert.equal(pending?.assigneeId, actorId);

    await executor.transaction(async (tx) => {
      const result = await tenant.inTransaction(tx).decide({
        type: 'vendor',
        approvalId: pending!.id,
        subjectId: id,
        expectedRevision: pending!.revision,
        key: decision,
        decision,
        actorId,
      });

      if (result.status !== 'applied' || result.approval.decision !== decision)
        throw Error('Decision conflict');

      await vendors.inTransaction(tx).signal({
        runId: run.id,
        node: waiting.node,
        subject: result.approval.id,
        revision: result.approval.subjectVersion,
        port: decision,
      });
    });

    assert.equal((await vendors.drive(run.id)).status, 'completed');
  }

  await reviewVendor(original.submission.id, 'compliance', 'changes');
  const corrected = await visitor.submit(amendment);
  await reviewVendor(corrected.submission.id, 'procurement', 'approved');

  const refused = await visitor.submit({
    ...application,
    idempotencyKey: crypto.randomUUID(),
  });

  await reviewVendor(refused.submission.id, 'compliance', 'rejected');
  assert.equal(await team.forRecipient('vendor-fixture').unreadCount(), 2);
  const paused = evaluate(purchase, sample);
  assert.equal(paused.events.at(-1)?.status, 'waiting');

  const request = {
    type: 'purchase',
    subjectId: 'purchase-42',
    subjectVersion: purchase.revision,
    actorId: 'intake',
    assigneeId: 'manager',
    key: 'request-42',
  } as const;

  const { approval } = await tenant.request(request);
  assert.equal((await tenant.request(request)).status, 'duplicate');

  const decision = {
    ...request,
    actorId: 'manager',
    key: 'decision-42',
    approvalId: approval.id,
    expectedRevision: approval.revision,
    decision: 'approved',
  } as const;

  await assert.rejects(tenant.decide({ ...decision, actorId: 'outsider' }));

  await executor.query(
    'CREATE TABLE wf_resume(tenant text,approval text,revision text,step text,PRIMARY KEY(tenant,approval))',
    [],
  );

  async function decidePurchase() {
    return executor.transaction(async (tx) => {
      const result = await tenant.inTransaction(tx).decide(decision);
      if (result.status !== 'applied') return result.status;

      if (result.approval.subjectVersion !== purchase.revision)
        throw Error('Stale subject');

      const resumed = evaluate(purchase, {
        ...sample,
        decision: result.approval.decision!,
      });

      const next = resumed.effects.at(-1)!.step;
      assert.equal(next.type, 'notify');

      await tx.query('INSERT INTO wf_resume VALUES ($1,$2,$3,$4)', [
        'north',
        approval.id,
        purchase.revision,
        next.id,
      ]);

      return result.status;
    });
  }

  assert.equal(await decidePurchase(), 'applied');
  assert.equal(await decidePurchase(), 'duplicate');

  assert.equal(
    (await executor.query('SELECT step FROM wf_resume', [])).rows.length,
    1,
  );

  console.log(
    'PGlite passed · Forms rollback and replay, pinned CRM branches and mapping, scoped notification retry, vendor amendment and purchase approval',
  );
} finally {
  await db.close();
}
