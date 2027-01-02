import {
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  MoreHorizontal,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import type {
  Directory,
  FileEntry,
  FileIndex,
  ManagedFile,
  FileVersion,
} from './model';

export function sizeLabel(bytes: number) {
  if (bytes < 1024) {
    return bytes + ' B';
  }

  if (bytes < 1024 ** 2) {
    return (bytes / 1024).toFixed(1) + ' KB';
  }

  if (bytes < 1024 ** 3) {
    return (bytes / 1024 ** 2).toFixed(1) + ' MB';
  }

  return (bytes / 1024 ** 3).toFixed(1) + ' GB';
}

export function FileGlyph({
  entry,
  large = false,
}: {
  entry: FileEntry;
  large?: boolean;
}) {
  const size = large ? 'size-11' : 'size-5';

  if (entry.kind === 'folder') {
    return (
      <Folder
        className={size + ' fill-sky-200 text-sky-600 dark:fill-sky-900'}
      />
    );
  }

  if (/\.(xlsx?|csv)$/i.test(entry.name)) {
    return <FileSpreadsheet className={size + ' text-emerald-600'} />;
  }

  if (/\.(png|webp|jpe?g)$/i.test(entry.name)) {
    return <FileImage className={size + ' text-violet-500'} />;
  }

  if (/\.(pdf|md|txt|docx?)$/i.test(entry.name)) {
    return <FileText className={size + ' text-rose-500'} />;
  }

  return <File className={size + ' text-muted-foreground'} />;
}

export function FilePreview({
  item,
  version,
  children,
  choose,
  translate: t,
}: {
  choose: (id: string | undefined) => void;
  translate: (label: string) => string;
  item: ManagedFile;
  version: FileVersion | undefined;
  children: ReactNode;
}) {
  return (
    <>
      <div
        className="bg-muted/40 max-h-[42dvh] overflow-auto rounded-lg border p-4"
        data-slot="file-preview"
      >
        {children ?? (
          <div className="grid justify-items-center gap-3 py-6">
            <FileGlyph entry={item} large />
            <span>{sizeLabel(version?.bytes ?? item.bytes)}</span>
          </div>
        )}
      </div>
      {!!item.versions?.length && (
        <div
          role="group"
          aria-label={t('Version history')}
          className="flex flex-wrap gap-2"
        >
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={!version}
            onClick={() => choose(undefined)}
          >
            {t('Current')}
          </Button>
          {item.versions.map((v) => (
            <Button
              key={v.id}
              type="button"
              size="sm"
              variant="outline"
              aria-pressed={version === v}
              onClick={() => choose(v.id)}
            >
              {v.label}
            </Button>
          ))}
        </div>
      )}
    </>
  );
}

export function FileBrowser({
  empty,
  index,
  translate: t,
  folder,
  query,
  grid,
  recent,
  navigate,
  inspect,
}: {
  empty?: () => ReactNode;
  index: FileIndex;
  translate: (label: string, count?: number) => string;
  folder: Directory;
  query: string;
  grid: boolean;
  recent: boolean;
  navigate: (folder: Directory) => void;
  inspect: (entry: FileEntry) => void;
}): ReactNode {
  const search = query.trim().toLowerCase();
  const counts = new Map<string, number>();

  for (const entry of index.entries) {
    if (entry.parentId !== null) {
      counts.set(entry.parentId, (counts.get(entry.parentId) ?? 0) + 1);
    }
  }

  const entries = index.entries
    .filter(
      (item) =>
        item.parentId === folder.id && item.name.toLowerCase().includes(search),
    )
    .sort((a, b) => {
      if (recent) {
        return b.modified.localeCompare(a.modified);
      }

      if (a.kind === b.kind) {
        return a.name.localeCompare(b.name);
      }

      return a.kind === 'folder' ? -1 : 1;
    });

  if (!entries.length) {
    return (
      empty?.() ?? (
        <div className="text-muted-foreground grid justify-items-center gap-2 rounded-xl border border-dashed px-3 py-14 text-sm">
          <Folder />
          {search
            ? t('No matching files or folders.')
            : t('This folder is empty.')}
        </div>
      )
    );
  }

  return (
    <ul
      aria-label={t('Folder contents')}
      className={
        grid
          ? 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-3'
          : 'divide-y overflow-hidden rounded-xl border'
      }
    >
      {entries.map((entry) => {
        const number = counts.get(entry.id) ?? 0;

        const detail =
          entry.kind === 'file'
            ? sizeLabel(entry.bytes)
            : t(
                number === 1 ? '{count} item' : '{count} items',
                number,
              ).replace('{count}', String(number));

        return (
          <li
            key={entry.id}
            data-slot="file-entry"
            className={
              'bg-card text-card-foreground hover:bg-muted/40 group relative min-w-0 ' +
              (grid ? 'rounded-xl border' : 'flex items-center pr-2')
            }
          >
            <Button
              type="button"
              variant="ghost"
              aria-label={t('Open {name}').replace('{name}', () => entry.name)}
              title={entry.name}
              className={
                'h-auto min-w-0 justify-start overflow-hidden rounded-lg text-left font-normal hover:bg-transparent ' +
                (grid
                  ? 'w-full flex-col items-stretch gap-2 px-4 pt-4 pb-3'
                  : 'flex-1 gap-3 px-4 py-3')
              }
              onClick={() =>
                entry.kind === 'folder' ? navigate(entry) : inspect(entry)
              }
            >
              <span
                className={
                  grid
                    ? 'bg-muted/60 grid h-24 place-items-center rounded-lg'
                    : 'shrink-0'
                }
              >
                <FileGlyph entry={entry} large={grid} />
              </span>
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <span className="truncate font-medium">{entry.name}</span>
                {entry.kind === 'file' && entry.shared && (
                  <Users
                    aria-label={t('Shared')}
                    className="text-muted-foreground size-4"
                  />
                )}
              </span>
              <span
                className={
                  'text-muted-foreground flex gap-2 text-xs tabular-nums ' +
                  (grid ? 'justify-between' : 'items-center')
                }
              >
                {detail}
                <span
                  className={grid ? '' : 'hidden w-28 text-right @md:inline'}
                >
                  {entry.modified.slice(0, 10)}
                </span>
              </span>
            </Button>
            <Button
              type="button"
              variant={grid ? 'outline' : 'ghost'}
              size="icon"
              className={grid ? 'absolute top-2 right-2 size-7' : 'size-8'}
              aria-label={t('Details for {name}').replace(
                '{name}',
                () => entry.name,
              )}
              onClick={() => inspect(entry)}
            >
              <MoreHorizontal />
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
