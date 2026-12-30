'use client';
import { useRef, useState } from 'react';

import {
  FileManager,
  type FileEntry,
  type FileWrite,
  type FileResult,
} from '@kit/file-manager';
import { fileIndex, fileProblem } from '@kit/file-manager/model';
import { Button } from '@kit/ui/button';

const base = {
  revision: '1',
  modified: '2026-11-14',
  permissions: ['rename', 'move', 'trash'] as const,
};

const initial: FileEntry[] = [
  {
    ...base,
    id: 'root',
    kind: 'folder',
    parentId: null,
    name: 'Project files',
    writable: true,
  },
  {
    ...base,
    id: 'brand',
    kind: 'folder',
    parentId: 'root',
    name: 'Brand assets',
    writable: true,
  },
  {
    ...base,
    id: 'finance',
    kind: 'folder',
    parentId: 'root',
    name: 'Finance',
    writable: true,
  },
  {
    ...base,
    id: 'contracts',
    kind: 'folder',
    parentId: 'root',
    name: 'Contracts',
    writable: true,
  },
  {
    ...base,
    id: 'brief',
    kind: 'file',
    parentId: 'root',
    name: 'Project brief.pdf',
    bytes: 728144,
    canShare: true,
    versions: [
      {
        id: 'old',
        revision: '1',
        bytes: 625976,
        label: 'Draft 1',
        modified: '2026-10-07',
      },
    ],
  },
  {
    ...base,
    id: 'budget',
    kind: 'file',
    parentId: 'root',
    name: 'Launch budget.xlsx',
    modified: '2026-11-02',
    bytes: 98514,
    shared: true,
    canShare: true,
  },
  {
    ...base,
    id: 'mood',
    kind: 'file',
    parentId: 'root',
    name: 'Campaign palette.png',
    bytes: 586562,
    canShare: true,
  },
  {
    ...base,
    id: 'notes',
    kind: 'file',
    parentId: 'root',
    name: 'Notes.md',
    bytes: 2412,
    canShare: true,
  },
  {
    ...base,
    id: 'swatch',
    kind: 'file',
    parentId: 'brand',
    name: 'Swatches.png',
    bytes: 34212,
    canShare: true,
  },
  {
    ...base,
    id: 'invoice',
    kind: 'file',
    parentId: 'finance',
    name: 'Invoice.pdf',
    bytes: 48744,
    canShare: true,
  },
  {
    ...base,
    id: 'terms',
    kind: 'file',
    parentId: 'contracts',
    name: 'NDA.pdf',
    bytes: 84128,
    canShare: false,
    permissions: [],
  },
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function apply(entries: readonly FileEntry[], action: FileWrite): FileEntry[] {
  const revision = action.requestId;

  if (action.kind === 'folder')
    return [
      ...entries,
      {
        ...base,
        id: revision,
        kind: 'folder',
        parentId: action.destination.id,
        name: action.name,
        writable: true,
      },
    ];

  if (action.kind === 'trash')
    return entries.filter((e) => e.id !== action.source.id);

  return entries.map((entry) => {
    if (entry.id !== action.source.id) return entry;

    if (action.kind === 'share')
      return { ...entry, revision, shared: action.shared };

    if (action.kind === 'move')
      return { ...entry, revision, parentId: action.destination.id };

    return { ...entry, revision, name: action.name };
  });
}

export default function ProjectFiles() {
  const [entries, setEntries] = useState(initial);
  const [interrupt, toggle] = useState(false);
  const completed = useRef(new Set<string>());
  const interrupted = useRef<string>('');

  async function commit(
    requestId: string,
    next: FileEntry[],
  ): Promise<FileResult> {
    if (
      new Set(
        next.map((entry) =>
          JSON.stringify([entry.parentId, entry.name.toLowerCase()]),
        ),
      ).size !== next.length
    )
      return {
        status: 'rejected',
        message: 'A file or folder already uses that name.',
      };

    if (interrupt && interrupted.current !== requestId) {
      interrupted.current = requestId;
      toggle(false);
      return { status: 'unknown' };
    }

    completed.current.add(requestId);
    setEntries(next);
    return { status: 'saved' };
  }

  return (
    <div className="grid min-w-0 gap-6 p-4 sm:p-6">
      <FileManager
        scopeKey="studio:casey:1"
        entries={entries}
        onWrite={async (request) => {
          await wait(450);

          if (completed.current.has(request.requestId))
            return { status: 'saved' };

          const message = fileProblem(fileIndex(entries), request);
          if (message) return { status: 'rejected', message };
          return commit(request.requestId, apply(entries, request));
        }}
        onUpload={async (
          { files, destination, requestId },
          { progress, signal },
        ) => {
          if (completed.current.has(requestId)) return { status: 'saved' };

          if (
            !entries.some(
              (e) =>
                e.kind === 'folder' &&
                e.writable &&
                e.id === destination.id &&
                e.revision === destination.revision,
            )
          )
            return { status: 'rejected', message: 'Folder unavailable.' };

          for (let i = 1; i <= 10; i++) {
            await wait(75);
            if (signal.aborted) return { status: 'unknown' };
            progress(i * 10);
          }

          return commit(requestId, [
            ...entries,
            ...files.map((f, i): FileEntry => ({
              ...base,
              id: requestId + '-' + i,
              parentId: destination.id,
              kind: 'file',
              name: f.name,
              bytes: f.size,
              canShare: true,
            })),
          ]);
        }}
        renderPreview={(file, version) => {
          if (file.id === 'brief')
            return (
              <article className="bg-background grid gap-4 rounded-lg border p-5 shadow-xs">
                <span className="text-muted-foreground text-xs tracking-wide uppercase">
                  Northwind Studio · {version ? 'Draft' : 'Approved'}
                </span>
                <h3 className="text-2xl font-semibold">Winter launch</h3>
                <p>
                  {version
                    ? 'Explore two launch markets.'
                    : 'Prepare the London and Paris launches.'}
                </p>
              </article>
            );

          if (file.id === 'mood' || file.id === 'swatch')
            return (
              <div className="flex h-40 items-stretch overflow-hidden rounded-lg">
                {['#253a67', '#568ad9', '#a5cefb', '#ffe0b6', '#ef8753'].map(
                  (color) => (
                    <span
                      key={color}
                      className="flex-1"
                      style={{ backgroundColor: color }}
                    />
                  ),
                )}
              </div>
            );

          if (file.id === 'notes')
            return <p>Confirm the launch date and book the venue.</p>;

          return undefined;
        }}
      />
      <div className="text-muted-foreground flex flex-wrap items-center gap-3 border-t pt-4 text-xs">
        <span className="mr-auto">
          Local demo · Only file names and sizes are retained until reload.
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-pressed={interrupt}
          onClick={() => toggle(!interrupt)}
        >
          {interrupt ? 'Interruption armed' : 'Interrupt next save'}
        </Button>
      </div>
    </div>
  );
}
