'use client';
import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';

import { BookingHold, intervalText, BookingDetails } from './booking-details';
import { useBookingSession, type BookingProps } from './booking-session';
import { RescheduleDialog } from './reschedule';

export function bookingStatus<Answers>(
  session: ReturnType<typeof useBookingSession<Answers>>,
  props: BookingProps<Answers>,
) {
  const {
    zone,
    booking,
    receive,
    capture,
    warn,
    reason,
    explain,
    rescheduling,
    setRescheduling,
    setDialog,
    dialog,
    reset,
    accept,
    op,
    heading,
    stage,
    message,
    weekStart,
    className,
    t,
    overlay,
    adapter,
    locale,
    policy,
    onRestart,
    details,
    getResourceLabel,
  } = session;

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
      capture(undefined);
      receive(undefined);
      onRestart?.();
      reset();
      warn('');
    };

    return (
      <div
        data-slot="booking-widget"
        data-stage={stage}
        className={[
          'bg-background mx-auto grid max-w-lg gap-4 rounded-xl border p-5',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {message}
        <BookingDetails
          translate={t}
          ref={heading}
          booking={booking}
          timeZone={zone}
          {...(locale ? { locale } : {})}
        />
        {booking.status === 'held' && booking.holdExpiresAt && (
          <BookingHold
            translate={t}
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
              translate={t}
              weekStart={weekStart}
              overlay={overlay}
              booking={booking}
              adapter={adapter}
              timeZone={zone}
              policy={policy}
              getResourceLabel={getResourceLabel}
              locale={locale}
              onBusyChange={setRescheduling}
              onResult={(result) => {
                if (result.ok || result.denied) {
                  accept(result);
                } else if (result.booking) {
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
                    if (op.disabled) {
                      return;
                    }

                    explain('');

                    setDialog(
                      next ? { action, version: booking.version } : undefined,
                    );
                  }}
                >
                  <DialogTrigger
                    render={<Button disabled={op.disabled} variant="outline" />}
                  >
                    {t(label)}
                  </DialogTrigger>
                  <DialogContent>
                    <DialogTitle>{t(label + '?')}</DialogTitle>
                    <p className="text-sm">
                      {booking.service} ·{' '}
                      {intervalText({
                        start: booking.startsAt,
                        end: booking.endsAt,
                        zone,
                        locale,
                      })}
                    </p>
                    {policy}
                    {action !== 'approve' && (
                      <Input
                        disabled={op.disabled}
                        aria-label={t('Reason')}
                        placeholder={t('Optional reason')}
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
                        {t('Go back')}
                      </Button>
                      <Button
                        variant={
                          action === 'approve' ? 'default' : 'destructive'
                        }
                        disabled={op.disabled}
                        onClick={() => act(action)}
                      >
                        {op.pending
                          ? t('Saving…')
                          : t('Confirm ' + label.toLowerCase())}
                      </Button>
                    </div>
                    {op.recovery}
                  </DialogContent>
                </Dialog>
              );
            })}
          {['cancelled', 'rejected', 'expired'].includes(booking.status) && (
            <Button disabled={op.disabled || rescheduling} onClick={restart}>
              {t('Find another time')}
            </Button>
          )}
        </div>
        {!dialog && op.recovery}
        {policy}
        {details?.(booking)}
      </div>
    );
  }
}
