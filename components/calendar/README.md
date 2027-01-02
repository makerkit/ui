# Calendar and scheduling

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** React and the calendar and form controls from `@kit/ui`. The Temporal API via `temporal-polyfill` handles dates, time zones and daylight saving transitions.

Start with a date field on a record. Add timed meetings, editable hours or a reservation workflow only when your app needs them.

Try the [clinic front desk](https://ui.makerkit.dev/screens/clinic). Select a free half hour on the clinician schedule, register a fictional patient and review the visit. Reschedule it, check in or fill a newly freed slot from the waitlist. Both patient and clinician availability use the same in-memory appointments.

Try the [meeting-room booking desk](https://ui.makerkit.dev/screens/booking). Compare [room layouts, equipment and openings](https://ui.makerkit.dev/screens/booking#new-booking) for the same day and time zone. Reserve a room, move or cancel the reservation and check the updated inventory. Opening hours and date exceptions apply to new bookings and rescheduling. The example uses local sample data.

Try the full-page [production studio example](https://ui.makerkit.dev/screens/studio). Move a shoot and check the updated shot schedule in Files.

## Installation and quick start

Run `npx @makerkit/cli plugins add calendar` in an eligible MakerKit app. Review existing customizations and base versions before accepting upgrades. The editable source lands in `packages/ui/src/plugins/calendar`. Your host supplies React 19, Tailwind scanning of package sources, and its public UI primitives. The only additional runtime package is temporal-polyfill.

Use the host `@kit/ui/calendar` when picking a date. Use Calendar when displaying records. The following five client components can live together in one file. The first maps your existing CRM fields and keeps the original deal for callbacks. Omit getEvent if records already satisfy EventData.

```tsx
'use client';
import { useState } from 'react';

import {
  Calendar,
  type Change,
  type EventData,
  type View,
} from '@kit/calendar';
import {
  BookingWidget,
  type BookingAdapter,
  type Service,
} from '@kit/calendar/booking';
import {
  AvailabilityEditor,
  ResourceCalendar,
  type Schedule,
} from '@kit/calendar/scheduling';

type Deal = { key: string; company: string; close: string };
export function Pipeline({
  deals,
  inspect,
}: {
  deals: Deal[];
  inspect: (deal: Deal) => void;
}) {
  return (
    <Calendar
      events={deals}
      getEvent={(deal) => ({
        kind: 'date',
        id: deal.key,
        title: deal.company,
        date: deal.close,
      })}
      onEventClick={inspect}
      renderEvent={(deal) => <b>{deal.company}</b>}
    />
  );
}

export function Meetings({
  events,
  save,
}: {
  events: EventData[];
  save: (
    move: Change<EventData>,
  ) => Promise<'accepted' | 'rejected' | 'unknown'>;
}) {
  const [date, navigate] = useState('2027-01-11');
  const [view, choose] = useState<View>('week');
  return (
    <Calendar<EventData>
      events={events}
      date={date}
      view={view}
      onDateChange={navigate}
      onViewChange={choose}
      timeZone="Europe/London"
      onMove={save}
      allowResize
    />
  );
}

export function Checkout({
  service,
  adapter,
  scope,
}: {
  service: Service;
  adapter: BookingAdapter;
  scope: string;
}) {
  return (
    <BookingWidget
      service={service}
      adapter={adapter}
      scope={scope}
      timeZone="Asia/Singapore"
    />
  );
}

export function Studios({ rows }: { rows: EventData[] }) {
  const rooms = [
    { key: 'room', name: 'Studio A' },
    { key: 'camera', name: 'Camera' },
  ];
  return (
    <ResourceCalendar
      resources={rooms}
      getResource={(r) => ({ id: r.key, label: r.name })}
      events={rows}
      timeZone="UTC"
      hours={[8, 18]}
      readOnly
    />
  );
}

export function Settings() {
  const [hours, edit] = useState<Schedule>({
    timeZone: 'UTC',
    rules: [{ weekday: 1, start: '09:00', end: '17:00' }],
    overrides: [],
  });
  return <AvailabilityEditor value={hours} onChange={edit} />;
}
```

To populate Studios, pass a timed record with one stable ID, ISO start and end, and `resources: ['room', 'camera']`. Both lanes resolve to that same record. Checkout accepts the application adapter described below. Supply a fresh scope when tenant, actor, guest grant or permissions change.

## From CRM to scheduling

Use a single authorized query owner above Data Table, Kanban and Calendar. Keep stable IDs across layouts. Map each scheduled occurrence to a distinct event ID, keep unscheduled items in a separate list, and update the owning deal by revision. Use Entity Picker for eligible owners and contacts, Properties for metadata and DateTimeInput, Editor for optional JSON descriptions and Timeline for ordered activity. Use those packages through the app, independently of Calendar.

Internal Tools can continue to parse the route month, check date field visibility, apply saved views and request the bounded page. Set date to a civil day in that month. Preserve authorized filters on navigation, drop the old page and use onEventClick for routing. Date fields keep their ISO keys. Date-time fields use their declared zone. Apply tenant, access, filter and interval predicates before counting or paging. Supply partial and loadMore on incomplete results. Supply authorized totals indexed by day when available. A trailing plus indicates a lower bound. A sparse page cannot prove a day is free.

### Views and interaction

Use defaultDate and defaultView for internal navigation, or own date and view with onDateChange and onViewChange. Pass views to restrict the switcher. onRangeChange receives from, until and days. Cancel old reads or discard responses by scope and range. Provide a stable getEvent function, locale, labels, loading, error and onRetry. Inject toolbarActions or replace the toolbar with a function receiving CalendarToolbar props. Keep arbitrary actions separate from button content.

- Month uses complete ISO weeks, default Monday. Set weekStart and visibleWeekdays using Monday 1 through Sunday 7. Set limit to bound visible rows per cell. Overflow opens a day list. Below 48rem of container width, the month uses presence markers and shows the selected day's agenda underneath. Set showDayAgenda to keep the agenda visible on wider screens too. The panel uses the agenda variant of renderEvent. Include the record name, time and owner there. Use compare for stable application ordering, disabledDate for creation restrictions, renderDay for header content and renderEvent for non-interactive card contents. Include status in the text.
- Week and day use hours as a half-open pair of local hours, interval in elapsed minutes, initialHour for scrolling and working for highlighting. All-day rows sit above timed lanes. Adjacent spans reuse a column. A connected overlap group shares its maximum column count. Very dense appointments may need day view, horizontal scrolling or Agenda.
- Agenda groups by day, week or a custom key. Direction can be past, upcoming or all. Supply now for a deterministic cutoff and loadMore for server history. Calendar's agenda covers 30 days. Use standalone Agenda for arbitrary pages.
- ResourceCalendar takes a bounded resource list and getResource. Filter and group resources in the app. Supply shared IDs, lane headers, capacity and explicit blocked records. AvailabilityGrid shows labeled working, busy, blocked and available intervals. Both AvailabilityGrid and TimeSlotPicker render readable rows when onChange is omitted. Only enable selection for authoritative choices. Shared booking IDs link allocations on focus and hover. Set linkedResources to false to disable this behavior.

Activate a date or time with a pointer or keyboard. Tab enters Month on one date. Use the arrows to reach another date, Enter to activate it and Tab to reach its records. In Week and Day, use Up and Down for times, Left and Right for days or resources, Home and End for the first and last slots, and Enter to select. Drag across slots to select a range. Drag the grip or activate it to choose a destination. Escape cancels. The dialog can change duration with allowResize and choose a resource with allowReassign. Enable these only when the server supports the operation. Use readOnly for inspection and keep app controls consistent. On narrow screens choose day or agenda initially, or let the grid scroll. Keep labels short and pass translated toolbar labels and localized date formats. Scheduling and booking action copy is English in the editable source.

Each move contains record, previous, next, requestId and optionally resource. Recheck the captured version, access and destination in one server transaction. Return accepted, rejected or unknown. Calendar leaves the snapshot with the caller and serializes submissions. If you project locally, discard only the matching projection and accept newer revisions over older responses. An unknown move locks that record at the captured version. Reconcile by request ID before providing a new revision or remounting Calendar after a confirmed no-op. For bookings, use onEventClick to open BookingDetails and RescheduleDialog. Never save a dragged timestamp as a reservation.

### Restrict slots and moves

Use `working` for shading. To close a room for lunch, check the entire half-open interval for both selection and movement. Dragging across a closure is checked as a single range. Arrow keys skip unavailable slots. The move dialog and drag preview use the same proposed movement as the final check. `labels.unavailable` sets the message for an unavailable proposal.

```tsx
function free(room?: string, start?: string, end?: string) {
  if (room !== 'west' || !start || !end) return true;
  return (
    Date.parse(end) <= Date.parse('2027-01-11T12:00:00Z') ||
    Date.parse(start) >= Date.parse('2027-01-11T13:00:00Z')
  );
}

const permissions = {
  canSelectSlot: ({ resource, start, end }: Destination) =>
    free(resource, start, end),
  canMove: ({ resource, next }: Omit<Change<EventData>, 'requestId'>) =>
    next.kind !== 'timed' || free(resource, next.start, next.end),
};
```

Import the three types from `@kit/calendar` and spread `permissions` on Calendar or ResourceCalendar. For a recurring closure, resolve each local interval in the resource zone. Date-only selections have no start or end. For a multi-resource move also check `previous.resources`. Recheck permissions, availability and event version transactionally on the server.

Keep `lanes`, `allowResize`, `allowReassign` and `canMove` current during edits. The move dialog blocks a removed destination, a changed duration after resizing is revoked, or an assignment change after reassignment is revoked. Choose an available resource or reopen the event to start from its current duration and room. Escape cancels an in-progress drag. Keyboard activation remains available immediately afterward.

### Time contracts

- A date event is a single YYYY-MM-DD key. An allDay record spans date through the day before until. Timed start and end are offset-bearing instants. Preserve UTC millisecond values. All intervals are half-open.
- The Temporal implementation matches Stack. Day boundaries use the first real instant on the day. Skipped days have no slots. A time grid uses elapsed minutes, including repeated hours or a 30-minute change. Local editing rejects gaps and folds. A supplied instant remains unambiguous. Schedule rules use an explicit IANA zone and HH:MM. Only an exclusive end may equal 24:00.
- DateRangePicker returns inclusive civil endpoints or null. Pass min, max, disabledDate, choices, months and today. Its presets use Monday weeks. Convert an inclusive end to the start of the next **civil** day for timestamp queries. Stack availability dates already include both endpoints. Use bounds for exact day edges.
- TimePicker keeps typed drafts and emits canonical strings when valid. Pass an integer step of 1 to 1440 minutes. Arrow keys find the next permitted step from midnight, including after off-step input. Use clockRange from the model to show local intervals with dates across midnight and offsets across a transition. Validate before saving. DurationPicker uses integer minutes. TimezonePicker accepts allowed and suggested zones. Pass at for the relevant offset. A viewer change redisplays the same instant. EventEditor keeps wall hours when its scheduling zone changes.
- Mount EventEditor inside your Dialog or Sheet, keyed by record and access scope. Capture initial and version once. Keep the live version prop current for conflict detection. Supply fields for participants, resources and metadata and description for an optional RichTextEditor. Use onDirtyChange to guard Escape, outside clicks and Cancel. Include participant and resource IDs in the draft. Track separately controlled rich text alongside that dirty flag. onSave receives draft, validated span and captured version. Return a safe error message for a definite refusal or close on success. A thrown error locks Save until the application reconciles and remounts the editor.
- RecurrenceEditor takes the first instant, a zone, daily or weekly frequency and a total count from 2 to 52. Preview preserves the first instant and local hours. Stack uses the earlier offset for subsequent folds and rejects a gap. Submit one createRecurring operation. Failure rolls back the entire series. Pass a zero-based conflictIndex only for a known failed session. Cancel an individual occurrence by its own ID and version.

Use the same `weekStart` for Calendar, DateRangePicker, `presets(today, weekStart)`, BookingWidget, RescheduleDialog and PersonalWeek. The standalone overlay reader takes `useOverlayWeek(overlay, date, zone, refresh, weekStart)`. Calendar and Metrics use ISO weekdays, Monday 1 by default through Sunday 7. Filters uses Sunday 0, so pass `weekStart === 7 ? 0 : weekStart` to Filters. Save the week start with the report period.

## Working hours and bookings

`BookingWidget.translate(label, count?)` covers week navigation, availability views, time slots, holds, rescheduling and uncertain reservation controls. Preserve `{date}` in load errors. Supply `locale` separately for date and number formatting. `TimeSlotPicker`, `BookingDetails`, `BookingHold` and `RescheduleDialog` also accept `translate` when rendered directly.

AvailabilityEditor edits weekly rules. Copy split intervals to a specific day or all open weekdays. The bulk action preserves closed days. Undo restores the previous rules until another interval edit. Toggling a weekday or override off and on restores its last draft during this editing session. Remount editors after saving or discarding to clear those drafts. Save only when validSchedule succeeds. ScheduleOverrides replaces all hours on each selected local date. Empty intervals close that date. Removing the override restores weekly hours. Apply edits in a version-checked transaction. A staff block reserves a resource independently of its schedule. BookingTypeEditor exposes duration, spacing, notice, buffers, window, limits, mode and approval. Use validService with validSchedule before saving. A rolling window of zero allows only the current schedule-local day. Daily and weekly caps accept up to 32,767 bookings each. Repeat validation in the server handler. Compose assigned resources and schedules through children. Map description to metadata, zero limits to omitted caps and days to a rolling window. Capacity belongs to the resource.

Use BookingWidget embedded in a page or a host dialog. Select the service in the parent. Provide service.id, name, durationMinutes and optional maxSeats, hold or requiresConfirmation. Use separate types for classes with holds and services requiring approval. Keep additional form state above the widget and pass controlled fields. Validate answers on the server. Keep date with onDateChange and timeZone with onTimeZoneChange in the same owner as the resource calendar. Uncontrolled values initialize the widget. Use onBusyChange to lock external service changes while a write is unresolved. Supply getResourceLabel for authorized display names in rescheduling. Reserve details for staff-only controls and history. TimeSlotPicker groups actual instants by local day and displays offsets when they differ. It never computes bookability from gaps.

To prefill the attendee, pass `attendee={{ name: user.name, email: user.email }}`. Set `readOnly: true` for a signed-in attendee whose contact comes from an account. Omitting `attendee` keeps the blank guest form. The widget captures the initial contact and its editability once per session so an ordinary rerender cannot overwrite edits or a reviewed request. Wait for account details before mounting. Change `scope` whenever the account, access or contact revision changes and reset the private calendar source scope too. Use `onBusyChange` to prevent switching during a write. Resolve the authenticated identity and validate the contact again on the server. Use `initial` only for an existing reservation.

Both Calendar and BookingWidget accept `className`. Style the roots with `[data-slot=calendar]` and `[data-slot=booking-widget]`, or target `booking-summary`, `booking-attendee` and `booking-review` inside your widget. The widget's `translate` callback handles attendee form labels and the primary booking action. Pass `locale` for dates. The remaining scheduling and reservation controls use their existing English labels.

By date and Compare week share one inclusive set of slots for the displayed month and adjoining weekdays. Switching modes makes no additional request. The selected time belongs to its day in the viewer’s zone. Both modes are available for rescheduling. A standalone RescheduleDialog accepts onBusyChange to guard parent navigation while it verifies a write.

Use onRestart to clear the parent reservation when a guest starts over. Store receivedAt as the client’s Date.now() when receiving the server snapshot. Retain it with the Reservation across view changes and pass it to standalone BookingHold. Without it the countdown starts when the control mounts, so refresh the server snapshot on remount. Recheck expiry on every write.

### Capture additional answers at review

In **Building visits**, a Chicago property manager accepts pass-free visits during front desk hours. The guest sees New York time. Check `zoned(slot.startsAt, siteZone).hour` from `@kit/calendar/model` in `fieldsForSelection` and return `null` during desk hours. Switching from 6:30 PM to 5:30 PM takes the guest back inside Chicago desk hours and requires a fresh review without a pass. The in-memory adapter checks the original slot and entry policy. Validate the authenticated resident and pass again on your booking server.

Use `fieldsForSelection(selection, defaults)` to adapt additional inputs to the selected service, slot, time zone and seat count. The exported `BookingSelection` excludes the attendee's personal calendar. Return a complete `BookingFields` object with the fields and their matching answer callbacks, `undefined` to use the original settings, or `null` to omit both the fields and their answers. The widget keeps its contact form and submission controls. For example, `fieldsForSelection={({ seats }, defaults) => seats > 1 ? { ...defaults, fields: <GroupEquipment seats={seats} /> } : undefined}` keeps the original callbacks for both layouts.

Supply `validateAnswers(answers, selection)` alongside `getAnswers` to return a localized problem or `undefined`. The widget checks a copy when entering review and again before a new hold or booking. A problem returns the guest to the fields. Changing time, zone or seat count requires another review for selection-dependent answers. Recovery still uses the original command and request ID. The **Capacity class** preview limits Compact kits to a single seat and simulates stock changing during review. Recheck inventory, prices, selection and authorization on the server.

Use a controlled field in `fields` and provide `getAnswers` to capture structured-cloneable data when the guest presses Review booking. For example, a `BookingWidget<{ gear: string }>` can use `getAnswers={() => ({ gear })}` and `renderAnswers={({ gear }) => <p>Equipment kit · {gear}</p>}`. Return undefined to keep the disabled fields or null to omit them during review. Editing details and reviewing again replaces the snapshot. Reset the parent draft on account changes.

Give the transport the matching type `BookingAdapter<{ gear: string }>`. Read `command.answers` on create or hold, validate an explicit allowlist on the server, and bind those values to the same scoped request key. Reconciliation and permitted retries receive the original command even if the parent draft changes. Persist the answers when placing a hold. Confirmation uses the held reservation ID and version, so already reviewed answers stay on the reservation. Never include personal calendar events or identifiers in answers. See the Capacity class preview for an equipment kit and a simulated lost response.

### Private calendar overlay

Pass a calendar source to `useCalendarOverlay` in the guest's client component. Reuse the resulting controller with BookingWidget or a standalone RescheduleDialog. Omit the prop to keep the original booking flow. The overlay starts off. The guest can turn it on, choose calendars and switch between By date and Compare week. Conflicts stay selectable and a warning follows the choice into review.

```tsx
import {
  BookingWidget,
  useCalendarOverlay,
  type BookingProps,
  type CalendarSource,
} from '@kit/calendar/booking';

export function GuestBooking({
  source,
  ...booking
}: BookingProps & { source: CalendarSource }) {
  const overlay = useCalendarOverlay(source);
  return <BookingWidget {...booking} overlay={overlay} />;
}
```

Build the source in the app. A local feed, an authenticated free/busy endpoint and a combination of providers can all supply the same contract. For example, a viewer who granted free/busy access can supply an untitled interval.

```tsx
import type { CalendarSource } from '@kit/calendar/booking';

const source: CalendarSource = {
  scope: 'demo-viewer-v1',
  calendars: [{ id: 'work', label: 'Work' }],
  async load({ calendarIds }, signal) {
    signal.throwIfAborted();
    return calendarIds.includes('work')
      ? [
          {
            kind: 'timed',
            calendarId: 'work',
            start: '2027-01-11T09:15:00Z',
            end: '2027-01-11T10:00:00Z',
          },
        ]
      : [];
  },
};
```

- Set `scope` to an opaque key that changes with the viewer, tenant, connection set or permission revision. A changed key clears the selection and turns the overlay off. The optional `manage` node can render your Connect or Manage action. When no calendars are available, it is the only control shown. Your app owns sign-in, tokens, consent, disconnect and access checks.
- `load(query, signal)` receives selected calendar IDs, the viewer's timeZone and a Monday-based civil range with inclusive from and exclusive until. This differs from Stack's inclusive availability query. Use `bounds(date, timeZone).start` for both boundaries. Forward the abort signal, authorize each calendar on every read and include events overlapping either boundary. Expand recurrence, handle cancellations and finish pagination in the adapter. Throw on missing coverage or a failed provider. Empty results mean a successful read.
- Return `PersonalEvent` records with an absolute timed span or a viewer-local date or allDay span. Supply a timed span for an all-day event anchored in another zone. Omit titles for private blocks. Set `busy: false` for informational events. Omit declined events unless the viewer chooses to see them. Adjacent intervals do not conflict. Calendar errors leave booking available with an explicit warning and retry. Refresh times reloads both sources.
- Personal data stays in the viewer UI and the calendar loader. Keep it out of booking commands, staff views, shared caches, analytics and logs. Mount the overlay only for the authenticated viewer of that calendar. The host's server decides bookability.
- For a standalone picker, call `const week = useOverlayWeek(overlay, date, timeZone)` from `@kit/calendar/scheduling`. Render `<CalendarOverlay overlay={overlay} week={week} />`, `<PersonalAgenda week={week} date={date} timeZone={timeZone} />` and pass `overlay={week}` to TimeSlotPicker. Use PersonalWeek with the ready schedule, authorized slots and onSelect for a weekly comparison. For custom UIs, `personalSchedule(events, query)` from the model exposes onDay, conflicts and covers. Check coverage before labeling an interval clear.

### Stack adapter

Implement BookingAdapter on an authenticated application boundary. Keep the SDK, tenant resolution and staff client on the server. Browser scope keys isolate UI state only. Derive access on each request, including guest reads. Restrict booking IDs, services, resource choices, reviewer actions, seat limits and returned metadata. Construct staff options from trusted policy. Never forward arbitrary options.

1. list receives a bounded inclusive viewer-date query and AbortSignal. Call availability.list for new reservations. Call availability.listForReschedule with the authorized bookingId for a move. Return its bookingVersion with the slots. A preview excludes the booking's own usage. Keep the same scheduling policy on preview and write.
2. Return conflict on a definitive slot rejection to reload alternatives while preserving guest details. Keep uncertain writes on the reconciliation path. write accepts a Command with a stable key. Use that key as the idempotencyKey. Create or hold once with bookingTypeId, startsAt, seats and validated attendees. Let Stack choose the round-robin host or allocate all assigned resources in one call. Use confirm, approve, reject, cancel and reschedule with the corresponding ID and expectedVersion. For moves take the version from the preview. Reject malformed commands and missing versions before calling the SDK.
3. Return a projected Reservation and allowed actions. On conflict return a safe message and the latest authorized booking. On access loss set denied. Throw on unknown outcomes, including a failed receipt read after a successful write. The widget blocks repeated submission and keeps the command for an explicit check. reconcile must read durable authoritative state and return the result, unknown or retry. Permit retry only for the identical intent when replay is safe. Persist identities across navigation in the app and reconcile beyond the SDK replay window.
4. Pass serverNow and holdExpiresAt for the countdown. The server decides validity. A held row may remain after the deadline until maintenance runs. Release through cancel and refresh availability after expiry. Pending approval consumes capacity. Keep audit history out of guest responses. Show staff history from bookings.history through details and provide cancellation terms through policy.

The Calendar explorer uses these Booking capabilities on the server. Upgrade the server SDK and its adapter together. Calendar stays independent of the SDK.

- Supply trusted `externalBusy` on staff scheduling calls. Each resource ID maps to half-open `{ startsAt, endsAt }` intervals. Refresh the snapshot on reads and again before placement. Supply an explicit empty array for a free host. Stop if the provider fails or omits a candidate. Guest overlays stay local.
- Request `includeRemainingSeats: true` for shared-capacity slots and map `remainingSeats` to `Slot.remaining`. This is the largest party that fits before booking. Always recheck on submission.
- For staff lanes, authorize the resources and pass `resourceIds` and `range` to `bookings.list` before paging. Each match contains all allocations. Authorize and project the result for the viewer.
- To compare unsaved settings, use `staff().availability.list` with `policy.schedule` and a list-only `draft`. Capture the original schedule and booking type versions independently. Supply each as `expectedVersion` when saving in a transaction. Pass each new schedule version to the next override operation.
- On a lost response, call `bookings.reconcile({ operation, idempotencyKey })` outside the transaction. Save a durable binding between the key, tenant, authenticated actor and exact request. Check it on both writes and recovery. The lookup itself compares only the tenant, operation and key. Reauthorize the returned ID or series IDs and fetch current state. An unknown claim can be pending, absent or expired. Keep the action unresolved until authoritative evidence arrives.

The application owns reminders, messaging, payments, external links and calendar synchronization. Keep these outside the reservation write unless using compatible transactional clients. The host owns authentication, routing, query caching and accessible primitive behavior.

## Choosing a component

For developers and coding agents, choose the smallest surface that owns the interaction.

| Goal                                                        | Start with                               |
| ----------------------------------------------------------- | ---------------------------------------- |
| Pick a date in a form                                       | Host shadcn Calendar                     |
| Compare records by day, week or month                       | Calendar and a stable record accessor    |
| Read a paged history or a compact mobile schedule           | Agenda                                   |
| Compare staff or equipment side by side                     | ResourceCalendar                         |
| Change local opening hours or holidays                      | AvailabilityEditor and ScheduleOverrides |
| Present authorized slots and collect a reservation          | BookingWidget and a server adapter       |
| Allocate capacity, handle conflicts or change a reservation | Stack Booking on the server              |

Bound reads to the visible window. Index a page once, pass stable functions and avoid one request per slot. Limit resource lanes before rendering. Page long histories by cursor. Calendar shares a minute tick across events. Use the booking and scheduling subpaths only on screens that need them.

Preserve the native button and dialog behavior when customizing a card. Keep separate controls for editing, route changes and moving. Provide a text label for every color or icon, test keyboard focus on return and verify the host date picker with assistive technology. Test changes in both themes and at narrow widths.

## Public API reference

| Entry                    | Exports and use                                                                                                                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| @kit/calendar            | Calendar, CalendarToolbar, CalendarEvent and Agenda. Use CalendarProps, Change, Destination, Lane, EventData, View, Span, Range and Labels for application adapters.                                                                                         |
| @kit/calendar/model      | Pure range, navigate, startWeek, addDays, bounds, civil, wall, resolveLocal, instant, zoned, indexDays, layout, slotsForDay, shift, validTime, validHours, validSchedule, occurrences and personalSchedule.                                                  |
| @kit/calendar/scheduling | DateRangePicker, presets, TimePicker, DurationPicker, TimezonePicker, RecurrenceEditor, EventEditor, eventSpan, AvailabilityEditor, ScheduleOverrides, ResourceCalendar, AvailabilityGrid, TimeSlotPicker, BookingTypeEditor and the overlay controls above. |
| @kit/calendar/booking    | BookingWidget, BookingDetails, BookingHold, RescheduleDialog, BookingTypeEditor, validService, TimeSlotPicker and slotKey. Use BookingAdapter, Search, Command, MutationResult, Service and Reservation at the boundary.                                     |
