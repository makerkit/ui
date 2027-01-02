'use client';

import {
  ArrowRight,
  CalendarDays,
  Check,
  Circle,
  CircleCheck,
  CircleDot,
  Expand,
  FolderOpen,
  LayoutDashboard,
  ListChecks,
  Layers,
  MessagesSquare,
} from 'lucide-react';
import { useState } from 'react';

import { ApprovalReview, type ApprovalItem } from '@kit/approvals';
import { isApprovalWrite } from '@kit/approvals/model';
import { Composer, type EditorDocument } from '@kit/editor';
import { fromText } from '@kit/editor/model';
import { RichText } from '@kit/editor/render';
import { FileManager, type FileEntry } from '@kit/file-manager';
import { ProgressMetric } from '@kit/metrics';
import { ActivityTimeline, Comment } from '@kit/timeline';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import {
  Artwork,
  DownloadFile,
  assets,
  type Asset,
} from './client-portal/artwork';
import { useHandoff } from './client-portal/handoff';
import { completeDemo } from './demo-completion';
import {
  fileEmpty,
  Workspace,
  useSection,
  type WorkspaceOptions,
} from './workspace';

const scope = 'forma:sola:alex:1';
type Review = ApprovalItem<{ design: string }, 'approved' | 'changes'>;

const request: Review = {
  id: 'proof-3',
  type: 'artwork',
  subjectId: 'Sola Coffee',
  subjectVersion: '3',
  revision: 0,
  decision: null,
  title: 'Coffee packaging · V3',
  requester: 'Maya Lin',
  submitted: 'Jun 14',
  description:
    'Review the three origin labels and colours before we prepare the print files.',
  actions: [
    { value: 'approved', intent: 'approve', label: 'Approve artwork' },
    { value: 'changes', intent: 'changes', label: 'Request changes' },
  ],
  history: [
    {
      revision: 0,
      actor: 'Maya Lin',
      label: 'Shared the third proof',
      time: 'Jun 14',
    },
  ],
};

const files: FileEntry[] = [
  {
    id: 'root',
    name: 'Sola Coffee',
    kind: 'folder',
    revision: '1',
    parentId: null,
    modified: '2027-06-14',
  },
  ...assets.map((file, i) => ({
    id: file.id,
    kind: 'file' as const,
    name: file.name,
    parentId: 'root',
    bytes: file.bytes,
    revision: i === 0 ? '3' : '1',
    modified: i === 0 ? '2027-06-14' : '2027-06-08',
  })),
];

type Post = { id: string; author: string; time: number; body: EditorDocument };

function conversation(): Post[] {
  const now = Date.now();

  return [
    {
      id: '3',
      author: 'Maya Lin',
      time: now - 2700000,
      body: fromText(
        'The new proof is ready. We increased the origin text and warmed up the orange for Colombia. How do the three bags look together?',
      ),
    },
    {
      id: '2',
      author: 'Alex Morgan',
      time: now - 86400000,
      body: fromText(
        'Can we give the origin names a little more space? The team loves the new sun mark.',
      ),
    },
    {
      id: '1',
      author: 'Maya Lin',
      time: now - 172800000,
      body: fromText(
        'The approved logo and colour palette are in Shared files. I’ll post the revised packaging here on Monday.',
      ),
    },
  ];
}

