import {
  ChevronRight,
  Folder,
  FolderInput,
  FolderPlus,
  Grid2X2,
  List,
  Pencil,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import { useMemo, useState, useRef, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';

import { FileBrowser, FileGlyph, sizeLabel } from './browser';
import {
  accepts,
  canMove,
  fileIndex,
  fileProblem,
  folderPath,
  reference,
  type Directory,
  type FileAction,
  type FileEntry,
  type FileRef,
  type FileResult,
  type ManagedFile,
  type FileVersion,
  type FileWrite,
} from './model';
import { useTransfers, type FileUpload } from './uploads';

export interface FileManagerProps {
  scopeKey: string;
  entries: ReadonlyArray<FileEntry>;
  defaultView?: 'grid' | 'list';
  onWrite?: (request: FileWrite) => Promise<FileResult>;
  onUpload?: FileUpload;
  renderPreview?: (
    file: ManagedFile,
    version: FileVersion | undefined,
  ) => ReactNode;
  translate?: (label: string, count?: number) => string;
  className?: string;
}

export function FileManager(props: FileManagerProps) {
  return <Workspace key={props.scopeKey} {...props} />;
}

const actions = {
  folder: 'Create folder',
  move: 'Move here',
  rename: 'Save name',
  share: 'Confirm sharing',
  trash: 'Move to trash',
};

function Workspace({
  entries,
  defaultView,
  translate: t = (label) => label,
  onWrite,
  onUpload,
  renderPreview,
  className,
}: FileManagerProps) {
  const index = useMemo(() => fileIndex(entries), [entries]);
  const [location, setLocation] = useState(index.root.id);
  const current = index.byId.get(location);
  const folder = current?.kind === 'folder' ? current : index.root;
  const [query, search] = useState('');
  const [recent, sort] = useState(false);
  const [grid, view] = useState(defaultView === 'grid');
  const [selection, select] = useState<FileRef>();
  const [versionId, choose] = useState<string>();
  const [draft, edit] = useState<FileAction>();
  const [error, report] = useState('');
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState<FileWrite>();
  const lock = useRef(false);
  const modal = !!selection || !!draft;

  const transfers = useTransfers(index, folder, {
    upload: onUpload,
    disabled: modal || !!retry,
    t,
  });

  const item = selection ? index.byId.get(selection.id) : undefined;
  const stale = !!selection && item?.revision !== selection.revision;

  const version =
    item?.kind === 'file'
      ? item.versions?.find((v) => v.id === versionId)
      : undefined;

  const issue = draft ? fileProblem(index, draft) : undefined;

  const retryFolder =
    retry && 'destination' in retry
      ? index.byId.get(retry.destination.id)
      : undefined;

  const retryDenied =
    retry &&
    'destination' in retry &&
    (retryFolder?.kind !== 'folder' || !accepts(retryFolder, retry.kind));

  const blocked = transfers.busy || !onWrite || !!retry;
  const frozen = !!retry || pending;

  function close() {
    if (lock.current) {
      return;
    }

    select(undefined);
    edit(undefined);
    report('');
    choose(undefined);
  }

  function navigate(dir: Directory) {
    setLocation(dir.id);
    search('');
  }

  function stage(action: FileAction) {
    if (frozen) {
      return;
    }

    report('');
    edit(action);
  }

  async function save() {
    if (
      !draft ||
      !onWrite ||
      lock.current ||
      transfers.busy ||
      retryDenied ||
      (!retry && (stale || issue))
    ) {
      return;
    }

    lock.current = true;
    setPending(true);
    report('');
    const request = retry ?? { ...draft, requestId: crypto.randomUUID() };
    let result: FileResult;

    try {
      result = await onWrite(request);
    } catch {
      result = { status: 'unknown' };
    }

    setPending(false);
    lock.current = false;

    if (result.status === 'unknown') {
      setRetry(request);
      return;
    }

    setRetry(undefined);

    if (result.status === 'rejected') {
      report(result.message);
      return;
    }

    select(undefined);
    edit(undefined);
    choose(undefined);
  }

  const folders = index.entries.filter(
    (entry): entry is Directory => entry.kind === 'folder',
  );

  const target =
    draft && 'destination' in draft
      ? index.byId.get(draft.destination.id)
      : undefined;

  const submit = retry ? t('Retry request') : draft && t(actions[draft.kind]);

  return (
    <div
      data-slot="file-manager"
      className={'@container relative grid min-w-0 gap-4 ' + (className ?? '')}
      {...transfers.surface}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <nav
          aria-label={t('Folder path')}
          className="mr-auto flex min-w-0 flex-wrap items-center gap-1"
        >
          {folderPath(index, folder).map((dir) => (
            <span key={dir.id} className="flex min-w-0 items-center gap-1">
              {dir.parentId !== null && (
                <ChevronRight className="text-muted-foreground size-4 shrink-0" />
              )}
              {dir.id === folder.id ? (
                <span
                  aria-current="page"
                  className="truncate text-lg font-semibold tracking-tight"
                >
                  {dir.name}
                </span>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-muted-foreground min-w-0 shrink px-1"
                  onClick={() => navigate(dir)}
                >
                  <span className="truncate">{dir.name}</span>
                </Button>
              )}
            </span>
          ))}
        </nav>
        {onWrite && accepts(folder, 'folder') && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={blocked}
            onClick={() =>
              stage({
                kind: 'folder',
                destination: reference(folder),
                name: '',
              })
            }
          >
            <FolderPlus />
            {t('New folder')}
          </Button>
        )}
        {transfers.trigger}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <div className="relative mr-auto min-w-32 flex-1 @md:max-w-xs">
          <Search className="text-muted-foreground absolute top-2 left-2.5 size-4" />
          <Input
            type="search"
            aria-label={t('Search folder')}
            className="pl-8"
            value={query}
            placeholder={t('Search folder')}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-pressed={recent}
          onClick={() => sort(!recent)}
        >
          {recent ? t('Recent first') : t('Name A–Z')}
        </Button>
        <div className="flex gap-0.5 rounded-lg border p-0.5">
          <Button
            type="button"
            aria-pressed={!grid}
            aria-label={t('List view')}
            size="icon"
            className="size-7"
            variant={grid ? 'ghost' : 'secondary'}
            onClick={() => view(false)}
          >
            <List />
          </Button>
          <Button
            type="button"
            aria-pressed={grid}
            aria-label={t('Grid view')}
            size="icon"
            className="size-7"
            variant={grid ? 'secondary' : 'ghost'}
            onClick={() => view(true)}
          >
            <Grid2X2 />
          </Button>
        </div>
      </div>
      {retry && !modal && (
        <div
          role="status"
          className="bg-muted/40 flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"
        >
          {t(
            'Save unconfirmed. Resolve this request before making other changes.',
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const { requestId: _key, ...action } = retry;

              if ('source' in action) {
                select(action.source);
              }

              edit(action);
            }}
          >
            {t('Resume request')}
          </Button>
        </div>
      )}
      {transfers.status}
      <FileBrowser
        translate={t}
        index={index}
        folder={folder}
        grid={grid}
        query={query}
        recent={recent}
        navigate={navigate}
        inspect={(entry) => select(reference(entry))}
      />
      {accepts(folder, 'upload') && onUpload && (
        <p className="text-muted-foreground text-xs">
          {t('Drop files here or choose Upload.')}
        </p>
      )}
      <Dialog
        open={modal}
        onOpenChange={(open) => {
          if (!open) {
            close();
          }
        }}
      >
        <DialogContent
          showCloseButton={!pending}
          className="max-h-[90dvh] overflow-y-auto"
        >
          <DialogTitle className="truncate pr-6">
            {draft?.kind === 'folder'
              ? t('New folder')
              : (item?.name ?? t('File unavailable'))}
          </DialogTitle>
          <DialogDescription>
            {item && !stale
              ? t('Modified {date}').replace('{date}', () =>
                  item.modified.slice(0, 10),
                )
              : t('Review your selection before saving.')}
          </DialogDescription>
          {stale && (
            <p role="alert">
              {t('This item changed. Reopen it to see the latest version.')}
            </p>
          )}
          {!draft && item && !stale && (
            <>
              {item.kind === 'file' && (
                <>
                  <div
                    className="bg-muted/40 max-h-[42dvh] overflow-auto rounded-lg border p-4"
                    data-slot="file-preview"
                  >
                    {renderPreview?.(item, version) ?? (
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
              )}
              {onWrite && !version && (
                <div className="flex flex-wrap gap-2">
                  {item.permissions?.includes('rename') && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={blocked}
                      onClick={() =>
                        stage({
                          kind: 'rename',
                          source: reference(item),
                          name: item.name,
                        })
                      }
                    >
                      <Pencil />
                      {t('Rename')}
                    </Button>
                  )}
                  {item.permissions?.includes('move') && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={blocked}
                      onClick={() =>
                        stage({
                          kind: 'move',
                          source: reference(item),
                          destination: reference(folder),
                        })
                      }
                    >
                      <FolderInput />
                      {t('Move')}
                    </Button>
                  )}
                  {item.kind === 'file' && item.canShare && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={blocked}
                      onClick={() =>
                        stage({
                          kind: 'share',
                          source: reference(item),
                          shared: !item.shared,
                        })
                      }
                    >
                      <Share2 />
                      {item.shared ? t('Stop sharing') : t('Share')}
                    </Button>
                  )}
                  {item.permissions?.includes('trash') && (
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={blocked}
                      onClick={() =>
                        stage({ kind: 'trash', source: reference(item) })
                      }
                    >
                      <Trash2 />
                      {t('Trash')}
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
          {draft && (
            <>
              {!stale && (
                <>
                  {'name' in draft && (
                    <label className="grid gap-2 text-sm">
                      {t('Name')}
                      <Input
                        maxLength={255}
                        value={draft.name}
                        disabled={frozen}
                        onChange={(e) =>
                          stage({ ...draft, name: e.target.value })
                        }
                      />
                    </label>
                  )}
                  {draft.kind === 'share' && (
                    <p className="text-sm">
                      {draft.shared
                        ? t('Allow project members to view this file?')
                        : t('Remove project member access to this file?')}
                    </p>
                  )}
                  {draft.kind === 'trash' && (
                    <p className="text-sm">
                      {t('Move this item to the trash?')}
                    </p>
                  )}
                  {draft.kind === 'move' && item && (
                    <div className="grid gap-1">
                      <span className="text-sm font-medium">
                        {t('Move to')}
                      </span>
                      {folders
                        .filter((dir) => canMove(index, item, dir))
                        .map((dir) => (
                          <Button
                            type="button"
                            key={dir.id}
                            variant="outline"
                            disabled={frozen}
                            className="h-auto justify-start text-left break-all whitespace-normal"
                            aria-pressed={target?.id === dir.id}
                            onClick={() =>
                              stage({ ...draft, destination: reference(dir) })
                            }
                          >
                            <Folder />
                            {folderPath(index, dir)
                              .map((d) => d.name)
                              .join(' / ')}
                          </Button>
                        ))}
                      {!folders.some((dir) => canMove(index, item, dir)) && (
                        <span className="text-muted-foreground text-sm">
                          {t('No other writable folders.')}
                        </span>
                      )}
                    </div>
                  )}
                  {!retry &&
                    issue &&
                    !(draft.kind === 'move' && target?.id === item?.parentId) &&
                    !('name' in draft && !draft.name) && (
                      <p role="alert">{t(issue)}</p>
                    )}
                </>
              )}
              {error && <p role="alert">{error}</p>}
              {retry && (
                <p role="alert">
                  {retryDenied
                    ? t(
                        'Save unconfirmed. Refresh to check the original destination.',
                      )
                    : t('Save unconfirmed. Retry to check the same request.')}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={pending}
                  onClick={close}
                >
                  {retry ? t('Review later') : t('Cancel')}
                </Button>
                <Button
                  type="button"
                  disabled={
                    pending ||
                    !onWrite ||
                    transfers.busy ||
                    !!retryDenied ||
                    (!retry && (stale || !!issue))
                  }
                  onClick={() => void save()}
                >
                  {pending ? t('Saving…') : submit}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
