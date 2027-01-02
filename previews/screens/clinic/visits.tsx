'use client';

import { CalendarPlus, UserRoundPlus } from 'lucide-react';
import { useState } from 'react';

import { TimeSlotPicker, type Slot } from '@kit/calendar/booking';
import {
  civil,
  clock,
  formatDay,
  iso,
  resolveLocal,
  slotsForDay,
  weekday,
  zoned,
} from '@kit/calendar/model';
import { EntityPicker, entityOption } from '@kit/entity-picker';
import { Button } from '@kit/ui/button';
import { DialogTitle } from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kit/ui/select';

export const today = '2027-06-14';
export const zone = 'Europe/London';
export const now = resolveLocal(today + 'T10:15', zone);
export const clinicians = [
  {
    id: 'maya',
    name: 'Dr Maya Patel',
    initials: 'MP',
    tone: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    color: 'accent',
  },
  {
    id: 'ben',
    name: 'Dr Ben Ellis',
    initials: 'BE',
    tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    color: 'positive',
  },
  {
    id: 'lina',
    name: 'Dr Lina Chen',
    initials: 'LC',
    tone: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
    color: 'warning',
  },
] as const;

export const services = {
  Consultation: 60,
  'Follow-up': 30,
  'Annual review': 60,
  'Video visit': 30,
};
type Service = keyof typeof services;
export type Patient = { id: string; name: string; email: string };
export type Stage =
  | 'Booked'
  | 'Checked in'
  | 'In visit'
  | 'Completed'
  | 'Cancelled';
export type Visit = {
  id: string;
  patient: string;
  clinician: string;
  service: Service;
  stage: Stage;
  start: string;
  end: string;
};
export type Booking = {
  visit?: Visit;
  patient?: string;
  clinician?: string;
  start?: string;
  waitlist?: boolean;
};

