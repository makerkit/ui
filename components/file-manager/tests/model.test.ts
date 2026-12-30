import { expect, it } from 'vite-plus/test';

import {
  accepts,
  fileIndex,
  fileProblem,
  folderPath,
  canMove,
  reference,
  validFileName,
  type Directory,
  type ManagedFile,
} from '../src/model';

const root: Directory = {
  id: 'root',
  revision: 'r1',
  name: 'Docs',
  kind: 'folder',
  parentId: null,
  writable: true,
  modified: '2026-12-01',
};

const folder: Directory = {
  ...root,
  id: 'f',
  name: 'Design',
  parentId: 'root',
  permissions: ['move', 'trash'],
};

const child: Directory = { ...folder, id: 'c', name: 'Photos', parentId: 'f' };

const file: ManagedFile = {
  kind: 'file',
  parentId: 'root',
  id: 'file',
  name: 'Brief',
  revision: 'v1',
  bytes: 123,
  modified: '2026-12-01',
  permissions: ['move', 'rename'],
};

const index = fileIndex([child, folder, file, root]);

it('indexes complete trees in arbitrary input order and rejects cycles, missing folders and duplicate IDs', () => {
  expect(folderPath(index, child)).toEqual([root, folder, child]);
  expect(() => fileIndex([root, child])).toThrow('Missing parent');

  expect(() => fileIndex([root, { ...folder, parentId: 'c' }, child])).toThrow(
    'Circular',
  );

  expect(() => fileIndex([root, folder, folder])).toThrow('unique');

  expect(() =>
    fileIndex([root, file, { ...folder, parentId: 'file' }]),
  ).toThrow('Missing parent');
});

it('checks source and destination revisions, permissions and ancestry', () => {
  const move = {
    kind: 'move' as const,
    source: reference(file),
    destination: reference(folder),
  };

  expect(fileProblem(index, move)).toBeUndefined();

  expect(
    fileProblem(index, {
      ...move,
      source: { ...move.source, revision: 'old' },
    }),
  ).toContain('changed');

  expect(
    fileProblem(index, {
      ...move,
      destination: { ...move.destination, revision: 'old' },
    }),
  ).toContain('changed');

  expect(
    fileProblem(index, { kind: 'share', source: file, shared: true }),
  ).toContain('unavailable');

  expect(fileProblem(index, { kind: 'trash', source: folder })).toContain(
    'contents',
  );

  expect(canMove(index, folder, child)).toBe(false);
  expect(canMove(index, file, { ...child, writable: false })).toBe(false);
  expect(canMove(index, file, root)).toBe(false);
  expect(canMove(index, file, child)).toBe(true);
});

it('rejects ambiguous path names and control characters', () => {
  for (const name of [
    '.',
    '..',
    'folder/file',
    'folder\\file',
    ' x',
    'x\0',
    'a'.repeat(256),
  ])
    expect(validFileName(name)).toBe(false);

  expect(validFileName('Résumé (2).pdf')).toBe(true);
});

it('separates uploads, folder creation and move destinations without granting writes', () => {
  const drop: Directory = { ...folder, accepts: ['upload'] };
  const tree = fileIndex([root, drop, file]);
  expect(accepts(drop, 'upload')).toBe(true);
  expect(accepts({ ...drop, writable: false }, 'upload')).toBe(false);
  expect(accepts({ ...folder, accepts: [] }, 'upload')).toBe(false);
  expect(accepts(root, 'folder')).toBe(true);
  expect(canMove(tree, file, drop)).toBe(false);

  expect(
    fileProblem(tree, { kind: 'move', source: file, destination: drop }),
  ).toContain('unavailable');

  expect(
    fileProblem(tree, { kind: 'folder', destination: drop, name: 'New' }),
  ).toContain('unavailable');

  expect(
    fileProblem(tree, { kind: 'rename', source: file, name: 'Offer' }),
  ).toBeUndefined();
});
