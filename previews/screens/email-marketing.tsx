'use client';

import {
  ArrowRight,
  LayoutDashboard,
  LayoutTemplate,
  GitBranch,
  Mail,
  Pencil,
  Plus,
  Send,
  Users,
} from 'lucide-react';
import { useState } from 'react';

import { DataTable, type ColumnDef } from '@kit/data-table';
import { MetricCard, MetricGroup } from '@kit/metrics';
import { TimeSeriesChart } from '@kit/metrics/charts';
import { Button } from '@kit/ui/button';

import { useDecisionRules } from './decision-rules';
import { completeDemo } from './demo-completion';
import {
  CampaignEditor,
  Cover,
  Segment,
  campaigns,
  draft,
  segments,
  templates,
  type Campaign,
  type Template,
} from './email-marketing/letters';
import {
  contacts,
  engagement,
  audienceFields,
  thresholds,
} from './email-marketing/subscribers';
import { useRecordViews } from './record-views';
import {
  ScreenEmpty,
  Workspace,
  useSection,
  type WorkspaceOptions,
} from './workspace';

const segmentTone: Record<string, string> = {
  Engaged: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  'Win-back': 'bg-amber-500/10 text-amber-800 dark:text-amber-300',
};

const allSubscribers = segments[0]!;
const getId = (item: { id: string }) => item.id;

function status(item: Campaign) {
  if (item.result?.simulated) return 'Simulated';
  return item.result ? 'Sent' : 'Draft';
}

const percent = (n: number, total: number) =>
  ((100 * n) / total).toFixed(1) + '%';

function Performance({
  sent,
  subscribers,
}: {
  sent: Campaign[];
  subscribers: number;
}) {
  const [limit, setLimit] = useState(12);

  const history = sent
    .slice(0, limit)
    .reverse()
    .map((c) => ({ date: c.date, ...c.result! }));

  const total = history.reduce((s, c) => s + c.delivered, 0);
  const opens = history.reduce((s, c) => s + c.opened, 0);
  const clicks = history.reduce((s, c) => s + c.clicked, 0);

  return (
    <section className="bg-card flex min-w-0 flex-col gap-4 rounded-xl border p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold tracking-tight">Campaign performance</h2>
        <div className="bg-muted flex gap-1 rounded-lg p-1">
          {[6, 12].map((n) => (
            <Button
              key={n}
              size="sm"
              variant="ghost"
              aria-pressed={n === limit}
              className="aria-pressed:bg-background h-7 text-xs aria-pressed:shadow-xs"
              onClick={() => setLimit(n)}
            >
              Last {n}
            </Button>
          ))}
        </div>
      </div>
      <MetricGroup compact borderless minWidth={102}>
        <MetricCard label="Subscribers" value={subscribers} />
        <MetricCard label="Delivered" value={total} />
        <MetricCard
          label="Open rate"
          value={opens / total}
          format={{ type: 'percent', precision: 1 }}
        />
        <MetricCard
          label="Click rate"
          value={clicks / total}
          format={{ type: 'percent', precision: 1 }}
        />
      </MetricGroup>
      <div className="mt-auto">
        <TimeSeriesChart
          label="Engagement by campaign"
          data={history}
          x="date"
          type="area"
          height={185}
          series={[
            { key: 'opened', label: 'Opens', color: '#8055e7' },
            { key: 'clicked', label: 'Clicks', color: '#0dafa2' },
          ]}
        />
      </div>
    </section>
  );
}

