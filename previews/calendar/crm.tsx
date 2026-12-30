'use client';

import { useLayoutEffect, useRef, useState } from 'react';

import { Calendar, type Span, type EventData, type View } from '@kit/calendar';
import {
  addDays,
  iso,
  formatDay,
  clock as timeText,
  range,
  eventStart,
} from '@kit/calendar/model';
import { DataTable } from '@kit/data-table';
import { RichTextEditor, type EditorDocument } from '@kit/editor';
import { fromText } from '@kit/editor/model';
import { AssigneePicker, entityOption } from '@kit/entity-picker';
import {
  ActiveFilters,
  FilterBuilder,
  defineFilters,
  compileFilters,
  emptyQuery,
} from '@kit/filters';
import { KanbanBoard } from '@kit/kanban';
import { Property, PropertyList, DateTimeInput } from '@kit/properties';
import { ActivityTimeline, type Activity } from '@kit/timeline';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import {
  builtIn,
  condition,
  useCollection,
  options,
  clock,
} from '../filters-preview/minimal';
import {
  fixtures,
  titles,
  owners,
  type RecordItem,
} from '../kanban-preview/fixtures';

type Deal = RecordItem & {
  close: string;
  meeting: string | null;
  followUp: string | null;
  version: number;
  log: Activity[];
  notes: EditorDocument;
};

const people = owners.map((label) => ({ id: label, label }));

const fields = defineFilters<Deal>([
  { id: 'owner', label: 'Owner', type: 'select', options: options(owners) },
  {
    id: 'stage',
    label: 'Stage',
    type: 'status',
    options: options(titles.Pipeline),
  },
  { id: 'close', label: 'Expected close', type: 'date' },
  { id: 'title', label: 'Company', type: 'text' },
]);

const views = [
  builtIn('Pipeline'),
  builtIn(
    'My open deals',
    condition('owner', 'eq', owners[0]!),
    condition('stage', 'notIn', 'Lost', 'Won'),
  ),
  builtIn('Negotiation', condition('stage', 'eq', 'Negotiation')),
];

const now = '2027-01-11T10:00:00Z';

function seed(): Deal[] {
  return fixtures('Pipeline', 'Default', titles.Pipeline).map((r) => ({
    ...r,
    close: addDays('2027-01-04', r.n),
    meeting: r.n % 3 !== 1 && r.n % 2 === 0 ? meetingTime(r.n) : null,
    followUp: r.n % 3 !== 1 && r.n % 2 === 1 ? meetingTime(r.n) : null,
    version: 1,
    log: [],
    notes: fromText(''),
  }));
}

function meetingTime(n: number) {
  return addDays('2027-01-11', n % 15) + 'T' + (10 + (n % 6)) + ':00:00Z';
}

function when(s: string) {
  return formatDay(s.slice(0, 10)) + ' at ' + timeText(s, 'UTC') + ' UTC';
}

const types = {
  meeting: {
    text: 'Meeting',
    color: 'accent',
    path: 'M3 5h13v14H3z M16 10l5-4v12l-5-4',
  },
  followUp: {
    text: 'Follow-up',
    color: 'warning',
    path: 'M4 4v7a4 4 0 0 0 4 4h12m-5-5 5 5-5 5',
  },
  close: {
    text: 'Close',
    color: 'positive',
    path: 'M5 21V4c6-5 8 4 15 0v11c-7 4-9-5-15 0',
  },
} as const;

type Category = keyof typeof types;
const categories = Object.keys(types) as Category[];
type PipelineEvent = EventData & { deal: Deal; category: Category };

function Mark({ category }: { category: Category }) {
  return (
    <svg
      aria-hidden="true"
      className="size-3.5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={types[category].path} />
    </svg>
  );
}

