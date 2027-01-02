'use client';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import { seatLabel, intervalText } from './booking-details';
import {
  useBookingSession,
  type Service,
  type BookingSelection,
  type BookingFields,
  type BookingProps,
} from './booking-session';
import { bookingStatus } from './booking-status';
import { Times } from './booking-times';
import { TimezonePicker } from './controls';
import { Choice } from './display';
import { civil } from './model';
import { CalendarOverlay, ConflictNotice } from './overlay';
import type { Slot } from './resources';

export type {
  Service,
  BookingAction,
  Reservation,
  Search,
  Command,
  MutationResult,
  BookingAdapter,
  BookingAttendee,
  BookingSelection,
  BookingFields,
  BookingProps,
} from './booking-session';

export { BookingHold, BookingDetails } from './booking-details';

export { RescheduleDialog } from './reschedule';

export function BookingWidget<Answers = unknown>(props: BookingProps<Answers>) {
  return (
    <Session
      key={JSON.stringify([props.scope, props.service.id, props.initial?.id])}
      {...props}
    />
  );
}

function Session<Answers>(props: BookingProps<Answers>) {
  const session = useBookingSession(props);

  const {
    setZone,
    zone,
    date,
    navigate,
    booking,

    pick,
    conflict,
    replace,
    track,
    chosen,
    returnToReview,
    remember,
    seats,
    count,
    name,
    identify,
    email,
    contact,
    readOnly,
    invalidContact,
    snapshot,
    capture,
    reviewedSlot,
    recordReview,
    contextKey,
    review,
    show,
    refresh,
    reload,
    warn,
    denied,
    compare,
    setCompare,
    personal,

    reset,

    op,
    heading,
    stage,
    message,
    weekStart,
    className,
    t,
    overlay,
    adapter,
    service,
    locale,
    baseFields,
    fieldsForSelection,
    readAnswers,
    validateAnswers,
    displayAnswers,
    policy,

    onTimeZoneChange,
  } = session;

  if (denied) {
    return (
      <p data-slot="booking-widget" className={className} role="alert">
        {t('Access changed. Reload to continue.')}
      </p>
    );
  }

  if (booking) {
    return bookingStatus(session, props);
  }

  function select(s: Slot) {
    if (op.disabled) {
      return;
    }

    const selectedDay = civil(s.startsAt, zone);

    if (selectedDay !== date) {
      navigate(selectedDay);
    }

    track(JSON.stringify([selectedDay, zone]));
    pick(s);
    // Context-dependent fields must be reviewed again for a different slot.
    show(
      (!reviewedSlot.current || contextKey(s) === reviewedSlot.current) &&
        (!!conflict || returnToReview),
    );

    replace(undefined);
    warn('');
  }

  function changeTime() {
    remember(review);
    pick(undefined);
    show(false);
    warn('');
  }

  const selection: BookingSelection | undefined = chosen
    ? { service, slot: chosen, seats, timeZone: zone }
    : undefined;

  const defaults: BookingFields<Answers> = {
    fields: baseFields,
    ...(readAnswers && { getAnswers: readAnswers }),
    ...(displayAnswers && { renderAnswers: displayAnswers }),
  };

  const extra = selection && fieldsForSelection?.(selection, defaults);

  const { fields, getAnswers, renderAnswers } =
    extra === undefined ? defaults : (extra ?? {});

  const reviewed =
    review && snapshot && renderAnswers
      ? renderAnswers(structuredClone(snapshot.answers))
      : undefined;

  const selectTitle = conflict ? 'Choose another time' : 'Choose a time';

  const formTitle = review ? 'Review your booking' : 'Your details';

  const actionText = review ? submitLabel(service) : 'Review booking';

  return (
    <section
      data-slot="booking-widget"
      data-stage={stage}
      className={[
        'bg-background @container mx-auto w-full max-w-5xl overflow-hidden rounded-xl border text-sm shadow-sm',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="grid min-w-0 @4xl:grid-cols-[minmax(13rem,1fr)_minmax(0,3fr)]">
        <aside
          data-slot="booking-summary"
          className="bg-muted/25 grid min-w-0 grid-cols-1 content-start gap-3 border-b p-4 @2xl:p-6 @4xl:border-e @4xl:border-b-0"
        >
          <div className="min-w-0 wrap-anywhere">
            <h2 className="text-xl font-semibold tracking-tight">
              {service.name}
            </h2>
            <p className="text-muted-foreground mt-1">
              {service.durationMinutes} {t('min')}
              {service.requiresConfirmation && (
                <span className="text-foreground mt-1 block font-medium">
                  {t('Approval required')}
                </span>
              )}
              {service.description && (
                <span className="mt-1 block">{service.description}</span>
              )}
            </p>
          </div>
          {chosen ? (
            <div className="grid justify-items-start gap-2 border-t pt-3">
              <p className="font-medium tabular-nums">
                {intervalText({
                  start: chosen.startsAt,
                  end: chosen.endsAt,
                  zone,
                  locale,
                })}
              </p>
              {service.maxSeats && <p>{seatLabel(seats, t, locale)}</p>}
              <Button
                type="button"
                variant="outline"
                disabled={op.disabled}
                onClick={changeTime}
              >
                {t('Change time')}
              </Button>
            </div>
          ) : (
            <div className="flex min-w-0 flex-wrap gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="text-muted-foreground">{t('Time zone')}</span>
                <TimezonePicker
                  label={t('Time zone')}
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
                  label={t('Seats')}
                  disabled={op.disabled}
                  value={String(seats)}
                  options={Array.from({ length: service.maxSeats }, (_, i) => ({
                    value: String(i + 1),
                    label: seatLabel(i + 1, t, locale),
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
            {t(chosen ? formTitle : selectTitle)}
          </h3>
          {message}
          {op.disabled && !chosen && op.pending && (
            <p role="status">{t('Checking reservation…')}</p>
          )}
          {!chosen ? (
            !op.disabled && (
              <Times
                translate={t}
                weekStart={weekStart}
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
              data-slot="booking-attendee"
              className="grid max-w-xl gap-4"
              onSubmit={(event) => {
                event.preventDefault();

                if (invalidContact || op.disabled || !selection) {
                  return;
                }

                if (
                  review &&
                  (fieldsForSelection || reviewedSlot.current) &&
                  !!snapshot !== !!getAnswers
                ) {
                  warn(t('Check the additional details before reviewing.'));
                  show(false);
                  return;
                }

                try {
                  let next = snapshot;

                  if (!review) {
                    next = getAnswers
                      ? { answers: structuredClone(getAnswers()) }
                      : undefined;
                  }

                  const issue =
                    next &&
                    validateAnswers?.(structuredClone(next.answers), selection);

                  if (issue) {
                    warn(issue);
                    show(false);
                    return;
                  }

                  if (!review) {
                    capture(next);

                    recordReview(
                      fieldsForSelection || validateAnswers
                        ? contextKey(chosen)
                        : undefined,
                    );

                    warn('');
                    show(true);
                    return;
                  }
                } catch {
                  warn(t('Check the additional details before reviewing.'));
                  show(false);
                  return;
                }

                void op.run({
                  action: service.hold ? 'hold' : 'create',
                  ...snapshot,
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
                <div
                  data-slot="booking-review"
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border p-4"
                >
                  <div className="min-w-0 wrap-anywhere">
                    <p className="font-medium">{name}</p>
                    <p className="text-muted-foreground">{email}</p>
                  </div>
                  {(!readOnly || fields || getAnswers) && (
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={op.disabled}
                      onClick={() => show(false)}
                    >
                      {t('Edit details')}
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  <label className="grid gap-1.5 font-medium">
                    {t('Your name')}
                    <Input
                      name="name"
                      required={!readOnly}
                      readOnly={readOnly}
                      pattern=".*\S.*"
                      autoComplete="name"
                      className="h-11"
                      value={name}
                      onChange={(e) => identify(e.target.value)}
                    />
                  </label>
                  <label className="grid gap-1.5 font-medium">
                    {t('Email')}
                    <Input
                      name="email"
                      required={!readOnly}
                      readOnly={readOnly}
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
              {invalidContact && (
                <p role="alert" className="text-destructive">
                  {t('Update your account name and email before booking.')}
                </p>
              )}
              {reviewed === undefined ? (
                <fieldset className="min-w-0" disabled={op.disabled || review}>
                  {fields}
                </fieldset>
              ) : (
                reviewed
              )}
              {policy}
              <Button
                className="h-11"
                type="submit"
                disabled={op.disabled || invalidContact}
              >
                {t(op.pending ? 'Checking reservation…' : actionText)}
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
  if (service.hold) {
    return 'Hold seats';
  }

  return service.requiresConfirmation ? 'Request booking' : 'Confirm booking';
}
