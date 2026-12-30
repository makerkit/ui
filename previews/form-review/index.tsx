'use client';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Layers,
  Download,
  Bookmark,
  RotateCcw,
} from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
const subscribeReady = () => () => {};

import { AssigneePicker, entityOption } from '@kit/entity-picker';
import {
  compileFilters,
  defineFilters,
  useFilters,
  type Query,
} from '@kit/filters';
import {
  SubmissionList,
  SubmissionReview,
  SubmissionCompare,
} from '@kit/form-review';
import { lead } from '@kit/form-studio/model';
import { toCsv } from '@kit/importer/model';
import { NotificationCenter } from '@kit/notification-center';
import type { Activity } from '@kit/timeline';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
const people = [
  { id: 'ada', label: 'Ada Lin' },
  { id: 'lee', label: 'Lee Green' },
];

const inbox = [
  'Juniper',
  'Canopy',
  'Orbital',
  'Horizon',
  'Switchback',
  'Evergreen',
  'Hearth',
].map((respondent, i) => ({
  respondent,
  id: 'res_' + i,
  received: '2026-12-' + (27 - i),
  revision: 'v1',
  status: 'Finalized',
  review: [
    'New',
    'Approved',
    'New',
    'Correction requested',
    'Approved',
    'New',
    'Rejected',
  ][i]!,
  definition: lead,
  ...(i < 3 && {
    states: {
      '["date"]': 'Hidden' as const,
      '["description"]': 'Hidden' as const,
    },
  }),
  answers: {
    ...(i >= 3 && {
      date: '2027-02-12',
      description: 'A short film for our spring collection.',
    }),
    company: respondent,
    name: [
      'Liv Bennett',
      'Jo Davis',
      'Tyler Li',
      'Sam Knight',
      'Zoe Tang',
      'Aria Wynn',
      'Ravi Patel',
    ][i]!,
    email: 'hello@' + respondent.toLowerCase() + '.example',
    project: 'o' + (i % 3),
    budget: String(1250 * (i + 1)) + '.00',
  },
  version: 1,
  owner: null as string | null,
  history: [
    {
      id: 'created',
      kind: 'created',
      createdAt: '2026-12-' + (27 - i) + 'T08:00:00Z',
    },
  ] as Activity[],
}));

type Row = (typeof inbox)[number];

const fields = defineFilters<Row>([
  { id: 'respondent', label: 'Respondent', type: 'text' },
  { id: 'review', label: 'Review', type: 'text' },
]);

