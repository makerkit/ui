import { quoteSource, type ResearchSource } from '@kit/agentic';

export type EvidenceId = 'pilot' | 'margin' | 'van' | 'payroll' | 'feedback';
export interface Evidence extends ResearchSource {
  id: EvidenceId;
  passage: string;
}

function record(
  id: EvidenceId,
  title: string,
  origin: string,
  story: { lead: string; passage: string; note: string },
): Evidence {
  return {
    id,
    title,
    origin,
    revision: 'May pilot',
    text: [story.lead, story.passage, story.note].join('\n\n'),
    passage: story.passage,
  };
}

export const library = [
  record('pilot', 'Friday route log', 'Dispatch · May 24', {
    lead: 'Harbor Produce · West district · Four weekly departures',
    passage: 'The Friday van completed 90, 98, 94 and 102 deliveries.',
    note: 'Each departure used a single vehicle. All four runs finished before 8 pm.',
  }),
  record('margin', 'Order contribution', 'Finance · May 25', {
    lead: 'Per-order contribution, after picking, packaging and card fees',
    passage: 'Each delivered order contributes $3.25 toward route costs.',
    note: 'The calculation excludes driver time, rental, fuel and the evening packing shift.',
  }),
  record('van', 'Vehicle contract', 'Operations · May 26', {
    lead: 'West district · Weekly hire, effective through August',
    passage:
      'One van and driver cost $280 per Friday, including fuel for up to 120 stops.',
    note: 'A second vehicle requires a separate quote. The contract covers driving only.',
  }),
  record('feedback', 'Customer interviews', 'Field notes · May 27', {
    lead: 'Eight subscribers discussed their preferred delivery day.',
    passage: 'Six of eight households preferred Friday to a weekend slot.',
    note: 'All participants had already used the Friday pilot. This sample cannot establish new demand.',
  }),
  record('payroll', 'Evening shift memo', 'Staffing · May 29', {
    lead: 'Friday fulfillment · Correction to the pilot cost sheet',
    passage:
      'Two extra packing hours at $32 per hour add $64 to every Friday route.',
    note: 'The contribution report omitted these hours. The extra shift covers volumes up to one full van.',
  }),
];

export interface Scope {
  ids: ReadonlyArray<string>;
  extra: number;
}

export interface Report extends Scope {
  snapshot: ReturnType<typeof analyze>;
  id: string;
  restored?: string;
}

export const workers = [
  {
    id: 'demand',
    name: 'Demand',
    title: 'Estimate weekly stops',
    end: 2,
    uses: ['pilot', 'feedback'],
  },
  {
    id: 'route',
    name: 'Dispatch',
    title: 'Check capacity and hire costs',
    end: 4,
    uses: ['van'],
  },
  {
    id: 'finance',
    name: 'Finance',
    title: 'Reconcile margin with payroll',
    end: 6,
    uses: ['margin', 'payroll'],
  },
];

export const duration = 7;
export const version = (report: Report) => 'Report ' + report.id;
const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});
export const dollars = (minor: number) =>
  usd.format(minor / 100).replace('-', '−');

