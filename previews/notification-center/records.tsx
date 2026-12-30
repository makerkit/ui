'use client';
import { useState } from 'react';

import { Agenda, type EventData } from '@kit/calendar';
import { DataTable } from '@kit/data-table';
import { Composer } from '@kit/editor';
import { TransferHistory, type Transfer } from '@kit/importer';
import {
  NotificationCenter,
  NotificationDeliveryStatus,
  type DeliveryState,
} from '@kit/notification-center';
import { PropertyList, Property } from '@kit/properties';
import { ActivityTimeline, type Activity } from '@kit/timeline';
import { Button } from '@kit/ui/button';

import { scope, now, lead, notice, useInbox, crm } from './data';

export function Deals() {
  const { items, read, count } = useInbox(crm);
  const [active, open] = useState('');

  const [history, add] = useState<Activity[]>([
    {
      id: 'comment',
      kind: 'comment',
      actor: { kind: 'person', name: 'Sarah Lee' },
      createdAt: crm[0]!.createdAt,
      body: 'Can you confirm the launch date?',
    },
    {
      id: 'stage',
      kind: 'status',
      from: 'Qualified',
      to: 'Negotiation',
      createdAt: crm[6]!.createdAt,
    },
  ]);

  return (
    <>
      <NotificationCenter
        heading="North Studio CRM"
        scopeKey={scope}
        items={items}
        read={read}
        count={count}
        now={now}
        onActivate={(row) => open(row.id)}
        slots={(item) => ({
          leading: lead(item),
          context: active === item.id && (
            <div className="space-y-4 border-s-2 py-2 ps-3">
              {item.id === 'lead' ? (
                <p>New lead · Awaiting qualification</p>
              ) : (
                <>
                  <PropertyList density="compact">
                    <Property label="Deal">Acme renewal</Property>
                    <Property label="Stage">Negotiation</Property>
                    <Property label="Value">$24,000</Property>
                  </PropertyList>
                  <ActivityTimeline items={history} />
                  <Composer
                    key={scope + '/acme'}
                    submitLabel="Reply"
                    onSubmit={({ text }, { requestId }) =>
                      add((old) => [
                        {
                          id: requestId,
                          kind: 'comment',
                          actor: { kind: 'person', name: 'Mei' },
                          body: text,
                          createdAt: now,
                        },
                        ...old,
                      ])
                    }
                  />
                </>
              )}
              <Button variant="ghost" size="sm" onClick={() => open('')}>
                Close details
              </Button>
            </div>
          ),
        })}
      />
    </>
  );
}
const bookings: EventData[] = [
  {
    id: 'intro',
    kind: 'timed',
    start: '2026-12-17T10:15Z',
    end: '2026-12-17T10:45Z',
    title: 'Acme discovery',
  },
  {
    id: 'book',
    kind: 'timed',
    start: '2026-12-18T11:00Z',
    end: '2026-12-18T12:00Z',
    title: 'Brand review',
  },
  {
    id: 'reschedule',
    kind: 'timed',
    start: '2026-12-21T14:00Z',
    end: '2026-12-21T15:00Z',
    title: 'Strategy workshop',
  },
];
export function Bookings() {
  const { items, count, read } = useInbox([
    ...bookings.map((e, i) =>
      notice(
        e.id,
        'Bookings',
        [
          'Your meeting starts in 15 minutes',
          'New appointment',
          'Meeting rescheduled',
        ][i]!,
        e.title,
        10 + i * 30,
      ),
    ),
    notice(
      'cancel',
      'Bookings',
      'Booking cancelled',
      'Office hours · Friday',
      120,
      true,
    ),
  ]);

  const [active, open] = useState('');

  return (
    <NotificationCenter
      heading="Appointments"
      items={items}
      count={count}
      read={read}
      scopeKey={scope}
      now={now}
      onActivate={(row) => open(row.id)}
      slots={(item) =>
        item.id === 'cancel'
          ? { leading: lead(item), unavailable: 'Removed from your calendar.' }
          : {
              leading: lead(item),
              context: active === item.id && (
                <Agenda
                  events={bookings.filter((e) => e.id === item.id)}
                  now={now}
                />
              ),
            }
      }
    />
  );
}
function download() {
  const anchor = document.createElement('a');
  anchor.download = 'deals.csv';
  anchor.href = 'data:text/csv;charset=utf-8,Deal%2CStage%0AAcme%2CNegotiation';
  anchor.click();
}

