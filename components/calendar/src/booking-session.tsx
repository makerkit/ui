'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { useOperation } from './booking-details';
import { civil, clock, iso, type Weekday } from './model';
import { useOverlayWeek, type OverlayController } from './overlay';
import { slotKey, type Slot } from './resources';

export function useBookingSession<Answers>(props: BookingProps<Answers>) {
  const {
    weekStart = 1,
    attendee,
    className,
    translate: t = (label) => label,
    overlay,
    adapter,
    service,
    initial,
    timeZone = 'UTC',
    locale,
    fields: baseFields,
    fieldsForSelection,
    getAnswers: readAnswers,
    validateAnswers,
    renderAnswers: displayAnswers,
    policy,
    onBooked,
    onRestart,
    details,
    date: initialDate,
    onDateChange,
    onTimeZoneChange,
    getResourceLabel,
    onBusyChange,
  } = props;

  const [internalZone, setZone] = useState(timeZone);

  const zone = onTimeZoneChange ? timeZone : internalZone;

  const [internalDate, setDate] = useState(
    () => initialDate ?? civil(iso(Date.now()), zone),
  );

  const date = onDateChange && initialDate ? initialDate : internalDate;

  function navigate(next: string) {
    setDate(next);
    onDateChange?.(next);
  }

  const [booking, receive] = useState(initial);

  if (
    initial &&
    booking?.id === initial.id &&
    initial.version > booking.version
  ) {
    receive(initial);
  }

  const [slot, pick] = useState<Slot>();

  const [conflict, replace] = useState<string>();

  const [selectionKey, track] = useState('');

  const key = JSON.stringify([date, zone]);

  const chosen = key === selectionKey ? slot : undefined;

  const [returnToReview, remember] = useState(false);

  const [seats, count] = useState(1);

  // Capture contact and editability together. A refresh must not replace a reviewed draft.
  const [name, identify] = useState(attendee?.name ?? ''),
    [email, contact] = useState(attendee?.email ?? ''),
    [readOnly] = useState(attendee?.readOnly ?? false);

  // Native required and email constraints do not apply to read-only inputs.
  const invalidContact =
    readOnly && (!name.trim() || !/^[^\s@]+@[^\s@]+$/.test(email.trim()));

  const [snapshot, capture] = useState<{ answers: Answers }>();

  const reviewedSlot = useRef<string | undefined>(undefined);

  const contextKey = (s: Slot) => JSON.stringify([slotKey(s), seats, zone]);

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
    weekStart,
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

    if (b) {
      receive((old) => (old?.id === b.id && old.version > b.version ? old : b));
    }

    if (result.ok) {
      warn('');

      if (
        booking?.id !== result.booking.id ||
        booking.version <= result.booking.version
      ) {
        onBooked?.(result.booking);
      }
    } else if (result.conflict && chosen && !booking) {
      replace(chosen.startsAt);

      warn(
        clock(chosen.startsAt, zone, locale) +
          ' was just taken. Your details are saved here. No booking was made.',
      );
    } else {
      warn(result.message);
    }
  }

  const op = useOperation(adapter, accept, t);

  const heading = useRef<HTMLHeadingElement>(null);

  const formStage = review ? 'review' : 'details';

  const stage = booking?.status ?? (chosen ? formStage : 'choose');

  const previous = useRef(stage);

  useEffect(() => {
    if (previous.current === stage) {
      return;
    }

    previous.current = stage;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'nearest' });
  }, [stage]);

  useEffect(() => {
    onBusyChange?.(op.disabled || rescheduling);
  }, [onBusyChange, op.disabled, rescheduling]);

  if (selectionKey !== key && !op.disabled) {
    track(key);
    pick(undefined);
    replace(undefined);
    show(false);
    remember(false);
  }

  const message = error && (
    <div
      role="alert"
      className="bg-destructive/10 text-destructive rounded-md p-3 text-sm"
    >
      {error}
    </div>
  );

  return {
    setZone,
    zone,
    date,
    navigate,
    booking,
    receive,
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
    recordReview: (key: string | undefined) => {
      reviewedSlot.current = key;
    },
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
    service,
    locale,
    baseFields,
    fieldsForSelection,
    readAnswers,
    validateAnswers,
    displayAnswers,
    policy,
    onRestart,
    details,
    onTimeZoneChange,
    getResourceLabel,
  };
}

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
  resources: Array<string>;
  participants: Array<string>;
  seats: number;
  location?: string;
  actions: Array<BookingAction>;
  holdExpiresAt?: string;
  serverNow: string;
  receivedAt?: number;
  history?: Array<{ id: string; type: string; at: string }>;
};

export type Search = {
  service: string;
  from: string;
  to: string;
  timeZone: string;
  seats: number;
  bookingId?: string;
};

export type Command<Answers = unknown> = { key: string } & (
  | {
      action: 'create' | 'hold';
      answers?: Answers;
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

export type BookingAdapter<Answers = unknown> = {
  list: (
    query: Search,
    signal: AbortSignal,
  ) => Promise<{ slots: Array<Slot>; bookingVersion?: number }>;
  write: (command: Command<Answers>) => Promise<MutationResult>;
  reconcile: (
    command: Command<Answers>,
  ) => Promise<MutationResult | 'retry' | 'unknown'>;
};

export type BookingAttendee = {
  name: string;
  email: string;
  readOnly?: boolean;
};

/** Only the current service and selection. Personal overlay data stays private. */
export type BookingSelection = {
  readonly service: Readonly<Service>;
  readonly slot: Readonly<Slot>;
  readonly timeZone: string;
  readonly seats: number;
};

export type BookingFields<Answers = unknown> = {
  fields?: ReactNode;
  /** Return only the attendee answers that belong on a create or hold command. */
  getAnswers?: () => Answers;
  /** Display the snapshot instead of the disabled fields during review. */
  renderAnswers?: (answers: Readonly<Answers>) => ReactNode;
};

export type BookingProps<Answers = unknown> = BookingFields<Answers> & {
  className?: string;
  /** Initial contact for this booking scope. Change scope when switching accounts. */
  attendee?: BookingAttendee;
  weekStart?: Weekday;
  translate?: (label: string, count?: number) => string;
  overlay?: OverlayController;
  adapter: BookingAdapter<Answers>;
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
  /** Replace the fields and their answer callbacks together. Null omits both. */
  fieldsForSelection?: (
    selection: BookingSelection,
    defaults: Readonly<BookingFields<Answers>>,
  ) => BookingFields<Answers> | undefined | null;
  /** Return a localized issue to keep invalid answers out of review and submission. */
  validateAnswers?: (
    answers: Readonly<Answers>,
    selection: BookingSelection,
  ) => string | undefined;
  policy?: ReactNode;
  details?: (booking: Reservation) => ReactNode;
  onBooked?: (booking: Reservation) => void;
  onRestart?: () => void;
};
