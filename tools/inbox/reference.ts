import type { ConversationAuthorization } from '@makerkit/conversations';
import {
  createForms,
  defineForm,
  type AcceptancePolicy,
} from '@makerkit/forms';
import { postgresFormsStore, migrateForms } from '@makerkit/forms-postgres';
import type { SharedInboxClient } from '@makerkit/shared-inbox';
import {
  createTestSharedInbox,
  type TestSharedInbox,
} from '@makerkit/shared-inbox/testing';
import type { SqlExecutor } from '@makerkit/stack-kit/sql';

export const tenant = 'north';
export function access({
  actor,
  operation,
  conversationId,
}: ConversationAuthorization) {
  if (actor.tenantId !== tenant) return 'denied';
  if (['staff', 'reviewer', 'bot'].includes(actor.actorId)) return 'staff';

  return actor.actorId === 'visitor/' + conversationId &&
    ['read', 'append'].includes(operation)
    ? 'participant'
    : 'denied';
}
export function fixture() {
  return createTestSharedInbox({
    authorizeConversation: access,
    authorize(request) {
      const { actor, operation } = request;
      if (actor.tenantId !== tenant) return false;

      if (actor.actorId === 'staff' || actor.actorId === 'reviewer')
        return true;

      if (actor.actorId === 'bot')
        return ['reply', 'propose', 'read'].includes(operation);

      return (
        operation === 'receive' &&
        actor.actorId === 'visitor/' + request.conversationId
      );
    },
  });
}
export async function intake(db: TestSharedInbox) {
  await migrateForms({ executor: db.executor, tenantIdType: 'text' });

  const policy: AcceptancePolicy<SqlExecutor> = {
    id: 'support',
    version: 1,
    async accept({ tenantId, submission, tx }) {
      const id = submission.ref.id;
      const inbox = db.inbox.forTenant(tenantId).inTransaction(tx);
      const actor = { conversationId: id, actorId: 'staff' };
      const result = await inbox.open(actor, { type: 'support', id });
      if (result.status !== 'created') throw Error('Ticket conflict');
      // Do not put contact fields or private answers into the transcript.
      const question = submission.answers['question'];
      if (typeof question !== 'string') throw Error('Question required');

      const message = await inbox.execute({
        conversationId: id,
        actorId: 'visitor/' + id,
        type: 'receive',
        key: 'request/' + id,
        body: question,
      });

      if (message.status !== 'applied') throw Error('Message rejected');

      const assignment = await inbox.execute({
        ...actor,
        type: 'assign',
        key: 'route/' + id,
        expectedRevision: message.revision,
        assigneeId:
          submission.answers['topic'] === 'billing' ? 'reviewer' : 'staff',
      });

      if (assignment.status !== 'applied') throw Error('Routing failed');
    },
  };

  const forms = createForms<SqlExecutor>({
    store: postgresFormsStore(db.executor, { tenantIdType: 'text' }),
    receiptSecret: crypto.randomUUID(),
    policies: [policy],
  }).forTenant(tenant);

  const form = await forms.createForm({
    key: 'support',
    policy: { id: policy.id, version: 1 },
    definition: defineForm({
      formatVersion: 1,
      fields: [
        {
          id: 'topic',
          label: 'Topic',
          type: 'choice',
          options: [
            { id: 'billing', label: 'Billing' },
            { id: 'booking', label: 'Booking' },
          ],
          required: true,
        },
        { id: 'email', label: 'Contact email', type: 'email', required: true },
        {
          id: 'question',
          label: 'Public question',
          required: true,
          type: 'text',
          constraints: { maxLength: 1500 },
        },
      ],
    }),
  });

  const published = await forms.publish({ form });

  return async (
    collector: string,
    key: string,
    answers: { topic: string; email: string; question: string },
  ) => {
    const receipt = await forms.forCollector(collector).submit({
      intent: 'finalize',
      form: published.ref,
      idempotencyKey: key,
      answers,
    });

    if (receipt.status !== 'finalized') throw Error('Not finalized');
    return { id: receipt.submission.id, replayed: receipt.replayed };
  };
}
export async function generate(
  db: TestSharedInbox,
  conversationId: string,
  key: string,
  provider: (history: string[]) => Promise<string>,
  type: 'reply' | 'propose',
) {
  const actor = { actorId: 'bot', conversationId };
  const q = db.inbox.forTenant(tenant);
  const ticket = await q.get(actor);
  const context = await db.conversations.forTenant(tenant).publicContext(actor);
  if (!ticket || !context || ticket.automationPaused) return 'blocked';
  const body = await provider(context.items.map((m) => m.body));

  return db.executor.transaction(async (tx) => {
    const queue = q.inTransaction(tx);
    // Trusted server only. This lock does not authorize the command.
    const lock = await queue.lockForWrite(conversationId);

    if (lock.status !== 'locked' || lock.ticket.automationPaused)
      return 'blocked';

    return (
      await queue.execute({
        ...actor,
        type,
        key,
        expectedRevision: ticket.revision,
        conversationRevision: context.revision,
        body,
      })
    ).status;
  });
}
export async function snapshot(db: TestSharedInbox, conversationId: string) {
  const q: SharedInboxClient = db.inbox.forTenant(tenant);
  const actor = { actorId: 'staff', conversationId };
  const ticket = await q.get(actor);
  const history = db.conversations.forTenant(tenant);
  if (!ticket) throw Error('Ticket unavailable');

  return {
    ticket,
    revision: await history.revision(actor),
    messages: (await history.page(actor))?.items,
    draft: (await q.pendingDrafts(actor))?.items[0],
  };
}
