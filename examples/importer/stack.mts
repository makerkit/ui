import assert from 'node:assert/strict';

import {
  createDataExports,
  type DataExportsOptions,
} from '@makerkit/data-exports';
import { postgresDataExportsStore } from '@makerkit/data-exports/postgres';
import { createTestDataExports } from '@makerkit/data-exports/testing';
import { createFiles } from '@makerkit/files';
import { describeFile } from '@makerkit/files/browser';
import {
  migrations as fileSchema,
  postgresFilesStore,
} from '@makerkit/files/postgres';
import { memoryStorage } from '@makerkit/files/testing';
import {
  createImports,
  defineImport,
  type ImportHost,
} from '@makerkit/imports';
import { reconcileMigration } from '@makerkit/imports/migration';
import { postgresImportsStore } from '@makerkit/imports/postgres';
import { createTestImports } from '@makerkit/imports/testing';
import { createLimits, windows } from '@makerkit/limits';
import {
  migrations as limitSchema,
  postgresLimitsStore,
} from '@makerkit/limits/postgres';
import { createNotifications } from '@makerkit/notifications';
import {
  migrations as notificationSchema,
  postgresNotificationsStore,
} from '@makerkit/notifications/postgres';
import { migrate } from '@makerkit/stack-kit/sql';

import { checkLedger } from './ledger.mts';
import { proposed, progress, downloadable } from './presentation.mts';

const actorId = 'operator',
  tenantId = 'agency';

const definition = defineImport({
  revision: 'crm-1',
  entities: {
    contact: { externalKey: 'ID', columns: { email: 'Email', name: 'Name' } },
  },
});

const csv =
  'ID,Name,Email\n001,Ada,ada@studio.test\n002,Mia,mia@studio.test\n003,Lee,invalid\n';

const allowed = (tenant: string, user: string) =>
  tenant === tenantId && user === actorId;

