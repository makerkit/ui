import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { AgentQueue } from '../src/queue';

const items = [
  { key: 'a', name: 'First' },
  { key: 'b', name: 'Last' },
];

const options = {
  items,
  getId: (item: (typeof items)[number]) => item.key,
  getText: (item: (typeof items)[number]) => item.name,
  onReorder: () => {},
  onRemove: () => {},
};

const editor = {
  draft: { id: 'a', original: 'Previous', text: 'Unsent' },
  onChange: () => {},
  onSave: () => {},
};

it('renders only supplied controls and locks out-of-bounds moves', () => {
  const html = renderToStaticMarkup(
    <AgentQueue
      {...options}
      renderItem={(item, node) => <strong>{node}</strong>}
    />,
  );

  expect(html.match(/<button[^>]* disabled=/g)).toHaveLength(2);
  expect(html).toContain('Move down First');
  expect(html).toContain('Move up Last');
  expect(html).toContain('<strong>');
  expect(html).not.toContain('Run now');
  expect(renderToStaticMarkup(<AgentQueue {...options} items={[]} />)).toBe('');
});

it('protects stale and removed queue drafts and never saves stale text', () => {
  const html = renderToStaticMarkup(
    <AgentQueue {...options} editor={editor} />,
  );

  expect(html).toContain('This message changed');
  expect(html).toMatch(/<button[^>]* disabled=[^>]*>Save message/);

  const missing = renderToStaticMarkup(
    <AgentQueue {...options} items={[]} editor={editor} />,
  );

  expect(missing).toContain('Unsent');
  expect(missing).not.toContain('Save message');
});

it('supplies bound actions for a custom menu without bypassing pending locks', () => {
  let order = items;

  const render = (pending: boolean) =>
    renderToStaticMarkup(
      <AgentQueue
        {...options}
        pending={pending}
        onReorder={(next) => {
          order = next;
        }}
        renderActions={(item, _buttons, actions) => {
          if (item.key === 'b') {
            expect(actions.map((action) => action.label)).toEqual([
              'Move up',
              'Move down',
              'Remove',
            ]);

            expect(actions[1]?.disabled).toBe(true);
            expect(actions[0]?.disabled).toBe(pending);
            actions[0]?.run();
          }

          return <span>Menu</span>;
        }}
      />,
    );

  expect(render(true)).not.toContain('<button');
  expect(order).toBe(items);
  expect(render(false)).toContain('Menu');
  expect(order).toEqual([items[1], items[0]]);
});
