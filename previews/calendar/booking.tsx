'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { type EventData } from '@kit/calendar';
import {
  BookingWidget,
  useCalendarOverlay,
  useOverlayWeek,
  CalendarOverlay,
  PersonalAgenda,
  type CalendarSource,
  type PersonalEvent,
  BookingDetails,
  BookingHold,
  BookingTypeEditor,
  type ServiceSettings,
  type Service,
  type BookingAdapter,
  type Reservation,
  type Slot,
  type Command,
} from '@kit/calendar/booking';
import {
  validSchedule,
  occurrences,
  bounds,
  startWeek,
  addDays,
  iso,
  formatDay,
  clock,
  civil,
  weekday,
  zoned,
} from '@kit/calendar/model';
import {
  AvailabilityGrid,
  validService,
  AvailabilityEditor,
  RecurrenceEditor,
  ResourceCalendar,
  ScheduleOverrides,
  type Schedule,
  TimeSlotPicker,
  type Recurrence,
} from '@kit/calendar/scheduling';
import { EntityPicker, entityOption } from '@kit/entity-picker';
import { DateTimeInput, PropertyList, Property } from '@kit/properties';
import { ActivityTimeline } from '@kit/timeline';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kit/ui/select';

const date = '2027-01-11';

type Setup = {
  token: string;
  services: Service[];
  resources: { id: string; label: string; capacity: number }[];
  schedule: Schedule & { version: number };
  rules: ServiceSettings;
  serviceVersion: number;
  block: { resourceId: string; startsAt: string; endsAt: string };
};

async function request<T>(
  op: string,
  token?: string,
  data?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch('/api/calendar-demo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op, token, data }),
    signal: signal ?? null,
  });

  if (res.status === 410 && token) {
    window.dispatchEvent(
      new CustomEvent('booking-demo-expired', { detail: token }),
    );
  }

  if (!res.ok) throw Error('Reload the demo session.');
  const payload = await res.json();
  if (payload.error) throw Error(payload.error);
  return payload;
}

function history(b: Reservation) {
  return (
    <>
      <PropertyList density="compact">
        <Property label="Version">{b.version}</Property>
      </PropertyList>
      <ActivityTimeline
        items={(b.history ?? []).map((h) => ({
          id: h.id,
          kind: 'comment' as const,
          createdAt: h.at,
          body: 'Booking ' + h.type,
        }))}
      />
    </>
  );
}

type DemoProps = { scenario: string; widgetOnly?: boolean };
export function BookingDemo({ scenario, widgetOnly }: DemoProps) {
  const [setup, ready] = useState<Setup>();
  const [error, warn] = useState('');
  const [attempt, retry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(12000),
    ]);

    void request<Setup>('init', undefined, undefined, signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        ready(data);

        window.addEventListener(
          'booking-demo-expired',
          (event) => {
            if ((event as CustomEvent).detail === data.token)
              warn('Your booking demo expired.');
          },
          { signal: controller.signal },
        );
      })
      .catch(() => {
        if (!controller.signal.aborted)
          warn('Could not start the booking demo.');
      });

    return () => controller.abort();
  }, [attempt]);

  if (error)
    return (
      <p role="alert" className="p-6 text-center">
        {error}{' '}
        <button
          className="underline"
          onClick={() => {
            ready(undefined);
            warn('');
            retry((v) => v + 1);
          }}
        >
          Start again
        </button>
      </p>
    );

  if (!setup) return <p role="status">Preparing the schedule…</p>;
  if (scenario === 'controls') return <SchedulingControls setup={setup} />;
  if (scenario === 'settings') return <Settings setup={setup} />;
  if (scenario === 'series') return <Series setup={setup} />;

  return (
    <Appointments setup={setup} scenario={scenario} widgetOnly={!!widgetOnly} />
  );
}
// Independent local source. The Booking route never receives calendar IDs or titles.
const myEvents: PersonalEvent[] = [
  {
    calendarId: 'work',
    kind: 'timed',
    title: 'Design review',
    start: '2027-01-11T09:15:00Z',
    end: '2027-01-11T10:00:00Z',
  },
  {
    calendarId: 'home',
    kind: 'timed',
    title: 'School pickup',
    start: '2027-01-11T15:30:00Z',
    end: '2027-01-11T16:15:00Z',
  },
  {
    calendarId: 'work',
    kind: 'timed',
    title: 'Product sync',
    start: '2027-01-12T10:00:00Z',
    end: '2027-01-12T11:00:00Z',
  },
  {
    calendarId: 'home',
    kind: 'timed',
    title: 'Lunch with Sam',
    start: '2027-01-13T12:00:00Z',
    end: '2027-01-13T13:30:00Z',
  },
  {
    calendarId: 'work',
    kind: 'timed',
    title: 'Office hours',
    start: '2027-01-14T14:00:00Z',
    end: '2027-01-14T15:00:00Z',
    busy: false,
  },
  {
    calendarId: 'home',
    kind: 'date',
    title: 'Family trip',
    date: '2027-01-15',
  },
  {
    calendarId: 'work',
    kind: 'timed',
    start: '2027-01-18T09:00:00Z',
    end: '2027-01-18T10:00:00Z',
  },
];

