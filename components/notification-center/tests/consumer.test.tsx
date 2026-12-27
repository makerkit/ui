import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vite-plus/test';

import {
  NotificationCenter,
  NotificationDeliveryStatus,
  NotificationItem,
  NotificationGroup,
  NotificationBell,
  type Notice,
} from '@kit/notification-center';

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