async function crm() {
  const db = await createTestImports({ actor: { actorId } });
  const { executor } = db;

  try {
    for (const migrations of [fileSchema, notificationSchema])
      await migrate({ executor, migrations });

    const notifications = createNotifications({
      store: postgresNotificationsStore(executor),
    }).forTenant(tenantId);

    await executor.query(
      'create table contact(tenant text,id text,name text,email text, revision int default 1,primary key(tenant,id))',
      [],
    );

    await executor.query(
      "insert into contact values('agency','001','Ada L','ada@studio.test',1)",
      [],
    );

    const approved = new Set<string>();

    const host: ImportHost<typeof definition> = {
      async authorize({ actor, operation, runId }) {
        return (
          allowed(actor.tenantId, actor.actorId) &&
          (operation !== 'commit' || approved.has(runId))
        );
      },
      async lookup({ tx, tenantId: tenant, identity, phase }) {
        return (
          (
            await tx.query<{ id: string; revision: string }>(
              'select id,revision::text from contact where tenant=$1 and id=$2' +
                (phase === 'commit' ? ' for update' : ''),
              [tenant, identity.key],
            )
          ).rows[0] ?? null
        );
      },
      async inspect({ tx, tenantId: tenant, identity, values, current }) {
        if (!values.email.includes('@'))
          return {
            action: 'rejected',
            field: 'email',
            reason: 'INVALID_EMAIL',
          };

        if (!current) return { action: 'create' };

        const found = await tx.query(
          'select 1 from contact where tenant=$1 and id=$2 and name=$3 and email=$4',
          [tenant, identity.key, values.name, values.email],
        );

        return { action: found.rows.length ? 'unchanged' : 'update' };
      },
      async write({ tx, tenantId: tenant, identity, values, current }) {
        const args = [tenant, identity.key, values.name, values.email];

        const saved = await tx.query<{ id: string; revision: string }>(
          current
            ? 'update contact set name=$3,email=$4,revision=revision+1 where tenant=$1 and id=$2 and revision=$5 returning id,revision::text'
            : 'insert into contact (tenant,id,name,email) values($1,$2,$3,$4) returning id,revision::text',
          current ? [...args, current.revision] : args,
        );

        assert.ok(saved.rows[0]);
        return saved.rows[0];
      },
    };

    const service = createImports({ store: db.store, definition, host });
    const client = service.forTenant(tenantId, db.actor);
    const storage = memoryStorage();

    const files = createFiles({
      store: postgresFilesStore(executor),
      storage,
      policy: {
        admit: async () => ({
          partSize: 5 * 1024 ** 2,
          uploadLifetimeMs: 3600000,
        }),
        unclaimedLifetimeMs: 1800000,
      },
      authorize: async (input) => allowed(input.tenantId, input.actorId),
    });

    const uploads = files.forTenant(tenantId);
    const declaration = await describeFile(new File([csv], 'contacts.csv'));

    const { id } = await uploads.start({
      actorId,
      requestKey: 'crm-source',
      declaration,
    });

    const part = await uploads.signPart({
      actorId,
      id,
      number: 1,
      sha256: declaration.sha256,
    });

    storage.put(part.url, new TextEncoder().encode(csv));
    assert.equal((await uploads.complete({ actorId, id })).status, 'verifying');
    const runId = 'import-' + id;

    async function stage() {
      return executor.transaction(async (tx) => {
        const scoped = uploads.inTransaction(tx),
          owner = 'import:' + runId;

        const expected = await scoped.claim({ actorId, id, owner });
        const source = await scoped.open({ actorId, id, owner, expected });

        return client
          .inTransaction(tx)
          .stage(runId, [
            { entity: 'contact', file: source.name, bytes: source.body },
          ]);
      });
    }

    await assert.rejects(stage, { code: 'CONFLICT' });
    await files.verifyNext();
    assert.equal((await stage()).rows, 3);
    await assert.rejects(stage, { code: 'RUN_EXISTS' });
    const prediction = await client.preview(runId);

    assert.deepEqual(prediction, {
      create: 1,
      update: 1,
      unchanged: 0,
      rejected: 1,
    });

    const page = await client.reportPage({ runId, limit: 1 });
    assert.equal(proposed(runId, prediction, page.items).counts.total, 3);

    const poll = await client.reportPage({
      runId,
      limit: 1,
      ifReportVersion: page.version,
    });

    assert.equal(poll.report, null);
    const summary = poll.report ?? page.report;
    assert.equal(summary.checkpoint, 0);

    assert.equal(
      (await client.row({ runId, file: 'contacts.csv', row: 4 }))?.preview
        ?.action,
      'rejected',
    );

    await assert.rejects(
      service.forTenant(tenantId, { actorId: 'other' }).report(runId),
      {
        code: 'RUN_NOT_FOUND',
      },
    );

    const delivery = { runId, checkpoint: summary.checkpoint, size: 1 };
    await assert.rejects(client.runBatch(delivery), { code: 'RUN_NOT_FOUND' });
    approved.add(runId);
    assert.equal((await client.runBatch(delivery)).status, 'running');
    assert.equal((await client.runBatch(delivery)).status, 'stale');
    // Discard the client and restart from the committed checkpoint.
    const resumed = createImports({
      store: postgresImportsStore(executor),
      definition,
      host,
    }).forTenant(tenantId, db.actor);

    const checkpoint = (await resumed.report(runId)).checkpoint;
    assert.equal(checkpoint, 1);

    assert.equal(
      (await resumed.runBatch({ runId, checkpoint, size: 2 })).status,
      'complete',
    );

    assert.equal((await resumed.runBatch(delivery)).status, 'complete');
    const first = await resumed.rows({ runId, limit: 2 });

    assert.equal(
      (await resumed.rows({ runId, cursor: first.nextCursor })).items.length,
      1,
    );

    assert.equal((await resumed.reconcile(runId)).status, 'reconciled');
    const report = await resumed.report(runId);

    assert.deepEqual(report.counts, {
      created: 1,
      updated: 1,
      unchanged: 0,
      rejected: 1,
      pending: 0,
    });

    const finalPage = await resumed.reportPage({ runId, limit: 3 });

    const presentation = progress(
      runId,
      finalPage.report,
      finalPage.items,
      'reconciled',
    );

    assert.equal(presentation.receipt?.rows[2]?.action, 'rejected');

    const notify = () =>
      notifications.publish({
        recipientId: actorId,
        key: 'finished/' + runId,
        topic: 'imports',
        title: 'Review contact import',
        body: report.counts.rejected + ' rejected',
        defaults: { inbox: true, email: false },
      });

    await notify();
    assert.equal((await notify()).status, 'duplicate');
    const next = 'repeat-contacts';

    await resumed.stage(next, [
      {
        file: 'contacts.csv',
        entity: 'contact',
        bytes: (async function* () {
          yield new TextEncoder().encode(csv);
        })(),
      },
    ]);

    assert.equal((await resumed.preview(next)).unchanged, 2);
    approved.add(next);
    await resumed.runBatch({ runId: next, checkpoint: 0, size: 3 });
    assert.equal((await resumed.report(next)).counts.unchanged, 2);
    assert.equal((await resumed.reconcile(next)).status, 'reconciled');

    const saved = (
      await executor.query<{
        id: string;
        name: string;
        email: string;
        revision: number;
      }>(
        'select id,name,email,revision from contact where tenant=$1 order by id',
        [tenantId],
      )
    ).rows;

    assert.deepEqual(
      saved.map((r) => [r.id, r.revision]),
      [
        ['001', 2],
        ['002', 1],
      ],
    );

    const receipt = reconcileMigration({
      steps: [{ step: 'contacts' }],
      groups: [
        {
          step: 'contacts',
          status: 'applied',
          attempts: 2,
          chunks: 1,
          source: 3,
          created: 1,
          updated: 1,
          unchanged: 0,
          failed: 1,
          unresolved: 0,
        },
      ],
    });

    assert.ok(receipt.reconciles);
    assert.equal(receipt.totals.replayed, 3);

    console.log(
      'Verified upload, approval, denial, checkpoint, duplicate, replay, receipt and notification',
      report.counts,
    );

    return saved;
  } finally {
    await db.close();
  }
}