export function analyze(scope: Scope, step = duration) {
  const loaded = (id: EvidenceId) =>
    scope.ids.includes(id) &&
    workers.some((worker) => worker.uses.includes(id) && step >= worker.end);

  const observed = loaded('pilot') ? (90 + 98 + 94 + 102) / 4 : null;
  const stops = observed === null ? null : observed + scope.extra;
  const contribution = loaded('margin') ? 325 : null;
  const vehicle = loaded('van') ? 28000 : null;
  const payroll = loaded('payroll') ? 6400 : 0;

  const revenue =
    stops !== null && contribution !== null ? stops * contribution : null;

  const cost = vehicle !== null ? vehicle + payroll : null;
  const net = revenue !== null && cost !== null ? revenue - cost : null;

  const breakEven =
    cost !== null && contribution !== null
      ? Math.ceil(cost / contribution)
      : null;

  const evidence = library.filter((source) => loaded(source.id));

  const refs = evidence.map((source) => ({
    source: { ...source },
    quote: quoteSource(source, source.passage),
  }));

  const ready = step >= duration;

  const missing = library.filter(
    (source) =>
      ['pilot', 'van', 'margin'].includes(source.id) &&
      !scope.ids.includes(source.id),
  );

  let conclusion = 'Checking the Friday route';
  let decision = 'Analysts are reviewing the selected records in parallel.';

  if (ready && net === null) {
    conclusion = 'The estimate needs more evidence';

    decision =
      'Include ' +
      missing.map((item) => item.title).join(', ') +
      ' to estimate net contribution.';
  } else if (ready && net !== null && breakEven !== null && stops !== null) {
    if (net < 0) {
      conclusion = 'Hold the Friday rollout';

      decision =
        'At this volume, the route loses ' +
        dollars(-net) +
        ' per week. It needs ' +
        String(breakEven - stops) +
        ' more paid stops to break even.';
    } else if (scope.extra > 0) {
      conclusion = 'Test demand before committing';

      decision =
        'The scenario leaves ' +
        dollars(net) +
        ' per week, but assumes ' +
        String(scope.extra) +
        ' more deliveries than the pilot average.';
    } else {
      conclusion = 'The pilot appears profitable';

      decision =
        'The pilot clears the listed costs by ' +
        dollars(net) +
        ' per week. Verify the staffing allowance before signing a contract.';
    }
  }

  const findings = [
    {
      id: 'demand',
      heading: 'Demand',
      body:
        observed === null
          ? 'No route log in scope.'
          : String(observed) +
            ' weekly stops on average across four Fridays.' +
            (scope.extra
              ? ' The scenario adds ' + String(scope.extra) + ' stops.'
              : ''),
      sources: ['pilot'],
    },
    {
      id: 'route',
      heading: 'Operations',
      body:
        vehicle === null
          ? 'No vehicle contract in scope.'
          : 'One van can handle 120 stops for ' +
            dollars(vehicle) +
            '.' +
            (stops !== null
              ? ' That leaves ' + String(120 - stops) + ' spare slots.'
              : ''),
      sources: ['van'],
    },
    {
      id: 'finance',
      heading: 'Unit economics',
      body:
        (contribution === null
          ? 'Missing order contribution.'
          : 'Each drop contributes ' +
            dollars(contribution) +
            ' before route costs.') +
        (payroll
          ? ' Two extra packing hours add ' + dollars(payroll) + ' per route.'
          : ' Evening staffing is outside this estimate.'),
      sources: ['margin', 'payroll'],
    },
    {
      id: 'demand',
      heading: 'Interview bias',
      body: 'Six of eight respondents prefer Fridays. All had tried the service, so their responses cannot predict new orders.',
      sources: ['feedback'],
    },
  ].filter(
    (finding) =>
      workers.some(
        (worker) => worker.id === finding.id && step >= worker.end,
      ) &&
      (finding.heading !== 'Interview bias' || loaded('feedback')),
  );

  return {
    conclusion,
    decision,
    observed,
    contribution,
    stops,
    vehicle,
    payroll,
    revenue,
    cost,
    net,
    breakEven,
    refs,
    findings,
    ready,
  };
}

const firstScope: Scope = {
  ids: library.filter((item) => item.id !== 'payroll').map((item) => item.id),
  extra: 0,
};

export const initial: Report = {
  id: '1',
  ...firstScope,
  snapshot: analyze(firstScope),
};

export function compareResearch(previous: Report, current: Report) {
  const notes: Array<string> = [];
  const before = previous.snapshot.net;
  const after = current.snapshot.net;

  if (before !== null && after !== null) {
    const delta = after - before;

    notes.push(
      'Net change ' + (delta > 0 ? '+' : '') + dollars(delta) + ' per Friday',
    );
  }

  if (previous.extra !== current.extra) {
    notes.push(
      'Additional stops ' +
        String(previous.extra) +
        ' → ' +
        String(current.extra),
    );
  }

  for (const { source } of current.snapshot.refs) {
    if (!previous.ids.includes(source.id)) {
      notes.push('Added ' + source.title);
    }
  }

  for (const { source } of previous.snapshot.refs) {
    if (!current.ids.includes(source.id)) {
      notes.push('Removed ' + source.title);
    }
  }

  return notes.join(' · ') || 'No changes to the selected evidence';
}
