import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createApprovals } from '@makerkit/approvals';
import {
  postgresApprovalsStore,
  migrations as approvalMigrations,
} from '@makerkit/approvals/postgres';
import { resolveEmailThread } from '@makerkit/conversations';
import { createTestConversations } from '@makerkit/conversations/testing';
import { createEntitlements } from '@makerkit/entitlements';
import { createFiles } from '@makerkit/files';
import { describeFile } from '@makerkit/files/browser';
import {
  migrations as fileMigrations,
  postgresFilesStore,
} from '@makerkit/files/postgres';
import { memoryStorage } from '@makerkit/files/testing';
import { createLimits, windows } from '@makerkit/limits';
import {
  postgresLimitsStore,
  migrations as limitsMigrations,
} from '@makerkit/limits/postgres';
import { createNotifications } from '@makerkit/notifications';
import {
  postgresNotificationsStore,
  migrations as notificationMigrations,
} from '@makerkit/notifications/postgres';
import { isRefusal } from '@makerkit/public-intake';
import { createTestPublicIntake } from '@makerkit/public-intake/testing';
import { createSharedInbox } from '@makerkit/shared-inbox';
import { bindReplyApprovals, type ApprovalLink } from '@makerkit/shared-inbox';
import { postgresSharedInboxStore } from '@makerkit/shared-inbox/postgres';
import { migrate } from '@makerkit/stack-kit/sql';
import { createUsageMeter } from '@makerkit/usage-metering';
import {
  postgresUsageStore,
  migrations as usageMigrations,
} from '@makerkit/usage-metering/postgres';

import {
  access,
  fixture,
  tenant,
  intake,
  generate,
  snapshot,
} from './reference.ts';
const agent = { actorId: 'staff', conversationId: 'case' };
const visitor = { ...agent, actorId: 'visitor/case' };
const resource = { type: 'case', id: '42' };

void test('record discussion and staff metadata have independent freshness', async (t) => {
  const db = await createTestConversations({
    authorize: access,
    messageMetadata: true,
  });

  t.after(() => db.close());
  const c = db.conversations.forTenant(tenant);
  assert.equal((await c.create(agent, resource)).status, 'created');
  assert.deepEqual(await c.resource(agent), resource);

  const message = await c.append({
    ...visitor,
    visibility: 'shared',
    key: 'voice',
    body: 'Voice recording',
  });

  assert(message.status === 'appended');

  await c.patchMessageMetadata(agent, message.messageId, {
    transcript: 'confidential',
    duration: 8,
  });

  assert.equal(await c.revision(agent), 1);

  assert.equal(
    (await c.message(agent, message.messageId))?.metadata?.['duration'],
    8,
  );

  for (const m of [
    await c.message(visitor, message.messageId),
    (await c.page(visitor))?.items[0],
    (await c.publicContext(agent))?.items[0],
  ]) {
    assert(m);
    assert(!('metadata' in m));
  }

  assert.equal(await c.page({ ...visitor, actorId: 'visitor/other' }), null);
  assert.equal(await c.publicContext(visitor), null);
  assert.equal(await db.conversations.forTenant('other').page(agent), null);

  assert.deepEqual(
    await resolveEmailThread({
      references: ['m', 'm'],
      lookup: async () => 'case',
    }),
    { status: 'matched', conversationId: 'case' },
  );

  assert.equal(
    (
      await resolveEmailThread({
        references: ['m', 'n'],
        lookup: async (v) => v,
      })
    ).status,
    'ambiguous',
  );
});

