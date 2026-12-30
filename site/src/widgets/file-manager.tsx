'use client';
import { FileManager, type FileEntry } from '@kit/file-manager';
const entries: FileEntry[] = [
  {
    kind: 'folder',
    id: 'root',
    name: 'Workspace',
    parentId: null,
    revision: '1',
    modified: '2026-12-10',
  },
  {
    kind: 'folder',
    id: 'launch',
    name: 'Launch',
    parentId: 'root',
    revision: '1',
    modified: '2026-12-10',
  },
  {
    kind: 'file',
    id: 'brief',
    name: 'Brief.md',
    bytes: 512,
    parentId: 'launch',
    revision: '1',
    modified: '2026-12-10',
  },
  {
    kind: 'file',
    id: 'notes',
    name: 'Notes.md',
    bytes: 288,
    parentId: 'root',
    revision: '2',
    modified: '2026-12-09',
  },
];
export default function Documents() {
  return (
    <FileManager
      scopeKey="studio:alex:1"
      entries={entries}
      renderPreview={(file) => (
        <p>
          {file.id === 'brief'
            ? 'Launch the winter collection on Friday.'
            : 'Review the final draft with the client.'}
        </p>
      )}
    />
  );
}
