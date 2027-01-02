'use client';

import {
  CalendarDays,
  CalendarPlus,
  Clock3,
  DoorOpen,
  ListChecks,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import {
  BookingWidget,
  slotKey,
  type BookingAdapter,
  type MutationResult,
  type Reservation,
  type Slot,
} from '@kit/calendar/booking';
import {
  addDays,
  bounds,
  civil,
  clock,
  iso,
  range,
  type View,
  slotsForDay,
  validSchedule,
  weekday,
  weekdays,
  zoned,
} from '@kit/calendar/model';
import {
  AvailabilityEditor,
  ResourceCalendar,
  ScheduleOverrides,
  type Schedule,
} from '@kit/calendar/scheduling';
import { MetricCard, MetricGroup } from '@kit/metrics';
import { Button } from '@kit/ui/button';
import { Checkbox } from '@kit/ui/checkbox';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import { useReservations } from './booking/reservations';
import { RoomPicker, RoomSummary, rooms } from './booking/rooms';
import { completeDemo } from './demo-completion';
import { Workspace, useSection, type WorkspaceOptions } from './workspace';

const today = '2027-06-14';

type GuestBooking = Reservation & { email?: string; reason?: string };

const initialHours: Schedule = {
  timeZone: 'Europe/London',
  rules: weekdays
    .slice(0, 5)
    .map((weekday) => ({ weekday, start: '09:00', end: '18:00' })),
  overrides: [],
};

function openings(date: string, schedule: Schedule) {
  if (date < today) return [];

  const ranges =
    schedule.overrides.find((o) => o.date === date)?.intervals ??
    schedule.rules.filter((r) => r.weekday === weekday(date));

  return slotsForDay(date, schedule.timeZone, 60).filter(
    ({ id, end, start }) => {
      const local = zoned(id, schedule.timeZone);
      const time = local.toPlainTime().toString({ smallestUnit: 'minute' });
      const finish = String(local.hour + 1).padStart(2, '0') + ':00';

      return (
        local.minute === 0 &&
        end - start === 3600000 &&
        local.offset === zoned(iso(end - 1), schedule.timeZone).offset &&
        ranges.some((r) => r.start <= time && r.end >= finish)
      );
    },
  );
}

function roomFor(id?: string) {
  return rooms.find((room) => room.id === id)!;
}

function reserve(
  id: string,
  name: string,
  roomId: string,
  startsAt: string,
): Reservation {
  return {
    id,
    participants: [name],
    serviceId: roomId,
    service: roomFor(roomId).name,
    resources: [roomFor(roomId).description],
    location: 'Harbour House',
    version: 1,
    status: 'confirmed',
    seats: 1,
    startsAt,
    endsAt: iso(Date.parse(startsAt) + 3600000),
    actions: ['reschedule', 'cancel'],
    serverNow: new Date().toISOString(),
  };
}

function seed() {
  const guests: Array<[string, string, number]> = [
    ['Lena Ortiz', 'cove', 9],
    ['Jay Park', 'pier', 10],
    ['Olivia Reed', 'loft', 9],
    ['Theo Webb', 'cove', 11],
    ['Maya Lin', 'pier', 12],
    ['Alex Morgan', 'loft', 11],
    ['Eva Stone', 'cove', 13],
    ['Nora Chen', 'pier', 14],
    ['Jon Bell', 'loft', 15],
    ['Daniel Kim', 'cove', 16],
    ['Rosa Hall', 'loft', 17],
    ['Ana Costa', 'loft', 14],
  ];

  const slots = openings(today, initialHours);

  return guests.map(([guest, id, hour], i) =>
    reserve('room-' + i, guest, id, slots[hour - 9]!.id),
  );
}

function occupied(
  rows: Reservation[],
  room: string,
  { start, end }: { start: number; end: number },
) {
  return rows.some(
    (r) =>
      r.status === 'confirmed' &&
      r.serviceId === room &&
      Date.parse(r.startsAt) < end &&
      Date.parse(r.endsAt) > start,
  );
}

// Simulated inventory for one workspace. Recheck the exact slot on every write.
function inventory(
  rows: Reservation[],
  hours: Schedule,
  receipts: Map<string, MutationResult>,
) {
  function available(date: string, roomId: string): Slot[] {
    return openings(date, hours)
      .filter((slot) => !occupied(rows, roomId, slot))
      .map((s) => ({
        startsAt: s.id,
        endsAt: iso(s.end),
        resourceIds: [roomId],
      }));
  }

  function slotsFor(
    service: string,
    from: string,
    to: string,
    timeZone: string,
  ) {
    const slots: Slot[] = [];
    const first = civil(iso(bounds(from, timeZone).start), hours.timeZone);
    const last = civil(iso(bounds(to, timeZone).end - 1), hours.timeZone);

    for (let day = first; day <= last; day = addDays(day, 1)) {
      for (const slot of available(day, service)) {
        const local = civil(slot.startsAt, timeZone);
        if (local >= from && local <= to) slots.push(slot);
      }
    }

    return slots;
  }

  const adapter: BookingAdapter = {
    async list({ service, from, to, timeZone, bookingId }, signal) {
      signal.throwIfAborted();
      const slots = slotsFor(service, from, to, timeZone);
      const current = rows.find((r) => r.id === bookingId);
      return { slots, ...(current && { bookingVersion: current.version }) };
    },
    async write(command) {
      const prior = receipts.get(command.key);
      if (prior) return prior;

      const record =
        'id' in command ? rows.find((r) => r.id === command.id) : undefined;

      if (
        'id' in command &&
        (!record ||
          record.version !== command.version ||
          !record.actions.includes(command.action))
      )
        return {
          ok: false,
          message: 'This booking changed. Reopen the reservation.',
        };

      let booking: GuestBooking;

      if (command.action === 'cancel' && record) {
        booking = {
          ...record,
          version: record.version + 1,
          status: 'cancelled',
          ...(command.reason && { reason: command.reason }),
          actions: [],
        };
      } else if (
        command.action === 'create' ||
        command.action === 'reschedule'
      ) {
        const room =
          command.action === 'create' ? command.service : record!.serviceId!;

        const { slot } = command;

        const valid = available(
          civil(slot.startsAt, hours.timeZone),
          room,
        ).some((s) => slotKey(s) === slotKey(slot));

        if (!valid)
          return {
            ok: false,
            conflict: true,
            message: 'This time is unavailable.',
          };

        if (command.action === 'create') {
          if (
            !roomFor(room) ||
            command.seats !== 1 ||
            !command.name.trim() ||
            !command.email.trim()
          )
            return { ok: false, message: 'Review your guest details.' };

          booking = {
            ...reserve(command.key, command.name, room, slot.startsAt),
            email: command.email,
          };
        } else {
          booking = {
            ...record!,
            version: record!.version + 1,
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
          };
        }
      } else return { ok: false, denied: true, message: 'Unavailable action.' };

      const result: MutationResult = { ok: true, booking };
      receipts.set(command.key, result);
      return result;
    },
    async reconcile({ key }) {
      return receipts.get(key) ?? 'unknown';
    },
  };

  return { adapter, slotsFor };
}

export default function Booking(props: WorkspaceOptions) {
  const [records, save] = useState(seed);
  const [hours, setHours] = useState(initialHours);
  const [draft, edit] = useState(initialHours);
  const [view, switchView] = useState<View>('day');
  const [date, jump] = useState(today);
  const [room, pick] = useState<string>(rooms[0].id);
  const [sample, setSample] = useState(true);
  const [highlight, highlightBooking] = useState('');
  const [viewerZone, changeZone] = useState<string>();
  const zone = viewerZone ?? hours.timeZone;
  const [selected, inspect] = useState('');
  const reservations = useReservations(records, hours.timeZone, inspect);
  const [receipts] = useState(() => new Map<string, MutationResult>());

  const { adapter, slotsFor } = useMemo(
    () => inventory(records, hours, receipts),
    [records, hours, receipts],
  );

  const active = records.filter((r) => r.status === 'confirmed');
  const current = records.find((r) => r.id === selected);
  const recent = active.find((r) => r.id === highlight);
  const { days } = range(date, view);

  const visible = active.filter((r) =>
    days.includes(civil(r.startsAt, hours.timeZone)),
  );

  const slots = days.flatMap((day) => openings(day, hours));

  const remaining = rooms.reduce(
    (count, room) =>
      count + slots.filter((slot) => !occupied(active, room.id, slot)).length,
    0,
  );

  const visibleHours = [
    ...slots.map((s) => s.id),
    ...visible.map((r) => r.startsAt),
  ].map((t) => zoned(t, hours.timeZone).hour);

  const nav = useSection([
    ['Room calendar', CalendarDays],
    ['New booking', CalendarPlus],
    ['Reservations', ListChecks, active.length],
    ['Opening hours', Clock3],
  ]);

  function booked(record: Reservation) {
    if (record.status === 'confirmed' && record.version === 1) {
      completeDemo();
      highlightBooking(record.id);
    }

    save((rows) => [record, ...rows.filter((r) => r.id !== record.id)]);
    if (current) jump(civil(record.startsAt, hours.timeZone));
  }

  function viewSchedule() {
    inspect('');
    nav.go('Room calendar');
  }

  function widget(record?: Reservation) {
    const service = roomFor(record?.serviceId ?? room);

    return (
      <BookingWidget
        className="@max-4xl:data-[stage=choose]:[&_[data-slot=booking-summary]]:px-3! @max-4xl:data-[stage=choose]:[&_[data-slot=booking-summary]]:py-2! @max-4xl:data-[stage=choose]:[&_[data-slot=booking-summary]+div]:p-3! @max-4xl:data-[stage=choose]:[&_[data-slot=booking-summary]>:first-child]:hidden @max-4xl:data-[stage=choose]:[&_h3]:sr-only"
        adapter={adapter}
        service={service}
        policy={<RoomSummary room={service} />}
        scope={'harbour:desk:1:' + (record?.id ?? room + ':' + sample)}
        {...(sample &&
          !record && {
            attendee: { name: 'Jamie Woods', email: 'jamie@example.com' },
          })}
        {...(record
          ? { initial: record }
          : { onDateChange: jump, onTimeZoneChange: changeZone })}
        date={record ? civil(record.startsAt, hours.timeZone) : date}
        timeZone={record ? hours.timeZone : zone}
        locale="en-GB"
        getResourceLabel={(id) => roomFor(id).name}
        onBooked={booked}
        details={(b: GuestBooking) => (
          <>
            {b.email && <span className="text-sm break-all">{b.email}</span>}
            {b.reason && (
              <p className="text-muted-foreground text-sm">
                Cancellation reason · {b.reason}
              </p>
            )}
            <div className="flex flex-wrap gap-2 border-t pt-4">
              <Button
                onClick={() => {
                  switchView('day');
                  jump(civil(b.startsAt, hours.timeZone));
                  viewSchedule();
                }}
              >
                View room calendar
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  inspect('');
                  reservations.reset();
                  nav.go('Reservations');
                }}
              >
                All reservations
              </Button>
            </div>
          </>
        )}
      />
    );
  }

  return (
    <Workspace
      {...props}
      {...nav}
      name="Harbour Rooms"
      logo={
        <span className="grid size-6 place-items-center rounded-md bg-cyan-700 text-white">
          <DoorOpen size={16} />
        </span>
      }
      notifications={[
        ['Room calendar', 'Rooms in use', 'Check today’s room schedule.'],
        ['Opening hours', 'Holidays', 'Check date exceptions.'],
      ]}
      records={{
        label: 'Reservations',
        items: records.map((r) => ({
          id: r.id,
          title: r.participants[0]!,
          description: [
            r.service,
            civil(r.startsAt, hours.timeZone),
            r.status,
          ].join(' · '),
        })),
        open: (id) => {
          nav.go('Reservations');
          inspect(id);
        },
      }}
    >
      <div
        className={
          'group/booking @container px-3 pb-6 sm:px-4 ' +
          (nav.page === 'New booking'
            ? 'mx-auto max-w-[66rem] space-y-2'
            : 'space-y-5')
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold tracking-tight">{nav.page}</h1>
          {nav.page === 'New booking' && (
            <label className="text-muted-foreground flex cursor-pointer items-center gap-2 py-1 text-xs group-has-[[data-stage]:not([data-stage=choose])]/booking:hidden sm:text-sm">
              <Checkbox checked={sample} onCheckedChange={setSample} />
              Use sample guest
            </label>
          )}
          {nav.page !== 'New booking' && (
            <Button onClick={() => nav.go('New booking')}>
              <CalendarPlus />
              New booking
            </Button>
          )}
        </div>
        {nav.page === 'Room calendar' && (
          <>
            <MetricGroup separators borderless compact minWidth={95}>
              <MetricCard
                label="Rooms"
                value={rooms.length}
                description="Harbour House"
              />
              <MetricCard
                label="Bookings"
                value={visible.length}
                description="Confirmed"
              />
              <MetricCard
                label="Open slots"
                value={remaining}
                description="60 minutes each"
              />
            </MetricGroup>
            <ResourceCalendar
              initialHour={
                recent && date === civil(recent.startsAt, hours.timeZone)
                  ? zoned(recent.startsAt, hours.timeZone).hour
                  : 9
              }
              resources={rooms}
              getResource={(r) => ({
                id: r.id,
                label: r.name + ' · ' + r.capacity + ' people',
              })}
              view={view}
              onViewChange={switchView}
              events={active}
              getEvent={(r) => ({
                kind: 'timed',
                start: r.startsAt,
                end: r.endsAt,
                id: r.id,
                title: r.participants[0]!,
                ...(r.id === highlight && { status: 'Just booked' }),
                resources: [r.serviceId!],
                color: roomFor(r.serviceId).color,
              })}
              renderEvent={(r, layout) =>
                r.id === highlight && layout === 'day' ? (
                  <span className="bg-primary text-primary-foreground grid w-full min-w-0 gap-0.5 rounded px-1.5 py-1 text-start">
                    <span className="truncate font-semibold">
                      {r.participants[0]}
                    </span>
                    <span className="text-[11px]">
                      {clock(r.startsAt, hours.timeZone, 'en-GB')} · Booked
                    </span>
                  </span>
                ) : undefined
              }
              date={date}
              onDateChange={jump}
              timeZone={hours.timeZone}
              locale="en-GB"
              today={today}
              now="2027-06-14T07:30:00Z"
              hours={[
                Math.min(9, ...visibleHours),
                Math.max(18, Math.max(...visibleHours) + 1),
              ]}
              working={(s) =>
                slots.some(
                  (o) =>
                    s.start &&
                    o.start <= Date.parse(s.start) &&
                    Date.parse(s.start) < o.end,
                )
              }
              readOnly
              onEventClick={(r) => inspect(r.id)}
            />
          </>
        )}
        {nav.page === 'New booking' && (
          <div className="space-y-3">
            <RoomPicker
              value={room}
              onChange={pick}
              date={date}
              counts={rooms.map((r) => slotsFor(r.id, date, date, zone).length)}
            />
            {widget()}
          </div>
        )}
        {nav.page === 'Reservations' && reservations.table}
        {nav.page === 'Opening hours' && (
          <section className="max-w-3xl space-y-5 rounded-xl border p-5">
            <p className="text-muted-foreground text-sm">
              Each room books for one hour, starting on the hour. Changes apply
              to new reservations and rescheduling. Existing bookings keep their
              times.
            </p>
            <AvailabilityEditor value={draft} onChange={edit} />
            <ScheduleOverrides
              value={draft.overrides}
              onChange={(overrides) => edit({ ...draft, overrides })}
              today={today}
            />
            <div className="flex gap-2">
              <Button
                disabled={!validSchedule(draft) || draft === hours}
                onClick={() => {
                  setHours(draft);
                  viewSchedule();
                }}
              >
                Save hours
              </Button>
              <Button
                variant="outline"
                disabled={draft === hours}
                onClick={() => {
                  edit(hours);
                  viewSchedule();
                }}
              >
                Discard
              </Button>
            </div>
          </section>
        )}
        <Dialog
          open={!!current}
          onOpenChange={(open) => {
            if (!open) inspect('');
          }}
        >
          {current && (
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
              <DialogTitle>
                {current.participants[0]} · {current.service}
              </DialogTitle>
              {widget(current)}
            </DialogContent>
          )}
        </Dialog>
      </div>
    </Workspace>
  );
}