function Milestones({ completed }: { completed: number }) {
  const milestones = [
    ['Creative brief', 'May 24'],
    ['Brand identity', 'Jun 8'],
    ['Packaging design', 'Jun 16'],
    ['Print handoff', 'Jun 21'],
  ] as const;

  return (
    <section className="rounded-xl border p-5">
      <h2 className="mb-4 font-semibold tracking-tight">Project progress</h2>
      <div className="text-muted-foreground **:data-[slot=progress-indicator]:bg-emerald-600">
        <ProgressMetric
          label="Milestones"
          value={completed}
          target={milestones.length}
        />
      </div>
      <ol className="mt-5 grid gap-5">
        {milestones.map(([title, date], i) => {
          const done = i < completed;
          const current = i === completed;

          return (
            <li
              key={title}
              className="relative flex items-center gap-3 text-sm"
            >
              {i !== milestones.length - 1 && (
                <span className="absolute start-2.5 top-full h-5 border-s" />
              )}
              {done && (
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
                  <Check className="size-3" strokeWidth={3} />
                </span>
              )}
              {current && (
                <CircleDot className="size-5 shrink-0 text-amber-500" />
              )}
              {!done && !current && (
                <Circle className="text-muted-foreground/40 size-5 shrink-0" />
              )}
              <span
                className={current ? 'font-semibold' : 'text-muted-foreground'}
              >
                {title}
              </span>
              <span className="text-muted-foreground ms-auto shrink-0 text-xs">
                {date}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function ClientPortal(props: WorkspaceOptions) {
  const [review, save] = useState(request);
  const [posts, update] = useState(conversation);
  const [draft, write] = useState(() => fromText(''));
  const [preview, show] = useState<Asset>();
  const [asset, select] = useState<Asset>(assets[0]);
  const [studio, showStudio] = useState(false);
  const last = posts[0]!;

  const handoff = useHandoff({
    decision: review.decision,
    files: assets,
    review: () => nav.go('Approvals'),
    inspect: (id) => show(assets.find((f) => f.id === id)),
    post: (message) => post(crypto.randomUUID(), fromText(message)),
    studio: () => showStudio(true),
    project: () => {
      select(assets[0]);
      nav.go('Project');
    },
  });

  const approved = review.decision === 'approved';
  const completed = 2 + Number(approved) + Number(!handoff.pending);
  const updateId = 'studio-' + completed;

  const nav = useSection([
    ['Project', LayoutDashboard],
    ['Approvals', CircleCheck, review.decision ? 0 : 1],
    ['Handoff', ListChecks, handoff.pending],
    ['Shared files', FolderOpen, files.length - 1],
    ['Messages', MessagesSquare],
  ]);

  const project = nav.page === 'Project';

  function post(id: string, body: EditorDocument, author = 'Alex Morgan') {
    const entry = { id, body, author, time: Date.now() };
    update((rows) => (rows.some((r) => r.id === id) ? rows : [entry, ...rows]));
  }

  function view(file: Asset) {
    return (
      <div className="relative">
        <Artwork file={file} />
        <Button
          variant="secondary"
          size="icon"
          aria-label="Enlarge artwork"
          className="absolute end-3 top-3 bg-white/90 text-zinc-800 hover:bg-white"
          onClick={() => show(file)}
        >
          <Expand />
        </Button>
      </div>
    );
  }

  return (
    <Workspace
      {...props}
      {...nav}
      name="Forma Studio"
      logo={
        <span className="grid size-6 place-items-center rounded-md bg-emerald-800 text-white">
          <Layers size={16} />
        </span>
      }
      notifications={[
        ['Approvals', 'New proof from Maya', 'Coffee packaging · V3'],
        [
          'Shared files',
          'Brand files shared',
          'Download your logo and colour palette.',
        ],
      ]}
      records={{
        label: 'Project files',
        items: assets.map((f) => ({
          id: f.id,
          title: f.label,
          description: f.name,
        })),
        open: (id) => {
          nav.go('Shared files');
          show(assets.find((f) => f.id === id));
        },
      }}
    >
      <div className="mx-auto max-w-6xl space-y-4 px-3 pb-8 sm:px-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {project ? 'Sola Coffee' : nav.page}
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
              {!project && 'Sola Coffee · '}Brand identity &amp; packaging
            </p>
          </div>
          {project && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => nav.go('Handoff')}
            >
              <CalendarDays size={16} />{' '}
              {handoff.pending ? 'Handoff · Jun 21, 2027' : 'Handoff complete'}
              <ArrowRight />
            </Button>
          )}
        </header>
        {nav.page === 'Handoff' && handoff.table}
        {project && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,32%)]">
            <div className="min-w-0 space-y-5">
              <section className="overflow-hidden rounded-xl border">
                {view(asset)}
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold tracking-tight">
                        {asset.label}
                      </h2>
                      {asset === assets[0] && (
                        <span className="bg-muted text-muted-foreground rounded-md px-1.5 py-0.5 text-xs">
                          V3
                        </span>
                      )}
                    </div>
                    <p className="text-muted-foreground mt-1 text-sm">
                      {asset === assets[0]
                        ? (review.decisionLabel ?? 'Awaiting your approval')
                        : 'Approved · Jun 8'}
                    </p>
                  </div>
                  {asset === assets[0] ? (
                    <Button onClick={() => nav.go('Approvals')}>
                      {review.decision ? 'View decision' : 'Review artwork'}{' '}
                      <ArrowRight />
                    </Button>
                  ) : (
                    <DownloadFile file={asset} />
                  )}
                </div>
              </section>
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-semibold tracking-tight">Deliverables</h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => nav.go('Shared files')}
                  >
                    All files <ArrowRight />
                  </Button>
                </div>
                <div
                  className="grid grid-cols-3 gap-3"
                  role="group"
                  aria-label="Choose deliverable"
                >
                  {assets.map((file) => (
                    <button
                      key={file.id}
                      className="group min-w-0 text-start"
                      aria-label={file.label}
                      aria-pressed={asset === file}
                      onClick={() => select(file)}
                    >
                      <span className="group-aria-pressed:ring-offset-background block overflow-hidden rounded-lg border group-hover:opacity-90 group-aria-pressed:ring-2 group-aria-pressed:ring-emerald-600 group-aria-pressed:ring-offset-2">
                        <Artwork file={file} />
                      </span>
                      <span className="mt-2 block text-xs font-medium sm:text-sm">
                        {file.label}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
            <aside className="grid min-w-0 gap-5">
              <Milestones completed={completed} />
              <section className="space-y-4 rounded-xl border p-5">
                <h2 className="font-semibold tracking-tight">Latest message</h2>
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 place-items-center rounded-full bg-orange-100 text-xs font-semibold text-orange-900">
                    {last.author === 'Maya Lin' ? 'ML' : 'AM'}
                  </span>
                  <div>
                    <p className="text-sm font-medium">{last.author}</p>
                    <p className="text-muted-foreground text-xs">
                      {last.author === 'Maya Lin' ? 'Design lead' : 'You'}
                    </p>
                  </div>
                </div>
                <div className="text-muted-foreground line-clamp-5 text-sm leading-relaxed wrap-anywhere">
                  <RichText value={last.body} />
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => nav.go('Messages')}
                >
                  <MessagesSquare /> Open conversation
                </Button>
              </section>
            </aside>
          </div>
        )}
        {nav.page === 'Approvals' && (
          <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(20rem,1fr)] lg:gap-5">
            <div className="overflow-hidden rounded-xl border">
              {view(assets[0])}
            </div>
            <ApprovalReview
              className="min-w-0 lg:row-span-2"
              scopeKey={scope}
              item={review}
              renderContext={() =>
                review.decision && (
                  <div className="grid justify-items-start gap-2">
                    <p className="text-sm font-medium" role="status">
                      {approved
                        ? (handoff.pending
                            ? 'Packaging approved'
                            : 'Handoff complete') +
                          ' · ' +
                          completed +
                          ' of 4 milestones complete'
                        : 'Changes sent to Forma Studio'}
                    </p>
                    {approved && handoff.pending > 0 && (
                      <Button onClick={() => nav.go('Handoff')}>
                        Continue to handoff <ArrowRight />
                      </Button>
                    )}
                    <Button variant="outline" onClick={() => showStudio(true)}>
                      View as studio
                    </Button>
                  </div>
                )
              }
              onDecide={async (change) => {
                if (review.decision || !isApprovalWrite(change, review))
                  return 'stale';

                const decisionLabel =
                  change.decision === 'approved'
                    ? 'Approved'
                    : 'Changes requested';

                const revision = review.revision + 1;

                save({
                  ...review,
                  description: '',
                  decisionLabel,
                  decision: change.decision,
                  revision,
                  history: [
                    ...review.history,
                    {
                      actor: 'Alex Morgan',
                      label: decisionLabel,
                      note: change.note,
                      time: 'Just now',
                      revision,
                    },
                  ],
                });

                post(
                  change.key,
                  fromText(
                    [decisionLabel + ' · Coffee packaging V3', change.note]
                      .filter(Boolean)
                      .join('\n'),
                  ),
                );

                if (change.decision === 'approved') completeDemo();
                return 'applied';
              }}
            />
            <div>
              <DownloadFile file={assets[0]} />
            </div>
          </div>
        )}
        {nav.page === 'Shared files' && (
          <FileManager
            renderEmpty={fileEmpty}
            entries={files}
            scopeKey={scope}
            defaultView="list"
            renderPreview={(entry) => {
              const file = assets.find((f) => f.id === entry.id)!;

              return (
                <div className="space-y-3">
                  <Artwork file={file} />
                  <DownloadFile file={file} />
                </div>
              );
            }}
          />
        )}
        {nav.page === 'Messages' && (
          <div className="max-w-3xl space-y-6">
            <Composer
              value={draft}
              onChange={write}
              scopeKey={scope}
              label="Project message"
              minHeight={90}
              placeholder="Write to Forma Studio…"
              submitLabel="Post message"
              onSubmit={({ document }, { requestId }) => {
                post(requestId, document);
                write(fromText(''));
              }}
            />
            <ActivityTimeline
              items={posts}
              getId={(p) => p.id}
              getTimestamp={(p) => p.time}
              timeZone="UTC"
              now={Date.now()}
              renderItem={(p) => (
                <Comment
                  author={{ kind: 'person', name: p.author }}
                  createdAt={p.time}
                >
                  <RichText value={p.body} />
                </Comment>
              )}
            />
          </div>
        )}
        <Dialog open={studio} onOpenChange={showStudio}>
          <DialogContent className="max-h-[94dvh] overflow-auto sm:max-w-md">
            <DialogTitle>Forma Studio · Sola Coffee</DialogTitle>
            <p className="text-muted-foreground text-sm">
              Sample role preview · Maya Lin, design lead
            </p>
            <div className="overflow-hidden rounded-lg border">
              <Artwork file={assets[0]} />
              <div className="space-y-1 p-3 text-sm">
                <p className="font-medium">
                  Alex Morgan · {review.decisionLabel}
                </p>
                <p className="wrap-anywhere whitespace-pre-wrap">
                  {review.history.at(-1)?.note}
                </p>
                <p className="text-muted-foreground">{handoff.studio.status}</p>
              </div>
            </div>
            <p className="text-sm">{handoff.studio.message}</p>
            <Button
              onClick={() => {
                post(updateId, fromText(handoff.studio.message), 'Maya Lin');
                showStudio(false);
                nav.go('Messages');
              }}
            >
              <MessagesSquare />
              {posts.some((p) => p.id === updateId)
                ? 'View client conversation'
                : 'Send sample reply as Maya'}
            </Button>
          </DialogContent>
        </Dialog>
        <Dialog
          open={!!preview}
          onOpenChange={(open) => {
            if (!open) show(undefined);
          }}
        >
          {preview && (
            <DialogContent className="max-h-[95dvh] overflow-auto sm:max-w-5xl">
              <DialogTitle>{preview.label}</DialogTitle>
              <Artwork file={preview} />
              <div>
                <DownloadFile file={preview} />
              </div>
            </DialogContent>
          )}
        </Dialog>
      </div>
    </Workspace>
  );
}