async function filtered(records: Awaited<ReturnType<typeof crm>>) {
  let now = Date.now(),
    fail = true,
    revoked = false;

  const hooks: Omit<DataExportsOptions, 'store'> = {
    clock: { now: () => new Date(now) },
    authorize: async (input) =>
      !revoked && allowed(input.tenantId, input.actor),
    async readPage({ tenantId: tenant, snapshot, after, limit, tx }) {
      if (fail) {
        fail = false;
        throw Error('Transient source failure');
      }

      const { rows } = await (tx ?? db.executor).query<{
        id: string;
        name: string;
      }>(
        'select id,name from frozen where tenant=$1 and snapshot=$2 and id>$3 order by id limit $4',
        [tenant, snapshot, after ?? '', limit + 1],
      );

      return {
        rows: rows.slice(0, limit).map((r) => [r.id, r.name]),
        next: rows.length > limit ? rows[limit - 1]!.id : null,
      };
    },
  };

  const db = await createTestDataExports(hooks);

  try {
    const { executor } = db;
    await migrate({ executor, migrations: limitSchema });

    const limits = createLimits({
      store: postgresLimitsStore(executor),
      allowances: [
        {
          source: 'Team',
          limits: { exportRows: 2, fileBytes: 2000000, importRows: 10000 },
        },
      ],
      meters: { exportRows: { window: windows.fixed(86400000) } },
    });

    const account = limits.forTenant(tenantId);
    const daily = account.meter('exportRows');
    assert.equal((await account.allowance('fileBytes')).cap, 2000000);
    assert.equal((await account.allowance('importRows')).cap, 10000);
    const client = db.service.forTenant(tenantId);
    const access = { id: 'contacts-export', actorId };

    const request = {
      ...access,
      snapshot: 'studio',
      columns: ['ID', 'Name'],
      expiresAt: new Date(now + 60000),
    };

    await executor.query(
      'create table frozen(tenant text,snapshot text,id text,name text, primary key(tenant,snapshot,id))',
      [],
    );

    await executor.query(
      'create table candidates(tenant text,id text,name text,email text)',
      [],
    );

    for (const r of records)
      await executor.query('insert into candidates values($1,$2,$3,$4)', [
        tenantId,
        r.id,
        r.name,
        r.email,
      ]);

    await executor.query(
      "insert into candidates values('other','999','Private','private@studio.test'),('agency','003','Excluded','other@example.test')",
      [],
    );

    await executor.transaction(async (tx) => {
      const result = await tx.query(
        "insert into frozen select tenant,$2,id,name from candidates where tenant=$1 and email like '%@studio.test' returning id",
        [tenantId, request.snapshot],
      );

      await limits
        .inTransaction(tx)
        .forTenant(tenantId)
        .meter('exportRows')
        .record({ key: access.id, quantity: result.rows.length });

      assert.equal(
        (await client.inTransaction(tx).request(request)).status,
        'created',
      );
    });

    assert.equal((await daily.availability()).left, 0);

    await assert.rejects(daily.record({ key: 'over', quantity: 1 }), {
      code: 'LIMIT_REACHED',
    });

    assert.equal((await client.request(request)).status, 'duplicate');
    await executor.query("update candidates set name='Edited later'", []);
    await assert.rejects(client.download(access), { code: 'NOT_READY' });

    await assert.rejects(client.status({ ...access, actorId: 'other' }), {
      code: 'NOT_FOUND',
    });

    const worker = createDataExports({
      ...hooks,
      store: postgresDataExportsStore(executor),
    }).forTenant(tenantId);

    const step = () => worker.advance({ id: access.id, limit: 1 });
    assert.equal((await step()).status, 'retry');
    assert.equal((await step()).status, 'more');
    assert.equal((await client.status(access)).rows, 1);
    assert.equal((await step()).status, 'done');
    assert.equal((await step()).status, 'idle');
    assert.equal(downloadable(await client.status(access)).status, 'ready');
    const expected = '"ID","Name"\r\n"001","Ada"\r\n"002","Mia"\r\n';

    assert.equal(
      await new Response(await client.downloadStream(access)).text(),
      expected,
    );

    const chunks = await client.download(access);
    await chunks.next();
    revoked = true;
    await assert.rejects(chunks.next(), { code: 'NOT_FOUND' });
    revoked = false;
    const cancel = { ...access, id: 'cancel-test' };
    await client.request({ ...request, ...cancel });
    assert.equal((await client.cancel(cancel)).status, 'cancelled');
    await assert.rejects(client.status(cancel), { code: 'NOT_FOUND' });
    now += 61000;
    await assert.rejects(client.download(access), { code: 'NOT_FOUND' });
    assert.equal((await client.purgeExpired()).runs, 2);

    console.log(
      'Verified authorized snapshot, daily limit, retry, private CSV, revocation, cancellation and expiry',
    );
  } finally {
    await db.close();
  }
}

await checkLedger();
await filtered(await crm());
