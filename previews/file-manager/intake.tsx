'use client';
import { useState } from 'react';

import { FileManager, type FileEntry, type Directory } from '@kit/file-manager';
import { accepts, fileIndex, fileProblem } from '@kit/file-manager/model';

const root: Directory = {
  id: 'intake',
  revision: '1',
  modified: '2026-12-10',
  kind: 'folder',
  parentId: null,
  name: 'Client uploads',
  writable: true,
  accepts: ['upload'],
};

const initial: FileEntry[] = [
  root,
  {
    id: 'quote',
    name: 'Quote.pdf',
    revision: '1',
    kind: 'file',
    bytes: 24000,
    parentId: root.id,
    modified: root.modified,
    permissions: ['rename'],
  },
];

export default function Intake() {
  const [entries, update] = useState(initial);

  return (
    <div className="grid gap-3 p-4">
      <p className="text-sm">
        Upload and rename client files here. Your account manager organizes the
        folders. This demo stores file names and sizes in memory.
      </p>
      <FileManager
        scopeKey="client:intake:1"
        entries={entries}
        onWrite={async (request) => {
          const message = fileProblem(fileIndex(entries), request);

          if (message || request.kind !== 'rename')
            return {
              status: 'rejected',
              message: message ?? 'Only renaming is allowed.',
            };

          update((items) =>
            items.map((entry) =>
              entry.id === request.source.id
                ? { ...entry, name: request.name, revision: request.requestId }
                : entry,
            ),
          );

          return { status: 'saved' };
        }}
        onUpload={async ({ destination, files, requestId }) => {
          if (
            !accepts(root, 'upload') ||
            destination.id !== root.id ||
            destination.revision !== root.revision
          )
            return {
              status: 'rejected',
              message: 'Check your upload destination.',
            };

          const incoming = files.map((file, i): FileEntry => ({
            id: requestId + '-' + i,
            revision: '1',
            kind: 'file',
            parentId: root.id,
            modified: new Date().toISOString(),
            name: file.name,
            bytes: file.size,
            permissions: ['rename'],
          }));

          update((items) => [...items, ...incoming]);
          return { status: 'saved' };
        }}
      />
    </div>
  );
}
