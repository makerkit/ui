import {
  createSession,
  emitSession,
  type AgentSession,
  type AgentTurn,
  type AgentPlanStep,
} from '@kit/agentic';

import {
  analyze,
  channels,
  format,
  initial,
  type Query,
  type Result,
} from './analysis';

export type Mode = 'trend' | 'drivers' | 'scenario' | 'brief';
export type Assumption = { channel: string; percent: number };
export type Run = Query & { mode: Mode; assumption?: Assumption; step: number };
export type Session = AgentSession<Run>;

export function runOf(turn?: AgentTurn<Run>) {
  return turn?.parts.find((part) => part.type === 'tool')?.data;
}

export function pendingOf(turn?: AgentTurn<Run>) {
  const request = turn?.parts.find((p) => p.type === 'request');
  return request?.status === 'pending' ? request.data : undefined;
}

function parse(
  prompt: string,
  previous: Run | undefined,
  mode?: Mode,
): Run | undefined {
  const text = prompt.toLowerCase();

  const matched = channels.filter((c) =>
    text.includes(c.name.toLowerCase().replace(/s$/, '')),
  );

  const all =
    matched.length > 1 ||
    /all channels|across channels|by channel|breakdown/.test(text);

  const selected = matched[0]?.name ?? previous?.channel ?? initial.channel;
  const channel = all ? initial.channel : selected;
  let metric: Query['metric'] | undefined;

  if (/average|\baov\b/.test(text)) metric = 'Average order';
  else if (/revenue|sales|income/.test(text)) metric = 'Revenue';
  else if (/order|volume/.test(text)) metric = 'Orders';

  if (!mode) {
    if (/what if|what-if|scenario|simulate|model a/.test(text))
      mode = 'scenario';
    else if (/brief|draft|summari[sz]e|team update|write up/.test(text))
      mode = 'brief';
    else if (
      /drivers|explain|why|what drove|breakdown|break down|contribution|rank/.test(
        text,
      )
    )
      mode = 'drivers';
  }

  if (mode === 'scenario') {
    const raw = text.match(/([+-]?\d+(?:\.\d+)?)\s*%/)?.[1];

    const decrease =
      /drop|decline|fell|fall|lose|decreas|shrank|down|less|fewer|cut|reduc/.test(
        text,
      );

    const percent = Number(raw ?? 20);

    const target =
      selected === initial.channel ? analyze(initial).leader.name : selected;

    return {
      ...initial,
      mode,
      step: 0,
      assumption: {
        channel: target,
        percent: decrease ? -Math.abs(percent) : percent,
      },
    };
  }

  if (mode === 'brief' && !metric && !all && !matched.length && previous)
    return { ...previous, mode, step: 0 };

  if (!mode && !metric && !matched.length && !all) return;

  return {
    metric: metric ?? previous?.metric ?? initial.metric,
    channel: mode === 'drivers' ? initial.channel : channel,
    mode: mode ?? 'trend',
    step: 0,
  };
}

export function simulate(assumption: Assumption) {
  const base = analyze(initial);
  const channel = channels.find((item) => item.name === assumption.channel)!;

  const original = base.data
    .filter((row) => row.channel === channel.name)
    .reduce((n, row) => n + row.current, 0);

  const modeled = Math.round((original * (100 + assumption.percent)) / 100);
  const delta = (modeled - original) * channel.price;
  const revenue = base.q2 + delta;
  const sign = assumption.percent > 0 ? '+' : '';
  const label = channel.name + ' orders ' + sign + assumption.percent + '%';

  const summary =
    delta === 0
      ? label +
        ' would leave Q2 revenue unchanged at ' +
        format('Revenue', base.q2) +
        ' after rounding to whole orders.'
      : 'With ' +
        Math.abs(assumption.percent) +
        '%' +
        (assumption.percent < 0 ? ' fewer ' : ' more ') +
        channel.name +
        ' orders, Q2 revenue would be ' +
        format('Revenue', revenue) +
        ', ' +
        format('Revenue', Math.abs(delta)) +
        (delta < 0 ? ' below' : ' above') +
        ' the recorded ' +
        format('Revenue', base.q2) +
        '.';

  return {
    label,
    original,
    modeled,
    delta,
    revenue,
    price: channel.price,
    summary,
    baseline: base.q2,
  };
}

export function rank(result: Result) {
  return result.sources.toSorted((a, b) => b.q2 - b.q1 - (a.q2 - a.q1));
}

function explain(result: Result) {
  const { leader, metric, q1, q2 } = result;

  if (metric === 'Average order') {
    return 'Each channel kept the same price per order. The overall average changed because the mix of orders shifted between channels.';
  }

  const share = (((leader.q2 - leader.q1) / (q2 - q1)) * 100).toFixed(1);

  const orders = result.data
    .filter((row) => row.channel === leader.name)
    .reduce((sum, row) => sum + row.current - row.orders, 0);

  return (
    leader.name +
    ' accounted for ' +
    share +
    '% of the ' +
    format(metric, q2 - q1) +
    (metric === 'Orders' ? ' additional orders.' : ' increase.') +
    ' That channel added ' +
    orders +
    ' orders at ' +
    format('Revenue', leader.price) +
    ' each.'
  );
}

