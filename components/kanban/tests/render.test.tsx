import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { KanbanBoard } from '../src';
import { tickets, candidates } from './consumers';

it('renders different models with useful labels and no implicit actions', () => {
  expect(renderToStaticMarkup(tickets)).toContain('Login');
  expect(renderToStaticMarkup(candidates)).toContain('<strong>a</strong>');
  expect(renderToStaticMarkup(candidates)).not.toContain('data-handle');
});

it('renders localized controls, counts and empty state through the selected host', () => {
  const html = renderToStaticMarkup(
    <KanbanBoard
      columns={[
        { id: 'a', title: 'Inbox', items: ['One'], total: 8 },
        { id: 'b', title: 'Archive', items: [] },
      ]}
      getId={(x) => x}
      getLabel={(x) => x}
      onMove={async () => 'accepted'}
      labels={{ empty: 'Vuoto', move: 'Sposta' }}
    />,
  );

  expect(html).toContain('Sposta One');
  expect(html).toContain('Vuoto');
  expect(html).toContain('>8<');
  expect(html).toContain('data-slot="button"');
});

it('lets labels override translations and mounts previews only during a drag', () => {
  const markup = renderToStaticMarkup(
    <KanbanBoard
      columns={[
        { id: 'a', title: 'New', items: ['Acme'] },
        { id: 'b', title: 'Paid', items: [] },
      ]}
      getId={(item) => item}
      getLabel={(item) => item}
      onMove={async () => 'accepted'}
      renderDragOverlay={() => {
        throw Error('Only render during drag');
      }}
      translate={(text) => (text === 'Move' ? 'Déplacer' : text)}
      labels={{ empty: 'Vide' }}
    />,
  );

  expect(markup).toContain('Déplacer Acme');
  expect(markup).toContain('Vide');
});

it('lets a lane suppress or replace only its count and hides grips with no allowed gap', () => {
  const markup = renderToStaticMarkup(
    <KanbanBoard
      columns={[
        { id: 'a', title: 'New', items: ['Acme'], loadMore() {} },
        { id: 'b', title: 'Paid', items: [], total: 8 },
        { id: 'c', title: 'Unknown', items: [], total: 12345 },
      ]}
      getId={(item) => item}
      getLabel={(item) => item}
      onMove={async () => 'accepted'}
      canPlace={() => false}
      renderColumnCount={(c) => {
        if (c.id === 'a') return c.items.length + '+';
        return c.id === 'c' ? null : undefined;
      }}
    />,
  );

  expect(markup).toContain('>1+<');
  expect(markup).toContain('>8<');
  expect(markup).not.toContain('12345');
  expect(markup).not.toContain('data-handle');
});

it('composes authorized card grips without duplicating the button or replacing the draggable row', () => {
  const html = renderToStaticMarkup(
    <KanbanBoard
      columns={[
        { id: 'a', title: 'New', items: ['Locked', 'Custom', 'Default'] },
        { id: 'b', title: 'Archive', items: [] },
      ]}
      getId={(x) => x}
      getLabel={(x) => x}
      renderCard={(item) => <strong>{item}</strong>}
      renderCardLayout={(item, { content, handle }) => {
        if (item === 'Default') return undefined;
        if (item === 'Locked') expect(handle).toBeUndefined();

        return (
          <header>
            {handle?.(
              <button type="button" data-custom="">
                Reorder
              </button>,
            )}
            {content}
          </header>
        );
      }}
      canMove={(item) => item !== 'Locked'}
      onMove={async () => 'accepted'}
    />,
  );

  expect(html.match(/data-handle=/g)).toHaveLength(2);
  expect(html).toContain('aria-label="Move Custom"');
  expect(html).toContain('data-handle="Default"');

  expect(html).toMatch(
    /<header><button[^>]*data-custom[^>]*>Reorder<\/button><strong>Custom/,
  );

  expect(html).not.toContain('data-handle="Locked"');
});