function events(deal: Deal): PipelineEvent[] {
  return categories.flatMap((category): PipelineEvent[] => {
    const start = deal[category];
    if (!start) return [];

    const span: Span =
      category === 'close'
        ? { kind: 'date', date: start }
        : { kind: 'timed', start, end: iso(Date.parse(start) + 1800000) };

    return [
      {
        ...span,
        id: deal.id + '-' + category,
        deal,
        category,
        title: deal.title + ' · ' + types[category].text,
        status: deal.stage,
        version: deal.version,
        participants: [deal.owner],
        color: types[category].color,
      },
    ];
  });
}

function render(e: PipelineEvent, view: View) {
  const { deal, category } = e;

  if (view === 'month')
    return (
      <span className="flex min-w-0 items-center gap-1 text-start">
        <Mark category={category} />
        <span className="line-clamp-2 break-words whitespace-normal">
          {deal.title}
        </span>
        <span className="sr-only"> · {types[category].text}</span>
      </span>
    );

  if (view !== 'agenda')
    return (
      <span className="grid min-w-0 text-start">
        <span className="truncate">{deal.title}</span>
        <span className="text-[11px]">
          {e.kind === 'timed' ? timeText(e.start, 'UTC') : types[category].text}
        </span>
      </span>
    );

  return (
    <span className="grid w-full min-w-0 gap-1 px-1 text-start whitespace-normal">
      <span className="flex flex-wrap items-center gap-1 text-xs">
        <Mark category={category} />
        {category === 'close' ? 'Expected close' : types[category].text}
        <span className="ms-auto font-normal tabular-nums">
          {e.kind === 'timed' ? timeText(e.start, 'UTC') : 'All day'}
        </span>
      </span>
      <strong className="text-sm break-words">{deal.title}</strong>
      <span className="font-normal">
        {deal.owner} · {deal.stage}
      </span>
    </span>
  );
}

