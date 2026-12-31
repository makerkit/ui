import {
  emitSession,
  type AgentTaskStatus,
  type CheckpointRequest,
  type AgentPlanStep,
} from '@kit/agentic';

import {
  advance,
  makeThread,
  message,
  script,
  planFor,
  type Reply,
  start,
  stop,
  type Thread,
  type FollowUp,
  type Checkpoint,
} from './sandbox';

export function stateOf(thread: Thread): AgentTaskStatus {
  const turn = thread.session.turns.at(-1);
  if (thread.paused) return 'paused';

  if (turn?.status === 'waiting' || turn?.status === 'running')
    return turn.status;

  if (thread.queue.length) return thread.held ? 'paused' : 'queued';
  return turn?.status ?? 'completed';
}

export function activeRun(thread: Thread) {
  const status = thread.session.turns.at(-1)?.status;
  return status === 'waiting' || status === 'running';
}

export function submit(thread: Thread, input: string, id: string): Thread {
  if (!activeRun(thread) && !thread.queue.length) return start(thread, input);
  const { plan, files, thorough } = thread;
  const prompt = input.trim() || files.map((file) => '@' + file).join(' ');
  if (!prompt) return thread;
  const references = files.filter((file) => !prompt.includes('@' + file));
  const item = { id, prompt, plan, files: references, thorough };
  return { ...thread, draft: '', files: [], queue: [...thread.queue, item] };
}

export function runNow(thread: Thread, item: FollowUp): Thread {
  if (!thread.queue.includes(item) || thread.queueDraft) return thread;
  const current = activeRun(thread) ? stop(thread) : thread;

  const session = start(
    { ...current, plan: item.plan, files: item.files, thorough: item.thorough },
    item.prompt,
  );

  return {
    ...session,
    plan: thread.plan,
    thorough: thread.thorough,
    files: thread.files,
    draft: thread.draft,
    held: false,
    queue: thread.queue.filter((entry) => entry !== item),
  };
}

// A timer is tied to the precise pending event or queue item, not to the editor draft.
export function nextWork(thread: Thread) {
  if (!activeRun(thread)) {
    if (thread.held || thread.queueDraft) return null;
    return thread.queue[0] ?? null;
  }

  if (thread.paused || thread.session.turns.at(-1)?.status === 'waiting')
    return null;

  return thread.next[0] ?? null;
}

export function tick(thread: Thread, expected: ReturnType<typeof nextWork>) {
  if (!expected || expected !== nextWork(thread)) return thread;
  return 'type' in expected ? advance(thread) : runNow(thread, expected);
}

export function checkpoint(
  thread: Thread,
  { head, revision }: CheckpointRequest<Checkpoint>,
): Thread {
  if (
    thread.versions[0] !== head ||
    thread.text !== head.text ||
    !thread.versions.includes(revision) ||
    activeRun(thread) ||
    thread.plan ||
    thread.queue.length
  )
    return thread;

  const id = String(thread.session.turns.length + 1);

  const started = emitSession(thread.session, id, {
    type: 'start',
    prompt: 'Restore ' + revision.label,
  });

  const restored = emitSession(started, id, {
    type: 'tool',
    id: 'restore',
    title: 'Restored ' + thread.repo.path,
    status: 'succeeded',
    data: {
      kind: 'edit',
      file: { path: thread.repo.path, before: head.text, after: revision.text },
    },
  });

  const session = emitSession(restored, id, { type: 'finish' });

  const versions = [
    {
      id,
      label: 'Restore ' + String(thread.versions.length),
      text: revision.text,
    },
    ...thread.versions,
  ];

  return { ...thread, text: revision.text, session, versions };
}

export function fork(thread: Thread, revision: Checkpoint, id: string): Thread {
  const fresh = makeThread(
    id,
    thread.repo.project,
    'Fork · ' + (thread.title || thread.repo.project),
  );

  return {
    ...fresh,
    text: revision.text,
    versions: [{ ...revision, id: '0', label: 'Fork point' }],
    thorough: thread.thorough,
    plan: thread.plan,
  };
}

export function planProgress(thread: Thread, planId: string): AgentPlanStep[] {
  const steps = thread.plans[planId] ?? [];

  const run = thread.session.turns.find(
    (turn) => thread.implementations[turn.id] === planId,
  );

  if (!run) return steps;
  const cancelled = run.status === 'failed' || run.status === 'cancelled';

  const declined = run.parts.some(
    (part) =>
      part.type === 'request' &&
      part.status === 'denied' &&
      (part.data.kind === 'edit' ||
        thread.answers[run.id + '/' + part.id]?.kind === 'choice'),
  );

  return steps.map((step) => {
    const part = run.parts.find((item) => item.id === step.id);

    if (part && part.type !== 'text') {
      if (part.status === 'succeeded' || part.status === 'approved')
        return { ...step, status: 'completed' };

      if (part.status === 'pending' || part.status === 'running')
        return { ...step, status: 'running' };

      if (part.status === 'failed') return { ...step, status: 'failed' };
      if (part.status === 'denied') return { ...step, status: 'skipped' };
    }

    if (cancelled || declined) return { ...step, status: 'skipped' };
    return step;
  });
}

export function answer(thread: Thread, key: string, reply: Reply) {
  const turn = thread.session.turns.at(-1);
  const part = turn?.parts.at(-1);

  if (
    !turn ||
    part?.type !== 'request' ||
    part.data.kind !== 'question' ||
    part.status !== 'pending' ||
    key !== turn.id + '/' + part.id
  )
    return thread;

  const scope = part.data.purpose === 'scope';
  const choice = reply.kind === 'choice' ? reply.value : null;
  const allowed = scope ? ['plan', 'test', 'fix'] : ['done', 'stop'];

  if (
    choice !== null &&
    (!allowed.includes(choice) || (choice === 'fix' && thread.plan))
  )
    return thread;

  if (reply.kind === 'text' && !reply.text.trim()) return thread;

  const session = emitSession(thread.session, turn.id, {
    type: 'decision',
    id: part.id,
    decision:
      (scope && reply.kind !== 'skip') || choice === 'done'
        ? 'approved'
        : 'denied',
  });

  let next = thread.next;

  if (scope) {
    if (reply.kind === 'skip') {
      next = message('I left the task unchanged.');
    } else {
      // Free text is planning guidance, never a command or permission to edit.
      next = script(
        thread,
        reply.kind === 'text' ? '/plan' : '/' + reply.value,
      );
    }

    if (next.at(-1)?.type !== 'request') next.push({ type: 'finish' });
  } else if (choice === 'stop') {
    next = [
      ...message(
        'Stopped the remaining checks. The approved edit is still applied.',
        'result',
      ),
      { type: 'finish' },
    ];
  }

  const guidance = scope && reply.kind === 'text' ? reply.text : undefined;

  return {
    ...thread,
    session,
    next,
    plans: planFor(thread, turn.id, next, guidance),
    answers: { ...thread.answers, [key]: reply },
  };
}