const personalSource: CalendarSource = {
  scope: 'sample-guest',
  calendars: [
    { id: 'work', label: 'Work' },
    { id: 'home', label: 'Personal' },
  ],
  async load({ calendarIds, from, until, timeZone }, signal) {
    const start = bounds(from, timeZone).start;
    const end = bounds(until, timeZone).start;
    signal.throwIfAborted();

    return myEvents.filter(
      (e) =>
        calendarIds.includes(e.calendarId) &&
        (e.kind === 'timed'
          ? Date.parse(e.start) < end && Date.parse(e.end) > start
          : e.date < until &&
            (e.kind === 'date' ? addDays(e.date, 1) : e.until) > from),
    );
  },
};

function Appointments({
  setup,
  scenario,
  widgetOnly,
}: { setup: Setup } & DemoProps) {
  const { token, services, resources, block } = setup;
  const [id, choose] = useState(scenario);
  const [version, update] = useState(0);
  const [day, navigate] = useState(date);
  const [zone, setZone] = useState('UTC');

  const [staffPage, setPage] = useState<{
    key: string;
    events: EventData[];
    slots: Slot[];
    failed?: boolean;
  }>();

  const [booking, receive] = useState<Reservation>();
  const [staff, review] = useState(false);
  const [viewer, changeViewer] = useState(0);
  const [gear, chooseGear] = useState('Standard');
  const [compactAvailable, stock] = useState(true);
  const [sunday, startSunday] = useState(false);

  const [account, setAccount] = useState<'Guest' | 'Prefilled' | 'Signed in'>(
    'Guest',
  );

  const failRead = useRef(false);

  const source = useMemo<CalendarSource>(
    () => ({
      ...personalSource,
      scope: token + ':' + viewer + ':' + account,
      async load(query, signal) {
        const fail = failRead.current;
        failRead.current = false;
        await new Promise((resolve) => setTimeout(resolve, 250));
        if (fail) throw Error('Simulated calendar outage');
        return personalSource.load(query, signal);
      },
    }),
    [token, viewer, account],
  );

  const overlay = useCalendarOverlay(source);
  const [locked, setLocked] = useState(false);
  const [race, compete] = useState(false);
  const [lost, lose] = useState(false);
  const [info, note] = useState('');
  const [filter, setFilter] = useState<string | null>(null);
  const service = services.find((t) => t.id === id)!;
  const studio = scenario === 'studio';
  const clinic = scenario === 'clinic';
  const picks = studio ? ['studio', 'crew', 'second'] : ['sales', 'demo'];

  const lanes = useMemo(
    () => resources.slice(clinic ? 2 : 4, clinic ? 4 : 11),
    [resources, clinic],
  );

  const visible = useMemo(
    () => lanes.filter((r) => !filter || r.id === filter),
    [lanes, filter],
  );

  const adapter = useMemo<BookingAdapter<{ gear: string }>>(
    () => ({
      list: (q, signal) => request('list', token, q, signal),
      async write(input) {
        if (race && 'service' in input) {
          compete(false);
          await request('compete', token, input);
        }

        const op =
          input.action === 'approve' || input.action === 'reject'
            ? 'review'
            : 'write';

        const result = await request<
          Awaited<ReturnType<BookingAdapter['write']>>
        >(op, token, input);

        update((n) => n + 1);

        if (lost) {
          lose(false);
          if (result.ok) throw Error('Simulated lost response');
        }

        return result;
      },
      reconcile: (input) =>
        request(
          input.action === 'approve' || input.action === 'reject'
            ? 'review-check'
            : 'check',
          token,
          input,
        ),
    }),
    [token, race, lost],
  );

  const showStaff = !widgetOnly && (studio || clinic);

  const queryKey = JSON.stringify([
    token,
    version,
    id,
    day,
    zone,
    visible.map((r) => r.id),
  ]);

  const current = staffPage?.key === queryKey ? staffPage : undefined;

  useEffect(() => {
    if (!showStaff) return;
    const c = new AbortController();
    const first = startWeek(day);

    const window = {
      resourceIds: visible.map((r) => r.id),
      from: iso(bounds(first, zone).start),
      to: iso(bounds(addDays(first, 6), zone).end),
    };

    void Promise.all([
      request<EventData[]>('calendar', token, window, c.signal),
      request<{ slots: Slot[] }>(
        'list',
        token,
        { service: id, from: day, to: day, timeZone: zone, seats: 1 },
        c.signal,
      ),
    ])
      .then(([events, result]) => {
        if (!c.signal.aborted)
          setPage({ key: queryKey, events, slots: result.slots });
      })
      .catch(() => {
        if (!c.signal.aborted)
          setPage({ key: queryKey, events: [], slots: [], failed: true });
      });

    return () => c.abort();
  }, [queryKey, showStaff, token, id, day, zone, visible]);

  async function inspect(asStaff = false) {
    if (!booking) return;

    try {
      const latest = await request<Reservation>(
        asStaff ? 'staff-inspect' : 'inspect',
        token,
        booking.id,
      );

      receive(latest);
      review(asStaff);
      update((n) => n + 1);
      note('');
    } catch {
      note('Could not load this booking. Try again.');
    }
  }

  const maintenance: EventData = {
    id: 'maintenance',
    kind: 'timed',
    start: block.startsAt,
    end: block.endsAt,
    title: 'Maintenance',
    resources: [block.resourceId],
    color: 'neutral',
    status: 'Blocked',
  };

  const rows = [
    ...(current?.events ?? []),
    ...(studio ? [maintenance] : []),
  ].filter((e) => e.resources?.some((r) => visible.some((v) => v.id === r)));

  const window = bounds(day, zone);

  const label = (resource: string) =>
    resources.find((r) => r.id === resource)?.label ?? 'Unavailable';

  const group = (r: string) => {
    if (['r2', 'r9', 'r10'].includes(r)) return 'People';
    return ['r3', 'r4', 'r5'].includes(r) ? 'Rooms' : 'Equipment';
  };

  const widget = (
    <BookingWidget<{ gear: string }>
      key={[id, staff, staff ? booking?.status : ''].join('-')}
      service={service}
      {...(!staff ? { overlay } : {})}
      onBusyChange={setLocked}
      onRestart={() => {
        receive(undefined);
        review(false);
      }}
      scope={token + ':' + account}
      weekStart={sunday ? 7 : 1}
      {...(scenario === 'class' &&
        !staff && {
          fields: (
            <label className="grid gap-1.5 font-medium">
              Equipment kit
              <select
                className="bg-background h-10 rounded-md border px-2"
                value={gear}
                onChange={(e) => chooseGear(e.target.value)}
              >
                <option>Standard</option>
                <option>Compact</option>
              </select>
            </label>
          ),
          fieldsForSelection: ({ seats }, defaults) => ({
            ...defaults,
            fields: (
              <div className="grid gap-1">
                {defaults.fields}
                <p className="text-muted-foreground text-xs">
                  {seats === 1
                    ? 'Choose a kit for one attendee.'
                    : 'Standard includes equipment for all ' +
                      seats +
                      ' attendees.'}
                </p>
              </div>
            ),
            getAnswers: () => ({ gear }),
            renderAnswers: (answers) => <p>Equipment kit · {answers.gear}</p>,
          }),
          validateAnswers: (answers, { seats }) => {
            if (answers.gear !== 'Compact') return undefined;

            if (!compactAvailable)
              return 'Compact kits are no longer available.';

            if (seats > 1) return 'Choose Standard for a group booking.';
            return undefined;
          },
        })}
      {...(account !== 'Guest' && {
        attendee: {
          name: 'Mina Lee',
          email: 'mina@example.org',
          readOnly: account === 'Signed in',
        },
      })}
      date={day}
      timeZone={zone}
      onDateChange={navigate}
      onTimeZoneChange={setZone}
      getResourceLabel={label}
      adapter={adapter}
      {...(staff ? { details: history } : {})}
      {...(booking && (staff || booking.status === 'expired')
        ? { initial: booking }
        : {})}
      onBooked={(b) => {
        receive(b);
        note('');
      }}
    />
  );

  if (widgetOnly) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center gap-3 px-3 py-5 sm:px-6">
        {widget}
        {!booking && (
          <div className="flex justify-end">
            <Button
              variant={race ? 'default' : 'outline'}
              size="sm"
              aria-pressed={race}
              onClick={() => compete(!race)}
            >
              Competing reservation
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center gap-2">
        {(studio || scenario === 'sales') && (
          <EntityPicker
            {...entityOption}
            options={services
              .filter((s) => picks.includes(s.id))
              .map((s) => ({ id: s.id, label: s.name }))}
            label={'Service ' + service.name}
            disabled={locked}
            renderValue={(item) => item.label}
            value={id}
            onChange={(v) => {
              if (v) {
                choose(v);
                receive(undefined);
                review(false);
                note('');
              }
            }}
          />
        )}
        <details className="ms-auto text-sm">
          <summary className="text-muted-foreground hover:bg-muted flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 before:content-['▸'] in-open:before:rotate-90">
            Demo controls
          </summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {!booking && !staff && (
              <div
                role="group"
                aria-label="Attendee details"
                className="flex flex-wrap gap-1"
              >
                {(['Guest', 'Prefilled', 'Signed in'] as const).map((mode) => (
                  <Button
                    type="button"
                    key={mode}
                    disabled={locked}
                    variant={account === mode ? 'default' : 'outline'}
                    aria-pressed={account === mode}
                    onClick={() => {
                      chooseGear('Standard');
                      setAccount(mode);
                    }}
                  >
                    {mode}
                  </Button>
                ))}
              </div>
            )}
            {!staff && (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    failRead.current = true;
                    note('The next personal calendar read will fail.');
                  }}
                >
                  Fail next calendar read
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    changeViewer((n) => n + 1);
                    note('Calendar access reset.');
                  }}
                >
                  Reset calendar access
                </Button>
              </>
            )}
            {scenario === 'class' && !staff && (
              <>
                <label className="inline-flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={compactAvailable}
                    disabled={locked}
                    onChange={(e) => stock(e.target.checked)}
                  />
                  Compact kits in stock
                </label>
                <label className="inline-flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={sunday}
                    disabled={locked}
                    onChange={(e) => startSunday(e.target.checked)}
                  />
                  Sunday-first weeks
                </label>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => chooseGear('Standard')}
                >
                  Reset kit draft
                </Button>
              </>
            )}
            {!booking && scenario !== 'class' && (
              <Button
                variant={race ? 'default' : 'outline'}
                aria-pressed={race}
                onClick={() => compete(!race)}
              >
                Competing reservation
              </Button>
            )}
            <Button
              variant={lost ? 'default' : 'outline'}
              aria-pressed={lost}
              onClick={() => lose(!lost)}
            >
              Lose next response
            </Button>
          </div>
        </details>
        {booking?.status === 'pending' && !staff && (
          <Button disabled={locked} onClick={() => void inspect(true)}>
            Review as staff
          </Button>
        )}
        {booking?.status === 'held' && (
          <Button
            disabled={locked}
            onClick={async () => {
              await request('expire', token);
              await inspect();
            }}
          >
            Advance five minutes
          </Button>
        )}
      </div>
      {info && <p role="status">{info}</p>}
      {staff && <h3 className="font-medium">Staff review</h3>}
      {widget}
      {scenario === 'class' && (
        <p className="text-sm">
          Four seats per class. Two seats are reserved at 09:00 UTC. Request
          three seats to see that time disappear.
        </p>
      )}
      {showStaff && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Staff calendar</h3>
            <EntityPicker
              {...entityOption}
              label="Filter resources"
              placeholder="All resources"
              clearable
              options={lanes}
              value={filter}
              onChange={setFilter}
            />
          </div>
          <ResourceCalendar
            resources={visible}
            getResource={(r) => ({ ...r, group: group(r.id) })}
            events={rows}
            date={day}
            onDateChange={navigate}
            timeZone={zone}
            loading={!current}
            error={
              current?.failed ? 'Unable to load the staff calendar.' : null
            }
            onRetry={() => update((n) => n + 1)}
            renderEvent={(e) => (
              <span className="grid w-full min-w-0 gap-0.5 text-start">
                <span className="truncate font-semibold">{e.title}</span>
                <span className="text-[11px] capitalize">{e.status}</span>
                <span className="truncate text-[11px] font-normal">
                  {e.resources?.map(label).join(' · ')}
                </span>
              </span>
            )}
            now={date + 'T10:15:00Z'}
            hours={zone === 'UTC' ? [8, 18] : [0, 24]}
            readOnly
            working={(slot) => {
              if (!slot.start) return false;
              const h = zoned(slot.start, 'UTC').hour;
              const utc = civil(slot.start, 'UTC');

              return (
                weekday(utc) <= 5 &&
                h >= 9 &&
                h < 17 &&
                h !== 12 &&
                utc !== '2027-01-13'
              );
            }}
          />
          <div>
            <h3 className="font-semibold">
              Joint availability · {formatDay(day)} · {zone}
            </h3>
            <p className="text-muted-foreground mt-1 text-sm">
              {service.description} · Lane filters only change the staff
              calendar.
            </p>
          </div>
          {!current?.failed && (
            <AvailabilityGrid
              timeZone={zone}
              loading={!current}
              emptyMessage="No joint openings on this day."
              intervals={[
                ...(current?.slots ?? []).map((s) => ({
                  ...s,
                  label: service.name,
                  kind: 'available' as const,
                })),
                ...rows.flatMap((e) =>
                  e.kind === 'timed' &&
                  Date.parse(e.start) < window.end &&
                  Date.parse(e.end) > window.start
                    ? [
                        {
                          label: e.title,
                          kind:
                            e.id === 'maintenance'
                              ? ('blocked' as const)
                              : ('busy' as const),
                          startsAt: e.start,
                          endsAt: e.end,
                          resourceIds: e.resources ?? [],
                        },
                      ]
                    : [],
                ),
              ].sort((a, b) => a.startsAt.localeCompare(b.startsAt))}
            />
          )}
        </>
      )}
    </div>
  );
}

