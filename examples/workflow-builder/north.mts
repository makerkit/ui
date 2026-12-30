import { createApprovals } from '@makerkit/approvals';
import {
  postgresApprovalsStore,
  migrations as approvalTables,
} from '@makerkit/approvals/postgres';
import {
  createForms,
  defineForm,
  type AcceptancePolicy,
} from '@makerkit/forms';
import { migrateForms, postgresFormsStore } from '@makerkit/forms-postgres';
import { createNotifications } from '@makerkit/notifications';
import {
  postgresNotificationsStore,
  migrations as notificationTables,
} from '@makerkit/notifications/postgres';
import { migrate, type SqlExecutor } from '@makerkit/stack-kit/sql';
import {
  createWorkflows,
  type Action,
  type Invocation,
  type Data,
  type Run,
  type WorkflowsClient,
  type Version,
  type Provider,
  type Workflow,
} from '@makerkit/workflows';
import { fail, parseWorkflow as parseStack } from '@makerkit/workflows-core';
import { createTestWorkflows, testWorkflow } from '@makerkit/workflows-testing';

import { compileFilters } from '@kit/filters/model';
import type { WorkflowRun, SaveRequest } from '@kit/workflow-builder';
import {
  arrange,
  parseWorkflow,
  validateWorkflow,
  type Draft,
  type Variable,
  type Workflow as EditorWorkflow,
} from '@kit/workflow-builder/model';

import {
  crm,
  catalog,
  targets,
  operations,
  fields,
  readCondition,
  answers,
  sample,
  type Sample,
} from '../../previews/workflow-builder/domain.ts';

type App = { tenant: string };

const allowed = [
  'form',
  'map',
  'condition',
  'deal',
  'assign',
  'notify',
  'review',
  'approve',
  'task',
  'delay',
  'end',
];
export function initialGraph() {
  const w = structuredClone(crm);

  const add = (
    type: string,
    name: string,
    after: string,
    output = 'out',
    config: Data = {},
  ) => {
    const node = {
      type,
      id: type + '-' + w.nodes.length,
      version: 1,
      name,
      config,
    };

    const exit = w.edges.find((e) => e.source === after && e.output === output);

    if (exit) {
      exit.source = node.id;
      exit.output = 'out';
    }

    w.nodes.push(node);

    w.edges.push({
      id: 'e' + w.edges.length,
      source: after,
      target: node.id,
      input: 'in',
      output,
    });

    return node.id;
  };

  add('delay', 'Wait for follow-up', 'notify-5', 'out', {
    time: '09:00',
    zone: 'UTC',
    days: 3,
  });

  const review = add('approve', 'Manager review', 'notify-8', 'out', {
    reviewer: 'manager',
    amendment: false,
  });

  add('task', 'Contact lead', review, 'approved', { title: 'Contact lead' });
  add('end', 'Declined', review, 'rejected');
  return w;
}
function editorDraft(version: Version): Draft {
  const definition: EditorWorkflow = version.definition;

  return {
    definition,
    layout: (version.layout as Draft['layout']) ?? arrange(definition),
  };
}

function checked(w: Workflow) {
  const editor: EditorWorkflow = parseWorkflow(JSON.stringify(w));
  const issues = validateWorkflow(editor, catalog);
  return issues.map((i) => ({ ...i, code: 'editor' }));
}