function Inspector({
  item,
  save,
  dirty,
}: {
  dirty: (d: boolean) => void;
  item: Deal;
  save: (patch: Partial<Deal>) => void;
}) {
  const [meeting, set] = useState(item.meeting);
  const [followUp, plan] = useState(item.followUp);
  const [meetingError, flag] = useState<string | undefined>();
  const [owner, assign] = useState<string | null>(item.owner);
  const [notes, edit] = useState(item.notes);
  const [error, warn] = useState<string | undefined>();

  const changed =
    meeting !== item.meeting ||
    followUp !== item.followUp ||
    owner !== item.owner ||
    JSON.stringify(item.notes) !== JSON.stringify(notes);

  useLayoutEffect(
    () => dirty(changed || !!error || !!meetingError),
    [dirty, changed, error, meetingError],
  );

  return (
    <>
      <DialogTitle>{item.title}</DialogTitle>
      <PropertyList density="compact">
        <Property label="Stage">{item.stage}</Property>
        <Property label="Expected close">{formatDay(item.close)}</Property>
        <Property label="Owner">
          <AssigneePicker
            {...entityOption}
            label="Deal owner"
            options={people}
            value={owner}
            onChange={assign}
            eligibleSelf={people[0]!}
          />
        </Property>
        {meeting !== null && (
          <Property label="Meeting · UTC">
            <DateTimeInput
              type="dateTime"
              label="Meeting"
              zone="UTC"
              value={meeting}
              onChange={set}
              onDraftError={flag}
            />
          </Property>
        )}
        <Property label="Follow-up · UTC">
          {followUp === null ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                plan(iso(Date.parse(item.meeting ?? now) + 86400000))
              }
            >
              Add follow-up
            </Button>
          ) : (
            <DateTimeInput
              type="dateTime"
              label="Follow-up"
              zone="UTC"
              value={followUp}
              onChange={plan}
              onDraftError={warn}
            />
          )}
        </Property>
      </PropertyList>
      <details>
        <summary className="mb-2 cursor-pointer text-sm">Meeting notes</summary>
        <RichTextEditor label="Meeting notes" value={notes} onChange={edit} />
      </details>
      <Button
        disabled={
          !changed ||
          !!error ||
          !!meetingError ||
          !owner ||
          meeting === '' ||
          followUp === ''
        }
        onClick={() => save({ meeting, followUp, owner: owner!, notes })}
      >
        {!item.followUp && followUp ? 'Schedule follow-up' : 'Save changes'}
      </Button>
      <h4 className="text-sm font-semibold">Activity</h4>
      <ActivityTimeline items={item.log} />
    </>
  );
}
export default function CRM() {
  const [date, navigate] = useState(now.slice(0, 10));
  const [view, chooseView] = useState<View>('month');
  const [enabled, filter] = useState(categories);
  const dirty = useRef(false);

  function mark(value: boolean) {
    dirty.current = value;
  }

  const [discard, ask] = useState(false);
  const [records, set] = useState(seed);
  const [layout, switchTo] = useState('Calendar');
  const [selected, open] = useState<string>();
  const state = useCollection('calendar-deals', fields, views);

  const rows = records.filter(
    compileFilters(fields, state.query, {
      ...clock,
      search: (r, q) => r.title.toLowerCase().includes(q.toLowerCase()),
    }),
  );

  const current = rows.find((r) => r.id === selected);

  function commit(item: Deal, patch: Partial<Deal>, body: string) {
    const change: Activity = {
      kind: 'comment',
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      body,
      actor: { kind: 'person', name: 'Ada Lin' },
    };

    set((list) =>
      list.map((r) =>
        r.id === item.id && r.version === item.version
          ? { ...r, ...patch, version: r.version + 1, log: [change, ...r.log] }
          : r,
      ),
    );
  }

  const all = rows.flatMap(events);
  const selectedEvents = all.filter((e) => enabled.includes(e.category));
  const window = range(date, view);

  const visible = selectedEvents.filter((e) =>
    window.days.includes(eventStart(e, 'UTC')),
  );

  function move(record: PipelineEvent, next: Span) {
    const row = rows.find((r) => r.id === record.deal.id);
    if (!row || row.version !== record.version) return 'rejected';
    const field = record.category;

    if (next.kind === 'timed') {
      if (field === 'close' || !row[field]) return 'rejected';

      if (Date.parse(row[field]) !== Date.parse(next.start))
        commit(
          row,
          { [field]: next.start },
          types[field].text +
            ' moved to ' +
            when(next.start) +
            ' from ' +
            when(row[field]),
        );
    } else if (field === 'close' && next.date !== row.close) {
      commit(
        row,
        { close: next.date },
        'Expected close moved from ' +
          formatDay(row.close) +
          ' to ' +
          formatDay(next.date),
      );
    }

    return 'accepted';
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-tight">Sales pipeline</h2>
        <div className="bg-muted flex rounded-lg p-1">
          {['Table', 'Board', 'Calendar'].map((v) => (
            <Button
              key={v}
              size="sm"
              variant={layout === v ? 'outline' : 'ghost'}
              aria-pressed={layout === v}
              onClick={() => switchTo(v)}
            >
              {v}
            </Button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {state.navigation}
        <FilterBuilder filters={state.filters} />
      </div>
      <ActiveFilters filters={state.filters} />
      {layout === 'Table' && (
        <DataTable
          data={rows}
          getRowId={(r) => r.id}
          columns={[
            { accessorKey: 'title', header: 'Company' },
            { accessorKey: 'owner', header: 'Owner' },
            { accessorKey: 'stage', header: 'Stage' },
            { accessorKey: 'close', header: 'Expected close' },
            {
              id: 'meeting',
              header: 'Meeting · UTC',
              accessorFn: (r) => (r.meeting ? when(r.meeting) : 'Unscheduled'),
            },
            {
              id: 'followUp',
              header: 'Follow-up · UTC',
              accessorFn: (r) =>
                r.followUp ? when(r.followUp) : 'Unscheduled',
            },
          ]}
          renderRowActions={(r) => (
            <Button variant="outline" size="sm" onClick={() => open(r.id)}>
              Inspect {r.title}
            </Button>
          )}
        />
      )}
      {layout === 'Board' && (
        <KanbanBoard
          columns={titles.Pipeline.map((title) => ({
            id: title,
            title,
            items: rows.filter((r) => r.stage === title),
          }))}
          getId={(r) => r.id}
          getLabel={(r) => r.title}
          renderCard={(r) => (
            <Button variant="ghost" onClick={() => open(r.id)}>
              {r.title}
            </Button>
          )}
        />
      )}
      {layout === 'Calendar' && (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((category) => (
              <Button
                type="button"
                size="sm"
                key={category}
                variant={enabled.includes(category) ? 'secondary' : 'outline'}
                aria-pressed={enabled.includes(category)}
                onClick={() =>
                  filter((list) =>
                    list.includes(category)
                      ? list.filter((c) => c !== category)
                      : [...list, category],
                  )
                }
              >
                <span
                  className={
                    {
                      meeting: 'text-sky-600',
                      followUp: 'text-amber-600',
                      close: 'text-emerald-600',
                    }[category]
                  }
                >
                  <Mark category={category} />
                </span>
                {types[category].text}
              </Button>
            ))}
            <span className="text-muted-foreground ms-auto text-xs">
              {rows.length} deals · {visible.length} events in view
            </span>
          </div>
          <Calendar<PipelineEvent>
            date={date}
            view={view}
            onDateChange={navigate}
            onViewChange={chooseView}
            now={now}
            events={selectedEvents}
            showDayAgenda
            renderEvent={render}
            filtered={
              enabled.length !== categories.length ||
              !!state.query.search ||
              state.query.where.rules.length > 0
            }
            onClearFilters={() => {
              filter(categories);
              state.setQuery(emptyQuery());
            }}
            onEventClick={(e) => open(e.deal.id)}
            onMove={async ({ record, next }) => move(record, next)}
          />
          <section className="flex flex-wrap items-center gap-1 text-sm">
            <strong className="me-2">No meeting or follow-up</strong>
            {rows
              .filter((r) => !r.meeting && !r.followUp)
              .map((r) => (
                <Button
                  size="sm"
                  key={r.id}
                  variant="outline"
                  onClick={() => open(r.id)}
                >
                  {r.title}
                </Button>
              ))}
          </section>
        </>
      )}
      <Dialog
        open={!!current}
        onOpenChange={(v) => {
          if (!v) {
            if (dirty.current) ask(true);
            else open(undefined);
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-auto">
          {current && (
            <Inspector
              key={current.id}
              item={current}
              dirty={mark}
              save={(patch) => {
                const changes: string[] = [];

                if (patch.meeting && patch.meeting !== current.meeting)
                  changes.push('Meeting moved to ' + when(patch.meeting));

                if (patch.followUp && patch.followUp !== current.followUp)
                  changes.push(
                    (current.followUp
                      ? 'Follow-up moved to '
                      : 'Follow-up scheduled for ') + when(patch.followUp),
                  );

                if (patch.owner !== current.owner)
                  changes.push('Assigned to ' + patch.owner);

                if (
                  JSON.stringify(patch.notes) !== JSON.stringify(current.notes)
                )
                  changes.push('Updated notes');

                if (changes.length) commit(current, patch, changes.join('. '));
                mark(false);
                open(undefined);
              }}
            />
          )}
          <Dialog open={discard} onOpenChange={ask}>
            <DialogContent>
              <DialogTitle>Discard deal changes?</DialogTitle>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => ask(false)}>
                  Keep editing
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    ask(false);
                    open(undefined);
                    mark(false);
                  }}
                >
                  Discard changes
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </DialogContent>
      </Dialog>
    </div>
  );
}
