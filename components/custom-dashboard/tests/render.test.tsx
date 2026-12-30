import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { CustomDashboard } from '@kit/custom-dashboard';

it('localizes the empty dashboard and edit action separately from the supplied title', () => {
  const markup = render(
    <CustomDashboard
      title="Traffic"
      value={{ revision: '1', widgets: [] }}
      catalog={[]}
      translate={(label) => 'Local ' + label}
      onSave={async () => 'saved'}
    />,
  );

  expect(markup).toContain('Local Customize');
  expect(markup).toContain('Local No widgets yet.');
  expect(markup).not.toContain('Local Traffic');
});