void test('Shared Inbox reference', async (t) => {
  const db = await fixture();
  t.after(() => db.close());

  const inbox = db.inbox.forTenant(tenant),
    history = db.conversations.forTenant(tenant);

  const read = () => snapshot(db, 'case');

  const receive = (key: string) =>
    inbox.execute({
      ...visitor,
      type: 'receive',
      key,
      body: 'Question',
      source: { mailbox: 'mail', eventId: key },
    });

  const revision = async () => (await read()).ticket.revision;

  await t.test(
    'delivery owner, routing, authorization, shared and private reads',
    async () => {
      assert.equal((await inbox.open(agent, resource)).status, 'created');
      assert.equal((await receive('hello')).status, 'applied');
      assert.equal((await receive('hello')).status, 'duplicate');

      await inbox.open(
        { ...agent, conversationId: 'second' },
        { ...resource, id: '43' },
      );

      assert.equal(
        (
          await inbox.execute({
            actorId: 'visitor/second',
            conversationId: 'second',
            key: 'routed',
            type: 'receive',
            body: 'Question',
            source: { mailbox: 'mail', eventId: 'hello' },
          })
        ).status,
        'route_conflict',
      );

      assert.equal(
        (
          await inbox.execute({
            ...agent,
            key: 'assign',
            type: 'assign',
            assigneeId: 'staff',
            expectedRevision: 1,
          })
        ).status,
        'applied',
      );

      assert.equal(
        (
          await inbox.list(agent, {
            state: 'waiting_for_team',
            order: 'oldest',
            assigneeId: 'staff',
          })
        )?.items[0]?.revision,
        2,
      );

      assert.equal(await inbox.get(visitor), null);
      assert.equal(await db.inbox.forTenant('other').get(agent), null);

      await assert.rejects(
        inbox.execute({
          ...visitor,
          type: 'note',
          body: 'no',
          key: 'denied',
          expectedRevision: 2,
        }),
        { code: 'NOT_FOUND' },
      );

      const note = await inbox.execute({
        ...agent,
        key: 'note',
        type: 'note',
        expectedRevision: 2,
        body: 'Private',
      });

      assert(note.status === 'applied' && note.messageId);
      assert.equal((await history.page(agent))?.items.length, 2);
      assert.equal((await history.page(visitor))?.items.length, 1);
      assert.equal(await history.message(visitor, note.messageId), null);

      assert.deepEqual(
        (await history.publicContext(agent))?.items.map((m) => m.body),
        ['Question'],
      );

      const reply = {
        ...agent,
        key: 'reply',
        type: 'reply',
        expectedRevision: 3,
        conversationRevision: 2,
        body: 'Response',
      } as const;

      assert.equal(
        (await inbox.execute({ ...reply, replyTo: note.messageId })).status,
        'invalid_parent',
      );

      assert.equal(
        (await inbox.execute({ ...reply, conversationRevision: 1 })).status,
        'stale',
      );

      const result = await inbox.execute(reply);
      assert(result.status === 'applied' && result.messageId);
      assert.equal((await inbox.execute(reply)).status, 'duplicate');

      assert.equal(
        (await inbox.execute({ ...reply, body: 'changed' })).status,
        'key_conflict',
      );

      assert.equal(
        (await inbox.execute({ ...reply, key: 'other' })).status,
        'stale',
      );

      assert.equal(db.replies.length, 1);
      const page = await history.page(visitor, { limit: 1 });
      assert(page?.nextCursor);

      assert.equal(
        (await history.page(visitor, { cursor: page.nextCursor }))?.items[0]
          ?.body,
        'Response',
      );
    },
  );

  await t.test(
    'delivery compare-and-set, fake failure, retry, reconciliation and final sent',
    async () => {
      const messageId = db.replies[0]!.messageId;

      const report = (
        status: 'failed' | 'sent' | 'unknown',
        expectedRevision: number,
      ) =>
        inbox.reportDelivery(agent, {
          messageId,
          status,
          expectedRevision,
          providerId: 'receipt',
        });

      assert.equal((await inbox.delivery(agent, messageId))?.status, 'queued');
      // Application worker after an exclusive job claim. A timeout is ambiguous.
      const attempts: string[] = [];

      const fakeSend = async (id: string) => {
        attempts.push(id);
        if (attempts.length === 1) return 'failed' as const;
        throw Error('Timed out after dispatch');
      };

      async function dispatch(retryable = false) {
        const current = await inbox.delivery(agent, messageId);

        if (
          !current ||
          !(
            current.status === 'queued' ||
            (current.status === 'failed' && retryable)
          )
        )
          return 'blocked';

        const outcome = await fakeSend(messageId).catch(
          () => 'unknown' as const,
        );

        return (await report(outcome, current.revision)).status;
      }

      assert.equal(await dispatch(), 'recorded');
      assert.equal(await dispatch(), 'blocked');
      assert.equal(await dispatch(true), 'recorded');
      assert.equal(await dispatch(true), 'blocked');
      assert.deepEqual(attempts, [messageId, messageId]);
      assert.equal((await report('failed', 1)).status, 'stale');
      assert.equal((await report('sent', 2)).status, 'recorded');
      assert.equal((await report('sent', 2)).status, 'duplicate');
      assert.equal((await report('unknown', 3)).status, 'stale');

      assert.equal(
        (await inbox.delivery(agent, messageId))?.providerId,
        'receipt',
      );
    },
  );

  await t.test(
    'review is separate, edited approval and rejection are exclusive',
    async () => {
      assert.equal(
        await generate(
          db,
          'case',
          'idea',
          async (history) => {
            assert(!history.includes('Private'));
            return 'Suggestion';
          },
          'propose',
        ),
        'applied',
      );

      const current = await read();
      assert.equal(current.draft?.id, 'idea');
      assert.equal(current.messages?.length, 3);

      const approval = {
        ...agent,
        type: 'approve',
        draftId: 'idea',
        expectedRevision: current.ticket.revision,
        key: 'approve',
        body: 'Edited',
      } as const;

      await assert.rejects(inbox.execute({ ...approval, actorId: 'bot' }), {
        code: 'NOT_FOUND',
      });

      assert.equal((await inbox.execute(approval)).status, 'applied');
      assert.equal((await history.page(visitor))?.items.at(-1)?.body, 'Edited');
      assert.equal((await inbox.draft(agent, 'idea'))?.decidedBy, 'staff');

      assert.equal(
        (
          await inbox.execute({
            ...approval,
            key: 'again',
            expectedRevision: await revision(),
          })
        ).status,
        'draft_decided',
      );

      await inbox.execute({
        ...agent,
        type: 'propose',
        key: 'self',
        body: 'Own draft',
        expectedRevision: await revision(),
        conversationRevision: (await read()).revision!,
      });

      for (const type of ['approve', 'reject'] as const) {
        await assert.rejects(
          inbox.execute({
            ...agent,
            type,
            draftId: 'self',
            key: 'self-' + type,
            expectedRevision: await revision(),
          }),
          { code: 'FORBIDDEN' },
        );
      }

      await generate(db, 'case', 'old', async () => 'Old', 'propose');
      await receive('more');

      assert.equal(
        (
          await inbox.execute({
            ...approval,
            key: 'stale',
            draftId: 'old',
            expectedRevision: await revision(),
          })
        ).status,
        'stale',
      );

      assert.equal(
        (
          await inbox.execute({
            ...agent,
            type: 'reject',
            key: 'reject',
            draftId: 'old',
            expectedRevision: await revision(),
          })
        ).status,
        'applied',
      );

      assert.equal(db.replies.length, 2);
    },
  );

  await t.test(
    'takeover between generation and locked write blocks the bot',
    async () => {
      const result = await generate(
        db,
        'case',
        'late',
        async () => {
          await inbox.execute({
            ...agent,
            type: 'handoff',
            key: 'take',
            expectedRevision: await revision(),
            assigneeId: 'staff',
          });

          return 'Too late';
        },
        'reply',
      );

      assert.equal(result, 'blocked');
      assert.equal(db.replies.length, 2);
      assert.equal((await read()).ticket.automationPaused, true);

      await inbox.execute({
        ...agent,
        type: 'resume_automation',
        key: 'resume',
        expectedRevision: await revision(),
      });

      assert.equal((await read()).ticket.automationPaused, false);

      await inbox.execute({
        ...agent,
        type: 'close',
        key: 'close',
        expectedRevision: await revision(),
      });

      assert.equal((await read()).ticket.state, 'closed');

      assert.equal(
        (
          await inbox.execute({
            ...agent,
            type: 'handoff',
            assigneeId: null,
            key: 'no',
            expectedRevision: await revision(),
          })
        ).status,
        'closed',
      );

      await receive('reopen');
      assert.equal((await read()).ticket.state, 'waiting_for_team');
    },
  );

  await t.test(
    'Forms acceptance and replay create one routed ticket',
    async () => {
      const submit = await intake(db);

      const answers = {
        email: 'case@example.org',
        topic: 'billing',
        question: 'Invoice copy',
      };

      await assert.rejects(
        submit('person', 'bad', { ...answers, email: 'invalid' }),
      );

      const perimeter = createTestPublicIntake();

      const guarded = (origin: string) =>
        perimeter.guard.accept(perimeter.request(answers, { origin }), {
          clientIp: '203.0.113.7',
          origins: ['https://example.com'],
          bounds: { maxBytes: 2048 },
          schema: {
            '~standard': {
              vendor: 'demo',
              version: 1,
              validate(input) {
                if (
                  input &&
                  typeof input === 'object' &&
                  'email' in input &&
                  'question' in input &&
                  'topic' in input &&
                  typeof input.email === 'string' &&
                  typeof input.question === 'string' &&
                  typeof input.topic === 'string'
                )
                  return {
                    value: {
                      email: input.email,
                      question: input.question,
                      topic: input.topic,
                    },
                  };

                return { issues: [{ message: 'Invalid request' }] };
              },
            },
          },
        });

      assert.equal(isRefusal(await guarded('https://different.example')), true);
      const accepted = await guarded('https://example.com');
      assert(!isRefusal(accepted));
      const first = await submit('person', 'ok', accepted.body);

      assert.deepEqual(await submit('person', 'ok', answers), {
        id: first.id,
        replayed: true,
      });

      const state = await snapshot(db, first.id);
      assert.equal(state.ticket.assigneeId, 'reviewer');

      assert.deepEqual(
        state.messages?.map((m) => m.body),
        ['Invoice copy'],
      );

      assert.equal(
        await history.page({ ...visitor, conversationId: first.id }),
        null,
      );
    },
  );

  await t.test(
    'verified private attachment is claimed with its note and denied to a participant',
    async () => {
      const { executor } = db;
      await migrate({ executor, migrations: fileMigrations });
      const storage = memoryStorage();

      const files = createFiles({
        store: postgresFilesStore(executor),
        storage,
        authorize: async ({ actorId, tenantId }) =>
          actorId === agent.actorId && tenant === tenantId,
        policy: {
          async admit() {
            return { partSize: 5 * 1024 ** 2, uploadLifetimeMs: 60000 };
          },
          unclaimedLifetimeMs: 300000,
        },
      });

      const uploads = files.forTenant(tenant);

      const file = new File(['Private follow-up'], 'summary.txt', {
        type: 'text/plain',
      });

      const declaration = await describeFile(file);

      const { id } = await uploads.start({
        actorId: agent.actorId,
        requestKey: 'attachment',
        declaration,
      });

      const auth = { id, actorId: agent.actorId };

      const part = await uploads.signPart({
        ...auth,
        number: 1,
        sha256: declaration.sha256,
      });

      storage.put(part.url, new Uint8Array(await file.arrayBuffer()));
      assert.equal((await uploads.complete(auth)).status, 'verifying');
      assert.equal((await files.verifyNext()).status, 'verified');
      const expectedRevision = await revision();

      const owned = await executor.transaction(async (tx) => {
        const result = await inbox.inTransaction(tx).execute({
          ...agent,
          type: 'note',
          key: 'with-file',
          body: 'Private file',
          expectedRevision,
        });

        assert(result.status === 'applied' && result.messageId);
        const link = { ...auth, owner: 'message:' + result.messageId };
        await uploads.inTransaction(tx).claim(link);
        return link;
      });

      await assert.rejects(
        uploads.open({ ...owned, actorId: visitor.actorId }),
        {
          code: 'NOT_FOUND',
        },
      );

      assert.equal(
        await new Response((await uploads.open(owned)).body).text(),
        'Private follow-up',
      );
    },
  );

  await t.test(
    'admit one AI operation and count billable usage once on replay',
    async () => {
      const { executor } = db;
      await migrate({ executor, migrations: usageMigrations });
      await migrate({ executor, migrations: limitsMigrations });

      const access = createEntitlements({
        plans: [
          {
            id: 'team',
            revision: '1',
            features: [],
            allowances: { assist: 1 },
          },
        ],
      }).forTenant(tenant);

      assert.equal(
        access.check({ feature: 'assist', subscription: null }).status,
        'denied',
      );

      const allowance = access.check({
        feature: 'assist',
        subscription: {
          tenantId: tenant,
          planId: 'team',
          revision: '1',
          status: 'active',
        },
      });

      assert(allowance.status === 'allowed');

      const capacity = createLimits({
        allowances: [{ source: 'plan', limits: { assist: allowance.cap } }],
        store: postgresLimitsStore(executor),
        meters: { assist: { window: windows.calendarMonth('UTC') } },
      })
        .forTenant(tenant)
        .meter('assist');

      const usage = createUsageMeter({
        store: postgresUsageStore(executor),
      }).forTenant(tenant);

      const job = { key: 'suggest-1', quantity: 1 };
      assert.equal((await capacity.record(job)).status, 'settled');
      assert.equal((await capacity.record(job)).status, 'duplicate');

      await assert.rejects(capacity.record({ ...job, key: 'suggest-2' }), {
        code: 'LIMIT_REACHED',
      });

      const event = {
        meter: 'assist',
        key: job.key,
        quantity: 1n,
        occurredAt: '2026-12-01T00:00:00Z',
      };

      assert.equal((await usage.record(event)).status, 'recorded');
      assert.equal((await usage.record(event)).status, 'duplicate');

      assert.equal(
        (
          await usage.total({
            meter: event.meter,
            from: event.occurredAt,
            to: '2027-01-01T00:00:00Z',
          })
        ).quantity,
        1n,
      );
    },
  );

  await t.test(
    'assignment alert is scoped to a recipient and tenant',
    async () => {
      await migrate({
        executor: db.executor,
        migrations: notificationMigrations,
      });

      const notifications = createNotifications({
        store: postgresNotificationsStore(db.executor),
      });

      const client = notifications.forTenant(tenant);

      const event = {
        recipientId: 'staff',
        topic: 'assigned',
        key: 'case',
        title: 'Assigned',
        body: 'Review a support request',
        defaults: { inbox: true, email: false },
      };

      const sent = await client.publish(event);
      assert.equal((await client.publish(event)).status, 'duplicate');
      assert.equal(await client.forRecipient('staff').unreadCount(), 1);
      assert.equal(await client.forRecipient('other').unreadCount(), 0);

      assert.equal(
        await notifications
          .forTenant('elsewhere')
          .forRecipient('staff')
          .unreadCount(),
        0,
      );

      await assert.rejects(client.forRecipient('other').markRead(sent.id), {
        code: 'NOT_FOUND',
      });
    },
  );

  await t.test(
    'native approvals bridge and decision roll back with the inbox command',
    async () => {
      await migrate({ executor: db.executor, migrations: approvalMigrations });

      const approvals = createApprovals({
        store: postgresApprovalsStore(db.executor),
        definitions: { reply: { decisions: ['approved', 'rejected'] } },
        authorize: ({ actor }) =>
          actor.tenantId === tenant &&
          ['reviewer', 'staff'].includes(actor.actorId),
      });

      await db.executor.query(
        'CREATE TABLE review_link (tenant text, thread text, draft text, subject text, approval text, primary key(tenant,thread,draft))',
        [],
      );

      let refuse = true;

      const bridge = bindReplyApprovals({
        type: 'reply',
        async prepare(_, d) {
          return {
            subjectId: crypto.randomUUID(),
            actorId: d.authorId,
            assigneeId: 'reviewer',
          };
        },
        async getLink(tx, d) {
          return (
            (
              await tx.query<ApprovalLink>(
                'SELECT subject AS "subjectId", approval AS "approvalId" FROM review_link WHERE tenant=$1 AND thread=$2 AND draft=$3',
                [d.tenantId, d.conversationId, d.id],
              )
            ).rows[0] ?? null
          );
        },
        async saveLink(tx, d, l) {
          await tx.query('INSERT INTO review_link VALUES ($1,$2,$3,$4,$5)', [
            d.tenantId,
            d.conversationId,
            d.id,
            l.subjectId,
            l.approvalId,
          ]);
        },
        forTenant(id, tx) {
          const client = approvals.forTenant(id).inTransaction(tx);

          return {
            async request(input) {
              return (
                await client.request({
                  ...input,
                  type: 'reply',
                  key: 'request',
                })
              ).approval;
            },
            async decide(input) {
              const result = await client.decide({
                ...input,
                type: 'reply',
                key: 'decision',
                expectedRevision: 0,
              });

              if (result.status === 'stale' || refuse)
                throw Error('Approval changed');
            },
          };
        },
      });

      const review = createSharedInbox({
        store: postgresSharedInboxStore(db.executor),
        conversations: db.conversations,
        approvals: bridge,
        authorize: ({ actor }) =>
          actor.tenantId === tenant &&
          ['staff', 'reviewer'].includes(actor.actorId),
        async enqueueReply({ tx, messageId }) {
          await tx.query('insert into outgoing values ($1)', [messageId]);
        },
      }).forTenant(tenant);

      await db.executor.query(
        'create table outgoing (id text primary key)',
        [],
      );

      const current = await read();

      const proposed = await review.execute({
        ...agent,
        type: 'propose',
        key: 'bridge',
        expectedRevision: current.ticket.revision,
        conversationRevision: current.revision!,
        body: 'For review',
      });

      assert(proposed.status === 'applied');

      const decision = {
        ...agent,
        type: 'approve',
        actorId: 'reviewer',
        key: 'decide',
        draftId: 'bridge',
        expectedRevision: proposed.revision,
      } as const;

      await assert.rejects(review.execute(decision), /Approval changed/);
      assert.equal((await read()).revision, current.revision);

      assert.equal(
        (await db.executor.query('select * from outgoing', [])).rows.length,
        0,
      );

      refuse = false;
      assert.equal((await review.execute(decision)).status, 'applied');

      assert.equal(
        (await db.executor.query('select * from outgoing', [])).rows.length,
        1,
      );
    },
  );
});
