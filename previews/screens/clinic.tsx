'use client';

import {
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  Clock3,
  HeartPulse,
  ListPlus,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useState } from 'react';

import { type View } from '@kit/calendar/model';
import { MetricCard, MetricGroup } from '@kit/metrics';
import { ActivityItem, ActivityTimeline } from '@kit/timeline';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import { PatientQueue, Status, useRecords } from './clinic/records';
import { Schedule } from './clinic/schedule';
import {
  AppointmentForm,
  clinicians,
  dateLabel,
  dayOf,
  doctor,
  now,
  seed,
  services,
  time,
  today,
  zone,
  type Booking,
  type Patient,
  type Stage,
  type Visit,
} from './clinic/visits';
import { completeDemo } from './demo-completion';
import {
  ScreenEmpty,
  Workspace,
  useSection,
  type WorkspaceOptions,
} from './workspace';

type Panel =
  | { kind: 'form'; draft: Booking }
  | { kind: 'visit' | 'cancel' | 'profile'; id: string };

type Event = { id: string; patient: string; text: string; at: number };

const next: Partial<Record<Stage, [string, Stage]>> = {
  Booked: ['Check in', 'Checked in'],
  'Checked in': ['Start visit', 'In visit'],
  'In visit': ['Complete visit', 'Completed'],
};