function Settings({ setup }: { setup: Setup }) {
  const [saved, commit] = useState({
    schedule: setup.schedule,
    service: setup.rules,
    serviceVersion: setup.serviceVersion,
  });

  const [schedule, set] = useState<Schedule>(setup.schedule);
  const [service, edit] = useState(setup.rules);
  const [day, navigate] = useState(date);
  const [revision, refresh] = useState(0);
  const [retry, setRetry] = useState(0);

  const [page, load] = useState<{
    key: string;
    slots: Slot[];
    error?: boolean;
  }>();

  const [status, note] = useState('');
  const [pending, busy] = useState(false);
  const [unverified, needsRefresh] = useState(false);
  const locked = pending || unverified;
  const [draftMode, showDraft] = useState(false);

  const dirty =
    JSON.stringify([saved.schedule, saved.service]) !==
    JSON.stringify([schedule, service]);

  const previewing = draftMode && dirty;
  const valid = validSchedule(schedule) && validService(service);
  const zone = previewing ? schedule.timeZone : saved.schedule.timeZone;

  const draft = useMemo(
    () => (previewing && valid ? { schedule, service, day } : null),
    [previewing, valid, schedule, service, day],
  );

  const key = JSON.stringify([
    setup.token,
    revision,
    retry,
    day,
    zone,
    draft,
    previewing,
  ]);

  const current = page?.key === key ? page : undefined;

  useEffect(() => {
    if (previewing && !draft) return;
    const c = new AbortController();

    const timer = setTimeout(
      () => {
        void request<{ slots: Slot[] }>(
          draft ? 'preview-settings' : 'list',
          setup.token,
          draft ?? {
            service: 'settings',
            from: day,
            to: day,
            seats: 1,
            timeZone: zone,
          },
          c.signal,
        )
          .then((result) => {
            if (!c.signal.aborted) load({ key, slots: result.slots });
          })
          .catch(() => {
            if (!c.signal.aborted) load({ key, slots: [], error: true });
          });
      },
      draft ? 200 : 0,
    );

    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [key, day, zone, setup.token, draft, previewing]);

  async function reloadSettings() {
    if (pending) return;
    busy(true);

    try {
      const result = await request<typeof saved>('read-settings', setup.token);
      commit(result);
      showDraft(false);
      set(result.schedule);
      edit(result.service);
      refresh((n) => n + 1);
      needsRefresh(false);
      note('Latest schedule loaded');
    } catch {
      note('Unable to load the schedule. Try again.');
    } finally {
      busy(false);
    }
  }

  async function save(block = false) {
    if (
      locked ||
      (block
        ? dirty
        : !dirty || !validSchedule(schedule) || !validService(service))
    )
      return;

    busy(true);
    note('');

    try {
      if (block) await request('block', setup.token);
      else {
        const result = await request<typeof saved>('settings', setup.token, {
          schedule,
          version: saved.schedule.version,
          service,
          serviceVersion: saved.serviceVersion,
        });

        set(result.schedule);
        edit(result.service);
        showDraft(false);
        commit(result);
      }

      refresh((n) => n + 1);

      note(
        block
          ? 'Cleaning scheduled for Jan 11 at 10 AM UTC.'
          : 'Schedule saved',
      );
    } catch (error) {
      needsRefresh(true);

      note(
        error instanceof Error && error.message === 'VERSION_CONFLICT'
          ? 'The saved hours or appointment settings changed. Reload to replace your draft with the latest version.'
          : 'Save unverified. Reload to replace the draft with the latest saved settings.',
      );
    } finally {
      busy(false);
    }
  }

  return (
    <form
      className="grid min-w-0 gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-tight">Availability</h2>
        <span className="text-muted-foreground text-sm">
          Studio manager · Default schedule
        </span>
      </div>
      <div className="grid min-w-0 grid-cols-1 items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="grid min-w-0 gap-6 rounded-xl border p-4">
          <AvailabilityEditor
            key={revision}
            value={schedule}
            onChange={(v) => {
              set(v);
              note('');
            }}
            disabled={locked}
          />
          <ScheduleOverrides
            key={'overrides' + revision}
            value={schedule.overrides}
            today={date}
            disabled={locked}
            onChange={(overrides) => {
              set({ ...schedule, overrides });
              note('');
            }}
          />
        </div>
        <div className="grid min-w-0 gap-5">
          <section className="rounded-xl border p-4">
            <h3 className="mb-3 font-semibold">Appointment settings</h3>
            <BookingTypeEditor
              value={service}
              onChange={(v) => {
                edit(v);
                note('');
              }}
              modes={['collective']}
              disabled={locked}
            />
          </section>
          <section className="grid gap-3 rounded-xl border p-4">
            <h3 className="font-semibold">
              {previewing ? 'Draft availability' : 'Saved availability'}
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Input
                type="date"
                aria-label="Preview date"
                className="w-auto"
                value={day}
                onChange={(e) => {
                  if (e.target.value) navigate(e.target.value);
                }}
              />
              {zone}
            </div>
            <p className="text-muted-foreground text-xs">
              Host calendar · Busy Jan 11, 11:00–11:30 AM UTC
            </p>
            {dirty && (
              <Button
                type="button"
                variant="outline"
                className="justify-self-start"
                disabled={locked}
                onClick={() => showDraft(!previewing)}
              >
                {previewing ? 'Show saved times' : 'Preview draft'}
              </Button>
            )}
            {previewing && !valid && (
              <p role="status">
                Correct the highlighted settings to preview times.
              </p>
            )}
            {current?.error && (
              <div role="alert">
                Could not load slots.{' '}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRetry((n) => n + 1)}
                >
                  Retry
                </Button>
              </div>
            )}
            {(!previewing || valid) && !current?.error && (
              <TimeSlotPicker
                slots={current?.slots ?? []}
                loading={!current}
                date={day}
                hideZone
                timeZone={zone}
              />
            )}
            <Button
              type="button"
              variant="outline"
              disabled={locked || dirty}
              onClick={() => void save(true)}
            >
              Block Jan 11 · 10–11 AM UTC for cleaning
            </Button>
          </section>
        </div>
      </div>
      <footer className="bg-background sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-t py-3 pe-10">
        {!unverified && (
          <Button
            type="submit"
            disabled={
              locked ||
              !dirty ||
              !validSchedule(schedule) ||
              !validService(service)
            }
          >
            Save schedule
          </Button>
        )}
        {unverified && (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => void reloadSettings()}
          >
            Reload saved settings
          </Button>
        )}
        {dirty && !unverified && (
          <Button
            type="button"
            disabled={locked}
            variant="outline"
            onClick={() => {
              showDraft(false);
              set(saved.schedule);
              edit(saved.service);
              refresh((n) => n + 1);
              note('Changes discarded');
            }}
          >
            Discard
          </Button>
        )}

        <p role="status" className="text-muted-foreground text-sm">
          {pending && (unverified ? 'Loading settings…' : 'Saving…')}
          {!pending &&
            (status || (dirty ? 'Unsaved changes' : 'All changes saved'))}
        </p>
      </footer>
    </form>
  );
}

