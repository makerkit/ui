'use client';

import {
  CalendarDays,
  CalendarRange,
  Clapperboard,
  FileText,
  FolderOpen,
  ListChecks,
  Table2,
} from 'lucide-react';
import { useState } from 'react';

import { AgentPlan, type AgentPlanStep } from '@kit/agentic';
import { Calendar, type EventData } from '@kit/calendar';
import { DataTable } from '@kit/data-table';
import { DocumentBuilder, type DocumentDraft } from '@kit/document-builder';
import { AssigneePicker, entityOption } from '@kit/entity-picker';
import { FileManager, type FileEntry } from '@kit/file-manager';
import { defineFilters } from '@kit/filters';
import { EditableProperty, PropertyList } from '@kit/properties';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import { completeDemo } from './demo-completion';
import { useRecordViews } from './record-views';
import {
  ArtPreview,
  CampaignCover,
  ShootAgenda,
  artwork,
  crew,
  crewName,
  crewTone,
  initial,
  dateLabel,
  renderBrief,
} from './studio/campaign';
import {
  fileEmpty,
  Workspace,
  useSection,
  type WorkspaceOptions,
} from './workspace';

const shootFields = defineFilters<(typeof initial)[number]>([
  { id: 'title', type: 'text', label: 'Activity' },
  {
    id: 'owner',
    type: 'select',
    label: 'Crew',
    options: crew.map((c) => ({ value: c.id, label: c.label })),
  },
  { id: 'date', type: 'date', label: 'Shoot date' },
  { id: 'ready', type: 'boolean', label: 'Complete' },
]);

const brief: DocumentDraft = {
  title: 'Spring campaign for {{client}}',
  blocks: [
    { id: 'scope', kind: 'heading', text: 'Creative direction' },
    {
      id: 'summary',
      kind: 'paragraph',
      text: 'Capture the first days of spring on the Dorset coast. Pair natural textures with warm, low light. Follow three runners from sunrise to the water.',
    },
    { id: 'deliver', kind: 'heading', text: 'Deliverables' },
    {
      id: 'list',
      kind: 'paragraph',
      text: 'One 60-second film, three vertical edits and twelve stills. Launch on {{launch}}.',
    },
    {
      id: 'quote',
      kind: 'quote',
      text: 'Keep the pace conversational. Let the landscape do the talking.',
    },
  ],
};

