import {
  defineFilters,
  emptyQuery,
  operatorLabels,
  validateFilters,
  compileFilters,
  type Group,
} from '@kit/filters/model';
import type { WorkflowRun, Attempt } from '@kit/workflow-builder';
import {
  arrange,
  createStep,
  issue,
  isMapping,
  record,
  mapFields,
  reference,
  validateWorkflow,
  variableResolver,
  type Catalog,
  type Step,
  type Workflow,
  type Link,
  type Config,
  type Json,
  type Field,
  type Variable,
  type Destination,
  type Operation,
  type Mappings,
  type Scalar,
  type Draft,
  type DefinitionSpec,
} from '@kit/workflow-builder/model';
export const answers = {
  name: 'Alex',
  email: 'alex@example.test',
  company: 'Juniper',
  project: 'Campaign',
  budget: 7500,
  date: '2027-06-04',
  description: 'Product launch',
};
export const formFields: Field[] = [
  { id: 'name', label: 'Full name', type: 'text' },
  { id: 'email', label: 'Work email', type: 'email' },
  { id: 'company', label: 'Company', type: 'text' },
  { id: 'budget', label: 'Estimated budget', type: 'number' },
  { id: 'project', label: 'Project type', type: 'text', group: 'Project' },
  { id: 'date', label: 'Desired date', type: 'date', group: 'Project' },
  { id: 'description', label: 'Description', type: 'text', group: 'Project' },
].map(
  (f) => ({ ...f, sample: answers[f.id as keyof typeof answers] }) as Field,
);
export const targets: Destination[] = [
  { id: 'name', label: 'Name', type: 'text', required: true },
  { id: 'email', label: 'Email', type: 'email', required: true },
  { id: 'company', label: 'Organization', type: 'text', required: true },
  {
    id: 'budget',
    label: 'Estimated value',
    type: 'number',
    currency: 'USD',
    required: true,
  },
];
export const operations: Operation[] = [
  {
    id: 'upper',
    label: 'Uppercase',
    type: 'text',
    apply: (v) => String(v).toUpperCase(),
  },
];
export function defaultMapping(source: string): Mappings {
  return Object.fromEntries(
    targets.map((t) => [
      t.id,
      { value: reference({ ...t, source, sourceName: 'Submission' }) },
    ]),
  );
}
export type Sample = typeof answers & {
  international: boolean;
  category: string;
  failed: number;
  active: boolean;
  decision: string;
  rescheduled: boolean;
  failure: boolean;
};
export const sample: Sample = {
  ...answers,
  international: false,
  category: 'Billing',
  failed: 1,
  active: true,
  decision: 'pending',
  rescheduled: false,
  failure: false,
};
export const fields = defineFilters<Sample>([
  { id: 'budget', label: 'Budget', type: 'number' },
  { id: 'company', label: 'Company', type: 'text' },
  { id: 'date', label: 'Project date', type: 'date' },
  { id: 'active', label: 'Booking active', type: 'boolean' },
  { id: 'international', label: 'International', type: 'boolean' },
  { id: 'failed', label: 'Failed rows', type: 'number' },
  {
    id: 'category',
    label: 'Category',
    type: 'select',
    options: ['Billing', 'Technical', 'Other'].map((value) => ({
      value,
      label: value,
    })),
  },
]);
export function predicate(field = 'budget', value = '5000'): Config {
  const query = emptyQuery();

  if (['active', 'international'].includes(field))
    query.where.rules.push({ field, operator: 'true', values: [] });
  else query.where.rules.push({ field, operator: 'gte', values: [value] });

  return { condition: JSON.parse(JSON.stringify(query)) as Json };
}
export function readCondition(config: Config, variables: Variable[]) {
  const options = fields.filter((f) => variables.some((v) => v.id === f.id));
  const q = validateFilters(config.condition, options);

  if (q.search || q.scope || q.sort.length || !q.where.rules.length)
    throw Error('Provide a condition');

  return q;
}
export function describe(group: Group): string {
  return group.rules
    .map((rule) => {
      if ('rules' in rule) return '(' + describe(rule) + ')';

      return [
        fields.find((f) => f.id === rule.field)?.label,
        operatorLabels[rule.operator],
        rule.values.join(', '),
      ].join(' ');
    })
    .join(group.match === 'all' ? ' AND ' : ' OR ');
}
export type RouteRules = {
  order: ('billing' | 'technical')[];
  billing: Config;
  technical: Config;
};
function categoryRule(value: string) {
  const condition = emptyQuery();

  condition.where.rules.push({
    field: 'category',
    operator: 'eq',
    values: [value],
  });

  return { condition: JSON.parse(JSON.stringify(condition)) as Json };
}