export const doctor = (id: string) => clinicians.find((c) => c.id === id)!;
export const time = (start: string) => clock(start, zone, 'en-GB');
export const dayOf = (v: Visit) => civil(v.start, zone);
export const dateLabel = (date: string) =>
  formatDay(date, 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

export function seed() {
  const people = [
    'Amelia Woods',
    'Omar Reed',
    'Faye Collins',
    'Noah Hayes',
    'Sofia James',
    'Ravi Shah',
    'Anna Lewis',
    'Leo Martin',
    'Mia Blake',
    'Eli Mason',
    'Ruby Hall',
    'Alex River',
    'Isla King',
    'Oscar Scott',
    'Hana Park',
    'Theo Stone',
    'Ivy Green',
    'James Lee',
    'Eva Silva',
    'Sam Carter',
    'Ada Bell',
    'Miles Dean',
    'Lily Roy',
    'Toby Clark',
  ].map((name, i) => ({
    id: 'p' + i,
    name,
    email: name.toLowerCase().replace(' ', '.') + '@example.com',
  }));

  const layout: Array<[number, string, Service, Stage]> = [
    [0, '08:30', 'Follow-up', 'Completed'],
    [1, '08:30', 'Consultation', 'Completed'],
    [2, '09:00', 'Annual review', 'Completed'],
    [0, '09:00', 'Consultation', 'Completed'],
    [1, '09:30', 'Video visit', 'Completed'],
    [0, '10:00', 'Annual review', 'In visit'],
    [1, '10:00', 'Follow-up', 'In visit'],
    [2, '10:30', 'Consultation', 'Checked in'],
    [1, '10:30', 'Consultation', 'Checked in'],
    [0, '11:00', 'Follow-up', 'Booked'],
    [1, '11:30', 'Video visit', 'Booked'],
    [2, '11:30', 'Annual review', 'Booked'],
    [0, '13:00', 'Consultation', 'Booked'],
    [1, '13:30', 'Follow-up', 'Booked'],
    [2, '13:00', 'Annual review', 'Booked'],
    [2, '14:30', 'Video visit', 'Booked'],
    [0, '15:00', 'Follow-up', 'Booked'],
    [1, '15:00', 'Consultation', 'Booked'],
    [2, '16:00', 'Consultation', 'Booked'],
  ];

  const visits: Visit[] = layout.map(([index, at, service, stage], i) => {
    const start = resolveLocal(today + 'T' + at, zone);

    return {
      id: 'v' + i,
      patient: people[i]!.id,
      clinician: clinicians[index]!.id,
      service,
      stage,
      start,
      end: iso(Date.parse(start) + services[service] * 60000),
    };
  });

  return { people, visits, waiting: ['p19', 'p20', 'p21'] };
}

export function working(start: string) {
  const local = zoned(start, zone);
  const minutes = local.hour * 60 + local.minute;

  return (
    local.dayOfWeek <= 5 &&
    minutes >= 510 &&
    minutes < 1020 &&
    !(minutes >= 750 && minutes < 780)
  );
}

// The clinic publishes half-hour starts. A longer visit needs every block.
export function openings(
  visits: Visit[],
  date: string,
  clinician: string,
  patient: string,
  service: Service,
  editing?: Visit,
): Slot[] {
  if (date < today || weekday(date) > 5) return [];

  const blocks = slotsForDay(date, zone, 30, [8, 17]);
  const length = services[service] / 30;

  const relevant = visits.filter(
    (v) =>
      v.id !== editing?.id &&
      v.stage !== 'Cancelled' &&
      (v.clinician === clinician || v.patient === patient),
  );

  return blocks.flatMap((block, i) => {
    const end = blocks[i + length - 1]?.end;

    if (
      !end ||
      block.id < now ||
      !blocks.slice(i, i + length).every((b) => working(b.id))
    )
      return [];

    if (
      editing?.start === block.id &&
      editing.clinician === clinician &&
      editing.service === service
    )
      return [];

    if (
      relevant.some(
        (v) => Date.parse(v.start) < end && Date.parse(v.end) > block.start,
      )
    )
      return [];

    return [{ startsAt: block.id, endsAt: iso(end), resourceIds: [clinician] }];
  });
}

export function AppointmentForm({
  draft,
  visits,
  people,
  waiting,
  date,
  commit,
  close,
}: {
  draft: Booking;
  visits: Visit[];
  people: Patient[];
  waiting: string[];
  date: string;
  commit: (patient: Patient, visit?: Visit) => void;
  close: () => void;
}) {
  const previous = draft.visit;
  const [day, setDay] = useState(previous ? dayOf(previous) : date);

  const [clinician, pick] = useState(
    previous?.clinician ?? draft.clinician ?? clinicians[0].id,
  );

  const [service, choose] = useState<Service>(previous?.service ?? 'Follow-up');
  const [patient, select] = useState(previous?.patient ?? draft.patient ?? '');
  const [creating, create] = useState(false);
  const [name, rename] = useState('');
  const [email, address] = useState('');
  const [start, setStart] = useState(draft.start);
  const [error, warn] = useState('');
  const [review, confirm] = useState(false);
  const person = people.find((p) => p.id === patient);

  const slots = openings(
    visits,
    day,
    clinician,
    creating ? '' : patient,
    service,
    previous,
  );

  const selected = slots.find((s) => s.startsAt === start);
  const waitingOnly = draft.waitlist;
  const title = previous ? 'Reschedule appointment' : 'New appointment';
  const action = previous ? 'Confirm reschedule' : 'Confirm appointment';

  function submit() {
    warn('');
    let target = person;

    if (creating) {
      if (!name.trim() || !email.trim())
        return warn('Enter the patient name and email.');

      if (
        people.some((p) => p.email.toLowerCase() === email.trim().toLowerCase())
      )
        return warn(
          'That email is already registered. Select the existing patient.',
        );

      target = {
        id: crypto.randomUUID(),
        name: name.trim(),
        email: email.trim(),
      };
    }

    if (!target) return warn('Choose a patient.');

    if (waitingOnly) {
      if (waiting.includes(target.id))
        return warn('This patient is already on the waitlist.');

      return commit(target);
    }

    if (!selected) return warn('Choose an available time.');
    if (!review) return confirm(true);

    commit(target, {
      id: previous?.id ?? crypto.randomUUID(),
      patient: target.id,
      clinician,
      service,
      stage: 'Booked',
      start: selected.startsAt,
      end: selected.endsAt,
    });
  }

  return (
    <form
      className="grid min-w-0 gap-5 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <DialogTitle>{waitingOnly ? 'Add to waitlist' : title}</DialogTitle>
      {review && selected ? (
        <div className="space-y-3 rounded-xl border p-4">
          <p className="text-base font-medium wrap-anywhere">
            {creating ? name : person?.name}
          </p>
          <p>
            {service} · {doctor(clinician).name}
          </p>
          {previous && (
            <p className="text-muted-foreground line-through">
              {dateLabel(dayOf(previous))} · {time(previous.start)} –{' '}
              {time(previous.end)}
            </p>
          )}
          <p className="font-medium">
            {dateLabel(day)} · {time(selected.startsAt)} –{' '}
            {time(selected.endsAt)}
          </p>
          <p className="text-muted-foreground text-xs">
            London time · {services[service]} minutes
          </p>
        </div>
      ) : (
        <>
          {previous || draft.patient ? (
            <p className="font-medium wrap-anywhere">{person?.name}</p>
          ) : (
            <div className="grid min-w-0 gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">Patient</span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    create(!creating);
                    warn('');
                  }}
                >
                  <UserRoundPlus />
                  {creating ? 'Existing patient' : 'New patient'}
                </Button>
              </div>
              {creating ? (
                <>
                  <Input
                    required
                    aria-label="Patient name"
                    placeholder="Full name"
                    maxLength={80}
                    value={name}
                    onChange={(e) => rename(e.target.value)}
                  />
                  <Input
                    required
                    type="email"
                    aria-label="Patient email"
                    placeholder="Email address"
                    maxLength={150}
                    value={email}
                    onChange={(e) => address(e.target.value)}
                  />
                  <p className="text-muted-foreground text-xs">
                    Demo only. Use fictional details.
                  </p>
                </>
              ) : (
                <EntityPicker
                  {...entityOption}
                  label="Patient"
                  placeholder="Find patient"
                  options={people.map((p) => ({
                    id: p.id,
                    label: p.name,
                    description: p.email,
                  }))}
                  value={patient || null}
                  onChange={(id) => {
                    select(id ?? '');
                    warn('');
                  }}
                />
              )}
            </div>
          )}
          {!waitingOnly && (
            <>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <div className="grid min-w-0 gap-1.5">
                  <span>Clinician</span>
                  <Select
                    value={clinician}
                    items={clinicians.map((c) => ({
                      value: c.id,
                      label: c.name,
                    }))}
                    onValueChange={(v) => {
                      if (v) {
                        pick(v);
                        setStart(undefined);
                      }
                    }}
                  >
                    <SelectTrigger className="w-full" aria-label="Clinician">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {clinicians.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid min-w-0 gap-1.5">
                  <span>Visit type</span>
                  <Select
                    items={Object.entries(services).map(([value, n]) => ({
                      value,
                      label: value + ' · ' + n + ' min',
                    }))}
                    value={service}
                    onValueChange={(v) => {
                      if (v && Object.hasOwn(services, v)) choose(v as Service);
                    }}
                  >
                    <SelectTrigger className="w-full" aria-label="Visit type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(services).map(([s, n]) => (
                        <SelectItem key={s} value={s}>
                          {s} · {n} min
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <label className="grid min-w-0 gap-1.5">
                Appointment date
                <Input
                  type="date"
                  min={today}
                  max="2099-12-31"
                  required
                  defaultValue={day}
                  onChange={(e) => {
                    setDay(e.target.validity.valid ? e.target.value : '');
                    setStart(undefined);
                  }}
                />
              </label>
              {start && !selected && (
                <p role="status" className="text-muted-foreground text-xs">
                  {time(start)} is unavailable for this patient or visit length.
                  Choose another time.
                </p>
              )}
              <TimeSlotPicker
                slots={slots}
                value={selected}
                date={day}
                timeZone={zone}
                locale="en-GB"
                onChange={(s) => {
                  setStart(s.startsAt);
                  warn('');
                }}
              />
            </>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          type="button"
          onClick={() => (review ? confirm(false) : close())}
        >
          {review ? 'Back' : 'Cancel'}
        </Button>
        <Button type="submit" disabled={!waitingOnly && !selected}>
          <CalendarPlus />
          {waitingOnly && 'Join waitlist'}
          {!waitingOnly && (review ? action : 'Review appointment')}
        </Button>
      </div>
    </form>
  );
}
