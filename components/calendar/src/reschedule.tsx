'use client';
import { useEffect, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kit/ui/dialog';

import { useOperation, intervalText } from './booking-details';
import { Times } from './booking-times';
import { civil, type Weekday } from './model';
import {
  CalendarOverlay,
  ConflictNotice,
  useOverlayWeek,
  type OverlayController,
} from './overlay';
import type {
  Reservation,
  MutationResult,
  BookingAdapter,
  BookingProps,
} from './reservations';
import type { Slot } from './resources';

export function RescheduleDialog<Answers = unknown>({
  translate: t = (label) => label,
  weekStart = 1,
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
  translate?: BookingProps['translate'];
  booking: Reservation;
  weekStart?: Weekday;
  overlay?: OverlayController | undefined;
  adapter: BookingAdapter<Answers>;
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
    weekStart,
  );

  const [error, warn] = useState('');

  const operation = useOperation(
    adapter,
    (result) => {
      onResult(result);
      pick(undefined);

      if (result.ok || result.denied) {
        set(false);
        return;
      }

      warn(result.message);
      reload((n) => n + 1);
    },
    t,
  );

  useEffect(() => {
    onBusyChange?.(operation.disabled);
  }, [onBusyChange, operation.disabled]);

  if (!booking.actions.includes('reschedule') && !operation.disabled) {
    return null;
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (operation.disabled) {
          return;
        }

        set(next);

        if (next) {
          navigate(civil(booking.startsAt, timeZone));
        }

        pick(undefined);
        warn('');
      }}
    >
      <DialogTrigger render={<Button variant="outline" />}>
        {t('Reschedule')}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-auto overscroll-contain sm:max-w-3xl">
        <DialogTitle>{t('Reschedule appointment')}</DialogTitle>
        <div className="bg-muted/50 grid gap-1 rounded-lg p-3 text-sm">
          <strong>{t('Current appointment')}</strong>
          <p>
            {intervalText({
              start: booking.startsAt,
              end: booking.endsAt,
              zone: timeZone,
              locale,
            })}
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
              translate={t}
              weekStart={weekStart}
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
              {t('Booking changed. Refresh the booking before moving it.')}
            </p>
          )}
          {choice && choice.version === booking.version && (
            <div
              className="my-3 grid gap-1 rounded-lg border p-3 text-sm"
              role="status"
            >
              <strong>{t('Proposed appointment')}</strong>
              <ConflictNotice week={personal} slot={choice.slot} />
              {intervalText({
                start: choice.slot.startsAt,
                end: choice.slot.endsAt,
                zone: timeZone,
                locale,
              })}
              <p>
                {getResourceLabel && choice.slot.resourceIds.length
                  ? choice.slot.resourceIds.map(getResourceLabel).join(' · ')
                  : t('Next available representative')}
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
                {t('Change time')}
              </Button>
              <Button
                type="button"
                disabled={
                  choice.version !== booking.version ||
                  choice.slot.startsAt === booking.startsAt ||
                  operation.disabled
                }
                onClick={() => {
                  if (choice) {
                    void operation.run({
                      action: 'reschedule',
                      key: crypto.randomUUID(),
                      id: booking.id,
                      slot: choice.slot,
                      version: choice.version,
                    });
                  }
                }}
              >
                {operation.pending
                  ? t('Rescheduling…')
                  : t('Confirm reschedule')}
              </Button>
            </div>
          )}
        </fieldset>
        {operation.recovery}
      </DialogContent>
    </Dialog>
  );
}
