import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { SubmissionCompare, type HistoricalResponse } from '@kit/form-review';

it('compares formatter text that looks like a mask and keeps redacted rows private', () => {
  const before: HistoricalResponse = {
    id: 'request',
    revision: 'r1',
    received: 'Today',
    definition: {
      formatVersion: 2,
      steps: [
        {
          id: 'start',
          fields: [{ type: 'text', id: 'state', label: 'Visibility' }],
        },
      ],
    },
    answers: { state: 'Active' },
  };

  const after = { ...before, answers: { state: 'Closed' } };

  const display = (_: unknown, value: unknown) =>
    value === 'Closed' ? 'Hidden' : String(value);

  const markup = render(
    <SubmissionCompare before={before} after={after} display={display} />,
  );

  expect(markup).toContain('Active');
  expect(markup).toContain('Hidden');

  const masked = render(
    <SubmissionCompare
      before={before}
      after={{ ...after, states: { '["state"]': 'Redacted' } }}
      translate={(s) => 'Local ' + s}
      display={() => {
        throw Error('Masked answer reached formatter');
      }}
    />,
  );

  expect(masked).not.toContain('Active');
  expect(masked).toContain('Local No changes');
});
