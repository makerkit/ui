'use client';
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';

import { Badge } from '@kit/ui/badge';
import { Button } from '@kit/ui/button';
import { Calendar as Picker } from '@kit/ui/calendar';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';

import { TimezonePicker } from './controls';
import { Choice } from './display';
import {
  civil,
  clock,
  formatDay,
  iso,
  range,
  pickerLabels,
  startWeek,
  addDays,
  zoned,
} from './model';
import {
  CalendarOverlay,
  ConflictNotice,
  PersonalAgenda,
  PersonalWeek,
  useOverlayWeek,
  type OverlayWeek,
  type OverlayController,
} from './overlay';
import { TimeSlotPicker, slotKey, type Slot } from './resources';

export type Service = {
  id: string;
  name: string;
  description?: string;
  durationMinutes: number;
  maxSeats?: number;
  requiresConfirmation?: boolean;
  hold?: boolean;
};
export type BookingAction =
  | 'confirm'
  | 'approve'
  | 'reject'
  | 'cancel'
  | 'reschedule';
export type Reservation = {
  id: string;
  version: number;
  service: string;
  serviceId?: string;
  startsAt: string;
  endsAt: string;
  status:
    | 'pending'
    | 'confirmed'
    | 'cancelled'
    | 'rejected'
    | 'expired'
    | 'held';
  resources: string[];
  participants: string[];
  seats: number;
  location?: string;
  actions: BookingAction[];
  holdExpiresAt?: string;
  serverNow: string;
  receivedAt?: number;
  history?: { id: string; type: string; at: string }[];
};
export type Search = {
  service: string;
  from: string;
  to: string;
  timeZone: string;
  seats: number;
  bookingId?: string;
};
export type Command = { key: string } & (
  | {
      action: 'create' | 'hold';
      service: string;
      slot: Slot;
      seats: number;
      name: string;
      email: string;
      timeZone: string;
    }
  | {
      action: 'cancel' | 'reject' | 'approve' | 'confirm';
      id: string;
      version: number;
      reason?: string;
    }
  | { action: 'reschedule'; id: string; version: number; slot: Slot }
);
export type MutationResult =
  | { ok: true; booking: Reservation }
  | {
      ok: false;
      message: string;
      booking?: Reservation;
      denied?: boolean;
      conflict?: boolean;
    };
export type BookingAdapter = {
  list: (
    query: Search,
    signal: AbortSignal,
  ) => Promise<{ slots: Slot[]; bookingVersion?: number }>;
  write: (command: Command) => Promise<MutationResult>;
  reconcile: (
    command: Command,
  ) => Promise<MutationResult | 'retry' | 'unknown'>;
};
export type BookingProps = {
  overlay?: OverlayController;
  adapter: BookingAdapter;
  service: Service;
  scope: string;
  date?: string;
  timeZone?: string;
  locale?: string;
  initial?: Reservation;
  onDateChange?: (day: string) => void;
  onTimeZoneChange?: (zone: string) => void;
  getResourceLabel?: (id: string) => string;
  onBusyChange?: (busy: boolean) => void;
  fields?: ReactNode;
  policy?: ReactNode;
  details?: (booking: Reservation) => ReactNode;
  onBooked?: (booking: Reservation) => void;
  onRestart?: () => void;
};

