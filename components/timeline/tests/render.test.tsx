import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { DropdownMenuItem } from '@kit/ui/dropdown-menu';

import { adapt, type TimelineEntry } from '../../../previews/timeline/legacy';
import {
  ActivityTimeline,
  ActivityFilters,
  ActivityFeed,
  ActivityEvent,
  Comment,
  CommentThread,
  type Activity,
} from '../src';

const row: TimelineEntry = {
  id: 'private-event',
  kind: 'linked',
  actor: null,
  body: 'private-body',
  from: 'private-relation',
  to: 'private-target',
  at: '2026-01-01T00:00Z',
  mentions: ['private-member'],
};

it('passes disabled and selected state to tab renderers on a single focusable control', () => {
  const html = render(
    <ActivityFilters
      value="public"
      options={[
        {
          value: 'public',
          label: 'Updates',
          count: 2,
          render: <button type="button" data-public="" />,
        },
        {
          value: 'internal',
          label: 'Audit',
          disabled: true,
          render: (props, state) => (
            <button {...props} type="button">
              {props.children}
              {state.disabled ? ' locked' : null}
            </button>
          ),
        },
      ]}
      onChange={() => {}}
    />,
  );

  expect(html.match(/role="tab"/g)).toHaveLength(2);
  expect(html.match(/<button/g)).toHaveLength(2);
  expect(html).toContain('data-public=""');
  expect(html).toContain('aria-selected="true"');
  expect(html).toContain('aria-disabled="true"');
  expect(html).toContain('Audit locked');
});

it('customizes event sentences without losing existing author, action, time or comment handling', () => {
  const seen: string[] = [];

  const html = render(
    <ActivityTimeline
      groupBy={false}
      items={[
        {
          id: '1',
          kind: 'status',
          createdAt: 0,
          to: 'Done',
          actor: { kind: 'person', name: 'Ada' },
        },
        { id: '2', kind: 'created', createdAt: 1 },
        { id: '3', kind: 'archived', createdAt: 2 },
        { id: '4', kind: 'comment', createdAt: 3, body: 'Thank you' },
      ]}
      renderSubject={(event) =>
        event.id === '1' ? <a href="/case">Case</a> : undefined
      }
      renderActions={(event) =>
        event.id === '1' ? <button type="button">Open</button> : undefined
      }
      renderDescription={(event, { subject }) => {
        seen.push(event.kind);

        if (event.kind === 'status')
          return (
            <>
              {subject} → {event.to}
            </>
          );

        if (event.kind === 'archived') return null;
      }}
    />,
  );

  expect(seen).toEqual(['status', 'created', 'archived']);
  expect(html).toContain('Ada');
  expect(html).toContain('Case</a> → Done');
  expect(html).toContain('Open');
  expect(html).toContain('<time');
  expect(html).toContain('created');
  expect(html).toContain('Thank you');
  expect(html).not.toMatch(/changed status|archived/);
});

it('supports a menu without built-in edits and hides it when delivery or deletion prevents actions', () => {
  const props = {
    createdAt: 0,
    menuItems: <DropdownMenuItem>Report</DropdownMenuItem>,
    menuTrigger: <button type="button">Moderate</button>,
  };

  const html = render(<Comment {...props} />);
  expect(html.match(/<button/g)).toHaveLength(1);
  expect(html).toContain('Moderate');

  expect(render(<Comment {...props} status="pending" />)).not.toContain(
    'Moderate',
  );

  expect(render(<Comment {...props} deleted />)).not.toContain('Moderate');
});

function legacy(entry: Partial<TimelineEntry>) {
  return render(
    <ActivityEvent
      event={adapt(
        { ...row, ...entry },
        new Map(),
        new Map([['close', 'Expected close']]),
      )}
    />,
  );
}

it('never reflects raw labels, ids, bodies or unknown kinds in markup', () => {
  for (const kind of [
    'linked',
    'unlinked',
    'updated',
    'private-unknown',
    'owner',
    'attachment_removed',
  ]) {
    const html = legacy({ kind });
    expect(html).not.toContain('private-');
    expect(html).toContain('Former member');
  }

  expect(legacy({ kind: 'updated', to: 'close,hidden' })).toContain(
    'Expected close',
  );

  expect(legacy({ kind: 'updated', to: null })).toContain('updated the record');

  expect(legacy({ kind: 'linked', name: 'Fjord Labs' })).toContain(
    'Fjord Labs',
  );
});

it('flags any external verdict other than pass and escapes plain comments', () => {
  const email = { kind: 'comment', from: 'Robin', body: '<script>\nHello' };
  expect(legacy({ ...email, to: null })).toContain('Sender not verified');
  expect(legacy({ ...email, to: 'pass' })).not.toContain('Sender not verified');
  expect(legacy(email)).toContain('&lt;script&gt;\nHello');
});

it('withholds deleted content and actions and labels orphan threads', () => {
  const html = render(
    <Comment
      deleted
      createdAt={0}
      author={{ kind: 'person', name: 'Secret' }}
      actions="Secret"
      onReply={() => {}}
    >
      Secret
    </Comment>,
  );

  expect(html).not.toMatch(/Secret|Reply/);

  expect(
    render(
      <CommentThread
        replies={['ok', 'ok']}
        getId={(v) => v}
        renderReply={(v) => <span>{v}</span>}
      />,
    ),
  ).toContain('Original comment unavailable');
});

it('renders deterministic HTML, consumes custom ordering and limits feeds', () => {
  const items: Activity[] = [
    { id: 'one', kind: 'created', subject: 'First', createdAt: 10 },
    { id: 'two', kind: 'restored', subject: 'Second', createdAt: 10 },
  ];

  const html = render(<ActivityTimeline items={items} reverse />);
  expect(html.indexOf('Second')).toBeLessThan(html.indexOf('First'));
  expect(html.match(/January 1, 1970/g)).toHaveLength(1);
  expect(render(<ActivityTimeline items={items} reverse />)).toBe(html);

  const feed = render(
    <ActivityFeed items={items} limit={1} viewAll="All records" />,
  );

  expect(feed).not.toContain('Second');
  expect(feed).toContain('All records');

  expect(render(<ActivityTimeline items={[]} loading />)).toContain(
    'Loading activity',
  );

  expect(
    render(<ActivityTimeline items={[]} error="Failed" onRetry={() => {}} />),
  ).toContain('Retry');
});

it('configures each contiguous group after ordering, deduplication and limits', () => {
  const runs: string[] = [];
  const items = ['a1', 'a2', 'b3', 'a4', 'a4', 'c5'];

  const html = render(
    <ActivityFeed
      items={items}
      getId={(id) => id}
      getTimestamp={() => 0}
      limit={4}
      groupBy={(id) => ({ key: id[0]!, label: id[0] })}
      groupProps={({ key, occurrence, items }) => {
        runs.push(key + occurrence + '-' + items.join(','));

        return key === 'a'
          ? { collapsible: true, defaultOpen: occurrence === 0 }
          : undefined;
      }}
      renderItem={(id) => id}
    />,
  );

  expect(runs).toEqual(['a0-a1,a2', 'b0-b3', 'a1-a4']);

  expect(html.match(/aria-expanded="(true|false)"/g)).toEqual([
    'aria-expanded="true"',
    'aria-expanded="false"',
  ]);

  expect(html).toContain('data-activity');
});