const routing: RouteRules = {
  order: ['billing', 'technical'],
  billing: categoryRule('Billing'),
  technical: categoryRule('Technical'),
};

function isRouting(c: Config): c is RouteRules {
  return (
    Array.isArray(c.order) &&
    c.order.length === 2 &&
    c.order.includes('billing') &&
    c.order.includes('technical') &&
    record(c.billing) &&
    record(c.technical)
  );
}

function ports(...labels: string[]) {
  return () => ({
    inputs: [{ id: 'in' }],
    outputs: labels.map((label, i) => ({
      label,
      id: label.toLowerCase(),
      fallback: i === labels.length - 1,
    })),
  });
}

const step = (
  type: string,
  name: string,
  kind: DefinitionSpec['kind'] = 'action',
  extra: Partial<DefinitionSpec> = {},
): DefinitionSpec => ({ type, name, version: 1, kind, defaults: {}, ...extra });
export const owners = [
  { id: 'sarah', label: 'Sarah Chen' },
  { id: 'mei', label: 'Mei Lin' },
];
export const catalog: Catalog = [
  step('form', 'Form submitted', 'trigger', { fields: () => formFields }),
  step('event', 'Record created', 'trigger', {
    fields: (c) =>
      fields
        .filter((f) => f.id === c.field)
        .map(
          (f) =>
            ({
              id: f.id,
              label: f.label,
              type: f.type === 'select' ? 'text' : f.type,
            }) as Field,
        ),
  }),
  step('map', 'Validate & map', 'integration', {
    defaults: { mapping: {} },
    accepts: (c) => isMapping(c.mapping),
    fields: () => targets,
    validate: (c, v) =>
      mapFields(targets, v, c.mapping as Mappings, operations).issues,
  }),
  step('condition', 'Check condition', 'condition', {
    defaults: predicate(),
    ports: ports('Yes', 'No'),
    validate: (c, v) => {
      try {
        readCondition(c, v);
        return [];
      } catch {
        return [issue('Choose an available filter and value', 'condition')];
      }
    },
  }),
  step('deal', 'Create qualified deal', 'action', {
    fields: () => [
      { id: 'dealId', label: 'Deal ID', type: 'record' },
      { id: 'link', label: 'Deal URL', type: 'url' },
    ],
  }),
  step('assign', 'Assign sales owner', 'human', {
    defaults: { owner: 'sarah' },
    validate: (c) =>
      owners.some((o) => o.id === c.owner)
        ? []
        : [issue('Select an eligible owner', 'owner')],
  }),
  step('notify', 'Send notification', 'notification', {
    defaults: { audience: 'Owner' },
    validate: (c) =>
      typeof c.audience === 'string' && c.audience.trim()
        ? []
        : [issue('Choose a recipient', 'audience')],
  }),
  step('task', 'Create follow-up task', 'action', {
    defaults: { title: 'Schedule a call' },
    validate: (c) =>
      asText(c.title).trim() ? [] : [issue('Supply a task title', 'title')],
  }),
  step('review', 'Add to review queue', 'human'),
  step('delay', 'Wait until reminder', 'delay', {
    defaults: { time: '09:00', zone: 'America/New_York' },
    accepts: (c) => {
      if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(asText(c.time))) return false;

      try {
        new Intl.DateTimeFormat('en', { timeZone: asText(c.zone) });
        return true;
      } catch {
        return false;
      }
    },
  }),
  step('approve', 'Request approval', 'approval', {
    defaults: { reviewer: 'manager', amendment: false },
    ports: (c) =>
      c.amendment === true
        ? ports('Approved', 'Rejected', 'Changes')()
        : ports('Approved', 'Rejected')(),
    validate: (c) =>
      ['manager', 'compliance', 'procurement'].includes(asText(c.reviewer))
        ? []
        : [issue('Choose a reviewer')],
  }),
  step('route', 'Route by category', 'branch', {
    defaults: routing,
    accepts: isRouting,
    ports: (c) =>
      ports(
        ...(c as RouteRules).order.map((id) =>
          id === 'billing' ? 'Billing' : 'Technical',
        ),
        'Other',
      )(),
    validate: (c, v) => {
      for (const id of (c as RouteRules).order) {
        try {
          readCondition(c[id] as Config, v);
        } catch {
          return [issue('Review ' + id + ' condition', 'condition')];
        }
      }

      return [];
    },
  }),
  step('record', 'Update record'),
  step('end', 'Finish', 'end'),
  step('state', 'New status', 'state'),
];
export const resource = {
  statuses: ['lead', 'qualified', 'proposal', 'won', 'lost'],
  initial: 'lead',
  final: ['won', 'lost'],
  transitions: [
    { from: ['lead', 'proposal'], to: 'qualified', action: 'update' },
    { from: ['qualified'], to: 'proposal', action: 'update' },
    { from: ['proposal'], to: 'won', action: 'close' },
    { from: ['lead', 'qualified', 'proposal'], to: 'lost', action: 'close' },
  ],
};
function transitionLabel(from: string, to: string) {
  if (to === 'qualified') return from === 'proposal' ? 'Reopen' : 'Qualify';
  if (to === 'proposal') return 'Send proposal';
  return 'Mark ' + to;
}
export function fromResource(input: {
  statuses: readonly string[];
  initial: string;
  final: readonly string[];
  transitions: readonly {
    from: readonly string[];
    to: string;
    action: string;
  }[];
}): Workflow {
  return {
    schema: 1,
    mode: 'machine',
    initial: input.initial,
    id: 'pipeline',
    revision: '1',
    name: 'Deal stages',
    nodes: input.statuses.map((id) => ({
      type: 'state',
      name: id[0]!.toUpperCase() + id.slice(1),
      id,
      version: 1,
      config: {},
      final: input.final.includes(id),
    })),
    edges: input.transitions.flatMap((t) =>
      t.from.map((from) => ({
        source: from,
        target: t.to,
        id: from + '-' + t.to,
        permission: t.action,
        label: transitionLabel(from, t.to),
        input: 'in',
        output: 'out',
        meta: { resource: 'deals' },
      })),
    ),
  };
}
type Route = [string, string?, Config?, Record<string, Route[]>?];

