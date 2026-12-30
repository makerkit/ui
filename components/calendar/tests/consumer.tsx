'use client';
import { useState } from 'react';

import {
  Agenda,
  Calendar,
  type Change,
  type EventData,
  type View,
} from '@kit/calendar';
import {
  BookingWidget,
  useCalendarOverlay,
  type CalendarSource,
  type BookingAdapter,
  type BookingProps,
  type Service,
} from '@kit/calendar/booking';
import {
  AvailabilityEditor,
  ResourceCalendar,
  TimePicker,
  DateRangePicker,
  DurationPicker,
  TimezonePicker,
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

// Wrappers can still read and display the original answers without a selection.
export function ReviewAnswers<T>(props: BookingProps<T>) {
  if (!props.getAnswers || !props.renderAnswers) return null;
  return props.renderAnswers(props.getAnswers());
}

export function PersonalCheckout({
  source,
  ...checkout
}: Parameters<typeof Checkout>[0] & { source: CalendarSource }) {
  const overlay = useCalendarOverlay(source);
  return <BookingWidget {...checkout} overlay={overlay} />;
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

export function Controls() {
  const [value, change] = useState('10:00');

  return (
    <>
      <Agenda
        events={[
          {
            id: '1',
            kind: 'timed',
            title: 'Meeting',
            start: '2027-01-11T12:00Z',
            end: '2027-01-11T13:00Z',
          },
        ]}
      />
      <TimePicker value={value} onChange={change} />
      <TimezonePicker value="UTC" onChange={change} />
      <DateRangePicker
        value={null}
        onChange={(range) => change(range?.from ?? '')}
      />
      <DurationPicker value={45} onChange={(n) => change(String(n))} />
    </>
  );
}
