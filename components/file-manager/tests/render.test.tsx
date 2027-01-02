import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { FileManager } from '@kit/file-manager';

it('localizes an upload destination while keeping folder names and permissions intact', () => {
  const markup = render(
    <FileManager
      scopeKey="test"
      entries={[
        {
          id: 'r',
          kind: 'folder',
          name: 'Intake',
          parentId: null,
          modified: 'Today',
          revision: '1',
          writable: true,
          accepts: ['upload'],
        },
      ]}
      onUpload={async () => ({ status: 'saved' })}
      onWrite={async () => ({ status: 'saved' })}
      translate={(label) => 'Local ' + label}
    />,
  );

  for (const label of [
    'Folder path',
    'Search folder',
    'Select files',
    'Upload',
    'Drop files here or choose Upload.',
  ])
    expect(markup).toContain('Local ' + label);

  expect(markup).not.toContain('New folder');
  expect(markup).not.toContain('Local Intake');
});

it('only offers the folder empty state when there are no visible files', () => {
  const root = {
    id: 'home',
    kind: 'folder',
    name: 'Documents',
    parentId: null,
    modified: 'Today',
    revision: '1',
  } as const;

  const props = { scopeKey: 'test', entries: [root] };
  expect(render(<FileManager {...props} />)).toContain('This folder is empty.');

  const renderEmpty = ({ query }: { query: string }) =>
    query ? 'No matches' : 'No documents yet';

  expect(
    render(<FileManager {...props} renderEmpty={renderEmpty} />),
  ).toContain('No documents yet');

  const child = { ...root, id: 'more', parentId: 'home', name: 'Notes' };

  expect(
    render(
      <FileManager
        {...props}
        entries={[root, child]}
        renderEmpty={renderEmpty}
      />,
    ),
  ).not.toContain('No documents yet');
});
