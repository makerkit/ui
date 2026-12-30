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
