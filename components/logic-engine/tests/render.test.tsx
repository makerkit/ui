import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { LogicEngine } from '@kit/logic-engine';

it('localizes rule actions without changing outcome values or rule names', () => {
  const markup = render(
    <LogicEngine
      fields={[]}
      outcomes={[{ value: 'team', label: 'Sales' }]}
      translate={(label) => 'Local ' + label}
      value={{
        version: 1,
        fallback: 'team',
        rules: [
          {
            id: 'rule',
            enabled: true,
            name: 'Enterprise',
            when: { match: 'all', rules: [] },
            outcome: 'team',
          },
        ],
      }}
      onChange={() => {}}
    />,
  );

  for (const label of [
    'Drag Enterprise',
    'Pause Enterprise',
    'Rule 1 name',
    'Move Enterprise down',
    'Fallback outcome',
  ])
    expect(markup).toContain('Local ' + label);

  expect(markup).toContain('value="Enterprise"');
  expect(markup).not.toContain('Local Sales');
});
