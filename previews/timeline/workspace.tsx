'use client';
import {
  Check,
  CalendarClock,
  Paperclip,
  ArrowUpRight,
  ChevronsUpDown,
  Columns3,
} from 'lucide-react';
import { memo, useMemo, useState, useRef, type SetStateAction } from 'react';

import { EntityDisplay, EntityGroup } from '@kit/entity-picker';
import {
  FilterBuilder,
  ActiveFilters,
  defineFilters,
  useFilters,
  compileFilters,
} from '@kit/filters';
import {
  PropertyChanges,
  defineProperties,
  PropertyList,
  EditableProperty,
  PropertyValue,
} from '@kit/properties';
import {
  ActivityTimeline,
  ActivityGroup,
  ActivityItem,
  ActivityChanges,
  ActivityEvent,
  ActivityFilters,
  Comment,
} from '@kit/timeline';
import { Button } from '@kit/ui/button';

import { fixtures, titles, type RecordItem } from '../kanban-preview/fixtures';
import { useDiscussion } from './discussion';
import { heading } from './host';
import { Sales, tableAvailable } from './pipeline';
import {
  changes,
  me,
  minute,
  now,
  type Change,
  type Scenario,
  type Snapshot,
} from './records';

const StableEvent = memo(ActivityEvent);

const fields = defineProperties<Snapshot>()({
  amount: {
    type: 'currency',
    label: 'Amount',
    currency: 'USD',
    units: 'major',
  },
  close: { type: 'date', label: 'Expected close' },
  priority: {
    type: 'status',
    label: 'Priority',
    options: ['Medium', 'High'].map((value) => ({ value, label: value })),
  },
});

const queryFields = defineFilters<{ category: string; actor: string }>([
  { id: 'category', type: 'text', label: 'Activity type' },
  { id: 'actor', type: 'text', label: 'Actor' },
]);

const initial = fixtures('Pipeline', 'Default', titles.Pipeline)
  .slice(0, 9)
  .map((row) =>
    row.id === '0' ? { ...row, stage: 'Won', amount: 48000 } : row,
  );

const views = {
  deal: 'Fjord Labs renewal',
  lab: 'Delivery playground',
  issue: 'MK-142 · Keyboard navigation',
  support: 'Ticket 318 · Renewal quote',
};

const categories = [
  { value: 'all', label: 'All activity' },
  { value: 'comments', label: 'Comments' },
  { value: 'updates', label: 'Changes' },
  { value: 'files', label: 'Files' },
];

const event = (id: string, description: string, createdAt: number): Change => ({
  id,
  kind: 'event',
  createdAt,
  event: { kind: 'custom', actor: me, id, createdAt, description },
});

function commit(
  current: { rows: RecordItem[]; events: Change[]; version: number },
  patch: SetStateAction<RecordItem[]>,
) {
  const rows = typeof patch === 'function' ? patch(current.rows) : patch;
  const before = current.rows.find((r) => r.id === '0')!;
  const after = rows.find((r) => r.id === '0')!;
  const version = current.version + 1;
  const id = 'revision-' + version;
  const createdAt = now + version;
  let activity: Change | undefined;

  if (before.amount !== after.amount) {
    const snapshot = (amount: number) => ({
      amount,
      close: '2026-04-20',
      priority: 'High',
    });

    activity = {
      id,
      createdAt,
      kind: 'changes',
      before: snapshot(before.amount),
      after: snapshot(after.amount),
    };
  } else if (before.stage !== after.stage)
    activity = event(
      id,
      'moved the deal from ' + before.stage + ' to ' + after.stage,
      createdAt,
    );
  else if (before.owner !== after.owner)
    activity = event(id, 'assigned the deal to ' + after.owner, createdAt);

  return {
    rows,
    version: activity ? version : current.version,
    events: activity ? [activity, ...current.events] : current.events,
  };
}

export function Workspace({ scenario }: { scenario: Scenario }) {
  const [access, allow] = useState(true);
  const [record, switchRecord] = useState(1);
  const [revision, bump] = useState(1);
  const [width, resize] = useState('Full');
  const scope = JSON.stringify(['team', record, 'user', revision, scenario]);

  return (
    <div className="mx-auto max-w-5xl">
      {(scenario === 'issue' || scenario === 'lab') && (
        <div className="mb-5 flex flex-wrap justify-center gap-1">
          {['320px', '400px', 'Full'].map((value) => (
            <Button
              size="sm"
              key={value}
              variant={value === width ? 'secondary' : 'ghost'}
              onClick={() => resize(value)}
            >
              {value}
            </Button>
          ))}
          {scenario === 'lab' && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  allow(!access);
                  bump((v) => v + 1);
                }}
              >
                {access ? 'Revoke access' : 'Restore access'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  switchRecord((v) => (v === 1 ? 2 : 1));
                  bump((v) => v + 1);
                }}
              >
                Switch record
              </Button>
            </>
          )}
        </div>
      )}
      <div
        style={{ maxWidth: width === 'Full' ? undefined : width }}
        className="mx-auto"
      >
        <RecordView
          key={scope}
          scenario={scenario}
          scope={scope}
          access={access}
          record={record}
        />
      </div>
    </div>
  );
}

