'use client';
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';

import { Badge } from '@kit/ui/badge';
import { Button } from '@kit/ui/button';

import { civil, clock, formatDay, zoned } from './model';
import type {
  Reservation,
  Command,
  MutationResult,
  BookingAdapter,
  BookingProps,
} from './reservations';

export function useOperation<Answers>(
  adapter: BookingAdapter<Answers>,
  receive: (r: MutationResult) => void,
  t: NonNullable<BookingProps<Answers>['translate']>,
) {
  const latest = useRef(receive);

  useEffect(() => {
    latest.current = receive;
  }, [receive]);

  const lock = useRef(false);
  const [pending, set] = useState(false);
  const [uncertain, save] = useState<Command<Answers>>();
  const [retry, allow] = useState(false);
  const live = useRef(true);

  useEffect(() => {
    live.current = true;

    return () => {
      live.current = false;
    };
  }, []);

  async function run(input: Command<Answers>, check = false) {
    if (lock.current || (uncertain && uncertain !== input)) {
      return;
    }

    lock.current = true;
    set(true);
    let result: MutationResult | 'unknown' | 'retry';

    try {
      // Retain the original even if the transport mutates its argument.
      const command = 'answers' in input ? structuredClone(input) : input;

      result = check
        ? await adapter.reconcile(command)
        : await adapter.write(command);
    } catch {
      if (live.current) {
        save(input);
        allow(false);
      }

      return;
    } finally {
      lock.current = false;

      if (live.current) {
        set(false);
      }
    }

    if (!live.current) {
      return;
    }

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
      {t(
        'We couldn’t verify the result. Check your reservation before trying again.',
      )}
      <Button
        type="button"
        disabled={pending}
        onClick={() => void run(uncertain, !retry)}
      >
        {retry ? t('Retry same request') : t('Check reservation')}
      </Button>
    </div>
  );

  return { run, pending, disabled: pending || !!uncertain, recovery };
}

export function BookingHold({
  translate: t = (label) => label,
  deadline,
  serverNow,
  receivedAt,
  onConfirm,
  onRelease,
  onRefresh,
  disabled,
}: {
  translate?: BookingProps['translate'];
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
    <section className="bg-muted/60 grid gap-3 rounded-lg p-4">
      <p className={seconds < 60 ? 'text-destructive font-medium' : ''}>
        {seconds
          ? t('Complete your booking within')
          : t('Your hold expired. Choose another time.')}{' '}
        {seconds > 0 && (
          <time className="font-semibold tabular-nums" role="timer">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
          </time>
        )}
      </p>
      {seconds > 0 && onConfirm && (
        <Button disabled={!!disabled} onClick={onConfirm}>
          {t('Confirm hold')}
        </Button>
      )}
      {seconds > 0 && onRelease && (
        <Button variant="outline" disabled={!!disabled} onClick={onRelease}>
          {t('Release hold')}
        </Button>
      )}
      {!seconds && (
        <Button disabled={!!disabled} onClick={onRefresh}>
          {t('Find another time')}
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

export function seatLabel(
  count: number,
  t: NonNullable<BookingProps['translate']>,
  locale?: string,
) {
  return (
    new Intl.NumberFormat(locale).format(count) +
    ' ' +
    t(count === 1 ? 'seat' : 'seats', count)
  );
}

export function intervalText({
  start,
  end,
  zone,
  locale,
}: {
  start: string;
  end: string;
  zone: string;
  locale?: string | undefined;
}) {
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
  translate: t = (label) => label,
  ref,
  booking: b,
  timeZone,
  locale,
  children,
  actions,
}: {
  translate?: BookingProps['translate'];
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
          {t(headlines[b.status])}
        </h3>
        <Badge variant="secondary" className="capitalize">
          {t(b.status)}
        </Badge>
      </div>
      <div className="grid gap-2 rounded-lg border p-4">
        <p className="font-semibold">
          {b.service} ·{' '}
          {(Date.parse(b.endsAt) - Date.parse(b.startsAt)) / 60000} {t('min')}
        </p>
        <p className="tabular-nums">
          {intervalText({
            start: b.startsAt,
            end: b.endsAt,
            zone: timeZone,
            locale,
          })}
        </p>
        <p className="wrap-anywhere">{b.resources.join(' · ')}</p>
        <p className="text-muted-foreground break-words">
          {[
            b.participants.join(', '),
            b.seats > 1 ? seatLabel(b.seats, t, locale) : '',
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
