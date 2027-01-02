'use client';

import { CalendarPlus, ChevronRight, Users } from 'lucide-react';

import { DataTable } from '@kit/data-table';
import { defineFilters } from '@kit/filters';
import { Button } from '@kit/ui/button';

import { useRecordViews } from '../record-views';
import { ScreenEmpty } from '../workspace';
import { doctor, time, type Stage, type Visit } from './visits';

type Entry = {
  id: string;
  name: string;
  clinician: string;
  date: string;
  time: string;
  stage: string;
  service: string;
};

type Contact = {
  id: string;
  name: string;
  email: string;
  visits: number;
  next: string;
};

const fields = defineFilters<Entry>([
  { id: 'name', label: 'Patient', type: 'text' },
  { id: 'date', label: 'Date', type: 'date' },
  { id: 'service', label: 'Visit type', type: 'text' },
  { id: 'clinician', label: 'Clinician', type: 'text' },
  {
    id: 'stage',
    label: 'Status',
    type: 'select',
    options: ['Booked', 'Checked in', 'In visit', 'Completed', 'Cancelled'].map(
      (value) => ({ value, label: value }),
    ),
  },
]);

const directory = defineFilters<Contact>([
  { id: 'name', label: 'Patient', type: 'text' },
  { id: 'email', label: 'Email', type: 'text' },
  { id: 'visits', label: 'Completed visits', type: 'number' },
]);

export function Status({ stage }: { stage: string }) {
  const colors: Record<string, string> = {
    'In visit': 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
    'Checked in': 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
    Completed: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    Booked: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
    Cancelled: 'bg-muted text-muted-foreground',
  };

  return (
    <span
      className={
        'inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium whitespace-nowrap ' +
        colors[stage]
      }
    >
      <span className="size-1.5 rounded-full bg-current" />
      {stage}
    </span>
  );
}

export function useRecords(
  entries: Entry[],
  people: Contact[],
  waiting: string[],
  inspect: (id: string) => void,
  profile: (id: string) => void,
  book: (id: string) => void,
) {
  const appointments = useRecordViews(entries, fields, {
    scope: 'willow:front-desk:visits:1',
    expanded: true,
    placeholder: 'Search appointments…',
    search: (r) => [r.name, r.service, r.clinician, r.date, r.stage].join(' '),
    presets: [
      ['All appointments'],
      ['Today', { field: 'date', operator: 'eq', values: ['2027-06-14'] }],
      ['Upcoming', { field: 'stage', operator: 'eq', values: ['Booked'] }],
      ['Cancelled', { field: 'stage', operator: 'eq', values: ['Cancelled'] }],
    ],
  });

  const patients = useRecordViews(people, directory, {
    scope: 'willow:front-desk:patients:1',
    expanded: true,
    placeholder: 'Search patients…',
    search: (p) => p.name + ' ' + p.email,
    presets: [
      ['All patients'],
      ['First visit', { field: 'visits', operator: 'eq', values: ['0'] }],
    ],
  });

  function contact(row: Contact) {
    return (
      <button
        className="font-medium hover:underline"
        onClick={() => profile(row.id)}
      >
        {row.name}
      </button>
    );
  }

  return {
    appointments: (
      <DataTable
        caption="Appointments"
        layout="auto"
        toolbar={appointments.toolbar}
        empty={appointments.empty('appointments')}
        data={appointments.rows}
        getRowId={(r) => r.id}
        onRowClick={(r) => inspect(r.id)}
        preferences={{ defaults: { columnPinning: { left: ['name'] } } }}
        pagination={{ mode: 'client', initialSize: 20 }}
        columns={[
          {
            accessorKey: 'name',
            header: 'Patient',
            cell: ({ row }) => (
              <button
                className="font-medium hover:underline"
                onClick={() => inspect(row.original.id)}
              >
                {row.original.name}
              </button>
            ),
          },
          { accessorKey: 'date', header: 'Date' },
          { accessorKey: 'time', header: 'Time' },
          { accessorKey: 'service', header: 'Visit type' },
          { accessorKey: 'clinician', header: 'Clinician' },
          {
            accessorKey: 'stage',
            header: 'Status',
            cell: ({ row }) => <Status stage={row.original.stage} />,
          },
        ]}
      />
    ),
    patients: (
      <DataTable
        caption="Patients"
        layout="auto"
        toolbar={patients.toolbar}
        empty={patients.empty('patients')}
        data={patients.rows}
        getRowId={(r) => r.id}
        onRowClick={(r) => profile(r.id)}
        pagination={{ mode: 'client', initialSize: 20 }}
        columns={[
          {
            accessorKey: 'name',
            header: 'Patient',
            cell: ({ row }) => contact(row.original),
          },
          { accessorKey: 'email', header: 'Email' },
          { accessorKey: 'visits', header: 'Completed visits' },
          { accessorKey: 'next', header: 'Next appointment' },
          {
            id: 'profile',
            header: '',
            cell: ({ row }) => (
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={'View ' + row.original.name}
                onClick={() => profile(row.original.id)}
              >
                <ChevronRight />
              </Button>
            ),
          },
        ]}
      />
    ),
    waiting: (
      <DataTable
        caption="Waitlist"
        layout="auto"
        data={waiting.map((id) => people.find((p) => p.id === id)!)}
        getRowId={(r) => r.id}
        controls={false}
        pagination={false}
        columns={[
          {
            accessorKey: 'name',
            header: 'Patient',
            cell: ({ row }) => contact(row.original),
          },
          { accessorKey: 'email', header: 'Email' },
          { accessorKey: 'next', header: 'Next appointment' },
          {
            id: 'book',
            header: '',
            cell: ({ row }) => (
              <Button
                size="sm"
                variant="outline"
                onClick={() => book(row.original.id)}
              >
                <CalendarPlus />
                Book visit
              </Button>
            ),
          },
        ]}
      />
    ),
  };
}

export function PatientQueue({
  stage,
  label,
  daily,
  name,
  inspect,
  showAll,
  limit = 5,
}: {
  stage: Stage;
  label: string;
  daily: Visit[];
  name: (v: Visit) => string;
  inspect: (id: string) => void;
  showAll: () => void;
  limit?: number;
}) {
  const list = daily.filter((v) => v.stage === stage);

  return (
    <section className="min-w-0 space-y-2">
      <h3 className="text-muted-foreground px-1 text-xs font-medium">
        {label} · {list.length}
      </h3>
      {list.length === 0 && (
        <div className="[&_[data-slot=screen-empty]]:py-3 [&_h3]:text-sm">
          <ScreenEmpty title="No patients" icon={Users} />
        </div>
      )}
      {list.slice(0, limit).map((v) => (
        <button
          key={v.id}
          className="hover:bg-muted flex w-full min-w-0 items-center gap-2 rounded-lg p-1.5 text-start"
          onClick={() => inspect(v.id)}
        >
          <span
            className={
              'grid size-9 shrink-0 place-items-center rounded-full text-xs font-medium ' +
              doctor(v.clinician).tone
            }
          >
            {name(v)
              .split(' ')
              .slice(0, 2)
              .map((part) => part[0])
              .join('')}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">
              {name(v)}
            </span>
            <span className="text-muted-foreground block truncate text-xs">
              {time(v.start)} · {doctor(v.clinician).name}
            </span>
          </span>
          <ChevronRight size={15} className="text-muted-foreground shrink-0" />
        </button>
      ))}
      {list.length > limit && (
        <Button variant="link" size="sm" onClick={showAll}>
          All appointments
        </Button>
      )}
    </section>
  );
}
