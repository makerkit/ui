import assert from 'node:assert/strict';

import {
  createForms,
  defineForm,
  type AcceptancePolicy,
} from '@makerkit/forms';
import { migrateForms, postgresFormsStore } from '@makerkit/forms-postgres';
import { createNotifications } from '@makerkit/notifications';
import { postgresNotificationsStore } from '@makerkit/notifications/postgres';
import { createTestNotifications } from '@makerkit/notifications/testing';
import { PermanentFailure } from '@makerkit/stack-kit';
import type { SqlExecutor } from '@makerkit/stack-kit/sql';
import { fakeClock } from '@makerkit/stack-kit/testing';

import {
  changePreference,
  reviewPreferences,
  type PreferenceTopic,
  type Notice,
  type PreferenceChange,
} from '@kit/notification-center/model';

const clock = fakeClock('2026-06-01T10:00:00Z');
const database = await createTestNotifications({ clock });
const { executor } = database;

try {
  const notifications = createNotifications({
    store: postgresNotificationsStore(executor),
    clock,
  });

  const team = notifications.forTenant('north');
  const recipientId = 'mei';
  const inbox = team.forRecipient(recipientId);
  const defaults = { inbox: true, email: true };

  const event = {
    key: 'membership/1',
    topic: 'membership',
    recipientId,
    title: 'Access granted',
    body: 'Open your workspace.',
    defaults,
  };

  const first = await team.publish(event);
  assert.equal(first.status, 'published');

  assert.deepEqual(await team.publish(event), {
    ...first,
    status: 'duplicate',
  });

  await assert.rejects(team.publish({ ...event, body: 'Changed' }), {
    code: 'CONFLICT',
  });

  assert.equal(await inbox.unreadCount(), 1);

  for (const other of [
    team.forRecipient('sam'),
    notifications.forTenant('south').forRecipient(recipientId),
  ]) {
    assert.deepEqual((await other.inbox()).items, []);
    assert.equal(await other.unreadCount(), 0);
    await assert.rejects(other.markRead(first.id), { code: 'NOT_FOUND' });
    await assert.rejects(other.deliveryStatus(first.id), { code: 'NOT_FOUND' });
  }

  await assert.rejects(inbox.markRead('unknown'), { code: 'NOT_FOUND' });
  assert.equal((await inbox.markRead(first.id)).status, 'read');
  assert.equal((await inbox.markRead(first.id)).status, 'already_read');
  assert.equal(await inbox.unreadCount(), 0);
  assert.equal((await inbox.deliveryStatus(first.id)).status, 'pending');
  let key = '';

  const retry = await notifications.deliverNext(async (delivery) => {
    key = delivery.idempotencyKey;
    assert.equal((await inbox.deliveryStatus(first.id)).status, 'sending');
    throw Error('Simulated timeout');
  });

  assert.equal(retry.status, 'retry');
  clock.advance(30000);

  assert.equal(
    (
      await notifications.deliverNext(async (delivery) => {
        assert.equal(delivery.idempotencyKey, key);
      })
    ).status,
    'done',
  );

  assert.deepEqual(await inbox.deliveryStatus(first.id), {
    status: 'sent',
    attempts: 2,
    lastErrorCode: null,
  });

  assert.equal(await inbox.preferences(event.topic), null);
  await inbox.setPreferences(event.topic, { inbox: false, email: false });
  const silent = await team.publish({ ...event, key: 'membership/2' });
  assert.equal(silent.inbox, false);
  assert.equal((await inbox.deliveryStatus(silent.id)).status, 'suppressed');
  await assert.rejects(inbox.markRead(silent.id), { code: 'NOT_FOUND' });

  assert.deepEqual(await team.publish(event), {
    ...first,
    status: 'duplicate',
  });

  assert.equal((await inbox.inbox()).items.length, 1);

  for (const other of [
    team.forRecipient('sam'),
    notifications.forTenant('south').forRecipient(recipientId),
  ]) {
    assert.equal(await other.preferences(event.topic), null);
  }

  const mailOnly = await team.publish({
    ...event,
    key: 'mail/1',
    topic: 'mail',
    defaults: { inbox: false, email: true },
  });

  const failed = await notifications.deliverNext(async () => {
    throw new PermanentFailure('Sensitive provider message');
  });

  assert.equal(failed.status, 'failed');

  assert.deepEqual(await inbox.deliveryStatus(mailOnly.id), {
    status: 'failed',
    attempts: 1,
    lastErrorCode: 'PERMANENT_FAILURE',
  });

  assert.equal(await inbox.unreadCount(), 0);

  // App tables. Scope comes from a trusted session, never the notification payload.
  await executor.query(
    'CREATE TABLE reviewer (tenant text, actor text, PRIMARY KEY(tenant,actor))',
    [],
  );

  await executor.query(
    'CREATE TABLE review_link (tenant text, actor text, notice text PRIMARY KEY, submission text)',
    [],
  );

  await executor.query('INSERT INTO reviewer VALUES ($1,$2)', [
    'north',
    recipientId,
  ]);

  await migrateForms({ executor, tenantIdType: 'text' });
  const store = postgresFormsStore(executor, { tenantIdType: 'text' });
  await store.checkSchema();
  const topic = 'contact';

  const policy: AcceptancePolicy<SqlExecutor> = {
    id: 'route-contact',
    version: 1,
    async accept({ tenantId, tx, submission }) {
      const { rows } = await tx.query<{ actor: string }>(
        'SELECT actor FROM reviewer WHERE tenant=$1 FOR SHARE',
        [tenantId],
      );

      for (const { actor } of rows) {
        const publication = await notifications
          .forTenant(tenantId)
          .inTransaction(tx)
          .publish({
            recipientId: actor,
            key: 'lead/' + submission.ref.id,
            topic,
            defaults,
            title: 'New enquiry',
            body: 'Open the review queue.',
          });

        if (publication.inbox)
          await tx.query('INSERT INTO review_link VALUES ($1,$2,$3,$4)', [
            tenantId,
            actor,
            publication.id,
            submission.ref.id,
          ]);
      }
    },
  };

  const service = createForms({
    store,
    receiptSecret: crypto.randomUUID(),
    policies: [policy],
  });

  const forms = service.forTenant('north');

  const definition = defineForm({
    formatVersion: 1,
    fields: [
      { id: 'email', type: 'email', required: true, label: 'Work email' },
    ],
  });

  const form = await forms.createForm({
    key: 'contact',
    definition,
    policy: { id: policy.id, version: 1 },
  });

  const published = await forms.publish({ form });

  const command = {
    form: published.ref,
    intent: 'finalize',
    answers: { email: 'private@example.org' },
    idempotencyKey: crypto.randomUUID(),
  } as const;

  const visitor = forms.forCollector('server-visitor');

  const reviews = () =>
    forms.listSubmissionsForReview({
      formId: published.ref.id,
      status: 'finalized',
    });

  await assert.rejects(
    visitor.submit({ ...command, answers: { email: 'invalid' } }),
  );

  await assert.rejects(
    executor.transaction(async (tx) => {
      await forms
        .inTransaction(tx)
        .forCollector('server-visitor')
        .submit(command);

      assert.equal(
        await team.inTransaction(tx).forRecipient(recipientId).unreadCount(),
        1,
      );

      throw Error('abort');
    }),
    /abort/,
  );

  assert.equal((await reviews()).items.length, 0);
  assert.equal(await inbox.unreadCount(), 0);

  assert.equal(
    (await notifications.deliverNext(async () => assert.fail())).status,
    'idle',
  );

  const receipt = await visitor.submit(command);
  assert.equal(receipt.status, 'finalized');

  assert.deepEqual(await visitor.submit(command), {
    ...receipt,
    replayed: true,
  });

  assert.equal((await reviews()).items.length, 1);
  assert.equal(await inbox.unreadCount(), 1);
  const page = await inbox.inbox({ limit: 1 });
  const notice: Notice = page.items[0]!;
  assert.equal(notice.topic, topic);
  assert.ok(!JSON.stringify(notice).includes(command.answers.email));
  assert.ok(page.nextCursor);
  const last = await inbox.inbox({ cursor: page.nextCursor, limit: 1 });
  assert.equal(last.items[0]?.id, first.id);
  assert.equal(last.nextCursor, null);
  // Only the dedicated contact policy creates these links. Recheck current reviewer rights.
  function open(session: { tenant: string; actor: string }, id: string) {
    return executor.transaction(async (tx) => {
      const { rows } = await tx.query<{ submission: string }>(
        'SELECT submission FROM review_link JOIN reviewer USING (tenant,actor) WHERE tenant=$1 AND actor=$2 AND notice=$3 FOR SHARE',
        [session.tenant, session.actor, id],
      );

      if (!rows[0]) throw Error('Unavailable');

      return service
        .forTenant(session.tenant)
        .inTransaction(tx)
        .getSubmissionForReview(rows[0].submission);
    });
  }

  const session = { tenant: 'north', actor: recipientId };

  assert.equal(
    (await open(session, notice.id))?.answers.email,
    command.answers.email,
  );

  await assert.rejects(
    open({ ...session, actor: 'sam' }, notice.id),
    /Unavailable/,
  );

  await assert.rejects(
    open({ ...session, tenant: 'south' }, notice.id),
    /Unavailable/,
  );

  await inbox.markRead(notice.id);
  assert.equal(await inbox.unreadCount(), 0);
  const sent: string[] = [];

  await notifications.deliverNext(async ({ notification }) => {
    sent.push(notification.title, notification.body);
  });

  assert.deepEqual(sent, ['New enquiry', 'Open the review queue.']);
  // Serialize app preference writes and merge only changed channels.
  const contact: PreferenceTopic = {
    id: topic,
    label: 'Contact form',
    defaults,
    preferences: null,
  };

  async function saveChanges(edits: readonly PreferenceChange[]) {
    return executor.transaction(async (tx) => {
      const { rows } = await tx.query(
        'SELECT actor FROM reviewer WHERE tenant=$1 AND actor=$2 FOR UPDATE',
        [session.tenant, session.actor],
      );

      if (!rows.length) throw Error('Unavailable');
      // This endpoint only permits the email switch for the contact topic.
      const edit = edits[0];

      if (
        edits.length !== 1 ||
        !edit ||
        edit.topic !== topic ||
        edit.channel !== 'email' ||
        typeof edit.enabled !== 'boolean' ||
        typeof edit.before !== 'boolean' ||
        edit.before === edit.enabled
      )
        throw Error('Invalid edit');

      const client = notifications
        .forTenant(session.tenant)
        .inTransaction(tx)
        .forRecipient(session.actor);

      const stored = await client.preferences(topic);

      const changes = reviewPreferences(
        [{ ...contact, preferences: stored && { ...stored } }],
        edits,
      );

      if (!changes) throw Error('Reload preferences');

      if (changes.length)
        await client.setPreferences(topic, {
          ...(stored ?? defaults),
          email: edit.enabled,
        });
    });
  }

  const edits = changePreference(contact, 'email', false, []);

  await assert.rejects(
    saveChanges(changePreference(contact, 'inbox', false, [])),
    /Invalid edit/,
  );

  await saveChanges(edits);
  await saveChanges(edits);

  assert.deepEqual(await inbox.preferences(topic), {
    inbox: true,
    email: false,
  });

  clock.advance(1000);
  await visitor.submit({ ...command, idempotencyKey: crypto.randomUUID() });
  assert.equal(await inbox.unreadCount(), 1);
  const latest = (await inbox.inbox()).items[0]!;
  assert.notEqual(latest.id, notice.id);
  assert.equal((await inbox.deliveryStatus(latest.id)).status, 'suppressed');

  assert.equal(
    (await notifications.deliverNext(async () => assert.fail())).status,
    'idle',
  );
  // A second writer has disabled inbox since this edit was drafted.
  await inbox.setPreferences(topic, { inbox: false, email: true });
  await saveChanges(edits);

  assert.deepEqual(await inbox.preferences(topic), {
    inbox: false,
    email: false,
  });
  // Restore inbox delivery to make the revocation assertion meaningful.
  await inbox.setPreferences(topic, { inbox: true, email: false });
  await executor.query('DELETE FROM reviewer WHERE tenant=$1', ['north']);
  await assert.rejects(open(session, notice.id), /Unavailable/);
  await assert.rejects(saveChanges(edits), /Unavailable/);
  await visitor.submit({ ...command, idempotencyKey: crypto.randomUUID() });
  assert.equal(await inbox.unreadCount(), 1);

  console.log(
    'Stack Notifications and Forms passed with PGlite and fake email',
  );
} finally {
  await database.close();
}