export function answerFor(run: Run) {
  const result = analyze(run);
  const scenario = run.assumption && simulate(run.assumption);
  if (run.mode === 'scenario' && scenario) return scenario.summary;
  if (run.mode === 'drivers') return explain(result);

  if (run.mode === 'brief') {
    const lines = ['Q2 2027 · ' + result.title, result.summary];

    if (scenario) {
      lines.push(
        'Scenario only. ' +
          scenario.summary +
          ' This assumes unchanged order values and no change in the other channels.',
      );
    } else if (result.sources.length > 1) {
      lines.push(explain(result));
    } else {
      const peak = result.points.reduce((a, b) => (b.q2 > a.q2 ? b : a));

      lines.push(
        'The highest weekly figure was ' +
          format(run.metric, peak.q2) +
          ' in ' +
          peak.week +
          '.',
      );
    }

    lines.push(
      'Source · Sales ledger, 13 weeks per quarter. Excludes taxes and refunds.',
    );

    return lines.join('\n\n');
  }

  return [result.summary, result.insight].join('\n').trim();
}

const outputs = {
  trend: 'Plot the weekly comparison',
  drivers: 'Rank contributions by channel',
  scenario: 'Estimate the revenue impact',
  brief: 'Draft a team update',
};

export function plan(run: Run, status: string): AgentPlanStep[] {
  const steps = [
    'Read the sales ledger for ' +
      (run.channel === initial.channel ? 'all channels' : run.channel),
    'Compare ' + run.metric.toLowerCase() + ' across 13 weeks per quarter',
    outputs[run.mode],
  ];

  return steps.map((title, index) => {
    let state: AgentPlanStep['status'] = 'pending';

    if (status === 'succeeded' || index < run.step) state = 'completed';
    else if (status === 'cancelled') state = 'skipped';
    else if (index === run.step) state = 'running';

    return { id: String(index), title, status: state };
  });
}

function progress(session: Session, id: string, run: Run) {
  return emitSession(session, id, {
    type: 'tool',
    id: 'analysis',
    status: 'running',
    data: run,
    title: plan(run, 'running')[run.step]!.title,
  });
}

export function start(session: Session, prompt: string, mode?: Mode) {
  const last = session.turns.at(-1);
  if (last?.status === 'running' || last?.status === 'waiting') return session;
  const id = String(session.turns.length + 1);

  const previous = session.turns.findLast(
    (t) => t.status === 'completed' && runOf(t),
  );

  const run = parse(prompt, runOf(previous), mode);
  const next = emitSession(session, id, { type: 'start', prompt });

  if (!run) {
    const help = emitSession(next, id, {
      type: 'delta',
      id: 'help',
      text: 'I can compare Q2 and Q1 sales, explain growth, model a change to order volume or draft a team update. Try one of the suggestions below.',
    });

    return emitSession(help, id, { type: 'finish' });
  }

  if (run.mode === 'scenario')
    return emitSession(next, id, {
      type: 'request',
      id: 'assumption',
      title: 'Model a change in Q2 orders',
      data: run,
    });

  return progress(next, id, run);
}

export function confirm(session: Session, assumption: Assumption) {
  const turn = session.turns.at(-1);
  const run = pendingOf(turn);
  if (!turn || !run || !validChange(assumption)) return session;

  const approved = emitSession(session, turn.id, {
    type: 'decision',
    id: 'assumption',
    decision: 'approved',
  });

  return progress(approved, turn.id, { ...run, assumption });
}

export function validChange({ channel, percent }: Assumption) {
  return (
    channels.some((c) => c.name === channel) &&
    Number.isFinite(percent) &&
    percent >= -100 &&
    percent <= 100 &&
    percent !== 0
  );
}

export function advance(session: Session) {
  const turn = session.turns.at(-1);
  const run = runOf(turn);
  if (!turn || turn.status !== 'running' || !run) return session;

  if (run.step < 2)
    return progress(session, turn.id, { ...run, step: run.step + 1 });

  const result = analyze(run);

  const next = emitSession(session, turn.id, {
    type: 'tool',
    id: 'analysis',
    status: 'succeeded',
    data: run,
    title: 'Analyzed ' + result.data.length + ' weekly records',
  });

  const answer = emitSession(next, turn.id, {
    type: 'delta',
    id: 'answer',
    text: answerFor(run),
  });

  return emitSession(answer, turn.id, { type: 'finish' });
}

export function sessionFor(id: string, prompt?: string) {
  const session = createSession<Run>({ id, scopeKey: 'prism:alex:1' });
  if (!prompt) return session;
  let seeded = start(session, prompt);
  while (seeded.turns.at(-1)?.status === 'running') seeded = advance(seeded);
  return seeded;
}
