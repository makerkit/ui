'use client';
import { useRef, useState } from 'react';

import {
  NotificationCenter,
  NotificationDeliveryStatus,
  NotificationToast,
  mergeNotices,
  preferenceValue,
  type Notice,
  type ToastNotice,
} from '@kit/notification-center';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { toast } from '@kit/ui/sonner';

import {
  notice,
  now,
  scope,
  useSettings,
  useInbox,
  topics,
  lead,
  wait,
  crm,
} from './data';

export function Forms() {
  const { rows, settings } = useSettings(
    topics.filter((row) => row.id === 'contact'),
  );

  const { items, set, read, count } = useInbox([]);
  const [review, open] = useState('');
  const submissions = useRef(new Map<string, string>());
  const [emailEnabled, record] = useState<boolean>();
  const [authorized, authorize] = useState(true);
  const sequence = useRef(0);

  return (
    <div className="space-y-6">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const id = 'Lead ' + String(++sequence.current);
          const topic = rows[0]!;
          const email = new FormData(e.currentTarget).get('email');
          if (typeof email !== 'string') return;
          submissions.current.set(id, email);
          open('');
          e.currentTarget.reset();
          record(authorized ? !!preferenceValue(topic, 'email') : undefined);

          if (authorized && preferenceValue(topic, 'inbox'))
            set((old) => [
              notice(id, 'Leads', 'New enquiry', 'Open the review queue.', 0),
              ...old,
            ]);
        }}
      >
        <h1 className="text-lg font-semibold">Contact North Studio</h1>
        <label className="block space-y-1 text-sm">
          Work email
          <Input
            name="email"
            type="email"
            required
            defaultValue="visitor@example.org"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit">Submit enquiry</Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              open('');
              authorize(!authorized);
            }}
          >
            {authorized ? 'Revoke review access' : 'Restore review access'}
          </Button>
        </div>
        {!authorized && (
          <p role="status">
            No eligible reviewer. New enquiries stay in the form queue.
          </p>
        )}
      </form>
      <NotificationCenter
        heading="Reviewer inbox"
        scopeKey={scope}
        items={items}
        count={count}
        now={now}
        read={read}
        slots={(item) => ({
          leading: lead(item),
          actions: authorized ? (
            <Button
              size="sm"
              variant="outline"
              aria-expanded={review === item.id}
              onClick={() => open(review === item.id ? '' : item.id)}
            >
              {review === item.id ? 'Close review' : 'Review submission'}
            </Button>
          ) : (
            <span role="status">Review access revoked.</span>
          ),
        })}
      />
      {authorized && review && (
        <section
          aria-label="Submission details"
          className="border-s-2 ps-4 text-sm [overflow-wrap:anywhere]"
        >
          <h2 className="font-semibold">{review} · Authorized review</h2>
          <p className="text-muted-foreground">Awaiting follow-up</p>
          <p className="mt-2">Work email · {submissions.current.get(review)}</p>
        </section>
      )}
      {emailEnabled !== undefined && (
        <div className="flex items-center gap-2 text-sm" role="status">
          Latest email{' '}
          <NotificationDeliveryStatus
            delivery={{
              status: emailEnabled ? 'pending' : 'suppressed',
              attempts: 0,
            }}
          />
        </div>
      )}
      {authorized && settings(true)}
    </div>
  );
}

export function Approvals() {
  const { items, count, read } = useInbox(
    ['Laptop replacement', 'Design licenses', 'Travel expenses'].map(
      (name, index) =>
        notice(
          name,
          'Approvals',
          'James requested approval',
          name + ' · ' + ['$1,850', '$420', '$320'][index],
          index * 40 + 5,
        ),
    ),
  );

  const [results, set] = useState<Record<string, string>>({});

  async function decide(id: string, choice: string) {
    set((old) => ({ ...old, [id]: 'Submitting…' }));
    await wait(600);

    const result =
      {
        'Design licenses': 'Denied · You are no longer a reviewer.',
        'Travel expenses': 'Stale · Another reviewer decided first.',
      }[id] ?? choice;

    set((old) => ({ ...old, [id]: result }));
  }

  return (
    <NotificationCenter
      heading="Purchase requests"
      scopeKey={scope}
      count={count}
      items={items}
      read={read}
      now={now}
      slots={({ id }) => ({
        leading: lead(items[0]!),
        actions: results[id] ? (
          <span role="status">{results[id]}</span>
        ) : (
          <>
            <Button size="sm" onClick={() => void decide(id, 'Approved')}>
              Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void decide(id, 'Rejected')}
            >
              Reject
            </Button>
          </>
        ),
      })}
    />
  );
}
function present({ title, description, icon, action }: ToastNotice) {
  const id = toast(title, {
    description,
    icon,
    ...(action && { action }),
    closeButton: true,
  });

  return () => {
    toast.dismiss(id);
  };
}
export function Realtime() {
  const { items, set, count, read } = useInbox(crm);
  const [buffer, queue] = useState<Notice[]>([]);
  const [event, emit] = useState<ToastNotice | null>(null);
  const [open, toggle] = useState(false);
  const seq = useRef(0);

  function reveal() {
    set((old) => mergeNotices(buffer, old));
    queue([]);
  }

  function receive(id: string, replay = false) {
    const item = notice(
      id,
      'Comments',
      'New reply · ' + id,
      'Sarah replied to the proposal.',
      0,
    );

    if (!items.some((row) => row.id === id))
      queue((old) => mergeNotices([item], old));

    if (!replay)
      emit({
        id,
        title: item.title,
        description: item.body,
        action: { label: 'Open', onClick: () => toggle(true) },
      });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => receive(String(++seq.current))}>
          Send event
        </Button>
        <Button
          variant="outline"
          disabled={!event}
          onClick={() => event && receive(event.id)}
        >
          Duplicate
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            receive('replay', true);
            receive('replay', true);
          }}
        >
          Reconnect
        </Button>
        <Button variant="outline" onClick={() => toggle(!open)}>
          {open ? 'Close inbox' : 'Open inbox'}
        </Button>
      </div>
      <p role="status" className="text-muted-foreground text-sm">
        {open
          ? 'Toasts paused while reading'
          : String(count + buffer.length) + ' unread · Live updates enabled'}
      </p>
      <NotificationToast
        scopeKey={scope}
        event={event}
        show={present}
        inboxOpen={open}
      />
      <div hidden={!open} className="max-h-96 overflow-y-auto">
        <NotificationCenter
          scopeKey={scope}
          items={items}
          count={count + buffer.length}
          read={read}
          now={now}
          incoming={{ count: buffer.length, reveal }}
        />
      </div>
    </div>
  );
}