export default function Studio(props: WorkspaceOptions) {
  const [person, filter] = useState('');
  const [anchor, jump] = useState('2027-03-12');
  const [calendar, setCalendar] = useState(false);
  const [events, setEvents] = useState(initial);
  const [selected, select] = useState('');
  const [draft, edit] = useState(brief);

  const [steps, setSteps] = useState<AgentPlanStep[]>([
    { id: '1', title: 'Confirm location and cast', status: 'completed' },
    {
      id: '2',
      title: 'Prepare production call sheets',
      description: 'Use the approved crew list and studio schedule.',
    },
    { id: '3', title: 'Check releases for all three athletes' },
    { id: '4', title: 'Review export formats and social crops' },
  ]);

  const nav = useSection([
    ['Schedule', CalendarDays, events.filter((e) => !e.ready).length],
    ['Run sheet', Table2],
    ['Creative brief', FileText],
    ['Production plan', ListChecks],
    ['Files', FolderOpen],
  ]);

  const visible = events.filter((e) => !person || e.owner === person);

  const sheet = useRecordViews(events, shootFields, {
    scope: 'daylight:alex:spring:1',
    today: '2027-03-12',
    search: (e) => e.title + ' ' + crewName(e.owner),
    placeholder: 'Search activities…',
    presets: [
      ['All activities'],
      ['To do', { field: 'ready', operator: 'false', values: [] }],
      ['Completed', { field: 'ready', operator: 'true', values: [] }],
    ],
  });

  const completed = visible.filter((e) => e.ready).length;
  const event = events.find((e) => e.id === selected);
  const launch = dateLabel(events.find((e) => e.id === 'event-14')!.date, true);

  const documents = [
    {
      name: 'Campaign brief',
      page: 'Creative brief',
      value: draft.blocks
        .map((block) => block.text)
        .join('\n\n')
        .replaceAll('{{launch}}', launch)
        .replaceAll('{{client}}', 'Coast Athletics'),
    },
    {
      name: 'Production plan',
      page: 'Production plan',
      value: steps
        .map((step, i) => String(i + 1) + '. ' + step.title)
        .join('\n'),
    },
    {
      name: 'Shot schedule',
      page: 'Schedule',
      value: events
        .toSorted((a, b) => a.date.localeCompare(b.date))
        .map((e) =>
          [
            e.date,
            e.title,
            crewName(e.owner),
            e.ready ? 'Complete' : 'Scheduled',
          ].join(' · '),
        )
        .join('\n'),
    },
  ];

  const files: FileEntry[] = [
    {
      kind: 'folder',
      name: 'Spring campaign',
      id: 'root',
      parentId: null,
      revision: '1',
      modified: '2027-03-12',
    },
    ...artwork.map((asset) => ({
      kind: 'file' as const,
      name: asset.name,
      id: asset.name,
      parentId: 'root',
      revision: '1',
      modified: '2027-03-12',
      bytes: asset.bytes,
    })),
    ...documents.map((d) => ({
      kind: 'file' as const,
      name: d.name + '.txt',
      id: d.name,
      parentId: 'root',
      revision: '1',
      modified: '2027-03-12',
      bytes: new Blob([d.value]).size,
    })),
  ];

  return (
    <Workspace
      {...props}
      {...nav}
      name="Daylight Studio"
      logo={
        <span className="grid size-6 place-items-center rounded-md bg-orange-600 text-white">
          <Clapperboard size={15} />
        </span>
      }
      notifications={[
        [
          'Creative brief',
          'Creative review',
          'The client brief is ready to edit.',
        ],
        [
          'Production plan',
          'Plan proposed',
          'Check the suggested tasks before your shoot.',
        ],
      ]}
      records={{
        label: 'Schedule',
        items: events.map((e) => ({
          id: e.id,
          title: e.title,
          description: crewName(e.owner),
        })),
        open: (id) => {
          filter('');
          jump(events.find((e) => e.id === id)!.date);
          nav.go('Schedule');
          select(id);
        },
      }}
    >
      <div className="mx-auto max-w-6xl space-y-4 px-3 pb-5 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="me-auto">
            <h1 className="text-xl font-semibold tracking-tight">
              {nav.page === 'Schedule' ? 'Spring campaign' : nav.page}
            </h1>
            <p className="text-muted-foreground mt-1 text-xs">
              {nav.page !== 'Schedule' && 'Coast Athletics · '}Launch {launch}
            </p>
          </div>
          {nav.page === 'Schedule' && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCalendar(!calendar)}
              >
                {calendar ? <CalendarRange /> : <CalendarDays />}
                {calendar ? 'Agenda' : 'Calendar'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => nav.go('Run sheet')}
                aria-label="Run sheet"
              >
                <Table2 />
                <span className="hidden sm:inline">Run sheet</span>
              </Button>
            </>
          )}
        </div>
        {nav.page === 'Schedule' && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="bg-muted flex gap-1 rounded-lg p-1"
                role="group"
                aria-label="Filter crew"
              >
                {[{ id: '', label: 'All crew' }, ...crew].map((c) => (
                  <Button
                    key={c.id}
                    variant="ghost"
                    size="sm"
                    className="aria-pressed:bg-background aria-pressed:shadow-xs"
                    aria-pressed={person === c.id}
                    onClick={() => filter(c.id)}
                  >
                    {c.label}
                  </Button>
                ))}
              </div>
              <div className="text-muted-foreground flex items-center gap-3 text-xs sm:ms-auto">
                <div className="bg-muted w-28 overflow-hidden rounded-full">
                  <div
                    className="h-1.5 bg-emerald-500"
                    style={{
                      width:
                        (completed / Math.max(1, visible.length)) * 100 + '%',
                    }}
                  />
                </div>
                {completed} of {visible.length} complete
              </div>
            </div>
            {!calendar ? (
              <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                <CampaignCover open={nav.go} />
                <ShootAgenda
                  events={visible}
                  select={select}
                  filtered={!!person}
                />
              </div>
            ) : (
              <Calendar
                events={visible}
                date={anchor}
                onDateChange={jump}
                now="2027-03-12T12:00:00Z"
                getEvent={(e): EventData => ({
                  ...e,
                  kind: 'date',
                  color: e.ready ? 'positive' : 'accent',
                })}
                renderEvent={(e) => (
                  <span className="truncate">
                    {crewName(e.owner)} · {e.title}
                  </span>
                )}
                onEventClick={(e) => select(e.id)}
                onMove={async ({ record, next }) => {
                  if (next.kind !== 'date') return 'rejected';

                  setEvents((items) =>
                    items.map((e) =>
                      e.id === record.id ? { ...e, date: next.date } : e,
                    ),
                  );

                  return 'accepted';
                }}
              />
            )}
          </>
        )}
        {nav.page === 'Run sheet' && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              {crew.map((c) => {
                const jobs = sheet.rows.filter((e) => e.owner === c.id);
                const count = jobs.filter((e) => e.ready).length;

                return (
                  <div key={c.id} className="rounded-xl border p-4 text-sm">
                    <div className="mb-3 flex items-center justify-between">
                      <strong>{c.label}</strong>
                      <span className="text-muted-foreground">
                        {count} of {jobs.length} complete
                      </span>
                    </div>
                    <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                      <div
                        className="h-full bg-emerald-500"
                        style={{
                          width: (100 * count) / Math.max(1, jobs.length) + '%',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <DataTable
              caption="Production run sheet"
              data={sheet.rows.toSorted((a, b) => a.date.localeCompare(b.date))}
              toolbar={sheet.toolbar}
              empty={sheet.empty('activities')}
              getRowId={(row) => row.id}
              layout="auto"
              pagination={{ mode: 'client', initialSize: 10 }}
              selection={{
                scope: sheet.scope,
                label: (r) => r.title,
                renderActions: (selection, clear) =>
                  ['Complete', 'Reopen'].map((action) => (
                    <Button
                      key={action}
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (selection.mode !== 'ids') return;

                        setEvents((rows) =>
                          rows.map((e) =>
                            selection.ids.includes(e.id)
                              ? { ...e, ready: action === 'Complete' }
                              : e,
                          ),
                        );

                        clear();
                      }}
                    >
                      {action}
                    </Button>
                  )),
              }}
              columns={[
                {
                  accessorKey: 'title',
                  header: 'Activity',
                  size: 240,
                  cell: ({ row }) => (
                    <button
                      className="font-medium hover:underline"
                      onClick={() => select(row.original.id)}
                    >
                      {row.original.title}
                    </button>
                  ),
                },
                { accessorKey: 'date', header: 'Date' },
                {
                  id: 'crew',
                  header: 'Crew member',
                  accessorFn: (e) => crewName(e.owner),
                  cell: ({ row }) => (
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={
                          'size-2 rounded-full ' + crewTone[row.original.owner]
                        }
                      />
                      {crewName(row.original.owner)}
                    </span>
                  ),
                },
                {
                  id: 'status',
                  header: 'Status',
                  accessorFn: (e) => (e.ready ? 'Complete' : 'Scheduled'),
                  cell: ({ row }) => (
                    <span
                      className={
                        row.original.ready
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-muted-foreground'
                      }
                    >
                      {row.original.ready ? 'Complete' : 'Scheduled'}
                    </span>
                  ),
                },
              ]}
              renderRowActions={(e) => (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    filter('');
                    jump(e.date);
                    setCalendar(true);
                    nav.go('Schedule');
                  }}
                >
                  View on calendar
                </Button>
              )}
            />
          </>
        )}
        {nav.page === 'Creative brief' && (
          <DocumentBuilder
            value={draft}
            onChange={edit}
            values={{ client: 'Coast Athletics', launch }}
            renderLayout={renderBrief}
          />
        )}
        {nav.page === 'Production plan' && (
          <div className="mx-auto max-w-2xl">
            <AgentPlan
              title="Spring campaign"
              description="Review the suggested production tasks. Changes appear in Files."
              steps={steps}
              onChange={setSteps}
            />
          </div>
        )}
        {nav.page === 'Files' && (
          <FileManager
            renderEmpty={fileEmpty}
            scopeKey="daylight:spring:1"
            entries={files}
            defaultView="grid"
            renderPreview={(file) => {
              const art = artwork.find((a) => a.name === file.id);
              if (art) return <ArtPreview asset={art} />;

              const doc = documents.find((d) => d.name === file.id)!;

              return (
                <div className="space-y-4">
                  <Button variant="outline" onClick={() => nav.go(doc.page)}>
                    Open {doc.page}
                  </Button>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">
                    {doc.value}
                  </p>
                </div>
              );
            }}
          />
        )}
        <Dialog
          open={!!event}
          onOpenChange={(open) => {
            if (!open) select('');
          }}
        >
          {event && (
            <DialogContent key={event.id}>
              <DialogTitle>{event.title}</DialogTitle>
              <div className="flex items-center justify-between gap-2 text-sm">
                Assigned to
                <AssigneePicker
                  {...entityOption}
                  options={crew}
                  label="Crew member"
                  value={event.owner}
                  onChange={(owner) => {
                    if (!owner || owner === event.owner) return;

                    setEvents((items) =>
                      items.map((e) =>
                        e.id === event.id ? { ...e, owner } : e,
                      ),
                    );

                    if (person) filter(owner);
                    completeDemo();
                  }}
                />
              </div>
              <PropertyList>
                <EditableProperty
                  label="Scheduled for"
                  type="date"
                  required
                  value={event.date}
                  onSave={(date) => {
                    jump(date);

                    setEvents((items) =>
                      items.map((e) =>
                        e.id === event.id ? { ...e, date } : e,
                      ),
                    );
                  }}
                />
                <EditableProperty
                  label="Complete"
                  type="boolean"
                  commit="immediate"
                  value={event.ready}
                  onSave={(ready) =>
                    setEvents((items) =>
                      items.map((e) =>
                        e.id === event.id ? { ...e, ready } : e,
                      ),
                    )
                  }
                />
              </PropertyList>
              <Button
                onClick={() => {
                  select('');
                  nav.go('Creative brief');
                }}
              >
                View creative brief
              </Button>
            </DialogContent>
          )}
        </Dialog>
      </div>
    </Workspace>
  );
}
