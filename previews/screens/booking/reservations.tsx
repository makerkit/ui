'use client';

import type { Reservation } from '@kit/calendar/booking';
import { civil, clock } from '@kit/calendar/model';
import { DataTable } from '@kit/data-table';
import { defineFilters } from '@kit/filters';
import { Badge } from '@kit/ui/badge';

import { useRecordViews } from '../record-views';

const tone: Record<string, string> = {
  Cove: 'bg-sky-500',
  Loft: 'bg-orange-400',
};

const fields = defineFilters<Reservation & { day: string }>([
  {
    id: 'guest',
    label: 'Guest',
    get: (r) => r.participants.join(' '),
    type: 'text',
  },
  { id: 'service', label: 'Room', type: 'text' },
  { id: 'day', label: 'Booking date', type: 'date' },
  {
    id: 'status',
    label: 'Status',
    type: 'select',
    options: [
      { label: 'Confirmed', value: 'confirmed' },
      { label: 'Cancelled', value: 'cancelled' },
    ],
  },
]);

export function useReservations(
  records: Reservation[],
  zone: string,
  inspect: (id: string) => void,
) {
  const list = useRecordViews(
    records.map((r) => ({ ...r, day: civil(r.startsAt, zone) })),
    fields,
    {
      scope: 'harbour:desk:1:reservations',
      placeholder: 'Search guests or rooms…',
      search: (r) => r.participants.join(' ') + ' ' + r.service,
      presets: [
        ['All bookings'],
        [
          'Confirmed',
          { field: 'status', operator: 'eq', values: ['confirmed'] },
        ],
        [
          'Cancelled',
          { field: 'status', operator: 'eq', values: ['cancelled'] },
        ],
      ],
    },
  );

  return {
    reset: list.reset,
    table: (
      <DataTable
        caption="Room reservations"
        toolbar={list.toolbar}
        empty={list.empty('bookings')}
        preferences={{ defaults: { columnPinning: { left: ['guest'] } } }}
        data={list.rows}
        getRowId={(r) => r.id}
        layout="auto"
        pagination={{ mode: 'client', initialSize: 20 }}
        onRowClick={(r) => inspect(r.id)}
        columns={[
          {
            id: 'guest',
            header: 'Guest',
            accessorFn: (r) => r.participants[0],
            cell: ({ row }) => (
              <button
                className="font-medium hover:underline"
                onClick={() => inspect(row.original.id)}
              >
                {row.original.participants[0]}
              </button>
            ),
          },
          {
            accessorKey: 'service',
            header: 'Room',
            cell: ({ row: { original: room } }) => (
              <span className="inline-flex items-center gap-2">
                <span
                  className={
                    'size-2 rounded-full ' +
                    (tone[room.service] ?? 'bg-emerald-500')
                  }
                />
                {room.service}
              </span>
            ),
          },
          {
            accessorKey: 'day',
            header: 'Date',
            cell: ({ row }) => row.original.day,
          },
          {
            id: 'time',
            header: zone,
            accessorFn: (r) =>
              clock(r.startsAt, zone, 'en-GB').padStart(5, '0') +
              ' – ' +
              clock(r.endsAt, zone, 'en-GB'),
          },
          {
            accessorKey: 'status',
            header: 'Status',
            cell: ({ row }) => (
              <Badge
                variant="secondary"
                className={
                  row.original.status === 'confirmed'
                    ? 'bg-emerald-500/10 text-emerald-700 capitalize dark:text-emerald-300'
                    : 'capitalize'
                }
              >
                {row.original.status}
              </Badge>
            ),
          },
        ]}
      />
    ),
  };
}
