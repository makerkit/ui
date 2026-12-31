import {
  applyHunks,
  createSession,
  diffFile,
  emitSession,
  selectHunks,
  type AgentSession,
  type AgentPlanStep,
  type QueueDraft,
  type QuestionTextDraft,
  type AgentUpdate,
  type ComposerSuggestion,
  type FileChange,
} from '@kit/agentic';

import { projects } from './projects';

export type Worker = {
  id: string;
  name: string;
  status: 'running' | 'succeeded' | 'failed' | 'cancelled';
  detail: string;
};
type Fixture = (typeof projects)[number];
export type Data =
  | { kind: 'command'; output: string }
  | { kind: 'file'; text: string }
  | { kind: 'workers'; agents: Worker[] }
  | { kind: 'edit'; file: FileChange }
  | { kind: 'question'; purpose: 'scope' | 'manual' };
export type Checkpoint = { id: string; label: string; text: string };
export type FollowUp = {
  id: string;
  prompt: string;
  files: string[];
  plan: boolean;
  thorough: boolean;
};
type Step = AgentUpdate<Data>;
export type Reply =
  | { kind: 'choice'; value: string }
  | { kind: 'text'; text: string }
  | { kind: 'skip' };

export type Thread = {
  session: AgentSession<Data>;
  repo: Fixture;
  title: string;
  draft: string;
  text: string;
  next: Step[];
  paused: boolean;
  queue: FollowUp[];
  queueDraft: QueueDraft | null;
  held: boolean;
  versions: Checkpoint[];
  plans: Record<string, AgentPlanStep[]>;
  implementations: Record<string, string>;
  answers: Record<string, Reply>;
  written: Record<string, QuestionTextDraft>;
  choices: Record<string, string>;

  plan: boolean;
  thorough: boolean;
  files: string[];
  suggestions: ComposerSuggestion[];
};

const commands = {
  ask: 'Choose the next action',
  fix: 'Propose an edit and verify the result',
  test: 'Run the regression test',
  plan: 'Investigate without editing',
  diff: 'Inspect local changes',
  undo: 'Propose reverting the last edit',
  help: 'List sandbox commands',
};

export function message(text: string, id = 'reply'): Step[] {
  return (text.match(/\S+\s*/g) ?? []).map((word) => ({
    type: 'delta',
    id,
    text: word,
  }));
}

// This deterministic fixture never executes commands or evaluates file content.
function tests({ repo, text }: Thread, id = 'test'): Step[] {
  const passed = text === repo.after;
  const base = { type: 'tool', id, title: repo.command } as const;

  return [
    {
      ...base,
      status: 'running',
      data: { kind: 'command', output: 'Running ' + repo.spec + ' …' },
    },
    {
      ...base,
      status: passed ? 'succeeded' : 'failed',
      data: {
        kind: 'command',
        output: passed
          ? '✓ ' + repo.check + '\n1 test passed'
          : '✗ ' + repo.check + '\n' + repo.failure,
      },
    },
  ];
}

function read({ repo, text }: Thread, name: string): Step {
  return {
    type: 'tool',
    id: name,
    title: name,
    status: 'succeeded',
    data: { kind: 'file', text: name === repo.path ? text : repo.test },
  };
}

function propose({ repo, text }: Thread): Step {
  const revert = text === repo.after;

  return {
    type: 'request',
    id: 'edit',
    title: revert ? 'Revert this edit?' : 'Allow this edit?',
    data: {
      kind: 'edit',
      file: {
        path: repo.path,
        before: text,
        after: revert ? repo.before : repo.after,
      },
    },
  };
}

function delegate(repo: Fixture): Step[] {
  const tasks = [
    ['Source', repo.path + ' · ' + repo.diagnosis],
    ['Tests', repo.spec + ' · ' + repo.failure],
    ['Review', repo.plan],
  ];

  return [0, 1, 2, 3].map((done) => ({
    type: 'tool',
    id: 'workers',
    title: 'Investigate',
    status: done === 3 ? 'succeeded' : 'running',
    data: {
      kind: 'workers',
      agents: tasks.map(([name, detail], i) => ({
        id: String(i),
        name: name!,
        detail: i < done ? detail! : 'Working…',
        status: i < done ? 'succeeded' : 'running',
      })),
    },
  }));
}

export function workers(session: AgentSession<Data>) {
  for (const turn of session.turns.toReversed()) {
    for (const part of turn.parts) {
      if (part.type === 'tool' && part.data.kind === 'workers') {
        return part.data.agents.map((agent) =>
          part.status === 'cancelled' && agent.status === 'running'
            ? { ...agent, status: 'cancelled' as const, detail: 'Stopped' }
            : agent,
        );
      }
    }
  }

  return [];
}