function RecordView({
  scenario,
  scope,
  access,
  record,
}: {
  scenario: Scenario;
  scope: string;
  access: boolean;
  record: number;
}) {
  const [state, set] = useState(() => ({
    rows: initial,
    events: changes(scenario),
    version: 1,
  }));

  const [pipeline, show] = useState<'table' | 'board' | null>(null);
  const [category, filter] = useState('all');
  const [limit, page] = useState(scenario === 'deal' ? 9 : 20);
  const [mode, choose] = useState('Default');
  const [loading, wait] = useState(false);
  const [buffer, queue] = useState(0);
  const [locale, localize] = useState('en-US');
  const [zone, locate] = useState('UTC');
  const [oldest, reverse] = useState(false);
  const sequence = useRef(0);
  const [live, prepend] = useState<Change[]>([]);
  const discussion = useDiscussion(scope, scenario, access);
  const filters = useFilters({ fields: queryFields });

  const matches = useMemo(
    () => compileFilters(queryFields, filters.query, { now: new Date(now) }),
    [filters.query],
  );

  const lab = scenario === 'lab';
  const deal = scenario === 'deal';
  const account = state.rows.find((r) => r.id === '0')!;
  const long = mode === 'Long content';
  const large = mode === '500 events';

  const history = useMemo(
    () =>
      large
        ? Array.from({ length: 10000 }, (_, i) =>
            event(
              'run-' + i,
              'completed automation run ' + (10000 - i),
              now - i * minute,
            ),
          )
        : state.events,
    [large, state.events],
  );

  const rows = [...live, ...history, ...discussion.threads].sort(
    (a, b) => b.createdAt - a.createdAt,
  );

  const selected = rows.filter((row) => {
    let type;

    if (row.kind === 'thread') {
      type = 'comments';
    } else if (row.kind === 'file') {
      type = 'files';
    } else {
      type = 'updates';
    }

    let identity;

    if (row.kind === 'event') {
      identity = row.event.actor;
    } else if (row.kind === 'thread') {
      identity = row.actor;
    } else {
      identity = me;
    }

    return (
      (type === category || category === 'all') &&
      matches({
        category: type,
        actor: identity && 'name' in identity ? identity.name : '',
      })
    );
  });

  function insert(count: number) {
    const start = sequence.current;
    sequence.current += count;

    prepend((old) => [
      ...Array.from({ length: count }, (_, index) =>
        event(
          'new-' + (start + index),
          'added live update ' + (start + index + 1),
          now + start + count - index,
        ),
      ),
      ...old,
    ]);

    queue(0);
  }

  const visible = selected.slice(0, limit);

  const load = async () => {
    wait(true);
    await new Promise((resolve) => setTimeout(resolve, 400));
    page((n) => n + (large ? 500 : 20));
    wait(false);
  };

  function activity(row: (typeof rows)[number]) {
    switch (row.kind) {
      case 'thread':
        return row.content;
      case 'event':
        return <StableEvent event={row.event} />;
      case 'changes':
        return (
          <ActivityItem
            actor={me}
            timestamp={row.createdAt}
            icon={<ChevronsUpDown />}
            footer={
              <ActivityChanges summary="View property changes">
                <PropertyChanges
                  fields={fields}
                  before={row.before}
                  after={row.after}
                />
              </ActivityChanges>
            }
          >
            updated deal properties
          </ActivityItem>
        );
      case 'file':
        return (
          <ActivityItem
            actor={me}
            timestamp={row.createdAt}
            icon={<Paperclip />}
            footer={discussion.files([row.reference])}
          >
            attached a proposal
          </ActivityItem>
        );
      case 'meeting':
        return (
          <ActivityItem
            timestamp={row.createdAt}
            icon={<CalendarClock />}
            description="30 min · Video call"
            details={
              <EntityDisplay
                label="Robin Park"
                description="Procurement · Fjord Labs"
              />
            }
          >
            <strong className="text-foreground">{row.title}</strong>
          </ActivityItem>
        );
    }
  }

  const breadcrumb = () => {
    if (deal) return 'Sales / Opportunities';

    if (lab) return 'Record ' + record;

    if (scenario === 'support') {
      return 'Support / Customer conversation';
    }

    return 'Product / Accessibility';
  };

  return (
    <div className="min-w-0 space-y-5 text-sm">
      <header className="mx-auto max-w-2xl space-y-3">
        <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>{breadcrumb()}</span>
          {deal && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => show(pipeline ? null : 'board')}
            >
              <Columns3 />
              {pipeline ? 'Hide pipeline' : 'Open pipeline'}
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            {views[scenario]}
          </h1>
          {deal ? (
            <span className="bg-secondary inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium">
              <Check className="size-3" />
              {account.stage}
            </span>
          ) : (
            <EntityGroup
              avatars
              items={[
                { id: '1', label: 'Ada Lin' },
                { id: '2', label: 'Sarah Chen' },
              ]}
            />
          )}
        </div>
        {deal && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-y py-2">
            <div className="w-64 max-w-full">
              <PropertyList
                layout="horizontal"
                density="compact"
                labelWidth="30%"
              >
                <EditableProperty
                  type="currency"
                  label="Amount"
                  currency="USD"
                  units="major"
                  min={0}
                  value={account.amount}
                  scopeKey={scope}
                  version={state.version}
                  onSave={(amount, base) => {
                    if (base.version !== state.version)
                      return { ok: false, reason: 'conflict' };

                    set((old) =>
                      commit(old, (rows) =>
                        rows.map((r) =>
                          r.id === account.id ? { ...r, amount } : r,
                        ),
                      ),
                    );

                    return {
                      ok: true,
                      value: amount,
                      version: state.version + 1,
                    };
                  }}
                />
              </PropertyList>
            </div>
            <EntityDisplay label={account.owner} size="compact" />
            <span className="text-muted-foreground flex items-center gap-2">
              <CalendarClock className="size-4" />
              <PropertyValue type="date" value="2026-04-20" />
            </span>
          </div>
        )}
      </header>
      {pipeline && (
        <div className="min-w-0 space-y-2 overflow-auto">
          {tableAvailable && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => show(pipeline === 'board' ? 'table' : 'board')}
            >
              <ArrowUpRight />
              {pipeline === 'board' ? 'Table' : 'Board'}
            </Button>
          )}
          <Sales
            rows={state.rows}
            changeRows={(patch) => set((old) => commit(old, patch))}
            board={pipeline === 'board'}
          />
        </div>
      )}
      <section className="mx-auto max-w-2xl min-w-0">
        {lab && (
          <div className="mb-4 flex flex-wrap gap-1 border-y py-3">
            {[
              'Default',
              'Empty',
              'Loading',
              'Failed page',
              'Long content',
              '500 events',
            ].map((label) => (
              <Button
                size="sm"
                key={label}
                variant={label === mode ? 'secondary' : 'ghost'}
                onClick={() => {
                  choose(label);
                  page(label === '500 events' ? 500 : 20);
                }}
              >
                {label}
              </Button>
            ))}
            <Button variant="outline" size="sm" onClick={() => insert(1)}>
              Insert live
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => queue((n) => n + 1)}
            >
              Buffer event
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => localize(locale === 'en-US' ? 'fr-FR' : 'en-US')}
            >
              {locale}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                locate(zone === 'UTC' ? 'Pacific/Auckland' : 'UTC')
              }
            >
              {zone}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => reverse(!oldest)}
            >
              {oldest ? 'Newest first' : 'Oldest first'}
            </Button>
          </div>
        )}
        {discussion.editor}
        <div className="flex flex-wrap items-center justify-between gap-1">
          <ActivityFilters
            value={category}
            options={categories}
            onChange={filter}
          />
          <FilterBuilder filters={filters} />
        </div>
        <ActiveFilters filters={filters} />
        {long && (
          <ActivityGroup label="Long content" collapsible>
            <Comment
              createdAt={now}
              author={{ kind: 'person', name: 'LongName'.repeat(30) }}
            >
              {'https://example.test/' +
                'filename'.repeat(55) +
                '\nSecond paragraph'}
            </Comment>
          </ActivityGroup>
        )}
        <div
          data-testid="history"
          className={large ? 'max-h-96 overflow-auto' : ''}
        >
          <ActivityTimeline
            items={mode === 'Empty' || mode === 'Loading' ? [] : visible}
            getId={(row) => row.id}
            getTimestamp={(row) => row.createdAt}
            renderItem={activity}
            renderHeading={heading}
            reverse={oldest}
            locale={locale}
            timeZone={zone}
            now={now}
            empty="No activity matches these filters"
            loading={loading || mode === 'Loading'}
            error={
              mode === 'Failed page' ? 'Could not load older activity' : null
            }
            onRetry={() => {
              choose('Default');
              void load();
            }}
            {...(limit < selected.length && mode !== 'Empty'
              ? { onLoadMore: load }
              : {})}
            newActivity={{ count: buffer, show: () => insert(buffer) }}
          />
        </div>
      </section>
    </div>
  );
}
