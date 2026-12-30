import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vite-plus/test';

import {
  NotificationCenter,
  NotificationDeliveryStatus,
  NotificationItem,
  NotificationGroup,
  NotificationBell,
  NotificationPreferenceFields,
  NotificationSheet,
  type Notice,
} from '@kit/notification-center';

it('only offers channel edits for available, writable cells', () => {
  const permissions: string[] = [];

  const field = (status?: 'pending' | 'uncertain') =>
    renderToStaticMarkup(
      <NotificationPreferenceFields
        layout="stacked"
        status={status}
        topics={[
          {
            id: 'reports',
            label: 'Reports',
            defaults: { mail: true, app: true },
            preferences: null,
            locked: { app: 'Required' },
          },
        ]}
        channels={[
          { id: 'mail', label: 'Mail' },
          { id: 'app', label: 'App' },
          { id: 'sms', label: 'SMS' },
        ]}
        value={[
          { topic: 'reports', channel: 'mail', before: true, enabled: false },
        ]}
        onChange={() => {}}
        renderChannel={(
          { channel, checked, changed, change, reason },
          toggle,
        ) => {
          permissions.push(channel.id + (change ? '-edit' : '-view'));
          if (reason) return <div>{toggle}</div>;
          expect(changed).toBe(true);
          expect(checked).toBe(false);
          return <button disabled={!change}>Custom mail</button>;
        }}
      />,
    );

  expect(field()).toContain('Custom mail');
  expect(field('pending')).toContain('Required');
  expect(field('uncertain')).not.toContain('SMS');

  expect(permissions).toEqual([
    'mail-edit',
    'app-view',
    'mail-view',
    'app-view',
    'mail-view',
    'app-view',
  ]);
});

const native = {
  id: 'a',
  topic: 'leads',
  title: '<script>unsafe</script>',
  body: '<img src=x>',
  createdAt: '2026-10-01T10:00Z',
  readAt: null,
};

type Event = Notice &
  ({ kind: 'deal'; amount: number } | { kind: 'booking'; room: string });

const items: Event[] = [
  { ...native, kind: 'deal', amount: 86 },
  { ...native, id: 'b', kind: 'booking', room: 'Studio' },
];