export function changes({ session, repo, text }: Thread) {
  const part = session.turns.at(-1)?.parts.at(-1);

  if (
    part?.type === 'request' &&
    part.status === 'pending' &&
    part.data.kind === 'edit'
  )
    return [part.data.file];

  return text === repo.before
    ? []
    : [{ path: repo.path, before: repo.before, after: text }];
}

export function script(thread: Thread, prompt: string): Step[] {
  const { repo, text, plan, thorough } = thread;
  const fixed = text === repo.after;

  const files = [repo.path, repo.spec].filter((name) =>
    prompt.includes('@' + name),
  );

  const intent = files
    .reduce((line, file) => line.replaceAll('@' + file, ''), prompt)
    .trim();

  const command = intent.split(/\s/)[0]?.toLowerCase();

  const fix =
    command === '/fix' || /\b(fix|patch|repair|implement)\b/i.test(intent);

  const explain = command === '/plan' || /\b(explain|why|plan)\b/i.test(intent);

  if (
    command === '/ask' ||
    (!command?.startsWith('/') &&
      !fix &&
      !explain &&
      !files.length &&
      !plan &&
      !/\b(run|test)\b/i.test(intent))
  ) {
    return [
      {
        type: 'request',
        id: 'scope',
        title: 'How should I approach this task?',
        data: { kind: 'question', purpose: 'scope' },
      },
    ];
  }

  if (command === '/undo') {
    if (plan) return message('Switch to Build to request a revert.');
    return fixed ? [propose(thread)] : message('The working tree is clean.');
  }

  if (command === '/diff') {
    const file = changes(thread)[0];

    return file
      ? [
          {
            type: 'tool',
            id: 'diff',
            status: 'succeeded',
            title: 'Working changes',
            data: { kind: 'edit', file },
          },
        ]
      : message('The working tree is clean.');
  }

  if (
    command === '/test' ||
    (!fix && !explain && /\b(run|test)\b/i.test(intent))
  ) {
    return [
      ...tests(thread),
      ...message(
        fixed
          ? 'The regression test passed.'
          : 'The regression test failed. Run /fix to review a patch.',
      ),
    ];
  }

  if (command === '/help')
    return message(
      Object.entries(commands)
        .map(([key, detail]) => '/' + key + '    ' + detail)
        .join('\n'),
    );

  if (!fix && !explain && files.length)
    return files.map((name) => read(thread, name));

  if (!fix && !explain && !plan)
    return message(
      'This sandbox simulates one task per project. Try “' +
        repo.task +
        '” or use /help for commands.',
    );

  const steps = [
    read(thread, repo.path),
    ...files
      .filter((name) => name !== repo.path)
      .map((name) => read(thread, name)),
    ...tests(thread),
  ];

  if (fixed)
    return [
      ...steps,
      ...message('The fix is already in place. The regression test passes.'),
    ];

  if (thorough) steps.push(...delegate(repo));
  steps.push(...message(repo.diagnosis));

  if (plan || explain)
    return [
      ...steps,
      {
        type: 'delta',
        id: 'plan',
        text: 'Review the plan before I change the file.',
      },
    ];

  return [...steps, propose(thread)];
}

export function planFor(
  thread: Thread,
  id: string,
  next: Step[],
  guidance?: string,
) {
  return next.some((step) => step.type === 'delta' && step.id === 'plan')
    ? {
        ...thread.plans,
        [id]: [
          {
            id: 'edit',
            title: thread.repo.plan,
            locked: true,
            ...(guidance ? { description: guidance } : {}),
          },
          {
            id: 'verify',
            title: 'Run ' + thread.repo.command,
            dependsOn: ['edit'],
          },
          { id: 'diff', title: 'Inspect the final diff', dependsOn: ['edit'] },
        ],
      }
    : thread.plans;
}

export function start(
  thread: Thread,
  input: string,
  implementing: string | null = null,
) {
  const prompt = [
    input.trim(),
    ...thread.files
      .filter((path) => !input.includes('@' + path))
      .map((path) => '@' + path),
  ]
    .join(' ')
    .trim();

  const session = emitSession(
    thread.session,
    String(thread.session.turns.length + 1),
    { type: 'start', prompt },
  );

  if (!prompt || session.turns.length === thread.session.turns.length)
    return thread;

  const next = script(thread, prompt);
  const plans = planFor(thread, session.turns.at(-1)!.id, next);
  if (next.at(-1)?.type !== 'request') next.push({ type: 'finish' });

  return {
    ...thread,
    session,
    next,
    plans,
    implementations: implementing
      ? { ...thread.implementations, [session.turns.at(-1)!.id]: implementing }
      : thread.implementations,
    paused: false,
    draft: '',
    files: [],
    title: thread.title || prompt.slice(0, 44),
  };
}

