'use client';
import { FileManager, type FileEntry } from '@kit/file-manager';

const base = { revision: '3', modified: '2026-12-01' };

const entries: FileEntry[] = [
  {
    ...base,
    id: 'root',
    kind: 'folder',
    name: 'Client deliverables',
    parentId: null,
  },
  {
    ...base,
    id: 'web',
    kind: 'file',
    name: 'Website copy.md',
    parentId: 'root',
    bytes: 720,
  },
  {
    ...base,
    id: 'print',
    kind: 'file',
    name: 'Print brief.md',
    parentId: 'root',
    bytes: 1540,
  },
  {
    ...base,
    id: 'social',
    kind: 'file',
    name: 'Social calendar.md',
    parentId: 'root',
    bytes: 846,
  },
];

const excerpts: Record<string, string> = {
  web: 'Bring your favorite spaces to life with a handpicked collection of objects by local artists.',
  print:
    'Two-sided A5 stock. Include the show dates and a map of the gallery on the reverse.',
  social:
    'Monday · Meet the artist. Wednesday · A look inside the studio. Friday · Opening night.',
};
export default function ClientPortal() {
  return (
    <div className="grid min-w-0 gap-4 p-4 sm:p-6">
      <p className="text-muted-foreground text-sm">
        Approved materials for the gallery launch · View only
      </p>
      <FileManager
        entries={entries}
        scopeKey="client:gallery:3"
        defaultView="grid"
        renderPreview={(file) => (
          <article className="bg-background rounded-xl border p-6 text-lg leading-relaxed">
            {excerpts[file.id]}
          </article>
        )}
      />
    </div>
  );
}
