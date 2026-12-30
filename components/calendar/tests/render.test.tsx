import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { Calendar, type Destination } from '../src';
import { presets } from '../src/scheduling';

it('keeps Monday presets by default and honors Sunday for both adjacent weeks', () => {
  const day = '2027-01-10';
  expect(presets(day)['This week']).toEqual({ from: '2027-01-04', to: day });
  expect(presets(day, 7)['This week']).toEqual({ from: day, to: '2027-01-16' });

  expect(presets(day, 7)['Last week']).toEqual({
    from: '2027-01-03',
    to: '2027-01-09',
  });
});

it('separates shading from slot eligibility and gives keyboard entry to an open room', () => {
  const render = (canSelectSlot?: (slot: Destination) => boolean) =>
    renderToStaticMarkup(
      <Calendar
        events={[]}
        date="2027-01-11"
        view="day"
        hours={[12, 13]}
        interval={30}
        lanes={[
          { id: 'a', label: 'West' },
          { id: 'b', label: 'East' },
        ]}
        working={() => false}
        {...(canSelectSlot ? { canSelectSlot } : {})}
        onSelectSlot={() => {}}
      />,
    );

  expect(render().match(/data-coordinate=/g)).toHaveLength(4);
  const markup = render((slot) => slot.resource === 'b');
  expect(markup).not.toContain('data-coordinate="0-');
  expect(markup.match(/data-coordinate=/g)).toHaveLength(2);
  const entry = markup.match(/<button[^>]*data-coordinate="1-0"[^>]*>/)?.[0];
  expect(entry).toContain('tabindex="0"');
});

it('can close only the first occurrence of an hour repeated at the DST boundary', () => {
  const slots: Destination[] = [];

  const markup = renderToStaticMarkup(
    <Calendar
      events={[]}
      date="2027-11-07"
      view="day"
      timeZone="America/New_York"
      hours={[0, 3]}
      interval={30}
      canSelectSlot={(slot) => {
        slots.push(slot);
        return !slot.start?.startsWith('2027-11-07T05:');
      }}
      onSelectSlot={() => {}}
    />,
  );

  expect(slots).toHaveLength(8);

  expect(
    slots.every((s) => Date.parse(s.end!) - Date.parse(s.start!) === 1800000),
  ).toBe(true);

  expect(markup).not.toContain('data-coordinate="0-2"');
  expect(markup).toContain('data-coordinate="0-4"');
});
