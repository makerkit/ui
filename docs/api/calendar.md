# @kit/calendar

Generated with pnpm api-report.

```ts
export { Calendar, type CalendarProps, type Change, type Destination, type Lane, } from './calendar';
export { CalendarToolbar, CalendarEvent, Agenda, type ToolbarProps, type AgendaProps, type Labels, } from './display';
export type { EventData, Span, View, Range } from './model';

import { Temporal } from 'temporal-polyfill/implementation';
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type View = 'month' | 'week' | 'day' | 'agenda';
export type Span = {
    kind: 'date';
    date: string;
} | {
    kind: 'allDay';
    date: string;
    until: string;
} | {
    kind: 'timed';
    start: string;
    end: string;
};
export type EventData = Span & {
    id: string;
    title: string;
    subtitle?: string;
    status?: string;
    location?: string;
    participants?: ReadonlyArray<string>;
    resources?: ReadonlyArray<string>;
    color?: 'accent' | 'positive' | 'warning' | 'neutral';
    readOnly?: boolean;
    version?: number | string;
};
export type Source<T> = {
    events: ReadonlyArray<T>;
} & ({
    getEvent: (record: T) => EventData;
} | {
    events: ReadonlyArray<T & EventData>;
    getEvent?: never;
});
export declare function entries<T>(source: Source<T>): {
    record: T;
    event: EventData;
}[];
export type Entry<T> = {
    record: T;
    event: EventData;
};
export declare const weekdays: Array<Weekday>;
export declare function day(value: string): Temporal.PlainDate;
export declare const addDays: (date: string, days: number) => string;
export declare const weekday: (date: string) => Weekday;
export declare function startWeek(date: string, first?: Weekday): string;
export declare function navigate(date: string, view: View, step: number): string;
export declare function range(date: string, view: View, first?: Weekday): {
    from: string;
    until: string;
    days: string[];
};
export type Range = ReturnType<typeof range>;
export declare const iso: (ms: number) => string;
export declare const instant: (text: string) => number;
export declare const zoned: (text: string, zone: string) => Temporal.ZonedDateTime;
export declare const civil: (text: string, zone: string) => string;
export declare function wall(text: string, zone: string): string;
export declare function resolveLocal(text: string, zone: string): string;
export declare function bounds(date: string, zone: string): {
    start: number;
    end: number;
};
export declare function formatDay(date: string, locale?: string, options?: Intl.DateTimeFormatOptions): string;
export declare function clock(value: string, zone: string, ...[locale, offset]: [locale?: string, offset?: boolean]): string;
export declare function clockRange(start: string, end: string, ...[zone, locale, showOffset]: [
    zone: string,
    locale?: string,
    showOffset?: boolean
]): string;
export declare function eventStart(e: Span, zone: string): string;
export declare function indexDays<T>(rows: Array<Entry<T>>, days: Array<string>, ...[zone, compare]: [zone: string, compare?: (a: T, b: T) => number]): Map<string, Entry<T>[]>;
export declare function overflow(loaded: number, limit: number, ...[partial, total]: [partial?: boolean, total?: number]): string;
export type Interval = {
    start: number;
    end: number;
    id: string;
};
export declare function layout<T extends Interval>(items: Array<T>, from: number, until: number): {
    item: T;
    start: number;
    end: number;
    column: number;
    columns: number;
}[];
export declare function slotsForDay(date: string, zone: string, ...[step, hours]: [step?: number, hours?: [number, number]]): Interval[];
export declare function shift(e: Span, date: string, ...[zone, at]: [zone: string, at?: string]): Span;
export type Hours = {
    start: string;
    end: string;
};
export type Schedule = {
    timeZone: string;
    rules: Array<Hours & {
        weekday: Weekday;
    }>;
    overrides: Array<{
        date: string;
        intervals: Array<Hours>;
    }>;
};
export declare function validTime(s: string, end?: boolean): boolean;
export declare function validHours(values: Array<Hours>): boolean;
export declare function validSchedule(value: Schedule): boolean;
export type Recurrence = {
    frequency: 'daily' | 'weekly';
    count: number;
    timeZone: string;
};
export declare function occurrences(start: string, r: Recurrence): string[];
export declare function pickerLabels(locale?: string): {
    labelDayButton: (date: Date, modifiers: Record<string, boolean>) => string;
};
/** Viewer-local civil days or absolute instants. Omit titles for free/busy-only access. */
export type PersonalEvent = Span & {
    calendarId: string;
    title?: string;
    busy?: boolean;
};
export type OverlayQuery = {
    calendarIds: ReadonlyArray<string>;
    from: string;
    until: string;
    timeZone: string;
};
export type PersonalInterval = {
    calendarId: string;
    title: string;
    busy: boolean;
    allDay: boolean;
    start: number;
    end: number;
};
/** Index selected calendars separately from the bookable slots. */
export declare function personalSchedule(events: ReadonlyArray<PersonalEvent>, query: OverlayQuery): {
    covers(slot: {
        startsAt: string;
        endsAt: string;
    }): boolean;
    onDay(date: string): PersonalInterval[];
    conflicts(slot: {
        startsAt: string;
        endsAt: string;
    }): PersonalInterval[];
};

import { type ReactNode } from 'react';
import { type View, type Weekday, type EventData, type Source } from './model';
export type Labels = Partial<Record<View | 'today' | 'tomorrow' | 'next' | 'previous' | 'jump' | 'empty' | 'unavailable' | 'loading' | 'retry' | 'more' | 'move' | 'cancel' | 'save' | 'allDay' | 'load' | 'view' | 'partial', string>>;
export declare function Choice<V extends string>({ label, options, value, onChange, disabled, }: {
    label: string;
    options: ReadonlyArray<{
        value: V;
        label: string;
    }>;
    value: V;
    onChange: (value: V) => void;
    disabled?: boolean;
}): import("react").JSX.Element;
export type ToolbarProps = {
    date: string;
    view: View;
    onDateChange: (day: string) => void;
    onViewChange: (view: View) => void;
    views?: ReadonlyArray<View>;
    weekStart?: Weekday;
    locale?: string;
    today?: string;
    timeZone?: string;
    labels?: Labels;
    actions?: ReactNode;
};
export declare function CalendarToolbar({ date, view, onDateChange, onViewChange, weekStart, locale, timeZone, today: suppliedToday, views, labels: l, actions, }: ToolbarProps): import("react").JSX.Element;
export type Display = {
    timeZone?: string;
    locale?: string;
    labels?: Labels;
    today?: string;
    weekStart?: Weekday;
};
export declare function CalendarEvent({ event: e, variant, timeZone, locale, pending, tabIndex, icon, children, onClick, labels, }: Display & {
    event: EventData;
    variant?: View | 'resource' | 'allDay';
    pending?: boolean;
    tabIndex?: number;
    icon?: ReactNode;
    children?: ReactNode;
    onClick?: () => void;
}): import("react").JSX.Element;
export type Presentation<T> = Display & {
    onEventClick?: (record: T) => void;
    renderEvent?: (record: T, view: View) => ReactNode;
    actions?: (record: T) => ReactNode;
    loadMore?: () => void;
    emptyState?: ReactNode;
    partial?: boolean;
    filtered?: boolean;
    onClearFilters?: () => void;
};
export type AgendaProps<T> = Source<T> & Presentation<T> & {
    groupBy?: 'day' | 'week' | ((record: T) => string);
    direction?: 'past' | 'upcoming' | 'all';
    now?: string;
};
export declare function emptyMessage(partial?: boolean, filtered?: boolean): "No events in this range" | "No events match the current filters." | "No events on this page. More results may be available.";
export declare function Agenda<T = EventData>(props: AgendaProps<T>): import("react").JSX.Element;

import type { ReactNode } from 'react';
import { type Presentation, type ToolbarProps } from './display';
import { type Source, type Span, type View, type Weekday, type EventData, type Range } from './model';
export type Destination = {
    date: string;
    start?: string;
    end?: string;
    resource?: string;
};
export type Change<T> = {
    record: T;
    previous: EventData;
    next: Span;
    resource?: string;
    requestId: string;
};
export type Lane = {
    id: string;
    label: string;
    group?: string;
    capacity?: number;
    header?: ReactNode;
};
export type CalendarProps<T> = Source<T> & Presentation<T> & {
    className?: string;
    date?: string;
    defaultDate?: string;
    view?: View;
    defaultView?: View;
    views?: ReadonlyArray<View>;
    now?: string;
    onDateChange?: (date: string) => void;
    onRangeChange?: (range: Range) => void;
    onViewChange?: (view: View) => void;
    visibleWeekdays?: ReadonlyArray<Weekday>;
    hours?: [number, number];
    interval?: number;
    initialHour?: number;
    working?: (slot: Destination) => boolean;
    disabledDate?: (date: string) => boolean;
    /** Evaluated for each individual destination and the complete dragged selection. */
    canSelectSlot?: (slot: Destination) => boolean;
    /** Evaluated on the complete proposed span before a preview or write. */
    canMove?: (change: Omit<Change<T>, 'requestId'>) => boolean;
    readOnly?: boolean;
    onSelectSlot?: (slot: Destination) => void;
    onMove?: (change: Change<T>) => Promise<'accepted' | 'rejected' | 'unknown'>;
    allowResize?: boolean;
    allowReassign?: boolean;
    lanes?: Array<Lane>;
    renderDay?: (date: string) => ReactNode;
    toolbar?: (props: ToolbarProps) => ReactNode;
    toolbarActions?: ReactNode;
    compare?: (a: T, b: T) => number;
    limit?: number;
    showDayAgenda?: boolean;
    linkedResources?: boolean;
    totals?: Record<string, number>;
    loading?: boolean;
    error?: ReactNode;
    onRetry?: () => void;
};
export declare function Calendar<T = EventData>(props: CalendarProps<T>): import("react").JSX.Element;

export * from './controls';
export * from './editors';
export * from './resources';
export type { Schedule, Hours, Recurrence } from './model';
export { CalendarOverlay, PersonalAgenda, PersonalWeek, useCalendarOverlay, useOverlayWeek, type CalendarSource, type OverlayController, type OverlayWeek, } from './overlay';
export type { OverlayQuery, PersonalEvent } from './model';

import { type Weekday } from './model';
export type Control<T> = {
    value: T;
    onChange: (value: T) => void;
    disabled?: boolean;
    label?: string;
};
export type DateRange = {
    from: string;
    to: string;
};
export declare function presets(today: string, weekStart?: Weekday): Record<string, DateRange>;
export declare function DateRangePicker({ value, onChange, label, min, max, disabled, disabledDate, months, locale, today: providedToday, weekStart, choices: providedChoices, }: Control<DateRange | null> & {
    min?: string;
    max?: string;
    disabledDate?: (date: string) => boolean;
    months?: 1 | 2;
    locale?: string;
    today?: string;
    weekStart?: Weekday;
    choices?: Record<string, DateRange>;
}): import("react").JSX.Element;
export declare function TimePicker({ value, onChange, label, disabled, min, max, step, end, disabledTime, locale, hour12, }: Control<string> & {
    min?: string;
    max?: string;
    step?: number;
    end?: boolean;
    disabledTime?: (time: string) => boolean;
    locale?: string;
    hour12?: boolean;
}): import("react").JSX.Element;
export declare function DurationPicker({ value, onChange, min, max, choices, disabled, label, }: Control<number> & {
    min?: number;
    max?: number;
    choices?: Array<number>;
}): import("react").JSX.Element;
export declare function TimezonePicker({ value, onChange, allowed, suggested, label, at: suppliedAt, disabled, preview, }: Control<string> & {
    allowed?: Array<string>;
    suggested?: Array<string>;
    at?: string;
    preview?: boolean;
}): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { type Control } from './controls';
import { type EventData, type Recurrence } from './model';
export { AvailabilityEditor, ScheduleOverrides } from './availability';
export declare function RecurrenceEditor({ value, onChange, start, disabled, conflictIndex, frequencies, }: Control<Recurrence> & {
    start: string;
    conflictIndex?: number | undefined;
    frequencies?: Array<Recurrence['frequency']>;
}): import("react").JSX.Element;
export type Draft = {
    title: string;
    description: string;
    location: string;
    start: string;
    end: string;
    allDay: boolean;
    timeZone: string;
    participants?: Array<string>;
    resources?: Array<string>;
    recurrence?: Recurrence;
};
export declare function eventSpan(draft: Draft): {
    readonly kind: 'allDay';
    readonly date: string;
    readonly until: string;
    readonly start?: never;
    readonly end?: never;
} | {
    readonly date?: never;
    readonly until?: never;
    readonly kind: 'timed';
    readonly start: string;
    readonly end: string;
};
export declare function EventEditor({ initial, onSave, onCancel, readOnly, fields, description, allowRecurrence, version, onDirtyChange, }: {
    onDirtyChange?: (dirty: boolean) => void;
    initial: Draft;
    version?: EventData['version'];
    readOnly?: boolean;
    allowRecurrence?: boolean;
    fields?: (draft: Draft, update: (draft: Draft) => void) => ReactNode;
    description?: ReactNode;
    onCancel: () => void;
    onSave: (draft: Draft, span: ReturnType<typeof eventSpan>, version: EventData['version']) => Promise<void | string>;
}): import("react").JSX.Element;

import type { ReactNode } from 'react';
import { type CalendarProps, type Lane } from './calendar';
import { type Control } from './controls';
import { type EventData } from './model';
import { type OverlayWeek } from './overlay';
export declare function ResourceCalendar<R, T = EventData>({ resources, getResource, ...props }: CalendarProps<T> & {
    resources: ReadonlyArray<R>;
    getResource: (r: R) => Lane;
}): import("react").JSX.Element;
export type Slot = {
    startsAt: string;
    endsAt: string;
    resourceIds: ReadonlyArray<string>;
    remaining?: number;
    disabled?: boolean;
};
export declare function slotKey(slot: Slot): string;
export type Availability = Slot & {
    kind: 'available' | 'working' | 'busy' | 'blocked';
    label: string;
};
export declare function AvailabilityGrid({ intervals, emptyMessage, timeZone, locale, value, onChange, loading, }: {
    intervals: ReadonlyArray<Availability>;
    emptyMessage?: string;
    timeZone: string;
    locale?: string;
    value?: Slot;
    onChange?: (slot: Availability) => void;
    loading?: boolean;
}): import("react").JSX.Element;
export type SlotProps = {
    translate?: (label: string, count?: number) => string;
    overlay?: OverlayWeek | undefined;
    slots: ReadonlyArray<Slot>;
    value?: Slot | undefined;
    onChange?: (slot: Slot) => void;
    hideZone?: boolean;
    date?: string;
    timeZone: string;
    locale?: string;
    loading?: boolean;
    onRefresh?: () => void;
    renderInfo?: (slot: Slot) => ReactNode;
};
export declare function TimeSlotPicker({ translate: t, overlay, slots, value, onChange, timeZone, locale, loading, onRefresh, renderInfo, hideZone, date, }: SlotProps): import("react").JSX.Element;
export type ServiceSettings = {
    name: string;
    description: string;
    durationMinutes: number;
    slotIntervalMinutes: number;
    minNoticeMinutes: number;
    bufferBeforeMinutes: number;
    bufferAfterMinutes: number;
    windowDays: number;
    perDay: number;
    perWeek: number;
    requiresConfirmation: boolean;
    assignmentStrategy: 'collective' | 'round-robin';
};
export declare function validService(value: ServiceSettings): boolean;
export declare function BookingTypeEditor({ value, onChange, disabled, children, modes, }: Control<ServiceSettings> & {
    children?: ReactNode;
    modes?: Array<ServiceSettings['assignmentStrategy']>;
}): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { personalSchedule, type Weekday, type OverlayQuery, type PersonalEvent } from './model';
import type { Slot } from './resources';
export type CalendarSource = {
    /** Change this for each viewer, account or access revision. */
    scope: string;
    calendars: ReadonlyArray<{
        id: string;
        label: string;
    }>;
    load: (query: OverlayQuery, signal: AbortSignal) => Promise<ReadonlyArray<PersonalEvent>>;
    /** App-owned connection or account controls. */
    manage?: ReactNode;
};
export type OverlayController = {
    source: CalendarSource;
    enabled: boolean;
    calendarIds: ReadonlyArray<string>;
    setEnabled: (enabled: boolean) => void;
    setCalendarIds: (ids: ReadonlyArray<string>) => void;
};
export declare function useCalendarOverlay(source: CalendarSource): OverlayController;
export type OverlayWeek = {
    status: 'loading';
} | {
    status: 'error';
    retry: () => void;
} | {
    status: 'ready';
    schedule: ReturnType<typeof personalSchedule>;
};
export declare function useOverlayWeek(overlay: OverlayController | undefined, date: string, ...[timeZone, refresh, weekStart]: [
    timeZone: string,
    refresh?: number,
    weekStart?: Weekday
]): OverlayWeek | undefined;
export declare function CalendarOverlay({ overlay, week, }: {
    overlay: OverlayController;
    week: OverlayWeek | undefined;
}): import("react").JSX.Element;
export declare function PersonalAgenda({ week, date, timeZone, locale, }: {
    week: OverlayWeek | undefined;
    date: string;
    timeZone: string;
    locale?: string | undefined;
}): import("react").JSX.Element | null;
export declare function conflictLabel(week: OverlayWeek | undefined, slot: Slot): string | undefined;
export declare const conflictStyle = "relative border-destructive/30 bg-destructive/5 hover:bg-destructive/10 dark:bg-destructive/10";
export declare function ConflictMark({ inline }: {
    inline?: boolean;
}): import("react").JSX.Element;
export declare function ConflictNotice({ week, slot, }: {
    week: OverlayWeek | undefined;
    slot: Slot;
}): import("react").JSX.Element | null;
/** Align matching local start times across the week. Collapse to day groups on phones. */
export declare function PersonalWeek({ weekStart, date, timeZone, locale, slots, schedule, onSelect, }: {
    date: string;
    timeZone: string;
    locale?: string | undefined;
    weekStart?: Weekday;
    slots: ReadonlyArray<Slot>;
    schedule: ReturnType<typeof personalSchedule>;
    onSelect: (slot: Slot) => void;
}): import("react").JSX.Element;

export { BookingWidget, BookingDetails, BookingHold, RescheduleDialog, } from './reservations';
export type { BookingAdapter, Reservation, Service, Command, MutationResult, BookingAction, BookingProps, BookingAttendee, BookingFields, BookingSelection, Search, } from './reservations';
export { TimeSlotPicker, BookingTypeEditor, slotKey, validService, type ServiceSettings, type Slot, } from './resources';
export { CalendarOverlay, PersonalAgenda, PersonalWeek, useCalendarOverlay, useOverlayWeek, type CalendarSource, type OverlayController, type OverlayWeek, } from './overlay';
export type { OverlayQuery, PersonalEvent } from './model';

import { type BookingProps } from './booking-session';
export type { Service, BookingAction, Reservation, Search, Command, MutationResult, BookingAdapter, BookingAttendee, BookingSelection, BookingFields, BookingProps, } from './booking-session';
export { BookingHold, BookingDetails } from './booking-details';
export { RescheduleDialog } from './reschedule';
export declare function BookingWidget<Answers = unknown>(props: BookingProps<Answers>): import("react").JSX.Element;

import { type Control } from './controls';
import { type Schedule } from './model';
export declare function AvailabilityEditor({ value, onChange, disabled, locale, }: Control<Schedule> & {
    locale?: string;
}): import("react").JSX.Element;
export declare function ScheduleOverrides({ value, onChange, disabled, today, }: Control<Schedule['overrides']> & {
    today?: string;
}): import("react").JSX.Element;

import { type ReactNode, type Ref } from 'react';
import type { Reservation, Command, MutationResult, BookingAdapter, BookingProps } from './reservations';
export declare function useOperation<Answers>(adapter: BookingAdapter<Answers>, receive: (r: MutationResult) => void, t: NonNullable<BookingProps<Answers>['translate']>): {
    run: (input: Command<Answers>, check?: boolean) => Promise<void>;
    pending: boolean;
    disabled: boolean;
    recovery: import("react").JSX.Element | undefined;
};
export declare function BookingHold({ translate: t, deadline, serverNow, receivedAt, onConfirm, onRelease, onRefresh, disabled, }: {
    translate?: BookingProps['translate'];
    deadline: string;
    serverNow: string;
    receivedAt?: number | undefined;
    onConfirm?: () => void;
    onRelease?: () => void;
    onRefresh: () => void;
    disabled?: boolean;
}): import("react").JSX.Element;
export declare function seatLabel(count: number, t: NonNullable<BookingProps['translate']>, locale?: string): string;
export declare function intervalText({ start, end, zone, locale, }: {
    start: string;
    end: string;
    zone: string;
    locale?: string | undefined;
}): string;
export declare function BookingDetails({ translate: t, ref, booking: b, timeZone, locale, children, actions, }: {
    translate?: BookingProps['translate'];
    booking: Reservation;
    timeZone: string;
    locale?: string;
    children?: ReactNode;
    actions?: ReactNode;
    ref?: Ref<HTMLHeadingElement>;
}): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { type Weekday } from './model';
import { type OverlayController } from './overlay';
import { type Slot } from './resources';
export declare function useBookingSession<Answers>(props: BookingProps<Answers>): {
    setZone: import("react").Dispatch<import("react").SetStateAction<string>>;
    zone: string;
    date: string;
    navigate: (next: string) => void;
    booking: Reservation | undefined;
    receive: import("react").Dispatch<import("react").SetStateAction<Reservation | undefined>>;
    pick: import("react").Dispatch<import("react").SetStateAction<Slot | undefined>>;
    conflict: string | undefined;
    replace: import("react").Dispatch<import("react").SetStateAction<string | undefined>>;
    track: import("react").Dispatch<import("react").SetStateAction<string>>;
    chosen: Slot | undefined;
    returnToReview: boolean;
    remember: import("react").Dispatch<import("react").SetStateAction<boolean>>;
    seats: number;
    count: import("react").Dispatch<import("react").SetStateAction<number>>;
    name: string;
    identify: import("react").Dispatch<import("react").SetStateAction<string>>;
    email: string;
    contact: import("react").Dispatch<import("react").SetStateAction<string>>;
    readOnly: boolean;
    invalidContact: boolean;
    snapshot: {
        answers: Answers;
    } | undefined;
    capture: import("react").Dispatch<import("react").SetStateAction<{
        answers: Answers;
    } | undefined>>;
    reviewedSlot: import("react").RefObject<string | undefined>;
    recordReview: (key: string | undefined) => void;
    contextKey: (s: Slot) => string;
    review: boolean;
    show: import("react").Dispatch<import("react").SetStateAction<boolean>>;
    refresh: number;
    reload: import("react").Dispatch<import("react").SetStateAction<number>>;
    warn: import("react").Dispatch<import("react").SetStateAction<string>>;
    denied: boolean;
    compare: boolean;
    setCompare: import("react").Dispatch<import("react").SetStateAction<boolean>>;
    personal: import("./overlay").OverlayWeek | undefined;
    reason: string;
    explain: import("react").Dispatch<import("react").SetStateAction<string>>;
    rescheduling: boolean;
    setRescheduling: import("react").Dispatch<import("react").SetStateAction<boolean>>;
    setDialog: import("react").Dispatch<import("react").SetStateAction<{
        action: BookingAction;
        version: number;
    } | undefined>>;
    dialog: BookingAction | undefined;
    reset: () => void;
    accept: (result: MutationResult) => void;
    op: {
        run: (input: Command<Answers>, check?: boolean) => Promise<void>;
        pending: boolean;
        disabled: boolean;
        recovery: import("react").JSX.Element | undefined;
    };
    heading: import("react").RefObject<HTMLHeadingElement | null>;
    stage: string;
    message: "" | import("react").JSX.Element;
    weekStart: Weekday;
    className: string | undefined;
    t: (label: string, count?: number) => string;
    overlay: OverlayController | undefined;
    adapter: BookingAdapter<Answers>;
    service: Service;
    locale: string | undefined;
    baseFields: ReactNode;
    fieldsForSelection: ((selection: BookingSelection, defaults: Readonly<BookingFields<Answers>>) => BookingFields<Answers> | null | undefined) | undefined;
    readAnswers: (() => Answers) | undefined;
    validateAnswers: ((answers: Readonly<Answers>, selection: BookingSelection) => string | undefined) | undefined;
    displayAnswers: ((answers: Readonly<Answers>) => ReactNode) | undefined;
    policy: ReactNode;
    onRestart: (() => void) | undefined;
    details: ((booking: Reservation) => ReactNode) | undefined;
    onTimeZoneChange: ((zone: string) => void) | undefined;
    getResourceLabel: ((id: string) => string) | undefined;
};
export type Service = {
    id: string;
    name: string;
    description?: string;
    durationMinutes: number;
    maxSeats?: number;
    requiresConfirmation?: boolean;
    hold?: boolean;
};
export type BookingAction = 'confirm' | 'approve' | 'reject' | 'cancel' | 'reschedule';
export type Reservation = {
    id: string;
    version: number;
    service: string;
    serviceId?: string;
    startsAt: string;
    endsAt: string;
    status: 'pending' | 'confirmed' | 'cancelled' | 'rejected' | 'expired' | 'held';
    resources: Array<string>;
    participants: Array<string>;
    seats: number;
    location?: string;
    actions: Array<BookingAction>;
    holdExpiresAt?: string;
    serverNow: string;
    receivedAt?: number;
    history?: Array<{
        id: string;
        type: string;
        at: string;
    }>;
};
export type Search = {
    service: string;
    from: string;
    to: string;
    timeZone: string;
    seats: number;
    bookingId?: string;
};
export type Command<Answers = unknown> = {
    key: string;
} & ({
    action: 'create' | 'hold';
    answers?: Answers;
    service: string;
    slot: Slot;
    seats: number;
    name: string;
    email: string;
    timeZone: string;
} | {
    action: 'cancel' | 'reject' | 'approve' | 'confirm';
    id: string;
    version: number;
    reason?: string;
} | {
    action: 'reschedule';
    id: string;
    version: number;
    slot: Slot;
});
export type MutationResult = {
    ok: true;
    booking: Reservation;
} | {
    ok: false;
    message: string;
    booking?: Reservation;
    denied?: boolean;
    conflict?: boolean;
};
export type BookingAdapter<Answers = unknown> = {
    list: (query: Search, signal: AbortSignal) => Promise<{
        slots: Array<Slot>;
        bookingVersion?: number;
    }>;
    write: (command: Command<Answers>) => Promise<MutationResult>;
    reconcile: (command: Command<Answers>) => Promise<MutationResult | 'retry' | 'unknown'>;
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
    fieldsForSelection?: (selection: BookingSelection, defaults: Readonly<BookingFields<Answers>>) => BookingFields<Answers> | undefined | null;
    /** Return a localized issue to keep invalid answers out of review and submission. */
    validateAnswers?: (answers: Readonly<Answers>, selection: BookingSelection) => string | undefined;
    policy?: ReactNode;
    details?: (booking: Reservation) => ReactNode;
    onBooked?: (booking: Reservation) => void;
    onRestart?: () => void;
};

import { type ReactNode } from 'react';
import { type Weekday } from './model';
import { type OverlayController } from './overlay';
import type { Reservation, MutationResult, BookingAdapter, BookingProps } from './reservations';
export declare function RescheduleDialog<Answers = unknown>({ translate: t, weekStart, overlay, booking, adapter, timeZone, policy, getResourceLabel, locale, onResult, onBusyChange, }: {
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
}): import("react").JSX.Element | null;
```
