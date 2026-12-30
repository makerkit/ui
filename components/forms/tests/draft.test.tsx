import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { FormDraftIndicator } from '@kit/forms';
import { createPreviewSession } from '@kit/forms/model';

it('translates draft states without rewriting the session', () => {
  const { session } = createPreviewSession({
    formatVersion: 2,
    steps: [{ id: 'p', fields: [{ type: 'text', id: 'name', label: 'Name' }] }],
  });

  const state = {
    ...session.getSnapshot(),
    status: 'editing' as const,
    dirty: true,
    online: true,
  };

  const translate = (label: string) => 'Local ' + label;

  expect(
    render(<FormDraftIndicator state={state} translate={translate} />),
  ).toContain('Local Unsaved changes');

  expect(
    render(
      <FormDraftIndicator
        state={{ ...state, online: false }}
        translate={translate}
      />,
    ),
  ).toContain('Local Offline');
});
