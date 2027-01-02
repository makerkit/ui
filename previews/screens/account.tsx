'use client';

import {
  FolderOpen,
  Download,
  GitBranch,
  StickyNote,
  Activity,
  Building2,
  CalendarDays,
  ChartNoAxesColumn,
  Layers,
  Mail,
  Orbit,
  Users,
} from 'lucide-react';
import { useState } from 'react';

import { Composer } from '@kit/editor';
import { excerpt, fromText } from '@kit/editor/model';
import { RichText } from '@kit/editor/render';
import { FileManager, type FileEntry } from '@kit/file-manager';
import { defineFilters } from '@kit/filters';
import { UsageMeter } from '@kit/metrics';
import {
  EditableProperty,
  Property,
  PropertyGroup,
  PropertyList,
} from '@kit/properties';
import {
  ActivityFilters,
  ActivityItem,
  ActivityTimeline,
  Comment,
} from '@kit/timeline';
import { Button } from '@kit/ui/button';

import { healthOptions, plans, history, type Entry } from './account/history';
import { useDecisionRules } from './decision-rules';
import { completeDemo } from './demo-completion';
import {
  fileEmpty,
  Workspace,
  useSection,
  type WorkspaceOptions,
} from './workspace';

const usage = [45, 52, 48, 60, 64, 63, 74, 71, 76, 82, 79, 88];
const scope = 'north:orbit:success:1';

const renewalFields = defineFilters<{
  id: string;
  health: string;
  plan: string;
  usage: number;
  renewal: string;
}>([
  { id: 'health', label: 'Health', type: 'status', options: healthOptions },
  { id: 'plan', label: 'Plan', type: 'select', options: plans },
  { id: 'usage', label: 'Seat usage (%)', type: 'number' },
  { id: 'renewal', label: 'Renewal', type: 'date' },
]);

const renewalCatalog = {
  fields: renewalFields,
  outcomes: ['Plan check-in', 'Recovery call', 'Discuss more seats'].map(
    (value) => ({ value, label: value }),
  ),
};