function automation(id: string, name: string, routes: Route[]): Workflow {
  const nodes: Step[] = [],
    edges: Link[] = [];

  function path(steps: Route[], prev?: Step, port = 'out') {
    for (const [type, label, config, branches] of steps) {
      const n = createStep(
        catalog.find((s) => s.type === type)!,
        type + '-' + nodes.length,
      );

      if (label) n.name = label;
      if (config) n.config = config;
      nodes.push(n);

      if (prev)
        edges.push({
          id: 'e' + edges.length,
          source: prev.id,
          output: port,
          input: 'in',
          target: n.id,
        });

      if (branches)
        for (const [key, list] of Object.entries(branches)) path(list, n, key);

      prev = n;
      port = 'out';
    }
  }

  path(routes);

  return {
    schema: 1,
    id,
    revision: '1',
    name,
    mode: 'automation',
    nodes,
    edges,
  };
}

const notify = (audience: string): Route => [
  'notify',
  'Notify ' + audience.toLowerCase(),
  { audience },
];

const event = (label: string, field: string): Route => [
  'event',
  label,
  { field },
];

const condition = (
  field: string,
  yes: Route[],
  no: Route[],
  label: string,
  value = '5000',
): Route => ['condition', label, predicate(field, value), { yes, no }];
export const crm = automation('crm', 'Qualify inbound leads', [
  ['form'],
  ['map', 'Validate & map', { mapping: defaultMapping('form-0') }],
  condition(
    'budget',
    [['deal'], ['assign'], notify('Sales owner'), ['task']],
    [['review'], notify('Reviewer')],
    'Qualify lead',
  ),
]);
const approval = (
  label: string,
  reviewer = 'manager',
  amendment = true,
  recipient = 'Requester',
): Route => {
  const branches: Record<string, Route[]> = {
    approved: [notify(recipient)],
    rejected: [notify(recipient)],
  };

  if (amendment)
    branches.changes = [
      ['task', 'Request amendment', { title: 'Request amendment' }],
    ];

  return ['approve', label, { reviewer, amendment }, branches];
};
export const vendor = automation('vendor', 'Vendor onboarding', [
  event('Vendor submitted', 'international'),
  ['record', 'Validate documents'],
  condition(
    'international',
    [approval('Compliance review', 'compliance', true, 'Vendor')],
    [approval('Procurement review', 'procurement', true, 'Vendor')],
    'International vendor?',
  ),
]);
export const purchase = automation('purchase', 'Request purchase approval', [
  event('Purchase requested', 'budget'),
  condition(
    'budget',
    [approval('Manager approval', 'manager', false)],
    [['record', 'Continue'], notify('Requester')],
    'Over threshold?',
  ),
]);
export const booking = automation('booking', 'Send a booking reminder', [
  event('Booking created', 'active'),
  notify('Participants'),
  ['delay'],
  condition(
    'active',
    [notify('Participants')],
    [['end', 'Cancelled']],
    'Still active?',
  ),
]);
export const support = automation('support', 'Escalate a conversation', [
  event('Conversation received', 'category'),
  [
    'route',
    'Route by category',
    structuredClone(routing),
    Object.fromEntries(
      ['Billing', 'Technical', 'Other'].map((label, i) => {
        const team = ['Billing', 'Support', 'General'][i]!;

        return [
          label.toLowerCase(),
          [['record', 'Assign ' + team], notify(team)],
        ];
      }),
    ),
  ],
]);
export const imports = automation('import', 'Import completion', [
  event('Import completed', 'failed'),
  condition(
    'failed',
    [notify('Administrator'), ['record', 'Record completion']],
    [['record', 'Record completion']],
    'Failed rows?',
    '1',
  ),
]);
export const templates = [
  crm,
  automation('route', 'Route submissions', [
    ['form'],
    condition(
      'budget',
      [notify('Sales')],
      [notify('Reviewer')],
      'Check budget',
    ),
  ]),
  automation('assign', 'Assign sales rep', [['form'], ['assign']]),
  purchase,
  booking,
  support,
  imports,
  automation('document', 'Review uploaded document', [
    event('Upload ready', ''),
    approval('Review document'),
  ]),
  automation('overdue', 'Follow up on overdue deal', [
    event('Deal overdue', ''),
    ['task'],
  ]),
  vendor,
];
export function large(count: number) {
  return automation('large', 'Sequence · ' + count, [
    ['form'],
    ...Array.from({ length: count - 1 }, (_, i): Route => [
      'record',
      'Update record ' + (i + 1),
    ]),
  ]);
}
export function draft(definition: Workflow): Draft {
  return { definition, layout: arrange(definition) };
}
export type Effect = {
  step: Step;
  data: Record<string, Scalar>;
  owner: string;
};
export function evaluate(w: Workflow, s: Sample) {
  if (
    !Number.isFinite(s.budget) ||
    !Number.isFinite(s.failed) ||
    w.mode !== 'automation' ||
    validateWorkflow(w, catalog).some((i) => i.severity === 'error')
  )
    throw Error('Invalid workflow');

  const resolve = variableResolver(w, catalog);

  const effects: Effect[] = [],
    events: Attempt[] = [];

  let n = w.nodes.find((node) => ['form', 'event'].includes(node.type));

  let via: string | undefined,
    owner = '',
    data: Record<string, Scalar> = { ...s };

  const outputs = new Map<string, Record<string, Scalar>>();

  const routes = new Map(
    w.edges.map((e) => [JSON.stringify([e.source, e.output]), e]),
  );

  while (n) {
    let output = 'out',
      status = 'completed',
      detail = n.name;

    const vars = resolve(n.id);

    switch (n.type) {
      case 'map': {
        const mapped = mapFields(
          targets,
          vars,
          n.config.mapping as Mappings,
          operations,
          (f) => outputs.get(f.source)?.[f.id] ?? null,
        );

        if (mapped.issues.length) throw Error('Invalid mapping');
        data = mapped.result;
        detail = 'Mapped ' + Object.keys(data).length + ' fields';
        break;
      }
      case 'condition': {
        const query = readCondition(n.config, vars);

        const yes = compileFilters(fields, query, {
          zone: 'UTC',
          now: new Date('2027-01-10'),
        })({ ...s, ...data } as Sample);

        output = yes ? 'yes' : 'no';
        detail = describe(query.where) + ' → ' + output;
        break;
      }
      case 'route': {
        const rules = n.config as RouteRules;

        output =
          rules.order.find((key) =>
            compileFilters(fields, readCondition(rules[key], vars), {
              zone: 'UTC',
              now: new Date('2027-01-10'),
            })({ ...s, ...data } as Sample),
          ) ?? 'other';

        detail = output;
        break;
      }
      case 'approve':
        output = s.decision;

        if (output === 'pending') status = 'waiting';
        else if (
          !['approved', 'rejected'].includes(output) &&
          !(output === 'changes' && n.config.amendment === true)
        )
          throw Error('Unsupported decision');

        detail = n.name + ' · ' + output;
        break;
      case 'assign':
        owner = asText(n.config.owner);
        detail = 'Assigned to ' + owner;
        break;
      case 'delay':
        detail =
          (s.rescheduled ? 'Rescheduled · ' : '') +
          asText(n.config.time) +
          ' ' +
          asText(n.config.zone);

        break;
      case 'notify':
        detail = 'Would notify ' + asText(n.config.audience);
        if (s.failure) status = 'failed';
        break;
      case 'task':
        detail = asText(n.config.title ?? n.name);
        break;
      case 'event':
      case 'form':
      case 'end':
      case 'review':
      case 'record':
      case 'deal':
        break;
      default:
        throw Error('Unsupported action');
    }

    if (n.type === 'deal')
      outputs.set(n.id, {
        dealId: 'demo-deal',
        link: 'https://example.test/deals/demo',
      });

    if (n.type === 'form' || n.type === 'map' || n.type === 'event')
      outputs.set(n.id, data);

    effects.push({ step: n, data, owner });

    events.push({
      id: 'attempt-' + events.length,
      node: n.id,
      status,
      attempt: 1,
      duration: 20 + events.length,
      time: new Date(Date.UTC(2027, 0, 10, 10, 0, events.length)).toISOString(),
      input: n.name,
      output: detail,
      ...(via ? { via } : {}),
      ...(status === 'failed' ? { error: 'Delivery unavailable' } : {}),
    });

    if (status !== 'completed') break;
    const sourceId: string = n.id;

    const edge: Link | undefined = routes.get(
      JSON.stringify([sourceId, output]),
    );

    via = edge?.id;
    n = w.nodes.find((node) => node.id === edge?.target);
  }

  return { effects, events };
}
export function simulate(snapshot: Draft, input: Sample): WorkflowRun {
  const { events, effects } = evaluate(snapshot.definition, input);
  // Only the simulation receives synthetic display values. No submission data enters stored events.
  effects.forEach((effect, index) => {
    if (effect.step.type === 'map')
      events[index]!.output += ' · ' + asText(effect.data.company);
  });

  return {
    snapshot,
    id: 'Simulation',
    events,
    status: events.at(-1)?.status ?? 'pending',
  };
}

export function asText(value: unknown) {
  return typeof value === 'string' ? value : '';
}