it('keeps workflow notices unread without offering a competing receipt in any row', () => {
  const actions: string[] = [];

  const html = renderToStaticMarkup(
    <NotificationCenter
      scopeKey="team"
      items={items}
      count={2}
      read={{ write: async () => 'confirmed', refresh: async () => {} }}
      readPolicy={(item) => (item.kind === 'deal' ? 'external' : 'manual')}
      onActivate={() => {}}
      renderItem={(item, row, { onMarkRead, onActivate }) => {
        if (onMarkRead) actions.push(item.id);
        expect(onActivate).toBeTypeOf('function');
        return row;
      }}
    />,
  );

  expect(actions).toEqual(['b']);
  expect(html.match(/data-unread="true"/g)).toHaveLength(2);
  expect(html.match(/aria-label="Mark as read/g)).toHaveLength(1);
});

it('forwards an element or state-aware render callback to one accessible trigger', () => {
  const markup = renderToStaticMarkup(
    <NotificationCenter
      variant="compact"
      count={1}
      items={[native]}
      scopeKey="north"
      overlay={{
        responsive: false,
        trigger: (props, state) => (
          <button {...props} type="button">
            {state.open ? 'Close alerts' : 'Open alerts'}
          </button>
        ),
      }}
    />,
  );

  expect(markup.match(/<button/g)).toHaveLength(1);
  expect(markup).toContain('Open alerts');
  expect(markup).toContain('aria-expanded="false"');

  expect(
    renderToStaticMarkup(
      <NotificationSheet
        count={2}
        trigger={<button type="button">Inbox</button>}
      >
        Messages
      </NotificationSheet>,
    ),
  ).toContain('Inbox');
});

it('keeps host recovery controls and errors when a workspace has no topics', () => {
  for (const status of ['failed', 'uncertain'] as const) {
    const markup = renderToStaticMarkup(
      <form>
        <NotificationPreferenceFields
          topics={[]}
          channels={[]}
          value={[]}
          status={status}
          onChange={() => {}}
        >
          <button type="submit">Review account</button>
        </NotificationPreferenceFields>
      </form>,
    );

    expect(markup.match(/<form/g)).toHaveLength(1);
    expect(markup).toContain('No notification preferences available.');
    expect(markup).toContain('Review account');

    expect(markup).toContain(
      status === 'failed' ? 'Could not save' : 'Save status unknown',
    );
  }
});

it('keeps the settings form host-owned and flags unavailable draft channels', () => {
  const markup = renderToStaticMarkup(
    <form>
      <NotificationPreferenceFields
        className="embedded"
        topics={[
          {
            id: 'mentions',
            label: 'Mentions',
            defaults: { email: true },
            preferences: null,
            locked: { email: 'Mandatory' },
          },
        ]}
        channels={[{ id: 'email', label: 'Email' }]}
        value={[
          { topic: 'mentions', channel: 'email', before: true, enabled: false },
        ]}
        onChange={() => {}}
      />
      <button type="submit">Save account</button>
    </form>,
  );

  expect(markup.match(/<form/g)).toHaveLength(1);
  expect(markup.match(/type="submit"/g)).toHaveLength(1);
  expect(markup).toContain('notification-preference-fields');
  expect(markup).toContain('embedded');
  expect(markup).toContain('Options changed.');
  expect(markup).toContain('Mandatory');
  expect(markup).toContain('Discard');
});

it('renders the native shape as text without invented capabilities', () => {
  const html = renderToStaticMarkup(
    <NotificationCenter
      scopeKey="tenant/user/v1"
      count={101}
      items={[native, native]}
      now={native.createdAt}
    />,
  );

  expect(html.match(/<article/g)).toHaveLength(1);
  expect(html).toContain('101 unread');
  expect(html).toContain('&lt;script&gt;');

  expect(html).not.toMatch(
    /<img|<script|Mark as read|Archive|Load more|Preferences/,
  );
});

it('narrows discriminated application data and maintains server order', () => {
  const html = renderToStaticMarkup(
    <NotificationCenter
      scopeKey="a"
      items={items}
      count={null}
      slots={(event) => ({
        context:
          event.kind === 'booking' ? event.room : event.amount.toFixed(2),
      })}
    />,
  );

  expect(html).toMatch(/86.00.*Studio/s);
  expect(html).toContain('Unread count unavailable');
});

it('only exposes supported custom row actions and keeps default and suppressed rows distinct', () => {
  const html = renderToStaticMarkup(
    <NotificationCenter
      className="branded"
      scopeKey="north"
      items={[
        native,
        { ...native, id: 'unavailable' },
        { ...native, id: 'seen', readAt: native.createdAt },
        { ...native, id: 'hidden' },
      ]}
      count={3}
      onActivate={() => {}}
      read={{ write: async () => 'confirmed', refresh: async () => {} }}
      slots={(item) =>
        item.id === 'unavailable' ? { unavailable: 'Removed' } : {}
      }
      renderItem={(item, row, actions) => {
        if (item.id === 'hidden') return null;
        if (item.id === 'a') return row;

        return (
          <p>
            {item.id} {actions.onActivate && 'open'}{' '}
            {actions.onMarkRead && 'mark'}
          </p>
        );
      }}
    />,
  );

  expect(html).toContain('branded');
  expect(html.match(/<li>/g)).toHaveLength(3);
  expect(html.match(/<article/g)).toHaveLength(1);
  expect(html).toMatch(/unavailable\s+mark<\/p>/);
  expect(html).toMatch(/seen open\s*<\/p>/);
});

it('preserves two-argument renderers that omit content by returning undefined', () => {
  const html = renderToStaticMarkup(
    <NotificationCenter
      scopeKey="north"
      items={items}
      count={2}
      renderItem={(item, row) => (item.id === 'a' ? row : undefined)}
    />,
  );

  expect(html.match(/<article/g)).toHaveLength(1);
});

it('keeps unsupported read state separate and gives the bell the full count', () => {
  const { readAt: _ignored, ...notice } = native;

  const html = renderToStaticMarkup(
    <NotificationItem item={notice} onMarkRead={() => {}} />,
  );

  expect(html).not.toMatch(/Unread|Mark as read/);

  expect(renderToStaticMarkup(<NotificationBell count={307} />)).toContain(
    'Notifications, 307 unread',
  );
});

it('uses group totals from the caller and never prints provider errors', () => {
  const delivery = {
    status: 'failed',
    attempts: 3,
    lastErrorCode: 'PRIVATE_PROVIDER_DETAIL',
  };

  const html = renderToStaticMarkup(
    <NotificationGroup expanded count={30} unread={14} summary="Related">
      <NotificationDeliveryStatus delivery={delivery} detailed />
    </NotificationGroup>,
  );

  expect(html).toMatch(/30 notifications.*14 unread.*3 attempts/s);
  expect(html).not.toMatch(/PRIVATE_PROVIDER_DETAIL|Retry/);
});

it('keeps custom group content outside the disclosure control', () => {
  const html = renderToStaticMarkup(
    <NotificationGroup
      count={8}
      summary={<a href="/discussion">Discussion</a>}
      avatars={<button>People</button>}
    >
      Details
    </NotificationGroup>,
  );

  for (const [button] of html.matchAll(/<button.*?<\/button>/gs)) {
    expect(button).not.toContain('<a ');
  }

  expect(html).toMatch(
    /People<\/button>.*Discussion<\/a>.*aria-expanded="false"/s,
  );
});