function useOperation(
  adapter: BookingAdapter,
  receive: (r: MutationResult) => void,
) {
  const latest = useRef(receive);
  useEffect(() => {
    latest.current = receive;
  }, [receive]);
  const lock = useRef(false);
  const [pending, set] = useState(false);
  const [uncertain, save] = useState<Command>();
  const [retry, allow] = useState(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  async function run(input: Command, check = false) {
    if (lock.current || (uncertain && uncertain !== input)) return;
    lock.current = true;
    set(true);
    let result: MutationResult | 'unknown' | 'retry';
    try {
      result = check
        ? await adapter.reconcile(input)
        : await adapter.write(input);
    } catch {
      if (live.current) {
        save(input);
        allow(false);
      }
      return;
    } finally {
      lock.current = false;
      if (live.current) set(false);
    }
    if (!live.current) return;
    if (typeof result === 'string') {
      allow(result === 'retry');
      return;
    }
    save(undefined);
    allow(false);
    latest.current(result);
  }
  const recovery = uncertain && (
    <div role="alert" className="grid gap-2">
      We couldn’t verify the result. Check your reservation before trying again.
      <Button
        type="button"
        disabled={pending}
        onClick={() => void run(uncertain, !retry)}
      >
        {retry ? 'Retry same request' : 'Check reservation'}
      </Button>
    </div>
  );
  return { run, pending, disabled: pending || !!uncertain, recovery };
}

export function BookingHold({
  deadline,
  serverNow,
  receivedAt,
  onConfirm,
  onRelease,
  onRefresh,
  disabled,
}: {
  deadline: string;
  serverNow: string;
  receivedAt?: number | undefined;
  onConfirm?: () => void;
  onRelease?: () => void;
  onRefresh: () => void;
  disabled?: boolean;
}) {
  const [elapsed, tick] = useState(() =>
    receivedAt === undefined ? 0 : Math.max(0, Date.now() - receivedAt),
  );
  useEffect(() => {
    const start = receivedAt ?? Date.now();
    const update = () => tick(Math.max(0, Date.now() - start));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [serverNow, deadline, receivedAt]);
  const seconds = Math.max(
    0,
    Math.ceil((Date.parse(deadline) - Date.parse(serverNow) - elapsed) / 1000),
  );
  return (
    <section className="grid gap-3 rounded-lg bg-muted/60 p-4">
      <p className={seconds < 60 ? 'font-medium text-destructive' : ''}>
        {seconds
          ? 'Complete your booking within'
          : 'Your hold expired. Choose another time.'}{' '}
        {seconds > 0 && (
          <time className="font-semibold tabular-nums" role="timer">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
          </time>
        )}
      </p>
      {seconds > 0 && onConfirm && (
        <Button disabled={!!disabled} onClick={onConfirm}>
          Confirm hold
        </Button>
      )}
      {seconds > 0 && onRelease && (
        <Button variant="outline" disabled={!!disabled} onClick={onRelease}>
          Release hold
        </Button>
      )}
      {!seconds && (
        <Button disabled={!!disabled} onClick={onRefresh}>
          Find another time
        </Button>
      )}
    </section>
  );
}

const headlines = {
  pending: 'Waiting for approval',
  held: 'Your seats are on hold',
  confirmed: 'You’re booked',
  cancelled: 'Booking cancelled',
  expired: 'Hold expired',
  rejected: 'Request declined',
};
function seatLabel(count: number, locale?: string) {
  return (
    new Intl.NumberFormat(locale).format(count) +
    (count === 1 ? ' seat' : ' seats')
  );
}
function intervalText(
  start: string,
  end: string,
  zone: string,
  locale?: string,
) {
  const from = civil(start, zone),
    to = civil(end, zone);
  const offset = zoned(start, zone).offset !== zoned(end, zone).offset;
  return [
    formatDay(from, locale, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    clock(start, zone, locale, offset) +
      ' – ' +
      (to === from ? '' : formatDay(to, locale) + ' ') +
      clock(end, zone, locale, offset),
    zone,
  ].join(' · ');
}
export function BookingDetails({
  ref,
  booking: b,
  timeZone,
  locale,
  children,
  actions,
}: {
  booking: Reservation;
  timeZone: string;
  locale?: string;
  children?: ReactNode;
  actions?: ReactNode;
  ref?: Ref<HTMLHeadingElement>;
}) {
  return (
    <section className="grid min-w-0 gap-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          ref={ref}
          tabIndex={-1}
          aria-live={ref ? undefined : 'polite'}
          className="text-xl font-semibold tracking-tight"
        >
          {headlines[b.status]}
        </h3>
        <Badge variant="secondary" className="capitalize">
          {b.status}
        </Badge>
      </div>
      <div className="grid gap-2 rounded-lg border p-4">
        <p className="font-semibold">
          {b.service} ·{' '}
          {(Date.parse(b.endsAt) - Date.parse(b.startsAt)) / 60000} min
        </p>
        <p className="tabular-nums">
          {intervalText(b.startsAt, b.endsAt, timeZone, locale)}
        </p>
        <p className="wrap-anywhere">{b.resources.join(' · ')}</p>
        <p className="break-words text-muted-foreground">
          {[
            b.participants.join(', '),
            b.seats > 1 ? seatLabel(b.seats, locale) : '',
            b.location,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      {children}
      {actions}
    </section>
  );
}

function Times({
  personal,
  compare,
  setCompare,
  adapter,
  service,
  booking,
  date,
  zone,
  locale,
  seats,
  refresh,
  onSelect,
  onDateChange,
  onRefresh,
  alternativeTo,
}: {
  adapter: BookingAdapter;
  service: Service;
  booking?: Reservation | undefined;
  date: string;
  zone: string;
  locale?: string | undefined;
  seats: number;
  refresh: number;
  onSelect: (s: Slot, version?: number) => void;
  onDateChange: (d: string) => void;
  onRefresh: () => void;
  alternativeTo?: string | undefined;
  personal: OverlayWeek | undefined;
  compare: boolean;
  setCompare: (value: boolean) => void;
}) {
  const [expanded, expand] = useState(false);
  const [allTimes, showAll] = useState(false);
  const [page, load] = useState<{
    key: string;
    slots: Slot[];
    bookingVersion?: number;
    error?: boolean;
  }>();
  const grid = range(date, 'month', 1);
  const query: Search = {
    service: service.id,
    seats,
    from: grid.from,
    to: grid.days.at(-1)!,
    timeZone: zone,
    ...(booking ? { bookingId: booking.id } : {}),
  };
  const key = JSON.stringify([query, refresh, booking?.version]);
  const current = page?.key === key ? page : undefined;
  useEffect(() => {
    const controller = new AbortController();
    void adapter
      .list(query, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (booking && result.bookingVersion === undefined)
          throw Error('Missing booking version');
        load({
          ...result,
          slots: [...result.slots].sort(
            (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
          ),
          key,
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) load({ key, slots: [], error: true });
      });
    return () => controller.abort();
  }, [adapter, key]);
  const byDay = new Map<string, Slot[]>();
  for (const slot of current?.slots ?? []) {
    const d = civil(slot.startsAt, zone);
    const list = byDay.get(d) ?? [];
    list.push(slot);
    byDay.set(d, list);
  }

  if (current?.error)
    return (
      <div
        role="alert"
        className="grid justify-items-start gap-3 rounded-lg border p-4"
      >
        Could not load availability for {formatDay(date, locale)}.
        <Button type="button" variant="outline" onClick={onRefresh}>
          Try again
        </Button>
      </div>
    );
  const slots = byDay.get(date) ?? [];
  const available = (s: Slot) =>
    !s.disabled &&
    (!booking || Date.parse(s.startsAt) !== Date.parse(booking.startsAt));
  const nextDay = [...byDay.keys()]
    .sort((a, b) => a.localeCompare(b))
    .find((d) => d > date && byDay.get(d)?.some(available));
  const select = (s: Slot) => {
    if (!current || !available(s)) return;
    onSelect(s, current.bookingVersion);
  };
  const agenda = (
    <PersonalAgenda
      week={personal}
      date={date}
      timeZone={zone}
      locale={locale}
    />
  );
  if (alternativeTo && !allTimes && current && slots.some(available)) {
    const distance = (s: Slot) =>
      Math.abs(Date.parse(s.startsAt) - Date.parse(alternativeTo));
    const nearest = slots
      .filter(available)
      .sort((a, b) => distance(a) - distance(b))
      .slice(0, 3)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    return (
      <div className="grid gap-3">
        {agenda}
        <TimeSlotPicker
          overlay={personal}
          timeZone={zone}
          slots={nearest}
          date={date}
          hideZone
          onChange={select}
          {...(locale ? { locale } : {})}
        />
        <Button type="button" variant="outline" onClick={() => showAll(true)}>
          See all remaining times
        </Button>
      </div>
    );
  }
  const first = startWeek(date);
  const week = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const dates = (d: string) =>
    formatDay(d, locale, { month: 'short', day: 'numeric' });
  const weekNavigation = (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        size="icon"
        variant="outline"
        aria-label="Previous week"
        onClick={() => onDateChange(addDays(date, -7))}
      >
        ‹
      </Button>
      <Button
        type="button"
        size="icon"
        variant="outline"
        aria-label="Next week"
        onClick={() => onDateChange(addDays(date, 7))}
      >
        ›
      </Button>
    </div>
  );
  return (
    <div className="@container min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Availability view"
          className="flex rounded-lg bg-muted p-0.5"
        >
          {['By date', 'Compare week'].map((label, index) => {
            const active = compare === !!index;
            return (
              <Button
                key={label}
                type="button"
                size="sm"
                aria-pressed={active}
                variant={active ? 'outline' : 'ghost'}
                onClick={() => setCompare(!!index)}
              >
                {label}
              </Button>
            );
          })}
        </div>
        {compare ? (
          weekNavigation
        ) : (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-8 text-muted-foreground"
            disabled={!current}
            onClick={onRefresh}
          >
            Refresh times
          </Button>
        )}
      </div>
      {compare ? (
        <section aria-label="Weekly openings" className="grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-medium" aria-live="polite">
              {dates(first)} – {formatDay(week[6]!, locale)}
            </h4>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8"
              disabled={!current}
              onClick={onRefresh}
            >
              Refresh times
            </Button>
          </div>
          {current && personal?.status === 'ready' && (
            <PersonalWeek
              date={date}
              timeZone={zone}
              locale={locale}
              schedule={personal.schedule}
              slots={current.slots.filter(available)}
              onSelect={select}
            />
          )}
          {!current && <p role="status">Checking times…</p>}
          {current && personal?.status !== 'ready' && (
            <div className="max-h-[56dvh] divide-y overflow-auto overscroll-contain rounded-lg border">
              {week.map((d) => {
                const options = byDay.get(d)?.filter(available) ?? [];
                const dayLabel = formatDay(d, locale, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                });
                const offsets = new Set(
                  options.map((s) => zoned(s.startsAt, zone).offset),
                );
                return (
                  <section
                    key={d}
                    aria-label={dayLabel}
                    className="grid gap-2 p-3 @lg:grid-cols-[7.5rem_minmax(0,1fr)]"
                  >
                    <h5 className="flex flex-wrap items-baseline gap-2 font-medium @lg:block">
                      {dayLabel}
                      <span className="text-xs font-normal text-muted-foreground @lg:block">
                        {options.length
                          ? options.length +
                            (options.length === 1 ? ' opening' : ' openings')
                          : 'No openings'}
                      </span>
                    </h5>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(6.25rem,100%),1fr))] gap-1.5 empty:hidden">
                      {options.map((s) => (
                        <Button
                          key={slotKey(s)}
                          type="button"
                          variant="outline"
                          className="h-auto min-h-11 flex-wrap whitespace-normal px-2 tabular-nums"
                          aria-description={dayLabel + ' · ' + zone}
                          onClick={() => select(s)}
                        >
                          {clock(s.startsAt, zone, locale, offsets.size > 1)}
                        </Button>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <div className="grid min-w-0 items-start gap-4 @2xl:grid-cols-[auto_minmax(0,1fr)] @2xl:gap-6">
          <div className="grid min-w-0 gap-3 @2xl:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">
                {formatDay(date, locale, { month: 'long', year: 'numeric' })}
              </span>
              <div className="flex items-center gap-2">
                {!expanded && weekNavigation}
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 text-xs"
                  aria-expanded={expanded}
                  onClick={() => expand(!expanded)}
                >
                  {expanded ? 'Show week' : 'Full calendar'}
                </Button>
              </div>
            </div>
            {!expanded && (
              <div className="grid grid-cols-7 gap-1">
                {week.map((d) => {
                  const selected = date === d;
                  return (
                    <Button
                      key={d}
                      type="button"
                      variant={selected ? 'default' : 'outline'}
                      className="h-auto min-w-0 flex-col gap-1 px-0 py-2"
                      aria-pressed={selected}
                      aria-description={formatDay(d, locale, {
                        dateStyle: 'full',
                      })}
                      disabled={!byDay.get(d)?.some(available)}
                      onClick={() => onDateChange(d)}
                    >
                      <span className="text-xs">
                        {formatDay(d, locale, { weekday: 'short' })}
                      </span>
                      <strong>
                        {formatDay(d, locale, { day: 'numeric' })}
                      </strong>
                    </Button>
                  );
                })}
              </div>
            )}
          </div>
          <div className={expanded ? 'min-w-0' : 'hidden min-w-0 @2xl:block'}>
            <Picker
              mode="single"
              timeZone="UTC"
              labels={pickerLabels(locale)}
              weekStartsOn={1}
              month={new Date(date)}
              onMonthChange={(d) => onDateChange(d.toISOString().slice(0, 10))}
              selected={new Date(date)}
              className="mx-auto [--cell-size:clamp(1.75rem,10cqw,2.25rem)]"
              disabled={(d) =>
                !byDay.get(d.toISOString().slice(0, 10))?.some(available)
              }
              onSelect={(d) => {
                if (d) {
                  onDateChange(d.toISOString().slice(0, 10));
                  expand(false);
                }
              }}
            />
          </div>
          <div className="grid min-w-0 gap-3">
            {agenda}
            <TimeSlotPicker
              overlay={personal}
              slots={slots.filter(
                (s) =>
                  !booking ||
                  Date.parse(s.startsAt) !== Date.parse(booking.startsAt),
              )}
              timeZone={zone}
              {...(locale ? { locale } : {})}
              loading={!current}
              date={date}
              hideZone
              onChange={select}
            />
            {current && !slots.some(available) && nextDay && (
              <Button
                type="button"
                className="mt-3"
                variant="outline"
                onClick={() => onDateChange(nextDay)}
              >
                Next opening · {formatDay(nextDay, locale)}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function RescheduleDialog({
  overlay,
  booking,
  adapter,
  timeZone,
  policy,
  getResourceLabel,
  locale,
  onResult,
  onBusyChange,
}: {
  booking: Reservation;
  overlay?: OverlayController | undefined;
  adapter: BookingAdapter;
  timeZone: string;
  policy?: ReactNode;
  getResourceLabel?: ((id: string) => string) | undefined;
  locale?: string | undefined;
  onResult: (result: MutationResult) => void;
  onBusyChange?: ((busy: boolean) => void) | undefined;
}) {
  const [open, set] = useState(false);
  const [date, navigate] = useState(civil(booking.startsAt, timeZone));
  const [choice, pick] = useState<{ slot: Slot; version: number }>();
  const [refresh, reload] = useState(0);
  const [compare, setCompare] = useState(false);
  const personal = useOverlayWeek(
    open ? overlay : undefined,
    date,
    timeZone,
    refresh,
  );
  const [error, warn] = useState('');
  const operation = useOperation(adapter, (result) => {
    onResult(result);
    pick(undefined);
    if (result.ok || result.denied) {
      set(false);
      return;
    }
    warn(result.message);
    reload((n) => n + 1);
  });
  useEffect(() => {
    onBusyChange?.(operation.disabled);
  }, [onBusyChange, operation.disabled]);
  if (!booking.actions.includes('reschedule') && !operation.disabled)
    return null;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (operation.disabled) return;
        set(next);
        if (next) navigate(civil(booking.startsAt, timeZone));
        pick(undefined);
        warn('');
      }}
    >
      <DialogTrigger render={<Button variant="outline" />}>
        Reschedule
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-auto overscroll-contain sm:max-w-3xl">
        <DialogTitle>Reschedule appointment</DialogTitle>
        <div className="grid gap-1 rounded-lg bg-muted/50 p-3 text-sm">
          <strong>Current appointment</strong>
          <p>
            {intervalText(booking.startsAt, booking.endsAt, timeZone, locale)}
          </p>
          <p>{booking.resources.join(' · ')}</p>
        </div>
        {policy}
        {error && <p role="alert">{error}</p>}
        <fieldset className="min-w-0" disabled={operation.disabled}>
          {!choice && overlay && (
            <div className="mb-3">
              <CalendarOverlay overlay={overlay} week={personal} />
            </div>
          )}
          {!choice && (
            <Times
              personal={personal}
              compare={compare}
              setCompare={setCompare}
              locale={locale}
              adapter={adapter}
              service={{
                id: booking.serviceId ?? booking.service,
                name: booking.service,
                durationMinutes: 0,
              }}
              booking={booking}
              date={date}
              zone={timeZone}
              seats={booking.seats}
              refresh={refresh}
              onDateChange={(d) => {
                navigate(d);
                pick(undefined);
              }}
              onRefresh={() => {
                pick(undefined);
                reload((n) => n + 1);
              }}
              onSelect={(slot, version) => {
                warn('');
                if (version !== undefined) {
                  navigate(civil(slot.startsAt, timeZone));
                  pick({ slot, version });
                }
              }}
            />
          )}
          {choice && choice.version !== booking.version && (
            <p role="alert">
              Booking changed. Refresh the booking before moving it.
            </p>
          )}
          {choice && choice.version === booking.version && (
            <div
              className="my-3 grid gap-1 rounded-lg border p-3 text-sm"
              role="status"
            >
              <strong>Proposed appointment</strong>
              <ConflictNotice week={personal} slot={choice.slot} />
              {intervalText(
                choice.slot.startsAt,
                choice.slot.endsAt,
                timeZone,
                locale,
              )}
              <p>
                {getResourceLabel && choice.slot.resourceIds.length
                  ? choice.slot.resourceIds.map(getResourceLabel).join(' · ')
                  : 'Next available representative'}
              </p>
            </div>
          )}
          {choice && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => pick(undefined)}
              >
                Change time
              </Button>
              <Button
                type="button"
                disabled={
                  choice.version !== booking.version ||
                  choice.slot.startsAt === booking.startsAt ||
                  operation.disabled
                }
                onClick={() => {
                  if (choice)
                    void operation.run({
                      action: 'reschedule',
                      key: crypto.randomUUID(),
                      id: booking.id,
                      slot: choice.slot,
                      version: choice.version,
                    });
                }}
              >
                {operation.pending ? 'Rescheduling…' : 'Confirm reschedule'}
              </Button>
            </div>
          )}
        </fieldset>
        {operation.recovery}
      </DialogContent>
    </Dialog>
  );
}

export function BookingWidget(props: BookingProps) {
  return (
    <Session
      key={JSON.stringify([props.scope, props.service.id, props.initial?.id])}
      {...props}
    />
  );
}
function Session({
  overlay,
  adapter,
  service,
  initial,
  timeZone = 'UTC',
  locale,
  fields,
  policy,
  onBooked,
  onRestart,
  details,
  date: initialDate,
  onDateChange,
  onTimeZoneChange,
  getResourceLabel,
  onBusyChange,
}: BookingProps) {
  const [internalZone, setZone] = useState(timeZone);
  const zone = onTimeZoneChange ? timeZone : internalZone;
  const [internalDate, setDate] = useState(
    initialDate ?? civil(iso(Date.now()), zone),
  );
  const date = onDateChange && initialDate ? initialDate : internalDate;
  function navigate(next: string) {
    setDate(next);
    onDateChange?.(next);
  }
  const [booking, receive] = useState(initial);
  useEffect(() => {
    if (!initial) return;
    receive((old) =>
      old?.id === initial.id && initial.version > old.version ? initial : old,
    );
  }, [initial]);
  const [slot, pick] = useState<Slot>();
  const [conflict, replace] = useState<string>();
  const [selectionKey, track] = useState('');
  const key = JSON.stringify([date, zone]);
  const chosen = key === selectionKey ? slot : undefined;
  const [returnToReview, remember] = useState(false);
  const [seats, count] = useState(1);
  const [name, identify] = useState(''),
    [email, contact] = useState('');
  const [review, show] = useState(false),
    [refresh, reload] = useState(0);
  const [error, warn] = useState(''),
    [denied, deny] = useState(false);
  const [compare, setCompare] = useState(false);
  const personal = useOverlayWeek(
    !booking && !denied ? overlay : undefined,
    date,
    zone,
    refresh,
  );
  const [reason, explain] = useState('');
  const [rescheduling, setRescheduling] = useState(false);
  const [confirmation, setDialog] = useState<{
    action: BookingAction;
    version: number;
  }>();
  const dialog =
    booking &&
    confirmation &&
    booking.version === confirmation.version &&
    booking.status !== 'held' &&
    booking.actions.includes(confirmation.action)
      ? confirmation.action
      : undefined;
  function reset() {
    pick(undefined);
    replace(undefined);
    remember(false);
    show(false);
    reload((n) => n + 1);
  }
  function accept(result: MutationResult) {
    reset();
    setDialog(undefined);
    explain('');
    if (!result.ok && result.denied) {
      deny(true);
      receive(undefined);
      return;
    }
    const b = result.booking;
    if (b)
      receive((old) => (old?.id === b.id && old.version > b.version ? old : b));
    if (result.ok) {
      warn('');
      if (
        booking?.id !== result.booking.id ||
        booking.version <= result.booking.version
      )
        onBooked?.(result.booking);
    } else if (result.conflict && chosen && !booking) {
      replace(chosen.startsAt);
      warn(
        clock(chosen.startsAt, zone, locale) +
          ' was just taken. Your details are saved here. No booking was made.',
      );
    } else warn(result.message);
  }
  const op = useOperation(adapter, accept);
  const heading = useRef<HTMLHeadingElement>(null);
  const formStage = review ? 'review' : 'details';
  const stage = booking?.status ?? (chosen ? formStage : 'choose');
  const previous = useRef(stage);
  useEffect(() => {
    if (previous.current === stage) return;
    previous.current = stage;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'nearest' });
  }, [stage]);
  useEffect(() => {
    onBusyChange?.(op.disabled || rescheduling);
  }, [onBusyChange, op.disabled, rescheduling]);
  useEffect(() => {
    if (selectionKey !== key && !op.disabled) {
      pick(undefined);
      replace(undefined);
      show(false);
      remember(false);
    }
  }, [key, selectionKey, op.disabled]);
  const message = error && (
    <div
      role="alert"
      className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
    >
      {error}
    </div>
  );
  if (denied) return <p role="alert">Access changed. Reload to continue.</p>;
  if (booking) {
    const act = (action: 'confirm' | 'cancel' | 'reject' | 'approve') =>
      void op.run({
        action,
        id: booking.id,
        key: crypto.randomUUID(),
        version: booking.version,
        ...((action === 'reject' || action === 'cancel') &&
        dialog === action &&
        reason.trim()
          ? { reason }
          : {}),
      });
    const restart = () => {
      receive(undefined);
      onRestart?.();
      reset();
      warn('');
    };
    return (
      <div className="mx-auto grid max-w-lg gap-4 rounded-xl border bg-background p-5">
        {message}
        <BookingDetails
          ref={heading}
          booking={booking}
          timeZone={zone}
          {...(locale ? { locale } : {})}
        />
        {booking.status === 'held' && booking.holdExpiresAt && (
          <BookingHold
            deadline={booking.holdExpiresAt}
            serverNow={booking.serverNow}
            receivedAt={booking.receivedAt}
            disabled={op.disabled}
            {...(booking.actions.includes('confirm')
              ? { onConfirm: () => act('confirm') }
              : {})}
            {...(booking.actions.includes('cancel')
              ? { onRelease: () => act('cancel') }
              : {})}
            onRefresh={restart}
          />
        )}
        <div className="flex flex-wrap gap-2">
          {!op.disabled && (
            <RescheduleDialog
              overlay={overlay}
              booking={booking}
              adapter={adapter}
              timeZone={zone}
              policy={policy}
              getResourceLabel={getResourceLabel}
              locale={locale}
              onBusyChange={setRescheduling}
              onResult={(result) => {
                if (result.ok || result.denied) accept(result);
                else if (result.booking) {
                  const next = result.booking;
                  receive((old) =>
                    old && old.version > next.version ? old : next,
                  );
                }
              }}
            />
          )}
          {(['approve', 'reject', 'cancel'] as const)
            .filter(
              (action) =>
                booking.status !== 'held' && booking.actions.includes(action),
            )
            .map((action) => {
              const label = {
                approve: 'Approve',
                reject: 'Reject',
                cancel: 'Cancel booking',
              }[action];
              return (
                <Dialog
                  key={action}
                  open={dialog === action}
                  onOpenChange={(next) => {
                    if (op.disabled) return;
                    explain('');
                    setDialog(
                      next ? { action, version: booking.version } : undefined,
                    );
                  }}
                >
                  <DialogTrigger
                    render={<Button disabled={op.disabled} variant="outline" />}
                  >
                    {label}
                  </DialogTrigger>
                  <DialogContent>
                    <DialogTitle>{label}?</DialogTitle>
                    <p className="text-sm">
                      {booking.service} ·{' '}
                      {intervalText(
                        booking.startsAt,
                        booking.endsAt,
                        zone,
                        locale,
                      )}
                    </p>
                    {policy}
                    {action !== 'approve' && (
                      <Input
                        disabled={op.disabled}
                        aria-label="Reason"
                        placeholder="Optional reason"
                        value={reason}
                        onChange={(e) => explain(e.target.value)}
                      />
                    )}
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        variant="outline"
                        disabled={op.disabled}
                        onClick={() => setDialog(undefined)}
                      >
                        Go back
                      </Button>
                      <Button
                        variant={
                          action === 'approve' ? 'default' : 'destructive'
                        }
                        disabled={op.disabled}
                        onClick={() => act(action)}
                      >
                        {op.pending
                          ? 'Saving…'
                          : 'Confirm ' + label.toLowerCase()}
                      </Button>
                    </div>
                    {op.recovery}
                  </DialogContent>
                </Dialog>
              );
            })}
          {['cancelled', 'rejected', 'expired'].includes(booking.status) && (
            <Button disabled={op.disabled || rescheduling} onClick={restart}>
              Find another time
            </Button>
          )}
        </div>
        {!dialog && op.recovery}
        {policy}
        {details?.(booking)}
      </div>
    );
  }

  function select(s: Slot) {
    if (op.disabled) return;
    const selectedDay = civil(s.startsAt, zone);
    if (selectedDay !== date) navigate(selectedDay);
    track(JSON.stringify([selectedDay, zone]));
    pick(s);
    show(!!conflict || returnToReview);
    replace(undefined);
    warn('');
  }
  function changeTime() {
    remember(review);
    pick(undefined);
    show(false);
    warn('');
  }
  const selectTitle = conflict ? 'Choose another time' : 'Choose a time';
  const formTitle = review ? 'Review your booking' : 'Your details';
  const actionText = review ? submitLabel(service) : 'Review booking';
  return (
    <section className="@container mx-auto w-full max-w-5xl overflow-hidden rounded-xl border bg-background text-sm shadow-sm">
      <div className="grid min-w-0 @4xl:grid-cols-[minmax(13rem,1fr)_minmax(0,3fr)]">
        <aside className="grid content-start gap-3 border-b bg-muted/25 p-4 @2xl:p-6 @4xl:border-e @4xl:border-b-0">
          <div className="min-w-0 wrap-anywhere">
            <h2 className="text-xl font-semibold tracking-tight">
              {service.name}
            </h2>
            <p className="mt-1 text-muted-foreground">
              {service.durationMinutes} min
              {service.requiresConfirmation && (
                <span className="block mt-1 font-medium text-foreground">
                  Approval required
                </span>
              )}
              {service.description && (
                <span className="block mt-1">{service.description}</span>
              )}
            </p>
          </div>
          {chosen ? (
            <div className="grid justify-items-start gap-2 border-t pt-3">
              <p className="font-medium tabular-nums">
                {intervalText(chosen.startsAt, chosen.endsAt, zone, locale)}
              </p>
              {service.maxSeats && <p>{seatLabel(seats, locale)}</p>}
              <Button
                type="button"
                variant="outline"
                disabled={op.disabled}
                onClick={changeTime}
              >
                Change time
              </Button>
            </div>
          ) : (
            <div className="flex min-w-0 flex-wrap gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">Time zone</span>
                <TimezonePicker
                  value={zone}
                  at={date + 'T12:00Z'}
                  disabled={op.disabled}
                  onChange={(z) => {
                    (onTimeZoneChange ?? setZone)(z);
                    reset();
                    warn('');
                  }}
                />
              </div>
              {service.maxSeats && (
                <Choice
                  label="Seats"
                  disabled={op.disabled}
                  value={String(seats)}
                  options={Array.from({ length: service.maxSeats }, (_, i) => ({
                    value: String(i + 1),
                    label: seatLabel(i + 1, locale),
                  }))}
                  onChange={(s) => {
                    count(Number(s));
                    reset();
                    warn('');
                  }}
                />
              )}
            </div>
          )}
          {!chosen && overlay && (
            <div className="border-t pt-3">
              <CalendarOverlay overlay={overlay} week={personal} />
            </div>
          )}
        </aside>
        <div className="grid min-w-0 content-start gap-4 p-4 @2xl:p-6">
          <h3
            ref={heading}
            tabIndex={-1}
            className="scroll-mt-20 text-lg font-semibold tracking-tight"
          >
            {chosen ? formTitle : selectTitle}
          </h3>
          {message}
          {op.disabled && !chosen && op.pending && (
            <p role="status">Checking reservation…</p>
          )}
          {!chosen ? (
            !op.disabled && (
              <Times
                personal={personal}
                compare={compare}
                setCompare={setCompare}
                adapter={adapter}
                service={service}
                date={date}
                zone={zone}
                locale={locale}
                seats={seats}
                refresh={refresh}
                alternativeTo={conflict}
                onDateChange={(d) => {
                  navigate(d);
                  warn('');
                  replace(undefined);
                }}
                onSelect={select}
                onRefresh={() => reload((n) => n + 1)}
              />
            )
          ) : (
            <form
              className="grid max-w-xl gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (!review) {
                  show(true);
                  return;
                }
                void op.run({
                  action: service.hold ? 'hold' : 'create',
                  key: crypto.randomUUID(),
                  service: service.id,
                  slot: chosen,
                  seats,
                  name: name.trim(),
                  email: email.trim(),
                  timeZone: zone,
                });
              }}
            >
              <ConflictNotice week={personal} slot={chosen} />
              {review ? (
                <div className="flex flex-wrap items-start justify-between gap-2 rounded-lg border p-4">
                  <div className="min-w-0 wrap-anywhere">
                    <p className="font-medium">{name}</p>
                    <p className="text-muted-foreground">{email}</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={op.disabled}
                    onClick={() => show(false)}
                  >
                    Edit details
                  </Button>
                </div>
              ) : (
                <>
                  <label className="grid gap-1.5 font-medium">
                    Your name
                    <Input
                      name="name"
                      required
                      pattern=".*\S.*"
                      autoComplete="name"
                      className="h-11"
                      value={name}
                      onChange={(e) => identify(e.target.value)}
                    />
                  </label>
                  <label className="grid gap-1.5 font-medium">
                    Email
                    <Input
                      name="email"
                      required
                      type="email"
                      autoComplete="email"
                      className="h-11"
                      spellCheck={false}
                      value={email}
                      onChange={(e) => contact(e.target.value)}
                    />
                  </label>
                </>
              )}
              <fieldset className="min-w-0" disabled={op.disabled || review}>
                {fields}
              </fieldset>
              {policy}
              <Button className="h-11" type="submit" disabled={op.disabled}>
                {op.pending ? 'Checking reservation…' : actionText}
              </Button>
            </form>
          )}
          {op.recovery}
        </div>
      </div>
    </section>
  );
}
function submitLabel(service: Service) {
  if (service.hold) return 'Hold seats';
  return service.requiresConfirmation ? 'Request booking' : 'Confirm booking';
}