export function advance(thread: Thread) {
  const [step, ...next] = thread.next;
  if (!step) return thread;

  return {
    ...thread,
    session: emitSession(thread.session, thread.session.turns.at(-1)!.id, step),
    next,
  };
}

export function stop(thread: Thread) {
  const turn = thread.session.turns.at(-1);
  if (!turn) return thread;

  return {
    ...thread,
    session: emitSession(thread.session, turn.id, { type: 'cancel' }),
    next: [],
    paused: false,
    held: thread.queue.length > 0,
  };
}

export function makeThread(
  id: string,
  project: string,
  title = '',
  prompt = '',
) {
  const repo =
    projects.find((item) => item.project === project) ?? projects[0]!;

  const suggestions: ComposerSuggestion[] = [
    ...Object.entries(commands).map(([label, description]) => ({
      id: label,
      label,
      description,
      trigger: '/' as const,
    })),
    ...[repo.path, repo.spec].map((label) => ({
      id: label,
      label,
      trigger: '@' as const,
    })),
  ];

  let thread: Thread = {
    repo,
    session: createSession<Data>({ id, scopeKey: 'local-' + repo.project }),
    title,
    draft: '',
    text: repo.before,
    next: [],
    paused: false,
    held: false,
    queue: [],
    queueDraft: null,
    versions: [{ id: '0', label: 'Original', text: repo.before }],
    plans: {},
    implementations: {},
    answers: {},
    written: {},
    choices: {},
    plan: false,
    files: [],
    thorough: true,
    suggestions,
  };

  if (prompt) {
    thread = start(thread, prompt);
    while (thread.next.length) thread = advance(thread);
  }

  return thread;
}

export function initialThreads() {
  return [
    makeThread('1', 'storefront', 'Fix cart totals', projects[0]!.task),
    makeThread(
      '2',
      'storefront',
      'Investigate failing test',
      '/plan @tests/cart.test.ts',
    ),
    makeThread('3', 'docs-site', 'Check installation links', '/test'),
    makeThread('4', 'billing', 'Review currency rounding', '/plan'),
    makeThread('5', 'docs-site', 'Read the quick start', '@guide.md'),
    makeThread('6', 'billing', 'Verify amount conversion', '/test'),
  ];
}

export function decide(thread: Thread, allow: boolean) {
  const turn = thread.session.turns.at(-1);
  const request = turn?.parts.at(-1);

  if (
    !turn ||
    request?.type !== 'request' ||
    request.status !== 'pending' ||
    request.data.kind !== 'edit'
  )
    return thread;

  const file = request.data.file;

  const selection = selectHunks(
    file,
    diffFile(file).hunks.map((h) => h.id),
  );

  const applied = applyHunks(file, thread.text, selection);

  if (allow && applied.status !== 'applied') {
    return {
      ...thread,
      session: emitSession(thread.session, turn.id, {
        type: 'failure',
        error: 'The file changed. Request a new patch.',
      }),
    };
  }

  const text =
    allow && applied.status === 'applied' ? applied.text : thread.text;

  const session = emitSession(thread.session, turn.id, {
    type: 'decision',
    id: request.id,
    decision: allow ? 'approved' : 'denied',
  });

  const next: Step[] = [];
  const origin = thread.implementations[turn.id];
  const plan = origin ? thread.plans[origin] : null;

  if (allow) {
    if (!plan) next.push(...tests({ ...thread, text }, 'verify'));

    for (const step of plan ?? []) {
      if (step.id === 'edit') continue;

      if (step.id === 'verify' && step.title === 'Run ' + thread.repo.command)
        next.push(...tests({ ...thread, text }, 'verify'));
      else if (step.id === 'diff' && step.title === 'Inspect the final diff')
        next.push({
          type: 'tool',
          id: 'diff',
          title: step.title,
          status: 'succeeded',
          data: { kind: 'edit', file },
        });
      else
        next.push({
          type: 'request',
          id: step.id,
          title: step.title,
          data: { kind: 'question', purpose: 'manual' },
        });
    }
  }

  let summary = 'Skipped the edit. No files changed.';

  if (allow)
    summary =
      text === thread.repo.after
        ? 'Applied the patch. The regression test now passes.'
        : 'Restored the original file. The regression test fails again.';

  if (
    allow &&
    plan &&
    !next.some((step) => step.type === 'tool' && step.id === 'verify')
  )
    summary = 'Applied the patch without running the regression test.';

  next.push(...message(summary, 'result'), { type: 'finish' });

  const versions = allow
    ? [
        { id: turn.id, label: 'Edit ' + String(thread.versions.length), text },
        ...thread.versions,
      ]
    : thread.versions;

  return { ...thread, session, text, next, versions };
}
