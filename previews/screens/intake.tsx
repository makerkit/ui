'use client';

import {
  ClipboardList,
  FilePlus2,
  GitBranch,
  Inbox,
  Workflow as WorkflowIcon,
} from 'lucide-react';
import { useState } from 'react';

import { DataTable } from '@kit/data-table';
import { defineFilters } from '@kit/filters';
import type { HistoricalResponse } from '@kit/form-review';
import { FormRenderer } from '@kit/forms';
import { createPreviewSession, type Definition } from '@kit/forms/model';
import {
  LogicEngine,
  compileLogic,
  type LogicDefinition,
} from '@kit/logic-engine';
import { MetricGroup, MetricCard } from '@kit/metrics';
import { Button } from '@kit/ui/button';
import {
  WorkflowBuilder,
  arrange,
  createStep,
  type Draft,
  type Registry,
  type Workflow,
} from '@kit/workflow-builder';

import { completeDemo } from './demo-completion';
import { LeadResponse, receivedLabel } from './intake/response';
import { useRecordViews } from './record-views';
import { Workspace, useSection, type WorkspaceOptions } from './workspace';

const form: Definition = {
  formatVersion: 1,
  fields: [
    { id: 'company', type: 'text', label: 'Company', required: true },
    { id: 'email', type: 'email', label: 'Work email', required: true },
    { id: 'seats', type: 'number', label: 'Team size', required: true },
    {
      id: 'project',
      type: 'text',
      label: 'What would you like to build?',
      required: true,
    },
  ],
};

const fields = defineFilters<{ seats: number; project: string }>([
  { id: 'seats', type: 'number', label: 'Team size', operators: ['gte', 'lt'] },
  { id: 'project', label: 'Project description', type: 'text' },
]);

const leadFields = defineFilters<{
  company: string;
  seats: number;
  team: string;
  received: string;
}>([
  { id: 'company', type: 'text', label: 'Company' },
  { id: 'seats', type: 'number', label: 'Team size' },
  { id: 'received', type: 'date', label: 'Received' },
  { id: 'team', type: 'text', label: 'Proposed route' },
]);

const outcomes = [
  { value: 'Sales', label: 'Sales' },
  { value: 'Self-service', label: 'Self-service' },
];

const brandTones = [
  'bg-sky-500/15 text-sky-800 dark:text-sky-200',
  'bg-amber-500/15 text-amber-800 dark:text-amber-200',
  'bg-violet-500/15 text-violet-800 dark:text-violet-200',
  'bg-teal-500/15 text-teal-800 dark:text-teal-200',
];

const queueStyle =
  'ring-0! has-aria-pressed:bg-rose-50 has-aria-pressed:inset-shadow-[0_-2px_0_var(--color-rose-500)] dark:has-aria-pressed:bg-rose-950';

const initial: LogicDefinition = {
  version: 1,
  fallback: 'Self-service',
  rules: [
    {
      id: 'large',
      name: 'Sales assisted',
      enabled: true,
      outcome: 'Sales',
      when: {
        match: 'all',
        rules: [{ field: 'seats', operator: 'gte', values: ['25'] }],
      },
    },
  ],
};

const registry: Registry = [
  {
    name: 'Enquiry submitted',
    type: 'start',
    kind: 'trigger',
    version: 1,
    defaults: {},
  },
  {
    name: 'Check team size',
    type: 'route',
    kind: 'action',
    version: 1,
    defaults: {},
  },
  {
    name: 'Create follow-up',
    type: 'task',
    kind: 'action',
    version: 1,
    defaults: {},
  },
  { name: 'Finish', type: 'end', kind: 'end', version: 1, defaults: {} },
];

const workflow: Workflow = {
  id: 'leads',
  schema: 1,
  mode: 'automation',
  revision: '1',
  name: 'Enquiry follow-up',
  nodes: registry.map((s) => createStep(s, s.type)),
  edges: registry.slice(1).map((s, i) => ({
    id: 'edge-' + i,
    source: registry[i]!.type,
    target: s.type,
    input: 'in',
    output: 'out',
  })),
};

const seed: HistoricalResponse[] = [
  'Tidal',
  'Campfire',
  'Meridian',
  'Latitude',
  'Birch',
  'Cobalt',
  'Westlake',
  'Terrain',
].map((company, i) => ({
  id: 'Enquiry ' + (208 - i),
  definition: form,
  revision: '1',
  received: '2027-06-' + (21 - i),
  answers: {
    company,
    email: 'team@' + company.toLowerCase() + '.example',
    seats: [52, 14, 80, 20, 120, 12, 10, 33][i]!,
    project: [
      'A booking portal for our studios',
      'A customer support desk',
      'An analytics workspace for regional managers',
    ][i % 3]!,
  },
}));

function textAnswer(value: unknown) {
  return typeof value === 'string' ? value : '';
}