const form = defineForm({
  formatVersion: 1,
  fields: [
    { type: 'text', id: 'name', label: 'Full name', required: true },
    { type: 'email', id: 'email', label: 'Work email', required: true },
    { type: 'text', id: 'company', label: 'Company', required: true },
    { type: 'text', id: 'project', label: 'Project type', required: true },
    { type: 'number', id: 'budget', label: 'Estimated budget', required: true },
    { type: 'date', id: 'date', label: 'Desired date', required: true },
    { type: 'text', id: 'description', label: 'Description', required: true },
  ],
});
export async function openDatabase() {
  const db = await createTestWorkflows();

  try {
    const { executor } = db;
    await migrateForms({ executor, tenantIdType: 'text' });

    for (const migrations of [approvalTables, notificationTables])
      await migrate({ executor, migrations });

    await executor.query(
      `
 CREATE TABLE members(tenant text,actor text,role text,PRIMARY KEY(tenant,actor));
 CREATE TABLE deals(tenant text,run text,company text NOT NULL,owner text,open boolean DEFAULT true,PRIMARY KEY(tenant,run),FOREIGN KEY(tenant,owner) REFERENCES members);
 CREATE TABLE tasks(tenant text,run text,node text,kind text,title text,PRIMARY KEY(tenant,run,node));
 CREATE TABLE submissions(tenant text,submission text,run text,PRIMARY KEY(tenant,submission));
 CREATE TABLE usage(tenant text,run text,status text,PRIMARY KEY(tenant,run));
 CREATE TABLE decisions(tenant text,run text,node text,approval text,revision integer,version text,PRIMARY KEY(tenant,run,node));
 `,
      [],
    );

    return db;
  } catch (e) {
    await db.close();
    throw e;
  }
}
type Database = Awaited<ReturnType<typeof openDatabase>>;
export async function studio(
  db: Database,
  tenant: string,
  provider?: Provider,
) {
  const { executor } = db;

  const team = createNotifications({
    store: postgresNotificationsStore(executor),
  }).forTenant(tenant);

  const approvals = createApprovals({
    store: postgresApprovalsStore(executor),
    definitions: { lead: { decisions: ['approved', 'rejected'] } },
    authorize: ({ actor, operation, approval, target }) =>
      actor.tenantId === tenant &&
      (operation === 'request'
        ? actor.actorId === 'intake' && target === 'manager'
        : approval?.assigneeId === actor.actorId),
  }).forTenant(tenant);

  await executor.query(
    "INSERT INTO members VALUES ($1,'sarah','sales'),($1,'mei','sales'),($1,'reviewer','review'),($1,'manager','review')",
    [tenant],
  );

  let writable = true;
  // Use a deliberately accelerated timer for the interactive preview.
  const pure = (req: Invocation<App>) => {
    const { config, step, input, values } = req;

    switch (step.type) {
      case 'form':
        return { output: input };
      case 'map':
        return { output: { ...input, mapped: true } };
      case 'condition': {
        const mapped = Object.values(values).find((v) => v.mapped === true);

        const query = readCondition(
          config,
          fields.map((f) => ({
            ...f,
            source: 'form',
            sourceName: 'Form',
          })) as Variable[],
        );

        const yes = compileFilters(fields, query, {
          zone: 'UTC',
          now: new Date(req.eventTime),
        })({ ...sample, ...input, ...mapped } as Sample);

        return { port: yes ? 'yes' : 'no' };
      }
      case 'delay':
        return {
          wait: {
            kind: 'timer' as const,
            relative: true,
            until: new Date(
              Date.parse(req.now) + Number(config.days ?? 1) * 400,
            ).toISOString(),
          },
        };
      case 'approve':
        return {
          wait: {
            kind: 'approval' as const,
            subject: req.runId,
            revision: '1',
            until: new Date(Date.parse(req.now) + 86400000).toISOString(),
          },
        };
      default:
        return {};
    }
  };

  const registry: Action<App>[] = catalog
    .filter((s) => allowed.includes(s.type))
    .map((s) => ({
      type: s.type,
      version: s.version,
      kind: s.kind,
      capability: 'crm.' + s.type,
      transactional: true,
      ...(s.ports ? { ports: s.ports } : {}),
      ...(s.fields ? { fields: s.fields } : {}),
      ...(s.type === 'map'
        ? { destinations: targets, transforms: operations }
        : {}),
      simulate: pure,
      async execute(req) {
        const { runId, step, config, values } = req;
        const tx = req.tx ?? fail('INVALID_INPUT');
        const args = [tenant, runId];

        switch (step.type) {
          case 'deal': {
            const mapped = Object.values(values).find((v) => v.mapped === true);
            if (!mapped) fail('PERMANENT');

            await tx.query(
              'INSERT INTO deals(tenant,run,company) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
              [...args, mapped.company],
            );

            return {
              output: {
                dealId: runId,
                link: 'https://crm.example.test/deals/' + runId,
              },
            };
          }
          case 'assign': {
            const result = await tx.query(
              "UPDATE deals SET owner=$3 WHERE tenant=$1 AND run=$2 AND EXISTS(SELECT 1 FROM members WHERE tenant=$1 AND role='sales' AND actor=$3 FOR SHARE) RETURNING owner",
              [...args, config.owner],
            );

            if (!result.rows.length) fail('PERMANENT');
            return {};
          }
          case 'task':
          case 'review': {
            const deal = await tx.query<{ open: boolean }>(
              'SELECT open FROM deals WHERE tenant=$1 AND run=$2 FOR UPDATE',
              args,
            );

            if (deal.rows[0]?.open === false)
              return { output: { suppressed: true } };

            await tx.query(
              'INSERT INTO tasks VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
              [...args, step.id, step.type, config.title ?? 'Review enquiry'],
            );

            return {};
          }
          case 'notify': {
            const result = await tx.query<{ actor: string }>(
              `SELECT actor FROM members WHERE tenant=$1 AND actor=CASE WHEN $3 THEN 'reviewer' ELSE (SELECT owner FROM deals WHERE tenant=$1 AND run=$2) END FOR SHARE`,
              [...args, config.audience === 'Reviewer'],
            );

            const recipientId = result.rows[0]?.actor ?? fail('PERMANENT');

            await team.inTransaction(tx).publish({
              key: runId + '/' + step.id,
              recipientId,
              topic: 'leads',
              defaults: { inbox: true, email: false },
              title: 'New project enquiry',
              body: 'Open your authorized queue.',
            });

            return {};
          }
          case 'approve': {
            const { approval } = await approvals.inTransaction(tx).request({
              type: 'lead',
              subjectId: runId,
              subjectVersion: '1',
              key: step.id,
              actorId: 'intake',
              assigneeId: 'manager',
            });

            await tx.query('INSERT INTO decisions VALUES ($1,$2,$3,$4,$5,$6)', [
              ...args,
              step.id,
              approval.id,
              approval.revision,
              approval.subjectVersion,
            ]);

            break;
          }
        }

        return pure(req);
      },
    }));

  const summarize = ({ output }: { output: Data }) =>
    output.mapped === true && typeof output.company === 'string'
      ? { output: 'Organization · ' + output.company }
      : {};

  const engine = createWorkflows({
    summarize,
    store: db.store,
    context: { tenant },
    registry,
    actorId: 'ada',
    provider: provider?.name ?? 'local',
    limits: { steps: 40, concurrent: 12, workflows: 1, delayMs: 86400000 },
    authorize: ({ actor, operation, step, workflowId }) =>
      actor.tenantId === tenant &&
      (!workflowId || workflowId === 'crm') &&
      (writable || ['read', 'list'].includes(operation)) &&
      (!step || allowed.includes(step.type)),
    validate(w) {
      const issues = checked(w);
      const byId = new Map(w.nodes.map((n) => [n.id, n]));
      const parent = new Map(w.edges.map((e) => [e.target, e.source]));

      for (const step of w.nodes) {
        const ancestors: string[] = [];
        let current = step.id;

        while (parent.has(current) && ancestors.length < w.nodes.length) {
          current = parent.get(current)!;
          ancestors.push(byId.get(current)!.type);
        }

        if (
          (step.type === 'deal' && !ancestors.includes('map')) ||
          (step.type === 'assign' && !ancestors.includes('deal')) ||
          (step.type === 'notify' &&
            step.config.audience === 'Sales owner' &&
            !ancestors.includes('assign')) ||
          (['deal', 'map'].includes(step.type) && ancestors.includes(step.type))
        ) {
          issues.push({
            code: 'dependency',
            message:
              'Map the submission, create a deal and assign an owner before notifying sales.',
            severity: 'error',
            node: step.id,
          });
        }
      }

      if (
        w.id !== 'crm' ||
        w.mode !== 'automation' ||
        w.nodes.some(
          (n) =>
            (n.type === 'approve' &&
              (n.config.amendment !== false ||
                n.config.reviewer !== 'manager')) ||
            (n.type === 'notify' &&
              !['Sales owner', 'Reviewer'].includes(
                typeof n.config.audience === 'string' ? n.config.audience : '',
              )) ||
            (n.type === 'delay' &&
              (!Number.isInteger(n.config.days ?? 1) ||
                Number(n.config.days ?? 1) < 1 ||
                Number(n.config.days ?? 1) > 30)),
        )
      )
        issues.push({
          code: 'unsupported',
          message: 'Use the supported CRM capabilities',
          severity: 'error',
        });

      return issues;
    },
    async quota({ runId, tx, status }) {
      await tx!.query(
        'INSERT INTO usage VALUES ($1,$2,$3) ON CONFLICT(tenant,run) DO UPDATE SET status=excluded.status',
        [tenant, runId, status],
      );
    },
  });

  const client = engine.forTenant(tenant);

  const policy: AcceptancePolicy<SqlExecutor> = {
    id: 'leads',
    version: 1,
    async accept({ tenantId, submission, tx }) {
      if (tenantId !== tenant) fail('NOT_FOUND');
      const sourceId = submission.ref.id;

      const [run] = await client.inTransaction(tx).accept({
        key: sourceId,
        sourceId,
        type: 'form',
        version: 1,
        eventTime: new Date().toISOString(),
        input: submission.answers as Data,
      });

      if (!run) fail('CONFLICT');

      await tx.query('INSERT INTO submissions VALUES ($1,$2,$3)', [
        tenant,
        sourceId,
        run,
      ]);
    },
  };

  const forms = createForms({
    store: postgresFormsStore(executor, { tenantIdType: 'text' }),
    policies: [policy],
    receiptSecret: crypto.randomUUID(),
  }).forTenant(tenant);

  const publication = await forms.publish({
    form: await forms.createForm({
      key: 'project',
      definition: form,
      policy: { id: 'leads', version: 1 },
    }),
  });

  const start = initialGraph();

  await client.publish({
    draft: { definition: start, layout: arrange(start) },
    key: 'initial',
    expectedRevision: '',
  });

  async function submit(key: string, budget: number, rollback = false) {
    const request = {
      form: publication.ref,
      answers: { ...answers, budget },
      idempotencyKey: key,
      intent: 'finalize',
    } as const;

    const receipt = await executor.transaction(async (tx) => {
      const result = await forms
        .inTransaction(tx)
        .forCollector('guest')
        .submit(request);

      if (rollback) throw Error('rollback');
      return result;
    });

    if (receipt.status !== 'finalized') fail('INVALID_INPUT');

    const result = await executor.query<{ run: string }>(
      'SELECT run FROM submissions WHERE tenant=$1 AND submission=$2',
      [tenant, receipt.submission.id],
    );

    return result.rows[0]!.run;
  }

  async function decide(
    runId: string,
    node: string,
    decision: 'approved' | 'rejected',
    actorId = 'manager',
  ) {
    if (!['approved', 'rejected'].includes(decision)) fail('INVALID_INPUT');

    return executor.transaction(async (tx) => {
      const row =
        (
          await tx.query<{
            approval: string;
            revision: number;
            version: string;
          }>(
            'SELECT * FROM decisions WHERE tenant=$1 AND run=$2 AND node=$3 FOR UPDATE',
            [tenant, runId, node],
          )
        ).rows[0] ?? fail('NOT_FOUND');

      const result = await approvals.inTransaction(tx).decide({
        type: 'lead',
        subjectId: runId,
        approvalId: row.approval,
        actorId,
        expectedRevision: row.revision,
        decision,
        key: node + '-' + decision,
      });

      if (
        result.status === 'stale' ||
        result.approval.subjectVersion !== row.version ||
        result.approval.decision !== decision
      )
        fail('CONFLICT');

      return client.inTransaction(tx).signal({
        runId,
        node,
        subject: runId,
        revision: row.version,
        port: decision,
      });
    });
  }

  async function project(
    run: Run,
    source: WorkflowsClient<App> = client,
  ): Promise<WorkflowRun> {
    const version = await source.version(run.workflowId, run.revision);
    const snapshot = editorDraft(version);
    const attempts = (await source.attempts(run.id, { limit: 100 })).items;

    const events = attempts.map((a, index) => ({
      ...a,
      id: run.id + '-' + index,
    }));

    const completed = run.status === 'completed';

    const skipped = completed
      ? snapshot.definition.nodes
          .filter((n) => !events.some((e) => e.node === n.id))
          .map((n) => ({
            id: 'skipped-' + n.id,
            node: n.id,
            attempt: 0,
            time: run.completedAt!,
            duration: 0,
            status: 'skipped',
          }))
      : [];

    return {
      id: run.id,
      status: run.status,
      snapshot,
      events: [...events, ...skipped],
    };
  }

  async function write(mode: 'publish' | 'save', request: SaveRequest) {
    const definition = parseStack(request.draft.definition);
    const { layout } = request.draft;

    if (
      !layout ||
      !['down', 'right'].includes(layout.direction) ||
      !layout.positions ||
      Array.isArray(layout.positions) ||
      typeof layout.positions !== 'object' ||
      Object.values(layout.positions).some(
        (p) =>
          !p ||
          !Number.isFinite(p.x) ||
          !Number.isFinite(p.y) ||
          Math.abs(p.x) > 100000 ||
          Math.abs(p.y) > 100000,
      )
    )
      fail('INVALID_INPUT');

    const draft = { definition, layout };

    return client[mode]({
      draft,
      key: request.requestId,
      expectedRevision: request.expectedRevision,
    });
  }

  async function simulate(draft: Draft, budget: number) {
    if (engine.validate(draft.definition).some((i) => i.severity === 'error'))
      fail('INVALID_DEFINITION');

    const sim = await testWorkflow({
      definition: draft.definition,
      summarize,
      input: { ...answers, budget },
      registry,
      context: { tenant },
    });

    while ((await sim.state()).wait?.kind === 'timer') await sim.advance(60000);

    return {
      ...(await project(await sim.state(), sim.client)),
      snapshot: structuredClone(draft),
    };
  }
  // Bound history separately from live work. Waiting for review must never
  // disappear just because another submission completed.
  async function activeRuns() {
    const pages = await Promise.all(
      (['queued', 'running', 'waiting'] as const).map((status) =>
        client.runs({ status, limit: 12 }),
      ),
    );

    return pages.flatMap((page) => page.items);
  }

  async function data() {
    const flow = await client.get('crm');
    const recent = (await client.runs({ limit: 10 })).items;

    const visible = new Map(
      [...recent, ...(await activeRuns())].map((r) => [r.id, r]),
    );

    const runs = await Promise.all(
      Array.from(visible.values()).map(async (r) => {
        const row = (
          await executor.query<{
            company: string | null;
            owner: string | null;
            tasks: number;
          }>(
            `SELECT company,owner,(SELECT count(*)::int FROM tasks WHERE tenant=$1 AND run=$2) AS tasks FROM usage LEFT JOIN deals USING (tenant,run) WHERE tenant=$1 AND run=$2`,
            [tenant, r.id],
          )
        ).rows[0]!;

        return {
          id: r.id,
          revision: r.revision,
          status: r.status,
          node: r.node,
          reason: r.wait?.kind ?? r.error ?? '',
          ...row,
        };
      }),
    );

    return {
      draft: flow.draft as Draft,
      versions: (await client.versions('crm')).items.map(editorDraft),
      runs,
    };
  }

  return {
    client,
    team,
    submit,
    decide,
    project,
    simulate,
    data,
    write,
    setWrite(value: boolean) {
      writable = value;
    },
    async refresh() {
      const active = await activeRuns();

      if (provider) {
        if (active[0]) await this.process(active[0].id);
      } else {
        for (const run of active) {
          if (
            !run.wait ||
            Date.parse(run.wait.until) <= Date.now() ||
            run.wait.kind === 'approval'
          )
            await client.drive(run.id);
        }
      }
    },
    async process(runId: string) {
      if (provider) {
        for (let i = 0; i < 5; i++) {
          const { status } = await client.dispatch(provider);
          if (status === 'idle') break;

          if (status === 'retry' || status === 'failed')
            throw Error('Local dispatch failed');
        }
      } else await client.drive(runId);

      return client.run(runId);
    },
  };
}