export default function EmailMarketing(props: WorkspaceOptions) {
  const [items, setItems] = useState(campaigns);
  const [people, setPeople] = useState(contacts);
  const rules = useDecisionRules(people, engagement, thresholds, (p) => p.name);
  const audience = people.map((p) => ({ ...p, group: rules.decide(p) }));
  const [segment, choose] = useState(allSubscribers);
  const [filter, show] = useState('All');
  const [selected, select] = useState('next');
  const active = audience.filter((p) => p.active);
  const drafts = items.filter((c) => !c.result);
  const sent = items.filter((c) => c.result);
  const history = sent.filter((c) => !c.result?.simulated);
  const current = items.find((c) => c.id === selected);
  const featured = drafts[0] ?? sent[0]!;

  const nav = useSection([
    ['Overview', LayoutDashboard],
    ['Campaigns', Mail, drafts.length],
    ['Campaign editor', Pencil],
    ['Audience', Users, active.length],
    ['Templates', LayoutTemplate],
    ['Segment rules', GitBranch],
  ]);

  function includes(p: (typeof audience)[number], target: string) {
    return (
      target === allSubscribers || p.segment === target || p.group === target
    );
  }

  const mailingList = useRecordViews(audience, audienceFields, {
    scope: 'fieldnotes:alex:people:1',
    placeholder: 'Find a subscriber',
    expanded: true,
    search: (p) => p.name + ' ' + p.email,
    presets: [
      ['Everyone'],
      ['Subscribed', { field: 'active', operator: 'true', values: [] }],
      ['Opted out', { field: 'active', operator: 'false', values: [] }],
    ],
  });

  const matching = mailingList.rows.filter((p) => includes(p, segment));

  function recipients(item: Campaign) {
    return (
      item.result?.delivered ??
      active.filter((p) => includes(p, item.audience)).length
    );
  }

  function open(id: string) {
    select(id);
    nav.go('Campaign editor');
  }

  function create(template?: Template, original?: Campaign) {
    const item = draft(template, crypto.randomUUID());

    if (original) {
      item.body = original.body;
      item.subject = original.subject + ' (copy)';
      item.audience = original.audience;
    }

    setItems((rows) => [item, ...rows]);
    open(item.id);
  }

  function updateCampaign(changes: Partial<Campaign>) {
    setItems((rows) => {
      const target = rows.find((row) => row.id === selected);
      if (!target || target.result) return rows;

      return [
        { ...target, ...changes, date: 'Today' },
        ...rows.filter((row) => row.id !== selected),
      ];
    });
  }

  function list(rows: Campaign[]) {
    const columns: ColumnDef<Campaign>[] = [
      {
        accessorKey: 'subject',
        header: 'Campaign',
        size: 295,
        cell: ({ row: { original: c } }) => (
          <button
            className="flex items-center gap-3 py-1 text-start font-medium hover:underline"
            onClick={() => open(c.id)}
          >
            <span className="h-9 w-14 shrink-0 overflow-hidden rounded-md">
              <Cover template={c.template} />
            </span>
            <span className="line-clamp-2 wrap-anywhere whitespace-normal">
              {c.subject || 'Untitled campaign'}
            </span>
          </button>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        accessorFn: status,
        size: 114,
        cell: ({ row: { original: c } }) => (
          <span
            className={
              'inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ' +
              (c.result
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/10 text-amber-800 dark:text-amber-300')
            }
          >
            <span className="size-1.5 rounded-full bg-current" />
            {status(c)}
          </span>
        ),
      },
      { id: 'to', header: 'Recipients', size: 108, accessorFn: recipients },
      {
        id: 'opens',
        header: 'Open rate',
        size: 108,
        accessorFn: (c) =>
          c.result && !c.result.simulated
            ? c.result.opened / c.result.delivered
            : undefined,
        cell: ({ row: { original: c } }) =>
          c.result && !c.result.simulated
            ? percent(c.result.opened, c.result.delivered)
            : '—',
      },
      {
        id: 'clicks',
        header: 'Click rate',
        size: 108,
        accessorFn: (c) =>
          c.result && !c.result.simulated
            ? c.result.clicked / c.result.delivered
            : undefined,
        cell: ({ row: { original: c } }) =>
          c.result && !c.result.simulated
            ? percent(c.result.clicked, c.result.delivered)
            : '—',
      },
      { accessorKey: 'date', header: 'Updated', size: 95 },
    ];

    return (
      <DataTable
        caption="Campaign history"
        empty={
          <ScreenEmpty
            icon={Mail}
            title="No drafts yet"
            description="Start a campaign to write your next newsletter."
            action={{ label: 'Create draft', onClick: () => create() }}
          />
        }
        columns={columns}
        data={rows}
        getRowId={getId}
        controls={!overview}
        pagination={false}
        layout="auto"
        onRowClick={(c) => open(c.id)}
        renderStackedRow={(_, row) => (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {row.cells[0]?.content}
            {row.cells[1]?.content}
          </div>
        )}
      />
    );
  }

  const overview = nav.page === 'Overview';
  const editing = nav.page === 'Campaign editor' && current;

  return (
    <Workspace
      {...props}
      {...nav}
      name="Fieldnotes"
      logo={
        <span className="grid size-6 place-items-center rounded-md bg-violet-600 text-white">
          <Send size={14} />
        </span>
      }
      notifications={[
        [
          'Campaigns',
          'Delivery complete',
          'The quiet side of Lake Como reached 240 subscribers.',
        ],
        [
          'Audience',
          'Subscriber activity',
          'Review the readers and members lists.',
        ],
      ]}
      records={{
        label: 'Campaigns',
        items: items.map((c) => ({
          id: c.id,
          title: c.subject || 'Untitled campaign',
          description: status(c),
        })),
        open,
      }}
    >
      <div className="mx-auto max-w-7xl space-y-5 px-3 pb-6 sm:px-5">
        {!editing && (
          <header className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-semibold tracking-tight">
              {overview ? 'Email marketing' : nav.page}
            </h1>
            <Button
              variant={overview ? 'outline' : 'default'}
              onClick={() => create()}
            >
              <Plus />
              New campaign
            </Button>
          </header>
        )}
        {editing && (
          <CampaignEditor
            key={current.id}
            item={current}
            recipients={recipients(current)}
            patch={updateCampaign}
            duplicate={() => create(current.template, current)}
            openExample={() => open(history[0]!.id)}
            close={() => {
              show('All');
              nav.go('Campaigns');
            }}
            send={() => {
              const delivered = recipients(current);
              if (!delivered || current.result) return;

              updateCampaign({
                result: { delivered, opened: 0, clicked: 0, simulated: true },
              });

              completeDemo();
            }}
          />
        )}
        {overview && (
          <>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(17rem,1fr)]">
              <section className="bg-card flex min-w-0 flex-col overflow-hidden rounded-xl border lg:order-last">
                <div className="relative min-h-40 flex-1 sm:min-h-52">
                  <div className="absolute inset-0">
                    <Cover template={featured.template} />
                  </div>
                  <span className="absolute start-4 top-4 rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium text-zinc-900">
                    {featured.result ? status(featured) : 'Latest draft'}
                  </span>
                </div>
                <div className="space-y-2 p-4 sm:space-y-3 sm:p-5">
                  <h2 className="line-clamp-2 text-lg font-semibold tracking-tight wrap-anywhere">
                    {featured.subject || 'Untitled campaign'}
                  </h2>
                  <p className="text-muted-foreground text-sm">
                    {featured.audience} · {recipients(featured)} recipients
                  </p>
                  <Button className="w-full" onClick={() => open(featured.id)}>
                    {featured.result ? (
                      'View report'
                    ) : (
                      <>
                        <Pencil />
                        {featured.id === 'next'
                          ? 'Edit sample campaign'
                          : 'Continue editing'}
                      </>
                    )}
                  </Button>
                </div>
              </section>
              <Performance sent={history} subscribers={active.length} />
            </div>
            <div className="flex items-center justify-between">
              <h2 className="font-semibold tracking-tight">Recent campaigns</h2>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  show('All');
                  nav.go('Campaigns');
                }}
              >
                View all <ArrowRight />
              </Button>
            </div>
            {list(items.slice(0, 5))}
          </>
        )}
        {nav.page === 'Campaigns' && (
          <>
            <div className="flex gap-2">
              {['All', 'Drafts', 'Sent'].map((name) => (
                <Button
                  size="sm"
                  variant={filter === name ? 'secondary' : 'ghost'}
                  aria-pressed={filter === name}
                  onClick={() => show(name)}
                  key={name}
                >
                  {name}
                </Button>
              ))}
            </div>
            {list(
              items.filter(
                (c) => filter === 'All' || (filter === 'Sent') === !!c.result,
              ),
            )}
          </>
        )}
        {nav.page === 'Segment rules' && (
          <>
            <p className="text-muted-foreground text-sm">
              Engagement across the last 12 issues. Applied rules update draft
              audiences. Unsubscribed contacts are always excluded from sends.
            </p>
            <MetricGroup compact>
              {engagement.outcomes.map((o) => (
                <MetricCard
                  key={o.value}
                  label={o.label}
                  value={active.filter((p) => p.group === o.value).length}
                  onSelect={() => {
                    choose(o.value);
                    mailingList.reset();
                    nav.go('Audience');
                  }}
                />
              ))}
            </MetricGroup>
            {rules.editor}
          </>
        )}
        {nav.page === 'Audience' && (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <Segment value={segment} onChange={choose} />
              <Button
                size="sm"
                variant="outline"
                onClick={() => nav.go('Segment rules')}
              >
                <GitBranch />
                Segment rules
              </Button>
              <span className="text-muted-foreground text-sm">
                {matching.filter((p) => p.active).length} subscribed
              </span>
            </div>
            <DataTable
              caption="Audience"
              empty={mailingList.empty('subscribers', () => {
                mailingList.reset();
                choose(allSubscribers);
              })}
              getRowId={(p) => p.id}
              data={matching}
              toolbar={mailingList.toolbar}
              preferences={{ defaults: { columnPinning: { left: ['name'] } } }}
              layout="auto"
              pagination={{ mode: 'client', initialSize: 10 }}
              columns={[
                { accessorKey: 'name', header: 'Name' },
                { accessorKey: 'email', header: 'Email', size: 245 },
                { accessorKey: 'segment', header: 'Membership', size: 125 },
                { accessorKey: 'opens', header: 'Opens', size: 84 },
                { accessorKey: 'clicks', header: 'Clicks', size: 84 },
                {
                  accessorKey: 'group',
                  header: 'Engagement',
                  size: 125,
                  cell: ({ row }) => (
                    <button
                      className={
                        'rounded-md px-2 py-1 text-xs font-medium hover:underline ' +
                        (segmentTone[row.original.group] ?? 'bg-muted')
                      }
                      onClick={() => {
                        rules.choose(row.original.id);
                        nav.go('Segment rules');
                      }}
                    >
                      {row.original.group}
                    </button>
                  ),
                },
                {
                  id: 'status',
                  size: 130,
                  header: 'Status',
                  accessorFn: (p) => (p.active ? 'Subscribed' : 'Unsubscribed'),
                },
                {
                  id: 'change',
                  header: 'Subscription',
                  cell: ({ row: { original: p } }) => (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setPeople((rows) =>
                          rows.map((row) =>
                            row.id === p.id
                              ? { ...row, active: !row.active }
                              : row,
                          ),
                        )
                      }
                    >
                      {p.active ? 'Unsubscribe' : 'Subscribe'}
                    </Button>
                  ),
                },
              ]}
            />
          </>
        )}
        {nav.page === 'Templates' && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {templates.map((t) => (
              <article
                className="overflow-hidden rounded-xl border"
                key={t.title}
              >
                <div className="aspect-2/1">
                  <Cover template={t} />
                </div>
                <div className="space-y-3 p-5">
                  <h2 className="font-semibold">{t.title}</h2>
                  <p className="text-muted-foreground text-sm">{t.subject}</p>
                  <Button variant="outline" onClick={() => create(t)}>
                    Use template
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </Workspace>
  );
}