const transfers = (
  [
    {
      id: 'leads',
      kind: 'import',
      name: 'Leads imported',
      status: 'completed',
      processed: 82,
    },
    {
      id: 'contacts',
      kind: 'import',
      name: 'Contacts imported with 12 errors',
      status: 'completed',
      processed: 188,
    },
    {
      id: 'deals',
      kind: 'export',
      name: 'Your deals export is ready',
      status: 'ready',
      download,
    },
    {
      id: 'archive',
      kind: 'export',
      name: 'Download expired',
      status: 'expired',
    },
    {
      id: 'companies',
      kind: 'import',
      name: 'Import failed',
      status: 'failed',
    },
  ] satisfies Omit<Transfer, 'actor' | 'started'>[]
).map((row) => ({ ...row, actor: 'Mei', started: now }));
export function Transfers() {
  const { items, count, read } = useInbox(
    transfers.map((row, i) =>
      notice(row.id, 'Transfers', row.name, row.id + '.csv', 5 + i * 32),
    ),
  );

  const [detail, open] = useState('');

  return (
    <>
      <NotificationCenter
        heading="File transfers"
        scopeKey={scope}
        items={items}
        read={read}
        count={count}
        now={now}
        onActivate={(row) => open(row.id)}
        slots={(row) => ({
          leading: lead(row),
          ...(row.id === 'archive' && {
            unavailable: 'Request a fresh export to download this file.',
          }),
          actions: row.id === 'deals' && (
            <Button size="sm" onClick={download}>
              Download
            </Button>
          ),
          context: detail === row.id && (
            <p className="text-xs">
              Transfer history ·{' '}
              {transfers.find((t) => t.id === row.id)?.status}
            </p>
          ),
        })}
      />
      <h2 className="my-4 font-semibold">Transfer history</h2>
      <TransferHistory items={transfers} onOpen={(row) => open(row.id)} />
    </>
  );
}
const states: DeliveryState[] = [
  'pending',
  'sending',
  'sent',
  'suppressed',
  'failed',
];
export function Deliveries() {
  const [step, advance] = useState(0);

  const rows = states.map((status, i) => ({
    id: status,
    topic: ['Proposal', 'Appointment', 'Mention', 'Enquiry', 'Renewal'][i]!,
    status,
    attempts: status === 'pending' || status === 'suppressed' ? 0 : 1,
  }));

  return (
    <div className="min-w-0 space-y-5">
      <h1 className="text-xl font-semibold">Email delivery</h1>
      <div className="flex flex-wrap items-center gap-3">
        <NotificationDeliveryStatus delivery={rows[step]!} detailed />
        <Button
          size="sm"
          variant="outline"
          onClick={() => advance((step + 1) % 3)}
        >
          {step === 2 ? 'New email' : 'Advance worker'}
        </Button>
      </div>
      <DataTable
        caption="Delivery report"
        data={rows}
        getRowId={(row) => row.id}
        columns={[
          { accessorKey: 'topic', header: 'Topic' },
          {
            accessorKey: 'status',
            header: 'Email',
            cell: ({ row }) => (
              <NotificationDeliveryStatus delivery={row.original} />
            ),
          },
          { accessorKey: 'attempts', header: 'Attempts' },
        ]}
      />
      <p className="text-muted-foreground text-xs">
        Sent means the sender accepted the email. Inbox read receipts are
        tracked separately.
      </p>
    </div>
  );
}