export default function Clinic(props: WorkspaceOptions) {
  const [clinic, save] = useState(seed);
  const [panel, show] = useState<Panel>();
  const [selected, choose] = useState<string>(clinicians[0].id);
  const [date, jump] = useState(today);
  const [view, changeView] = useState<View>('day');
  const [events, log] = useState<Event[]>([]);
  const { people, visits, waiting } = clinic;

  const nav = useSection([
    ['Schedule', CalendarDays],
    ['Appointments', ClipboardList],
    ['Patients', Users],
    ['Waitlist', ListPlus, waiting.length],
  ]);

  const sorted = visits.toSorted((a, b) => a.start.localeCompare(b.start));
  const active = sorted.filter((v) => v.stage !== 'Cancelled');
  const daily = active.filter((v) => dayOf(v) === date);

  const arrival =
    date === today && daily.find((v) => v.stage === 'Booked' && v.start >= now);

  const patient = (id: string) => people.find((p) => p.id === id)!;
  const name = (v: Visit) => patient(v.patient).name;
  const close = () => show(undefined);
  const book = (draft: Booking) => show({ kind: 'form', draft });
  const inspect = (id: string) => show({ kind: 'visit', id });
  const profile = (id: string) => show({ kind: 'profile', id });

  const visit =
    panel && (panel.kind === 'visit' || panel.kind === 'cancel')
      ? visits.find((v) => v.id === panel.id)
      : undefined;

  const person = panel?.kind === 'profile' ? patient(panel.id) : undefined;

  const entries = sorted.map((v) => ({
    ...v,
    name: name(v),
    date: dayOf(v),
    time: time(v.start),
    clinician: doctor(v.clinician).name,
  }));

  const directory = people.map((p) => {
    const appointments = active.filter((v) => v.patient === p.id);
    const upcoming = appointments.find((v) => v.stage === 'Booked');

    return {
      ...p,
      visits: appointments.filter((v) => v.stage === 'Completed').length,
      next: upcoming ? dayOf(upcoming) + ' · ' + time(upcoming.start) : '—',
    };
  });

  const records = useRecords(
    entries,
    directory,
    waiting,
    inspect,
    profile,
    (id) => book({ patient: id }),
  );

  const record = (id: string, text: string) => {
    const item = { id: crypto.randomUUID(), patient: id, text, at: Date.now() };
    log((list) => [item, ...list]);
  };

  function commit(target: Patient, item?: Visit) {
    const people = clinic.people.some((p) => p.id === target.id)
      ? clinic.people
      : [...clinic.people, target];

    if (!item) {
      save({ ...clinic, people, waiting: [...waiting, target.id] });
      record(target.id, 'added to the waitlist');
      nav.go('Waitlist');
      close();
      return;
    }

    const moved = visits.some((v) => v.id === item.id);

    save({
      people,
      visits: [...visits.filter((v) => v.id !== item.id), item],
      waiting: moved ? waiting : waiting.filter((id) => id !== target.id),
    });

    record(
      target.id,
      (moved ? 'rescheduled' : 'booked') +
        ' the ' +
        item.service.toLowerCase() +
        ' with ' +
        doctor(item.clinician).name +
        ' for ' +
        dayOf(item) +
        ' at ' +
        time(item.start),
    );

    choose(item.clinician);
    jump(dayOf(item));
    changeView('day');
    nav.go('Schedule');
    inspect(item.id);
  }

  function progress(v: Visit, stage: Stage) {
    if (stage === 'Checked in') {
      choose(v.clinician);
      completeDemo();
    }

    save({
      ...clinic,
      visits: visits.map((item) =>
        item.id === v.id ? { ...item, stage } : item,
      ),
    });

    record(
      v.patient,
      'updated ' + dayOf(v) + ' at ' + time(v.start) + ' to ' + stage,
    );

    close();
  }

  function actions(v: Visit) {
    const transition = next[v.stage];

    const conflict =
      v.stage === 'Checked in' &&
      active.some(
        (r) =>
          (r.clinician === v.clinician || r.patient === v.patient) &&
          r.stage === 'In visit',
      );

    return (
      <>
        {transition && dayOf(v) === today && (
          <Button
            disabled={conflict}
            onClick={() => progress(v, transition[1])}
          >
            <Check />
            {transition[0]}
          </Button>
        )}
        {v.stage === 'Checked in' && (
          <Button variant="outline" onClick={() => progress(v, 'Booked')}>
            Undo check-in
          </Button>
        )}
        {v.stage === 'Booked' && (
          <>
            <Button variant="outline" onClick={() => book({ visit: v })}>
              Reschedule
            </Button>
            <Button
              variant="ghost"
              onClick={() => show({ kind: 'cancel', id: v.id })}
            >
              Cancel appointment
            </Button>
          </>
        )}
        {conflict && (
          <p className="text-muted-foreground w-full text-xs">
            This clinician or patient is already in a visit. Complete it first.
          </p>
        )}
      </>
    );
  }

  const queue = { daily, name, inspect, showAll: () => nav.go('Appointments') };

  return (
    <Workspace
      {...props}
      {...nav}
      name="Willow Clinic"
      logo={
        <span className="grid size-6 place-items-center rounded-md bg-rose-600 text-white">
          <HeartPulse size={17} />
        </span>
      }
      notifications={[
        [
          'Waitlist',
          'Appointment requests',
          'Review patients waiting for an opening.',
        ],
        [
          'Schedule',
          'Morning handover',
          'Check today’s arrivals and clinician schedules.',
        ],
      ]}
      records={{
        label: 'Patients',
        items: people.map((p) => ({
          id: p.id,
          title: p.name,
          description: p.email,
        })),
        open: profile,
      }}
    >
      <div className="@container space-y-4 px-3 pb-6 sm:px-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {nav.page === 'Schedule' ? 'Clinic schedule' : nav.page}
            </h1>
            <p className="text-muted-foreground mt-1 text-xs">
              Willow Clinic · London · Demo clock {dateLabel(today)},{' '}
              {time(now)}
            </p>
          </div>
          {nav.page === 'Waitlist' ? (
            <Button onClick={() => book({ waitlist: true })}>
              <ListPlus />
              Add to waitlist
            </Button>
          ) : (
            <Button onClick={() => book({ clinician: selected })}>
              <CalendarPlus />
              New appointment
            </Button>
          )}
        </header>
        {nav.page === 'Schedule' && (
          <>
            <MetricGroup compact borderless separators minWidth={132}>
              <MetricCard
                label="Appointments"
                value={daily.length}
                icon={<CalendarDays size={15} />}
              />
              <MetricCard
                label="Checked in"
                value={daily.filter((v) => v.stage === 'Checked in').length}
                icon={<Clock3 size={15} className="text-amber-500" />}
              />
              <MetricCard
                label="In visit"
                value={daily.filter((v) => v.stage === 'In visit').length}
                icon={<Stethoscope size={15} className="text-violet-500" />}
              />
              <MetricCard
                label="Completed"
                value={daily.filter((v) => v.stage === 'Completed').length}
                icon={<CheckCheck size={15} className="text-emerald-500" />}
              />
            </MetricGroup>
            {arrival && (
              <Button
                variant="outline"
                className="h-auto w-full flex-wrap justify-start gap-x-2 gap-y-1 border-rose-500/20 bg-rose-500/5 py-2 text-start text-xs sm:text-sm"
                onClick={() => inspect(arrival.id)}
              >
                <Clock3 className="text-rose-600 dark:text-rose-400" />
                Next arrival · {time(arrival.start)}
                <span className="font-semibold">{name(arrival)}</span>
                <span className="text-muted-foreground hidden sm:inline">
                  {arrival.service} · {doctor(arrival.clinician).name}
                </span>
                <ChevronRight className="ms-auto" />
              </Button>
            )}
            <div className="grid min-w-0 items-start gap-4 @min-[920px]:grid-cols-[minmax(0,1fr)_16rem]">
              <Schedule
                active={active}
                name={name}
                view={view}
                changeView={changeView}
                date={date}
                jump={jump}
                book={book}
                inspect={inspect}
                selected={selected}
                choose={choose}
              />
              <aside className="bg-card rounded-xl border p-3">
                <h2 className="flex items-center justify-between gap-2 px-1 pt-1 text-base font-semibold tracking-tight">
                  Patient flow
                  <span className="text-muted-foreground text-xs font-normal">
                    {date === today ? 'Today' : date.slice(5)}
                  </span>
                </h2>
                <div className="my-4 space-y-4">
                  {date === today && (
                    <PatientQueue
                      {...queue}
                      stage="Checked in"
                      label="Waiting room"
                    />
                  )}
                  {date === today && (
                    <PatientQueue
                      {...queue}
                      stage="In visit"
                      label="In consultation"
                    />
                  )}
                  <PatientQueue
                    {...queue}
                    stage="Booked"
                    label="Upcoming"
                    limit={3}
                  />
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => nav.go('Waitlist')}
                >
                  <ListPlus />
                  Waitlist · {waiting.length}
                  <ChevronRight className="ms-auto" />
                </Button>
              </aside>
            </div>
          </>
        )}
        {nav.page === 'Appointments' && records.appointments}
        {nav.page === 'Patients' && records.patients}
        {nav.page === 'Waitlist' && (
          <>
            <p className="text-muted-foreground text-sm">
              Patients are listed in request order. Confirming an appointment
              removes the patient from this list.
            </p>
            {waiting.length ? (
              records.waiting
            ) : (
              <ScreenEmpty
                icon={ListPlus}
                title="The waitlist is empty"
                description="Add a patient who needs an earlier appointment."
                action={{
                  label: 'Add patient to waitlist',
                  onClick: () => book({ waitlist: true }),
                }}
              />
            )}
          </>
        )}
      </div>
      <Dialog
        open={!!panel}
        onOpenChange={(value) => {
          if (!value) close();
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          {panel?.kind === 'form' && (
            <AppointmentForm
              draft={panel.draft}
              date={date < today ? today : date}
              people={people}
              visits={visits}
              waiting={waiting}
              close={close}
              commit={commit}
            />
          )}
          {visit && panel?.kind === 'cancel' && (
            <>
              <DialogTitle>Cancel appointment?</DialogTitle>
              <p className="text-sm wrap-anywhere">
                {name(visit)} · {dateLabel(dayOf(visit))} at {time(visit.start)}
                . This will release the slot.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => inspect(visit.id)}>
                  Keep appointment
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => progress(visit, 'Cancelled')}
                >
                  Confirm cancellation
                </Button>
              </div>
            </>
          )}
          {visit && panel?.kind === 'visit' && (
            <>
              <DialogTitle className="pe-6 wrap-anywhere">
                {name(visit)}
              </DialogTitle>
              <div className="space-y-3 text-sm">
                <Status stage={visit.stage} />
                <p className="font-medium">
                  {dateLabel(dayOf(visit))} · {time(visit.start)} –{' '}
                  {time(visit.end)}
                </p>
                <p>
                  {doctor(visit.clinician).name} · {visit.service} ·{' '}
                  {services[visit.service]} min
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => profile(visit.patient)}
                >
                  Patient profile
                  <ChevronRight />
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">{actions(visit)}</div>
            </>
          )}
          {person && (
            <>
              <DialogTitle className="pe-5 wrap-anywhere">
                {person.name}
              </DialogTitle>
              <p className="text-muted-foreground text-sm wrap-anywhere">
                {person.email}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => book({ patient: person.id })}>
                  Book appointment
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const remove = waiting.includes(person.id);

                    save({
                      ...clinic,
                      waiting: remove
                        ? waiting.filter((id) => id !== person.id)
                        : [...waiting, person.id],
                    });

                    record(
                      person.id,
                      remove
                        ? 'removed from the waitlist'
                        : 'added to the waitlist',
                    );
                  }}
                >
                  {waiting.includes(person.id)
                    ? 'Remove from waitlist'
                    : 'Add to waitlist'}
                </Button>
              </div>
              <h3 className="text-sm font-semibold">Appointments</h3>
              {sorted
                .filter((v) => v.patient === person.id)
                .map((v) => (
                  <button
                    key={v.id}
                    className="hover:bg-muted flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-start text-sm"
                    onClick={() => inspect(v.id)}
                  >
                    <span>
                      {dateLabel(dayOf(v))} · {time(v.start)}
                      <span className="text-muted-foreground block text-xs">
                        {v.service} · {doctor(v.clinician).name}
                      </span>
                    </span>
                    <Status stage={v.stage} />
                  </button>
                ))}
              {!sorted.some((v) => v.patient === person.id) && (
                <ScreenEmpty
                  icon={CalendarDays}
                  title="No appointments yet"
                  description="Booked visits will appear here."
                />
              )}
              {events.some((e) => e.patient === person.id) && (
                <ActivityTimeline
                  items={events.filter((e) => e.patient === person.id)}
                  getId={(e) => e.id}
                  getTimestamp={(e) => e.at}
                  now={Date.now()}
                  timeZone={zone}
                  renderItem={(e) => (
                    <ActivityItem
                      actor={{ kind: 'person', name: 'Front desk' }}
                      timestamp={e.at}
                    >
                      {e.text}
                    </ActivityItem>
                  )}
                />
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </Workspace>
  );
}
