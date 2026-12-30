// Loaded only from the local Next development route. No SDK code enters the client.
import './register.mjs';
let session;
let idle;
let tail = Promise.resolve();

async function run(data) {
  const { fixture, intake, generate, snapshot, tenant } =
    await import('./reference.ts');

  const { id: sessionId, action, body, key } = data;
  const id = action === 'intake' ? sessionId : 'review/' + sessionId;

  if (
    typeof sessionId !== 'string' ||
    typeof key !== 'string' ||
    !/^[0-9a-f-]{36}$/.test(sessionId) ||
    !/^[0-9a-f-]{36}$/.test(key)
  )
    throw Error('Invalid session');

  if (!session) {
    const db = await fixture();

    try {
      session = { db, submit: await intake(db) };
    } catch (e) {
      await db.close();
      throw e;
    }
  }

  const { db, submit } = session;
  const actor = { actorId: 'staff', conversationId: id };
  const inbox = db.inbox.forTenant(tenant);
  const history = db.conversations.forTenant(tenant);
  const visitor = { conversationId: id, actorId: 'visitor/' + id };

  if (action === 'intake') {
    const result = await submit(id, key, {
      email: data.email,
      topic: data.topic,
      question: body,
    });

    const state = await snapshot(db, result.id);

    if (!result.replayed)
      await generate(
        db,
        result.id,
        'ack',
        async () =>
          'Thanks for contacting us. Your request is with our ' +
          (data.topic === 'billing' ? 'billing' : 'booking') +
          ' team.',
        'reply',
      );

    const page = await history.page({
      conversationId: result.id,
      actorId: 'visitor/' + result.id,
    });

    return {
      id: result.id,
      queue: state.ticket.assigneeId === 'reviewer' ? 'Billing' : 'Bookings',
      messages: page.items.map((m) => m.body),
    };
  }

  const suggest = () =>
    generate(
      db,
      id,
      key,
      async (messages) =>
        messages.length > 1
          ? 'I can move both seats to your new workspace. Please confirm the workspace name.'
          : 'I can transfer your seat and keep your current projects. Which workspace should I use?',
      'propose',
    );

  let status = 'applied';

  if (action === 'start') {
    if (await inbox.get(actor)) return { ...(await snapshot(db, id)), status };
    await inbox.open(actor, { type: 'review', id });

    await inbox.execute({
      ...visitor,
      type: 'receive',
      body: 'Can I transfer my seat to another workspace?',
      key: 'hello',
    });

    status = await generate(
      db,
      id,
      'first',
      async () =>
        'I can transfer your seat and keep your current projects. Which workspace should I use?',
      'propose',
    );
  } else if (action === 'receive') {
    status = (
      await inbox.execute({
        ...visitor,
        type: 'receive',
        body: 'I forgot to mention there are two seats.',
        key,
      })
    ).status;
  } else if (action === 'propose') {
    status = await suggest();
  } else if (['approve', 'reject', 'repropose'].includes(action)) {
    status = await db.executor.transaction(async (tx) => {
      const q = inbox.inTransaction(tx);
      // The role switch is strictly for the local exercise. A real server resolves the user from its session.
      const reviewer = data.reviewer === 'reviewer' ? 'reviewer' : 'staff';

      const decision = await q.execute({
        ...actor,
        actorId: reviewer,
        type: action === 'approve' ? 'approve' : 'reject',
        key,
        draftId: data.draftId,
        expectedRevision: data.expectedRevision,
        ...(action === 'approve' && { body }),
      });

      if (action !== 'repropose' || decision.status !== 'applied')
        return decision.status;

      const result = await q.execute({
        ...actor,
        actorId: reviewer,
        type: 'propose',
        key: 'edit/' + key,
        body,
        expectedRevision: decision.revision,
        conversationRevision: data.conversationRevision,
      });

      if (result.status !== 'applied') throw Error('Stale revision');
      return result.status;
    });
  } else if (action !== 'read') throw Error('Unknown command');

  return { ...(await snapshot(db, id)), status };
}
export function request(data) {
  const job = tail.then(() => {
    clearTimeout(idle);
    return run(data);
  });

  tail = job
    .catch(() => {})
    .finally(() => {
      idle = setTimeout(() => {
        const old = session;
        session = undefined;
        void old?.db.close();
      }, 600000);

      idle.unref();
    });

  return job;
}
