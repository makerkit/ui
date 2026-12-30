export interface FileRef {
  id: string;
  revision: string;
}
export interface FileVersion extends FileRef {
  label: string;
  bytes: number;
  modified: string;
}
interface Base extends FileRef {
  name: string;
  modified: string;
  permissions?: ReadonlyArray<'move' | 'rename' | 'trash'>;
}
export interface Directory extends Base {
  kind: 'folder';
  parentId: string | null;
  writable?: boolean;
  /** Narrow a writable folder to the listed incoming operations. */
  accepts?: ReadonlyArray<'upload' | 'folder' | 'move'>;
}
export interface ManagedFile extends Base {
  kind: 'file';
  parentId: string;
  bytes: number;
  shared?: boolean;
  canShare?: boolean;
  versions?: ReadonlyArray<FileVersion>;
}
export type FileEntry = Directory | ManagedFile;

export type FileAction =
  | { kind: 'folder'; destination: FileRef; name: string }
  | { kind: 'move'; source: FileRef; destination: FileRef }
  | { kind: 'rename'; source: FileRef; name: string }
  | { kind: 'share'; source: FileRef; shared: boolean }
  | { kind: 'trash'; source: FileRef };
export type FileWrite = FileAction & { requestId: string };
export type FileResult =
  | { status: 'saved' }
  | { status: 'rejected'; message: string }
  | { status: 'unknown' };

export function reference(entry: FileRef): FileRef {
  return { id: entry.id, revision: entry.revision };
}

export function fileIndex(entries: ReadonlyArray<FileEntry>) {
  const byId = new Map<string, FileEntry>();
  let root: Directory | undefined;

  for (const entry of entries) {
    if (!entry.id || !entry.revision || byId.has(entry.id)) {
      throw Error('Expected unique file IDs and nonempty revisions.');
    }

    if (entry.kind === 'folder' && entry.parentId === null) {
      if (root) {
        throw Error('Expected one root folder.');
      }

      root = entry;
    }

    byId.set(entry.id, entry);
  }

  if (!root) {
    throw Error('Missing root folder.');
  }

  const visited = new Set([root.id]);

  for (const entry of entries) {
    const path = new Set<string>();
    let cursor: FileEntry = entry;

    while (!visited.has(cursor.id)) {
      if (path.has(cursor.id)) {
        throw Error('Circular file hierarchy.');
      }

      path.add(cursor.id);

      const parent: FileEntry | undefined =
        cursor.parentId === null ? undefined : byId.get(cursor.parentId);

      if (!parent || parent.kind !== 'folder') {
        throw Error('Missing parent folder.');
      }

      cursor = parent;
    }

    for (const id of path) {
      visited.add(id);
    }
  }

  return { root, byId, entries };
}
export type FileIndex = ReturnType<typeof fileIndex>;

export function folderPath(index: FileIndex, folder: Directory) {
  const path = [folder];
  let cursor = folder;

  while (cursor.parentId !== null) {
    const parent = index.byId.get(cursor.parentId);

    if (parent?.kind !== 'folder') {
      throw Error('Missing folder.');
    }

    path.push(parent);
    cursor = parent;
  }

  return path.reverse();
}
export function accepts(
  folder: Directory,
  operation: NonNullable<Directory['accepts']>[number],
) {
  return (
    folder.writable === true && (folder.accepts?.includes(operation) ?? true)
  );
}

export function canMove(index: FileIndex, entry: FileEntry, target: Directory) {
  return (
    !!entry.permissions?.includes('move') &&
    entry.parentId !== null &&
    accepts(target, 'move') &&
    target.id !== entry.parentId &&
    !folderPath(index, target).some((folder) => folder.id === entry.id)
  );
}

function same(a: FileRef | undefined, b: FileRef) {
  return a?.id === b.id && a.revision === b.revision;
}

export function validFileName(name: string) {
  return (
    name.length > 0 &&
    name.length <= 255 &&
    name === name.trim() &&
    name !== '.' &&
    name !== '..' &&
    !/[\\/]/.test(name) &&
    !Array.from(name).some((char) => char.charCodeAt(0) < 32)
  );
}

/** Local draft checks on a complete, authorized tree. */
export function fileProblem(
  index: FileIndex,
  action: FileAction,
): string | undefined {
  const stale = 'The selection changed. Close and reopen to review it.';
  const denied = 'This action is unavailable.';

  const source =
    'source' in action ? index.byId.get(action.source.id) : undefined;

  const target =
    'destination' in action ? index.byId.get(action.destination.id) : undefined;

  if ('source' in action && !same(source, action.source)) {
    return stale;
  }

  if ('destination' in action && !same(target, action.destination)) {
    return stale;
  }

  if (
    'destination' in action &&
    (target?.kind !== 'folder' || !accepts(target, action.kind))
  ) {
    return denied;
  }

  if ('name' in action && !validFileName(action.name)) {
    return 'Enter a valid name without slashes or surrounding spaces.';
  }

  if (action.kind === 'folder') {
    return;
  }

  if (!source || source.parentId === null) {
    return denied;
  }

  if (action.kind === 'share') {
    return source.kind === 'file' && source.canShare ? undefined : denied;
  }

  if (!source.permissions?.includes(action.kind)) {
    return denied;
  }

  if (
    action.kind === 'move' &&
    (target?.kind !== 'folder' || !canMove(index, source, target))
  ) {
    return denied;
  }

  if (
    action.kind === 'trash' &&
    index.entries.some((item) => item.parentId === source.id)
  ) {
    return 'Move the contents out of this folder first.';
  }
}
