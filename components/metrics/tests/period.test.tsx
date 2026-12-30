import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { DateComparisonPicker } from '@kit/metrics/dashboard';

it('translates period controls and leaves the app range and time zone alone', () => {
  const html = render(
    <DateComparisonPicker
      layout="fields"
      value={{
        range: { from: '2026-10-01', to: '2026-10-31' },
        zone: 'UTC',
        compare: 'custom',
      }}
      translate={(label) => 'Local ' + label}
      renderRange={(_, __, comparison) =>
        comparison ? 'September' : 'October'
      }
      onChange={() => {}}
    />,
  );

  for (const label of [
    'Date range',
    'Compare with',
    'Custom dates',
    'Comparison dates',
  ])
    expect(html).toContain('Local ' + label);

  expect(html).toContain('September');
  expect(html).not.toContain('Local October');
  expect(html).not.toContain('Local UTC');
});