function download(rows: Row[]) {
  const blob = new Blob(
    [
      toCsv([
        ['Company', 'Received', 'Review', 'Budget'],
        ...rows.map((r) => [
          r.respondent,
          r.received,
          r.review,
          r.answers.budget,
        ]),
      ]),
    ],
    { type: 'text/csv' },
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'responses.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

const views = new Map([
  ['All', 'All'],
  ['New', 'Needs review'],
  ['Approved', 'Approved'],
  ['Correction requested', 'Corrections'],
  ['Rejected', 'Rejected'],
]);

function status(review: string) {
  const tone =
    new Map([
      ['New', 'bg-blue-500/10 text-blue-700 dark:text-blue-300'],
      ['Approved', 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'],
      ['Rejected', 'bg-rose-500/10 text-rose-700 dark:text-rose-300'],
    ]).get(review) ?? 'bg-amber-500/10 text-amber-800 dark:text-amber-300';

  return (
    <span
      className={
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ' +
        tone
      }
    >
      <span className="size-1.5 rounded-full bg-current" />
      {review === 'Correction requested' ? 'Correction' : review}
    </span>
  );
}

function identity(r: Row) {
  const tone = [
    'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
    'bg-amber-500/15 text-amber-800 dark:text-amber-300',
    'bg-teal-500/15 text-teal-800 dark:text-teal-300',
    'bg-purple-500/10 text-purple-700 dark:text-purple-300',
  ][Number(r.id.slice(4)) % 4];

  return (
    <span className="flex items-center gap-3 py-1">
      <span
        aria-hidden
        className={
          'grid size-9 shrink-0 place-content-center rounded-full text-xs font-semibold ' +
          tone
        }
      >
        {r.answers.name
          .split(' ')
          .map((n) => n[0])
          .join('')}
      </span>
      <span className="grid gap-0.5">
        <span className="font-medium">{r.answers.name}</span>
        <span className="text-foreground/70 text-xs font-normal">
          {r.respondent}
        </span>
      </span>
    </span>
  );
}

const money = (n: string) => '$' + Number(n).toLocaleString('en-US');
export default function Review() {
  const ready = useSyncExternalStore(
    subscribeReady,
    () => true,
    () => false,
  );

  const [rows, set] = useState(inbox);

  const [alerts, updateAlerts] = useState(() =>
    inbox
      .filter((r) => r.review === 'New')
      .map((r) => ({
        id: r.id,
        title: 'New project enquiry',
        topic: 'Forms',
        body: 'Review the submission in the queue.',
        createdAt: r.received + 'T12:00:00Z',
        readAt: null as string | null,
      })),
  );

  const filters = useFilters({ fields });
  const [saved, save] = useState<{ query: Query; view: string }>();
  const [view, switchView] = useState('All');
  const [reading, read] = useState(false);
  const [id, select] = useState(inbox[0]!.id);
  const [draft, setDraft] = useState({ id: '', value: '' });

  const filtered = rows.filter(
    compileFilters(fields, filters.query, {
      now: new Date('2026-12-28'),
      search: (r, q) =>
        [r.respondent, r.answers.email, r.answers.name]
          .join(' ')
          .toLowerCase()
          .includes(q.toLowerCase()),
    }),
  );

  const matches = filtered.filter((r) => view === 'All' || r.review === view);

  const index = Math.max(
    0,
    matches.findIndex((r) => r.id === id),
  );

  const row = matches[index];
  const note = row?.id === draft.id ? draft.value : '';

  function edit(value: string) {
    setDraft({ id: row?.id ?? '', value });
  }

  function open(r: Row) {
    select(r.id);
    edit('');
    read(true);
  }

  function navigate(v: string) {
    switchView(v);
    edit('');
    read(false);
  }

  return (
    <div
      inert={!ready}
      aria-label="Submission management"
      role="region"
      className="@container mx-auto max-w-[100rem]"
    >
      <div className="flex h-16 items-center gap-3 border-b px-4 @md:px-6">
        <span className="rounded-lg bg-indigo-600 p-1.5 text-white">
          <Layers size={18} />
        </span>
        <h2 className="me-auto flex items-center gap-3 text-sm font-semibold">
          Project enquiries{' '}
          <ChevronRight
            size={14}
            className="text-muted-foreground hidden @md:block"
          />
          <span className="text-muted-foreground hidden font-medium @md:inline">
            Submissions
          </span>
        </h2>
        <Button
          variant="outline"
          size="sm"
          aria-label="Export view"
          disabled={!matches.length}
          onClick={() => download(matches)}
        >
          <Download />
          <span className="hidden @md:inline">Export view</span>
        </Button>
        <NotificationCenter
          variant="compact"
          scopeKey="north/ada/1"
          now="2026-12-28T14:00:00Z"
          count={alerts.filter((r) => !r.readAt).length}
          items={alerts}
          read={{
            write: async (item) => {
              updateAlerts((all) =>
                all.map((r) =>
                  r.id === item.id
                    ? { ...r, readAt: '2026-12-28T14:00:00Z' }
                    : r,
                ),
              );

              return 'confirmed';
            },
            refresh: async () => {},
          }}
        />
      </div>
      <div className="grid min-w-0 items-start @5xl:grid-cols-[minmax(0,1fr)_23rem] @7xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div
          className={reading && row ? 'hidden min-w-0 @5xl:block' : 'min-w-0'}
        >
          <nav
            aria-label="Filter by decision"
            className="flex gap-5 overflow-x-auto border-b px-4 @md:px-6"
          >
            {Array.from(views, ([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => navigate(key)}
                className="text-muted-foreground hover:text-foreground flex shrink-0 items-center gap-2 border-b-2 border-transparent py-4 text-[13px] font-medium aria-pressed:border-indigo-600 aria-pressed:text-indigo-700 dark:aria-pressed:text-indigo-300"
              >
                {label}
                <span className="rounded-md bg-current/5 px-1.5 py-0.5 text-xs tabular-nums">
                  {
                    filtered.filter((r) => key === 'All' || r.review === key)
                      .length
                  }
                </span>
              </button>
            ))}
          </nav>
          <div className="[&_tbody_tr:hover]:bg-muted/60 min-w-0 p-4 @md:p-6 [&_tbody_tr]:cursor-pointer [&_tr:has([aria-current=true])]:bg-indigo-500/[.06]">
            <SubmissionList<Row>
              data={matches}
              filters={filters}
              open={open}
              {...(row && { activeId: row.id })}
              renderRespondent={identity}
              details={[
                {
                  accessorKey: 'review',
                  header: 'Review',
                  size: 136,
                  cell: ({ row: r }) => status(r.original.review),
                },
                {
                  accessorKey: 'answers.budget',
                  header: 'Budget',
                  size: 108,
                  sortingFn: (a, b) =>
                    Number(a.original.answers.budget) -
                    Number(b.original.answers.budget),
                  cell: ({ row: r }) => (
                    <span className="tabular-nums">
                      {money(r.original.answers.budget)}
                    </span>
                  ),
                },
                {
                  accessorKey: 'received',
                  header: 'Received',
                  size: 116,
                  cell: ({ row: r }) => (
                    <time dateTime={r.original.received}>
                      {new Date(r.original.received).toLocaleDateString(
                        'en-US',
                        { month: 'short', day: 'numeric', timeZone: 'UTC' },
                      )}
                    </time>
                  ),
                },
              ]}
              controls
              actions={
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => save({ query: filters.query, view })}
                  >
                    <Bookmark />
                    {saved ? 'Update view' : 'Save view'}
                  </Button>
                  {saved && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        navigate(saved.view);
                        filters.apply(saved.query);
                      }}
                    >
                      <RotateCcw />
                      Restore view
                    </Button>
                  )}
                </>
              }
              selection={{
                scope: JSON.stringify([
                  'north',
                  'ada',
                  'review',
                  view,
                  1,
                  filters.query,
                ]),
                renderActions: (payload) => (
                  <Button
                    size="sm"
                    onClick={() =>
                      download(
                        matches.filter((r) =>
                          payload.mode === 'ids'
                            ? payload.ids.includes(r.id)
                            : !payload.except.includes(r.id),
                        ),
                      )
                    }
                  >
                    Export selected
                  </Button>
                ),
              }}
            />
          </div>
        </div>
        {row ? (
          <aside
            aria-label="Selected submission"
            className={
              (reading ? 'block' : 'hidden') +
              ' min-w-0 border-s @5xl:sticky @5xl:top-0 @5xl:block @5xl:h-[calc(100dvh-4rem)] @5xl:overflow-y-auto'
            }
          >
            <div className="flex h-[57px] items-center gap-1 border-b px-4">
              <Button
                variant="ghost"
                size="sm"
                className="@5xl:hidden"
                onClick={() => read(false)}
              >
                <ArrowLeft />
                Queue
              </Button>
              <span className="text-muted-foreground ms-auto me-2 text-xs tabular-nums">
                {index + 1} of {matches.length}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Previous submission"
                disabled={!index}
                onClick={() => open(matches[index - 1]!)}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Next submission"
                disabled={index === matches.length - 1}
                onClick={() => open(matches[index + 1]!)}
              >
                <ChevronRight />
              </Button>
            </div>
            <SubmissionReview
              key={JSON.stringify([row.id, row.version])}
              response={row}
              heading={
                <div className="flex items-center justify-between gap-2">
                  {identity(row)}
                  {status(row.review)}
                </div>
              }
              comparison={
                <SubmissionCompare
                  before={row}
                  after={{
                    ...row,
                    answers: {
                      ...row.answers,
                      budget: '9000.00',
                    },
                  }}
                />
              }
              history={row.history}
              version={row.version}
              actions={[
                ...(row.review === 'New'
                  ? ['Approve', 'Request correction', 'Reject']
                  : []),
                ...(note.trim() ? ['Add note'] : []),
              ]}
              decide={async (d) => {
                if (
                  d.version !== row.version ||
                  d.id !== row.id ||
                  (d.action === 'Add note' && !note.trim())
                )
                  throw Error('Refresh');

                const event: Activity = {
                  id: d.requestId,
                  kind: 'comment',
                  createdAt: new Date().toISOString(),
                  actor: { kind: 'person', name: 'Ada Lin' },
                  body: [d.action, note].filter(Boolean).join(' · '),
                };

                set(
                  rows.map((r) =>
                    r === row
                      ? {
                          ...r,
                          version: r.version + 1,
                          review:
                            new Map([
                              ['Approve', 'Approved'],
                              ['Reject', 'Rejected'],
                              ['Request correction', 'Correction requested'],
                            ]).get(d.action) ?? r.review,
                          history: [event, ...r.history],
                        }
                      : r,
                  ),
                );

                edit('');
              }}
            >
              <div className="flex items-center justify-between gap-3 text-[13px]">
                <span className="text-muted-foreground">Reviewer</span>
                <AssigneePicker
                  {...entityOption}
                  options={people}
                  value={row.owner}
                  label={
                    'Reviewer · ' +
                    (people.find((person) => person.id === row.owner)?.label ??
                      'Unassigned')
                  }
                  clearable
                  onChange={(owner) =>
                    set(
                      rows.map((r) =>
                        r === row ? { ...r, owner, version: r.version + 1 } : r,
                      ),
                    )
                  }
                />
              </div>
              <Input
                aria-label="Review note"
                value={note}
                placeholder="Internal note"
                onChange={(e) => edit(e.target.value)}
              />
            </SubmissionReview>
          </aside>
        ) : (
          <p className="text-muted-foreground hidden p-6 text-sm @5xl:block">
            No submissions in this view.
          </p>
        )}
      </div>
    </div>
  );
}