function Series({ setup }: { setup: Setup }) {
  const [start, set] = useState(date + 'T10:00:00Z');

  const [recurrence, edit] = useState<Recurrence>({
    frequency: 'weekly',
    timeZone: 'Europe/London',
    count: 3,
  });

  const [rows, show] = useState<Reservation[]>([]);
  const [selected, select] = useState<Reservation>();
  const [unverifiedCancel, checkCancel] = useState(false);
  const fields = useRef<HTMLFieldSetElement>(null);
  const [invalid, setInvalid] = useState<string | undefined>();
  const [conflict, setConflict] = useState<{ index?: number }>();
  const [reserved, setReserved] = useState<string>();
  const [uncertain, setUncertain] = useState(false);
  const [message, note] = useState('');
  const [key, identify] = useState('');
  const [pending, busy] = useState(false);

  function changeDraft() {
    setConflict(undefined);
    identify('');
    note('');
  }

  async function create() {
    let planned: string[];

    try {
      planned = occurrences(start, recurrence);
    } catch {
      note('Check the session dates before booking.');
      return;
    }

    busy(true);
    setConflict(undefined);
    const identity = key || crypto.randomUUID();
    identify(identity);

    try {
      show(
        await request(uncertain ? 'check-series' : 'series', setup.token, {
          start,
          recurrence,
          key: identity,
        }),
      );

      note('Series reserved');
      setUncertain(false);
    } catch (e) {
      if (e instanceof Error && e.message.startsWith('SLOT_UNAVAILABLE')) {
        setUncertain(false);
        const reported = e.message.match(/occurrence (\d+)/)?.[1];

        const index = reported
          ? Number(reported) - 1
          : planned.findIndex(
              (t) => reserved && Date.parse(t) === Date.parse(reserved),
            );

        const occurrence =
          index >= 0 && index < planned.length ? index + 1 : undefined;

        setConflict(occurrence ? { index } : {});

        note(
          'Series not confirmed. ' +
            (occurrence
              ? 'Session ' + occurrence + ' is unavailable. '
              : 'A session is unavailable. ') +
            'No sessions were booked. Change the start time and try again.',
        );
      } else {
        setUncertain(true);

        note(
          'We could not verify the series. Check the same request before changing dates.',
        );
      }
    } finally {
      busy(false);
    }
  }

  return (
    <section className="bg-background mx-auto grid max-w-xl min-w-0 gap-4 rounded-xl border p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Recording sessions</h2>
      <fieldset
        className="grid min-w-0 gap-4"
        ref={fields}
        disabled={pending || uncertain || !!rows.length}
      >
        <div className="grid min-w-0 gap-1.5">
          <span className="text-sm font-medium">First session</span>
          <DateTimeInput
            type="dateTime"
            label="First session"
            onDraftError={setInvalid}
            zone={recurrence.timeZone}
            value={start}
            onChange={(v) => {
              set(v);
              changeDraft();
            }}
          />
        </div>
        <RecurrenceEditor
          start={start}
          value={recurrence}
          conflictIndex={conflict?.index}
          onChange={(v) => {
            edit(v);
            changeDraft();
          }}
        />
        <details className="text-muted-foreground text-sm">
          <summary className="cursor-pointer py-1.5">Demo controls</summary>
          <Button
            variant="outline"
            onClick={async () => {
              const other = await request<{ startsAt: string }>(
                'conflict',
                setup.token,
              );

              setReserved(other.startsAt);

              note(
                '18 January at 10:00 UTC is reserved. Try another weekday after the conflict.',
              );
            }}
          >
            Reserve second Monday first
          </Button>
        </details>
      </fieldset>
      {!rows.length && (
        <Button
          className="h-10"
          disabled={
            pending ||
            !!invalid ||
            recurrence.count < 2 ||
            recurrence.count > 52 ||
            !Number.isInteger(recurrence.count)
          }
          onClick={() => void create()}
        >
          {uncertain ? 'Check series' : 'Create series'}
        </Button>
      )}
      <p role="status" className="text-sm empty:hidden">
        {message}
      </p>
      {conflict && (
        <Button
          variant="outline"
          onClick={() => fields.current?.querySelector('input')?.focus()}
        >
          Change start time
        </Button>
      )}
      {rows.map((b) => (
        <div
          key={b.id}
          className="flex flex-wrap items-center justify-between gap-2 border-t py-2 text-sm"
        >
          <div>
            <div className="font-medium">
              {formatDay(civil(b.startsAt, recurrence.timeZone))} ·{' '}
              {clock(b.startsAt, recurrence.timeZone, 'en', true)}
            </div>
            <span className="text-muted-foreground text-xs capitalize">
              {b.status}
            </span>
          </div>
          {b.status === 'confirmed' && (
            <Button size="sm" variant="outline" onClick={() => select(b)}>
              Cancel occurrence
            </Button>
          )}
        </div>
      ))}
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open && !pending && !unverifiedCancel) select(undefined);
        }}
      >
        <DialogContent>
          <DialogTitle>Cancel this session?</DialogTitle>
          {unverifiedCancel && (
            <p role="alert">
              Cancellation unverified. Check this session again.
            </p>
          )}
          {selected && (
            <>
              <p>
                {formatDay(civil(selected.startsAt, recurrence.timeZone))} ·{' '}
                {clock(selected.startsAt, recurrence.timeZone, 'en', true)}.
                Other sessions will stay booked.
              </p>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  disabled={pending || unverifiedCancel}
                  onClick={() => select(undefined)}
                >
                  Keep session
                </Button>
                <Button
                  variant="destructive"
                  disabled={pending}
                  onClick={async () => {
                    busy(true);

                    try {
                      const input: Command = {
                        action: 'cancel',
                        id: selected.id,
                        version: selected.version,
                        key: 'cancel-' + selected.id + '-' + selected.version,
                      };

                      const result = await request<
                        Awaited<ReturnType<BookingAdapter['reconcile']>>
                      >(
                        unverifiedCancel ? 'check' : 'write',
                        setup.token,
                        input,
                      );

                      if (typeof result === 'string')
                        throw Error('Unknown outcome');

                      const latest = result.booking;

                      if (latest)
                        show((previous) =>
                          previous.map((r) =>
                            r.id === latest.id ? latest : r,
                          ),
                        );

                      note(result.ok ? 'Session cancelled' : result.message);
                      checkCancel(false);
                      select(undefined);
                    } catch {
                      checkCancel(true);
                    } finally {
                      busy(false);
                    }
                  }}
                >
                  {unverifiedCancel
                    ? 'Check cancellation'
                    : 'Confirm cancellation'}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

const components = [
  'BookingWidget',
  'BookingHold',
  'BookingDetails',
  'TimeSlotPicker',
  'AvailabilityGrid',
  'ResourceCalendar',
  'ScheduleOverrides',
  'AvailabilityEditor',
  'BookingTypeEditor',
  'RecurrenceEditor',
];

function SchedulingControls({ setup }: { setup: Setup }) {
  const { token } = setup;
  const [component, select] = useState('BookingWidget');
  const [schedule, setSchedule] = useState<Schedule>(setup.schedule);
  const [service, setService] = useState(setup.rules);

  const [recurrence, edit] = useState<Recurrence>({
    frequency: 'weekly',
    timeZone: 'America/New_York',
    count: 4,
  });

  const [slots, list] = useState<Slot[]>([]);
  const [slot, pick] = useState<Slot>();
  const [booking, receive] = useState<Reservation>();
  const [pending, busy] = useState(false);
  const [message, note] = useState('');
  const [denied, deny] = useState(false);
  const [widgetBusy, lockWidget] = useState(false);
  const [retryable, setRetryable] = useState(false);
  const [unverified, retain] = useState<Command>();
  const [failed, fail] = useState(false);
  const [loading, setLoading] = useState(true);

  const needsSlots =
    component === 'TimeSlotPicker' ||
    component === 'AvailabilityGrid' ||
    (['BookingHold', 'BookingDetails'].includes(component) && !booking);

  const [refresh, reload] = useState(0);
  const workshop = setup.services.find((s) => s.id === 'class')!;

  const adapter = useMemo<BookingAdapter>(
    () => ({
      list: (q, signal) => request('list', token, q, signal),
      write: (input) => request('write', token, input),
      reconcile: (input) => request('check', token, input),
    }),
    [token],
  );

  useEffect(() => {
    const c = new AbortController();
    list([]);
    pick(undefined);
    fail(false);
    if (denied) return;
    setLoading(true);

    void adapter
      .list(
        {
          service: 'class',
          from: date,
          to: date,
          seats: 1,
          timeZone: 'UTC',
        },
        c.signal,
      )
      .then((result) => {
        if (c.signal.aborted) return;
        list(result.slots);
        pick(undefined);
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });

    return () => c.abort();
  }, [adapter, booking, denied, refresh]);

  async function execute(command: Command, check = false) {
    if (pending) return;
    busy(true);
    note('');

    try {
      const result = check
        ? await adapter.reconcile(command)
        : await adapter.write(command);

      if (result === 'retry') {
        retain(command);
        note('No completed reservation was found. Retry this request.');
        setRetryable(true);
        return;
      }

      if (result === 'unknown') throw Error();
      retain(undefined);
      setRetryable(false);

      if (result.booking)
        receive({ ...result.booking, receivedAt: Date.now() });

      if (!result.ok) {
        note(result.message);
        reload((n) => n + 1);
      }
    } catch {
      retain(command);
      setRetryable(false);
      note('We could not verify this reservation.');
    } finally {
      busy(false);
    }
  }

  async function change(action: 'hold' | 'cancel' | 'confirm' | 'expire') {
    if (pending || unverified) return;

    if (action === 'expire') {
      if (!booking) return;
      busy(true);

      try {
        await request('expire', token);
        receive(await request<Reservation>('inspect', token, booking.id));
      } catch {
        note('Could not verify expiry. Refresh the reservation.');
      } finally {
        busy(false);
      }

      return;
    }

    const key = crypto.randomUUID();

    if (action === 'hold') {
      const selected = slot ?? slots[0];

      if (selected)
        await execute({
          action,
          key,
          slot: selected,
          service: 'class',
          seats: 1,
          timeZone: 'UTC',
          name: 'Alex',
          email: 'alex@example.org',
        });
    } else if (booking)
      await execute({ action, key, id: booking.id, version: booking.version });
  }

  const overlay = useCalendarOverlay(personalSource);

  const personal = useOverlayWeek(
    component === 'TimeSlotPicker' && !denied ? overlay : undefined,
    date,
    'UTC',
    refresh,
  );

  function preview() {
    switch (component) {
      case 'RecurrenceEditor':
        return (
          <RecurrenceEditor
            value={recurrence}
            onChange={edit}
            start="2027-03-01T15:00:00Z"
          />
        );
      case 'BookingTypeEditor':
        return <BookingTypeEditor value={service} onChange={setService} />;
      case 'ScheduleOverrides':
        return (
          <ScheduleOverrides
            value={schedule.overrides}
            today={date}
            onChange={(overrides) => setSchedule({ ...schedule, overrides })}
          />
        );
      case 'AvailabilityEditor':
        return <AvailabilityEditor value={schedule} onChange={setSchedule} />;
      case 'ResourceCalendar':
        return (
          <ResourceCalendar
            resources={setup.resources.slice(4, 8)}
            getResource={(r) => r}
            defaultDate={date}
            hours={[8, 18]}
            events={[
              {
                id: 'cleaning',
                title: 'Maintenance',
                kind: 'timed',
                start: setup.block.startsAt,
                end: setup.block.endsAt,
                resources: [setup.block.resourceId],
                readOnly: true,
              },
            ]}
            onSelectSlot={(s) => {
              const resource = setup.resources.find((r) => r.id === s.resource);

              note(
                [
                  resource?.label,
                  formatDay(s.date),
                  s.start ? clock(s.start, 'UTC') + ' UTC' : '',
                ]
                  .filter(Boolean)
                  .join(' · '),
              );
            }}
          />
        );
      case 'TimeSlotPicker':
        return (
          <>
            <CalendarOverlay overlay={overlay} week={personal} />
            <PersonalAgenda week={personal} date={date} timeZone="UTC" />
            <TimeSlotPicker
              overlay={personal}
              date={date}
              slots={slots}
              value={slot}
              onChange={pick}
              timeZone="UTC"
            />
          </>
        );
      case 'AvailabilityGrid':
        return (
          <AvailabilityGrid
            intervals={slots.map((s) => ({
              ...s,
              kind: 'available',
              label: 'Workshop',
            }))}
            {...(slot ? { value: slot } : {})}
            onChange={pick}
            timeZone="UTC"
          />
        );
      case 'BookingDetails':
        if (booking) return <BookingDetails booking={booking} timeZone="UTC" />;
        break;
      case 'BookingHold':
        if (booking?.status === 'held' && booking.holdExpiresAt) {
          return (
            <BookingHold
              deadline={booking.holdExpiresAt}
              serverNow={booking.serverNow}
              receivedAt={booking.receivedAt}
              onConfirm={() => void change('confirm')}
              onRelease={() => void change('cancel')}
              onRefresh={() => void change('expire')}
              disabled={pending}
            />
          );
        }

        break;
      case 'BookingWidget':
        return (
          <BookingWidget
            adapter={adapter}
            service={workshop}
            scope={token}
            {...(booking ? { initial: booking } : {})}
            date={date}
            onBusyChange={lockWidget}
            onRestart={() => receive(undefined)}
            onBooked={(b) => receive({ ...b, receivedAt: Date.now() })}
          />
        );
    }

    return (
      <Button
        disabled={pending || !slots.length}
        onClick={() => void change('hold')}
      >
        {slot
          ? 'Hold ' + clock(slot.startsAt, 'UTC') + ' UTC'
          : 'Hold first available seat'}
      </Button>
    );
  }

  return (
    <section className="mx-auto grid max-w-4xl min-w-0 gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          disabled={pending || widgetBusy || !!unverified}
          value={component}
          onValueChange={(next) => {
            if (next) select(next);
          }}
        >
          <SelectTrigger aria-label="Scheduling component">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {components.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          disabled={pending || widgetBusy || !!unverified}
          variant="outline"
          onClick={() => deny(!denied)}
        >
          {denied ? 'Restore access' : 'Revoke access'}
        </Button>
        {!denied && booking?.status === 'held' && (
          <Button
            disabled={pending || widgetBusy || !!unverified}
            variant="outline"
            onClick={() => void change('expire')}
          >
            Expire on server
          </Button>
        )}
      </div>
      {denied && <p role="alert">Scheduling access revoked</p>}
      {!denied &&
        !unverified &&
        (needsSlots && loading ? (
          <p role="status">Checking availability…</p>
        ) : (
          (!needsSlots || !failed) && preview()
        ))}
      {unverified && (
        <Button
          disabled={pending}
          onClick={() => void execute(unverified, !retryable)}
        >
          {retryable ? 'Retry same request' : 'Check reservation'}
        </Button>
      )}
      {failed && !denied && needsSlots && !unverified && (
        <p role="alert">
          Unable to refresh availability.{' '}
          <Button variant="outline" onClick={() => reload((v) => v + 1)}>
            Retry
          </Button>
        </p>
      )}
      {!denied && message && <p role="status">{message}</p>}
    </section>
  );
}
