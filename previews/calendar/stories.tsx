'use client';

import type { ComponentType } from 'react';

import { BookingDemo } from './booking';
import CRM from './crm';
import { Lab } from './lab';
import Editorial from './minimal';
import Visits from './visits';

function story(name: string, Example: ComponentType, prompt: string) {
  return {
    name,
    href: '/calendar?example=' + encodeURIComponent(name),
    prompt:
      'Use @kit/calendar. ' +
      prompt +
      ' Keep access checks, versions and writes in the application. Use public host UI exports and preserve edits.',
    render: () => (
      <main className="mx-auto w-full max-w-7xl min-w-0 px-3 py-5 sm:px-6">
        <Example />
      </main>
    ),
  };
}

function booking(name: string, scenario: string, description: string) {
  const entry = story(
    name,
    () => <BookingDemo scenario={scenario} />,
    description +
      ' Connect @kit/calendar/booking and @kit/calendar/scheduling to tenant-scoped @makerkit/booking on the server. Use @kit/entity-picker for eligible resources, @kit/properties for metadata and @kit/timeline for history. Reconcile by request ID.',
  );

  if (scenario === 'studio')
    return {
      ...entry,
      embed: () => <BookingDemo scenario={scenario} widgetOnly />,
    };

  return entry;
}
export default [
  story(
    'CRM calendar',
    CRM,
    'Use one @kit/filters owner and authorized deals for @kit/data-table, @kit/kanban and Calendar. Use @kit/properties, @kit/entity-picker, @kit/editor and @kit/timeline for follow-ups.',
  ),
  booking(
    'Sales consultation',
    'sales',
    'Use round robin for sales calls. Pass useCalendarOverlay(source) to BookingWidget for private guest conflicts. Keep provider authorization and calendar reads separate from the booking adapter. Preview moves with listForReschedule and send bookingVersion as expectedVersion.',
  ),
  booking(
    'Clinic',
    'clinic',
    'Reserve practitioner and room together. Require staff approval.',
  ),
  story(
    'Building visits',
    Visits,
    'Use BookingWidget from @kit/calendar/booking with a signed-in resident. Compare each slot in the building time zone, request a visitor pass only after closing, and recheck access and availability before accepting the exact reviewed visit.',
  ),
  booking(
    'Studio equipment',
    'studio',
    'Show ResourceCalendar and AvailabilityGrid. Reserve camera, operator and studio in one operation.',
  ),
  booking(
    'Capacity class',
    'class',
    'Use seat counts, hold deadlines and server confirmation.',
  ),
  booking(
    'Recurring sessions',
    'series',
    'Use RecurrenceEditor and atomic bookings.createRecurring. Cancel one occurrence by ID.',
  ),
  booking(
    'Scheduling controls',
    'controls',
    'Explore individual scheduling controls. Compose CalendarOverlay, useOverlayWeek and TimeSlotPicker with a scoped calendar source. Use authoritative slots and booking versions. Group participants and resources by stable ID.',
  ),
  booking(
    'Availability settings',
    'settings',
    'Edit weekly hours and replace local dates. Keep staff blocks separate.',
  ),
  story(
    'Editorial',
    Editorial,
    'Map publication dates to civil days, show author and status, and save approved moves.',
  ),
  story(
    'Playground',
    Lab,
    'Use @kit/calendar/scheduling in a dialog with @kit/entity-picker for participants and resources. Test move refusal and DST.',
  ),
  ...(['month', 'week', 'day', 'agenda'] as const).map((view) =>
    story(
      view[0]!.toUpperCase() + view.slice(1),
      () => <Lab initial={view} />,
      'Compose a controlled ' +
        view +
        ' view with @kit/calendar/scheduling, @kit/entity-picker and bounded queries.',
    ),
  ),
];