export default function Account(props: WorkspaceOptions) {
  const [entries, setEntries] = useState(history);
  const [health, setHealth] = useState('Healthy');
  const [plan, setPlan] = useState('Business');
  const [category, setCategory] = useState('all');
  const [limit, setLimit] = useState(100);
  const [renewal, setRenewal] = useState('2027-06-30');
  const [weeks, setWeeks] = useState(12);
  const series = usage.slice(-weeks);
  const seats = series.at(-1)!;

  const healthColor = {
    Healthy: 'bg-emerald-500',
    'At risk': 'bg-rose-500',
    'Needs attention': 'bg-amber-500',
  }[health];

  const notes = entries.filter((e) => e.kind === 'note');

  const nav = useSection([
    ['Overview', Building2],
    ['Notes', StickyNote, notes.length],
    ['Documents', FolderOpen],
    ['Renewal rules', GitBranch],
  ]);

  const account = {
    id: 'orbit',
    health,
    plan,
    usage: Math.round((seats / limit) * 100),
    renewal,
  };

  const policy = useDecisionRules(
    [account],
    renewalCatalog,
    {
      version: 1,
      fallback: 'Plan check-in',
      rules: [
        {
          id: 'health',
          name: 'Account needs attention',
          outcome: 'Recovery call',
          enabled: true,
          when: {
            match: 'all',
            rules: [{ field: 'health', operator: 'neq', values: ['Healthy'] }],
          },
        },
        {
          id: 'capacity',
          name: 'Near seat limit',
          outcome: 'Discuss more seats',
          enabled: true,
          when: {
            match: 'all',
            rules: [{ field: 'usage', operator: 'gte', values: ['85'] }],
          },
        },
      ],
    },
    () => 'Orbit Studio',
  );

  const action = policy.decide(account);

  const [tasks, setTasks] = useState<
    { id: string; title: string; complete: boolean }[]
  >([]);

  const task = tasks.find((t) => t.title === action);
  const [draft, write] = useState(() => fromText(''));

  const files: FileEntry[] = [
    {
      id: 'root',
      kind: 'folder',
      name: 'Orbit Studio',
      parentId: null,
      modified: '2027-01-02',
      revision: '1',
    },
    ...notes.map((e) => ({
      id: e.id,
      kind: 'file' as const,
      name: e.title,
      parentId: 'root',
      bytes: new Blob([JSON.stringify(e.document)]).size,
      modified: new Date(e.createdAt).toISOString(),
      revision: '1',
    })),
  ];

  function change(description: string) {
    const entry: Entry = {
      kind: 'change',
      description,
      author: 'You',
      id: crypto.randomUUID(),
      createdAt: Date.now(),
    };

    setEntries((items) => [entry, ...items]);
    setCategory('all');
  }

  return (
    <Workspace
      {...props}
      {...nav}
      name="Orbit Success"
      logo={
        <span className="grid size-6 place-items-center rounded-md bg-violet-600 text-white">
          <Orbit size={15} />
        </span>
      }
      notifications={[
        ['Overview', 'Renewal coming up', 'Check seat usage for Orbit Studio.'],
        ['Notes', 'New account note', 'Read the latest renewal call notes.'],
      ]}
    >
      <div className="mx-auto max-w-6xl px-4 pb-6">
        {nav.page === 'Renewal rules' && (
          <div className="space-y-4">
            <h1 className="text-xl font-semibold">Renewal rules</h1>
            <p className="text-muted-foreground text-sm">
              Orbit Studio · {health} · {account.usage}% seats in use · Renews{' '}
              {renewal}
            </p>
            {policy.editor}
          </div>
        )}
        {nav.page !== 'Renewal rules' &&
          (nav.page === 'Documents' ? (
            <>
              <h1 className="mb-4 text-xl font-semibold">Account documents</h1>
              <FileManager
                renderEmpty={fileEmpty}
                entries={files}
                scopeKey={scope}
                renderPreview={(file) => {
                  const note = notes.find((e) => e.id === file.id);
                  if (!note) return null;

                  return (
                    <div className="space-y-4">
                      <RichText value={note.document} />
                      <Button
                        size="sm"
                        variant="outline"
                        nativeButton={false}
                        render={
                          <a
                            href={
                              'data:application/json;charset=utf-8,' +
                              encodeURIComponent(JSON.stringify(note.document))
                            }
                            download={note.title + '.json'}
                          />
                        }
                      >
                        <Download />
                        Export JSON
                      </Button>
                    </div>
                  );
                }}
              />
            </>
          ) : (
            <>
              <header className="mb-3 flex flex-wrap items-center gap-2 border-b pb-3 sm:mb-7 sm:gap-4 sm:pb-6">
                <span className="grid size-10 place-items-center rounded-xl bg-violet-600 text-white shadow-sm sm:size-14 sm:rounded-2xl">
                  <Orbit className="size-6 sm:size-8" />
                </span>
                <div>
                  <p className="text-muted-foreground text-xs">
                    Customer success
                  </p>
                  <h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-3xl">
                    Orbit Studio
                  </h1>
                </div>
                <div className="ms-auto text-end text-xs sm:text-sm">
                  <div className="font-medium">{plan} plan</div>
                  <div className="text-muted-foreground mt-1 flex items-center justify-end gap-1.5 text-xs">
                    <span className={'size-2 rounded-full ' + healthColor} />
                    {health}
                  </div>
                </div>
              </header>
              <div className="grid items-start gap-3 md:grid-cols-[minmax(18rem,1fr)_minmax(0,1.65fr)] md:gap-8 lg:gap-12">
                {nav.page === 'Overview' && (
                  <aside className="contents min-w-0 md:block md:space-y-6">
                    <section className="bg-card rounded-xl border p-3 shadow-xs sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="flex items-center gap-2 text-sm font-medium">
                          <ChartNoAxesColumn size={16} />
                          Active seats
                        </h2>
                        <div
                          className="bg-muted flex rounded-lg p-0.5"
                          role="group"
                          aria-label="Usage period"
                        >
                          {[4, 12].map((n) => (
                            <Button
                              key={n}
                              variant="ghost"
                              size="sm"
                              className="aria-pressed:bg-background h-6 px-2 text-xs aria-pressed:shadow-xs"
                              aria-pressed={weeks === n}
                              onClick={() => setWeeks(n)}
                            >
                              {n}w
                            </Button>
                          ))}
                        </div>
                      </div>
                      <div className="text-muted-foreground mt-3 flex items-baseline gap-1 text-sm">
                        <strong className="text-foreground text-3xl font-semibold tracking-tight">
                          {seats}
                        </strong>{' '}
                        <span className="ms-auto text-xs text-emerald-700 dark:text-emerald-400">
                          +{seats - series[0]!} seats
                        </span>
                      </div>
                      <div
                        role="img"
                        aria-label={
                          'Weekly active seats, oldest first: ' +
                          series.join(', ')
                        }
                        className="mt-3 flex h-16 items-end gap-1.5 border-b sm:h-24"
                      >
                        {series.map((value, i) => (
                          <div
                            key={i}
                            title={value + ' seats'}
                            style={{ height: (value / limit) * 100 + '%' }}
                            className="flex-1 rounded-t bg-violet-400/45 last:bg-violet-600 dark:last:bg-violet-400"
                          />
                        ))}
                      </div>
                      <div className="text-muted-foreground mt-2 flex justify-between text-xs">
                        <span>{weeks - 1} weeks ago</span>
                        <span>This week</span>
                      </div>
                      <div className="mt-4 border-t pt-3">
                        <UsageMeter
                          label="Seat capacity"
                          used={seats}
                          limit={limit}
                        />
                      </div>
                    </section>
                    <div className="order-1">
                      <PropertyGroup title="Account details">
                        <PropertyList density="compact" labelWidth="36%">
                          <EditableProperty
                            label="Health"
                            icon={<Activity size={15} />}
                            type="status"
                            options={healthOptions}
                            value={health}
                            required
                            commit="immediate"
                            onSave={(next) => {
                              setHealth(next);

                              change(
                                'changed account health from ' +
                                  health +
                                  ' to ' +
                                  next,
                              );
                            }}
                          />
                          <EditableProperty
                            label="Plan"
                            icon={<Layers size={15} />}
                            type="select"
                            options={plans}
                            value={plan}
                            required
                            commit="immediate"
                            onSave={(next) => {
                              setPlan(next);

                              change(
                                'changed the plan from ' + plan + ' to ' + next,
                              );
                            }}
                          />
                          <EditableProperty
                            label="Seat limit"
                            type="number"
                            integer
                            min={seats}
                            required
                            value={limit}
                            onSave={(next) => {
                              setLimit(next);
                              if (next !== limit) completeDemo();

                              change(
                                'changed the seat limit from ' +
                                  limit +
                                  ' to ' +
                                  next,
                              );
                            }}
                          />
                          <EditableProperty
                            label="Renewal"
                            icon={<CalendarDays size={15} />}
                            type="date"
                            required
                            value={renewal}
                            onSave={(next) => {
                              setRenewal(next);

                              change(
                                'moved the renewal from ' +
                                  renewal +
                                  ' to ' +
                                  next,
                              );
                            }}
                          />
                          <Property
                            label="Industry"
                            icon={<Building2 size={15} />}
                          >
                            Design services
                          </Property>
                          <Property label="Contact" icon={<Users size={15} />}>
                            Lena Ortiz
                          </Property>
                          <Property
                            label="Email"
                            icon={<Mail size={15} />}
                            copy="lena@orbit.test"
                          >
                            lena@orbit.test
                          </Property>
                        </PropertyList>
                      </PropertyGroup>
                    </div>
                  </aside>
                )}
                <section
                  className={
                    'min-w-0 space-y-4 ' +
                    (nav.page === 'Notes'
                      ? 'col-span-full mx-auto w-full max-w-3xl'
                      : 'contents md:block')
                  }
                >
                  {nav.page === 'Overview' && (
                    <section className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="text-xs font-medium text-violet-700 dark:text-violet-300">
                            Renewal follow-up
                          </h2>
                          <p className="mt-1 font-semibold">{action}</p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => nav.go('Renewal rules')}
                          >
                            <GitBranch />
                            Rules
                          </Button>
                          {!task && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setTasks((rows) => [
                                  ...rows,
                                  {
                                    id: crypto.randomUUID(),
                                    title: action,
                                    complete: false,
                                  },
                                ]);

                                change('scheduled a follow-up · ' + action);
                              }}
                            >
                              Add task
                            </Button>
                          )}
                        </div>
                      </div>
                      {tasks.map((t) => (
                        <div
                          key={t.id}
                          className="mt-3 flex items-center justify-between gap-3 border-t pt-3 text-sm"
                        >
                          <span
                            className={
                              t.complete
                                ? 'text-muted-foreground line-through'
                                : ''
                            }
                          >
                            {t.title} · Lena Ortiz
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setTasks((rows) =>
                                rows.map((row) =>
                                  row.id === t.id
                                    ? { ...row, complete: !row.complete }
                                    : row,
                                ),
                              );

                              change(
                                (t.complete ? 'reopened' : 'completed') +
                                  ' a follow-up · ' +
                                  t.title,
                              );
                            }}
                          >
                            {t.complete ? 'Reopen' : 'Complete'}
                          </Button>
                        </div>
                      ))}
                    </section>
                  )}
                  <div className="order-2 space-y-4">
                    <h2 className="text-lg font-semibold tracking-tight">
                      Account activity
                    </h2>
                    <Composer
                      value={draft}
                      onChange={write}
                      scopeKey={scope}
                      label="Internal note"
                      placeholder="Write an internal note…"
                      submitLabel="Add note"
                      minHeight={76}
                      onSubmit={({ document }, { requestId }) => {
                        const entry: Entry = {
                          id: requestId,
                          kind: 'note',
                          title:
                            excerpt(document, 52)
                              .replaceAll(/[\\/]/g, ' ')
                              .trim() || 'Renewal note',
                          author: 'You',
                          createdAt: Date.now(),
                          document,
                        };

                        setEntries((items) =>
                          items.some((item) => item.id === requestId)
                            ? items
                            : [entry, ...items],
                        );

                        write(fromText(''));
                        setCategory('all');
                      }}
                    />
                    {nav.page === 'Overview' && (
                      <ActivityFilters
                        value={category}
                        onChange={setCategory}
                        options={[
                          { value: 'all', label: 'All activity' },
                          { value: 'note', label: 'Notes' },
                          { value: 'change', label: 'Changes' },
                        ]}
                      />
                    )}
                    <ActivityTimeline
                      items={entries.filter((entry) =>
                        nav.page === 'Notes'
                          ? entry.kind === 'note'
                          : category === 'all' || category === entry.kind,
                      )}
                      getId={(item) => item.id}
                      getTimestamp={(item) => item.createdAt}
                      now={Date.now()}
                      timeZone="UTC"
                      renderItem={(item) => {
                        const person = {
                          kind: 'person',
                          name: item.author,
                        } as const;

                        return item.kind === 'note' ? (
                          <Comment author={person} createdAt={item.createdAt}>
                            <RichText value={item.document} />
                          </Comment>
                        ) : (
                          <ActivityItem
                            actor={person}
                            timestamp={item.createdAt}
                          >
                            {item.description}
                          </ActivityItem>
                        );
                      }}
                    />
                  </div>
                </section>
              </div>
            </>
          ))}
      </div>
    </Workspace>
  );
}
