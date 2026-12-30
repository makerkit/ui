import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { BookingHold, BookingWidget } from '@kit/calendar/booking';

it('translates week navigation, time slots and the hold deadline controls', () => {
  const translate = (label: string) => 'Local ' + label;

  const slots = render(
    <BookingWidget
      scope="test"
      service={{ id: 'visit', name: 'Tour', durationMinutes: 20 }}
      date="2026-12-20"
      timeZone="UTC"
      translate={translate}
      adapter={{
        list: async () => ({ slots: [] }),
        write: async () => ({ ok: false, message: 'Unavailable' }),
        reconcile: async () => 'unknown',
      }}
    />,
  );

  for (const label of [
    'Availability view',
    'Compare week',
    'Previous week',
    'Next week',
    'Refresh times',
    'Checking times…',
  ])
    expect(slots).toContain('Local ' + label);

  expect(slots).not.toContain('Local Tour');

  const hold = render(
    <BookingHold
      serverNow="2026-12-20T16:00:00Z"
      deadline="2026-12-20T16:10:00Z"
      onRefresh={() => {}}
      onRelease={() => {}}
      onConfirm={() => {}}
      translate={translate}
    />,
  );

  for (const label of [
    'Complete your booking within',
    'Confirm hold',
    'Release hold',
  ])
    expect(hold).toContain('Local ' + label);
});