export default function Intake(props: WorkspaceOptions) {
  const [responses, save] = useState(seed);
  const [selected, select] = useState(seed[0]!.id);
  const [demo, reset] = useState(() => createPreviewSession(form));
  const [queue, filter] = useState('All');
  const [rules, edit] = useState(initial);

  const [draft, change] = useState<Draft>({
    definition: workflow,
    layout: arrange(workflow),
  });

  const nav = useSection([
    ['Enquiries', Inbox, responses.length],
    ['New enquiry', FilePlus2],
    ['Routing rules', GitBranch],
    ['Automation', WorkflowIcon],
  ]);

  function company(r: HistoricalResponse) {
    return typeof r.answers.company === 'string'
      ? r.answers.company
      : 'Unnamed enquiry';
  }

  function route(definition: LogicDefinition) {
    try {
      return compileLogic(
        definition,
        { fields, outcomes },
        { now: new Date() },
      );
    } catch {
      return null;
    }
  }

  const decide = route(rules);

  const rows = responses.map((r) => ({
    ...r,
    company: company(r),
    seats: Number(r.answers.seats),
    team:
      decide?.({
        seats: Number(r.answers.seats),
        project: textAnswer(r.answers.project),
      }).outcome ?? 'Check rules',
  }));

  const inbox = useRecordViews(rows, leadFields, {
    scope: 'atlas:alex:leads:1',
    today: '2027-06-21',
    placeholder: 'Search enquiries…',
    search: (r) =>
      [
        r.company,
        textAnswer(r.answers.email),
        textAnswer(r.answers.project),
      ].join(' '),
    presets: [
      ['All enquiries'],
      ['Large teams', { field: 'seats', operator: 'gte', values: ['50'] }],
      ['Small teams', { field: 'seats', operator: 'lt', values: ['15'] }],
    ],
  });

  const largest = Math.max(1, ...rows.map((r) => r.seats));

  const visible = inbox.rows.filter(
    (row) => queue === 'All' || row.team === queue,
  );

  const current =
    (nav.page === 'Routing rules' ? rows : visible).find(
      (row) => row.id === selected,
    ) ??
    visible[0] ??
    rows[0]!;

  const sample = {
    seats: current.seats,
    project: textAnswer(current.answers.project),
  };

  const match = decide?.(sample);
  const matchedRule = rules.rules.find((rule) => rule.id === match?.ruleId);

  function updateRules(next: LogicDefinition) {
    edit(next);
    const evaluate = route(next);
    if (!evaluate) return;

    const sales = rows.filter(
      (r) =>
        evaluate({ seats: r.seats, project: textAnswer(r.answers.project) })
          .outcome === 'Sales',
    );

    if (
      decide &&
      sales.length !== rows.filter((r) => r.team === 'Sales').length
    )
      completeDemo();
  }

  function open(id: string) {
    if (!visible.some((row) => row.id === id)) {
      inbox.reset();
      filter('All');
    }

    select(id);

    if (window.matchMedia('(max-width: 1023px)').matches)
      requestAnimationFrame(() => {
        const target = document.getElementById('response');
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: 'start' });
      });

    nav.go('Enquiries');
  }

  return (
    <Workspace
      {...props}
      {...nav}
      name="Atlas Intake"
      logo={
        <span className="grid size-6 place-items-center rounded-md bg-rose-600 text-white">
          <ClipboardList size={16} />
        </span>
      }
      notifications={[
        [
          'Enquiries',
          'New enquiries',
          'Review team sizes and proposed routes.',
        ],
        ['Routing rules', 'Review routing', 'Test the sales threshold.'],
      ]}
      records={{
        label: 'Enquiries',
        items: rows.map((r) => ({
          id: r.id,
          title: r.company,
          description: r.team,
        })),
        open,
      }}
    >
      <div className="space-y-4 px-3 pb-6 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight">{nav.page}</h1>
          {nav.page === 'Enquiries' && (
            <Button variant="outline" onClick={() => nav.go('New enquiry')}>
              <FilePlus2 />
              New enquiry
            </Button>
          )}
        </div>
        {nav.page === 'Enquiries' && (
          <>
            <MetricGroup separators borderless compact minWidth={95}>
              <MetricCard
                label="All leads"
                className={queueStyle}
                value={inbox.rows.length}
                selected={queue === 'All'}
                onSelect={() => filter('All')}
              />
              {outcomes.map((o) => (
                <MetricCard
                  key={o.value}
                  label={o.label}
                  className={queueStyle}
                  selected={queue === o.value}
                  onSelect={() => filter(o.value)}
                  value={inbox.rows.filter((r) => r.team === o.value).length}
                />
              ))}
            </MetricGroup>
            <div
              className={
                visible.length
                  ? 'grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_clamp(18rem,30vw,26rem)]'
                  : 'flex grow flex-col'
              }
            >
              <DataTable
                data={visible}
                caption="Enquiries"
                empty={inbox.empty('enquiries', () => {
                  inbox.reset();
                  filter('All');
                })}
                getRowId={(r) => r.id}
                pagination={false}
                toolbar={inbox.toolbar}
                layout="auto"
                rowProps={(r) => ({
                  className:
                    r.id === current.id
                      ? 'cursor-pointer bg-rose-500/10'
                      : 'cursor-pointer',
                })}
                onRowClick={(r) => open(r.id)}
                columns={[
                  {
                    accessorKey: 'company',
                    header: 'Company',
                    cell: ({ row }) => (
                      <button
                        onClick={() => open(row.original.id)}
                        className="flex items-center gap-2 py-1 font-medium hover:underline"
                      >
                        <span
                          className={
                            'grid size-7 place-items-center rounded-lg text-xs font-semibold ' +
                            brandTones[
                              row.original.company.charCodeAt(0) %
                                brandTones.length
                            ]
                          }
                        >
                          {row.original.company[0]}
                        </span>
                        {row.original.company}
                      </button>
                    ),
                  },
                  {
                    accessorKey: 'seats',
                    header: 'Seats',
                    cell: ({ row }) => (
                      <span className="inline-flex items-center gap-2 tabular-nums">
                        <span
                          className="bg-muted hidden h-1.5 w-12 rounded-full xl:block"
                          aria-hidden
                        >
                          <span
                            className="block h-full rounded-full bg-rose-400"
                            style={{
                              width: (100 * row.original.seats) / largest + '%',
                            }}
                          />
                        </span>
                        {row.original.seats}
                      </span>
                    ),
                  },
                  {
                    accessorKey: 'team',
                    header: 'Proposed route',
                    cell: ({ row }) => (
                      <span
                        className={
                          'rounded-md px-2 py-1 text-xs font-medium ' +
                          (row.original.team === 'Sales'
                            ? 'bg-indigo-500/10 text-indigo-800 dark:text-indigo-200'
                            : 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-200')
                        }
                      >
                        {row.original.team}
                      </span>
                    ),
                  },
                  {
                    accessorKey: 'received',
                    header: 'Received',
                    cell: ({ row }) => receivedLabel(row.original.received),
                  },
                ]}
                renderStackedRow={(lead, row) => (
                  <div className="grid grid-cols-2 items-center gap-2 text-sm sm:grid-cols-4">
                    {row.cells.map((c) => (
                      <span
                        key={c.id}
                        className="even:text-end sm:text-start sm:last:text-end"
                      >
                        {c.content}
                        {c.id === 'seats' && ' seats'}
                      </span>
                    ))}
                    <Button
                      className="col-span-full lg:hidden"
                      variant="outline"
                      size="sm"
                      onClick={() => open(lead.id)}
                    >
                      See route
                    </Button>
                  </div>
                )}
              />
              {visible.length > 0 && (
                <LeadResponse
                  key={current.id}
                  lead={current}
                  rule={matchedRule}
                  test={() => {
                    select(current.id);
                    filter('All');
                    nav.go('Routing rules');
                  }}
                />
              )}
            </div>
          </>
        )}
        {nav.page === 'New enquiry' && (
          <div className="mx-auto max-w-xl rounded-xl border p-4">
            <FormRenderer
              {...demo}
              submitLabel="Submit enquiry"
              onComplete={() => {
                const id = 'Enquiry ' + (201 + responses.length);

                save([
                  {
                    id,
                    definition: form,
                    revision: '1',
                    received: '2027-06-21',
                    answers: demo.session.getSnapshot().answers,
                  },
                  ...responses,
                ]);

                reset(createPreviewSession(form));
                open(id);
              }}
            />
          </div>
        )}
        {nav.page === 'Routing rules' && (
          <>
            <p className="text-muted-foreground text-sm">
              Testing {company(current)} with {sample.seats} seats. Edits
              recalculate the proposed routes for all enquiries.
            </p>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {outcomes.map((o) => (
                <Button
                  variant="outline"
                  key={o.value}
                  onClick={() => {
                    inbox.reset();
                    filter(o.value);
                    nav.go('Enquiries');
                  }}
                >
                  {o.label} · {rows.filter((r) => r.team === o.value).length}
                </Button>
              ))}
              <Button size="sm" variant="ghost" onClick={() => edit(initial)}>
                Reset rules
              </Button>
            </div>
            <LogicEngine
              fields={fields}
              outcomes={outcomes}
              value={rules}
              onChange={updateRules}
              sample={{ record: sample, clock: { now: new Date() } }}
            />
          </>
        )}
        {nav.page === 'Automation' && (
          <>
            <p className="text-muted-foreground text-sm">
              Draft follow-up for{' '}
              {rows.filter((r) => r.team === 'Sales').length} sales enquiries.
              No tasks will be created.
            </p>
            <WorkflowBuilder
              value={draft}
              onChange={change}
              scopeKey="atlas:alex:1"
              registry={registry}
              className="h-[max(32rem,calc(100dvh-11rem))]"
            />
          </>
        )}
      </div>
    </Workspace>
  );
}
