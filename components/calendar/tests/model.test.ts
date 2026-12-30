import { describe, expect, it } from 'vite-plus/test';

import {
  addDays,
  bounds,
  civil,
  clockRange,
  entries,
  indexDays,
  layout,
  navigate,
  occurrences,
  personalSchedule,
  overflow,
  range,
  resolveLocal,
  shift,
  slotsForDay,
  validHours,
  validSchedule,
  validTime,
  wall,
  weekday,
  type EventData,
} from '../src/model';

describe('civil ranges', () => {
  it('includes adjacent weeks, respects Sunday and year boundaries', () => {
    const january = range('2027-01-31', 'month');
    expect(january.from).toBe('2026-12-28');
    expect(january.until).toBe('2027-02-01');
    expect(range('2027-01-11', 'week', 7).from).toBe('2027-01-10');
    expect(weekday('2027-01-10')).toBe(7);
    expect(navigate('2024-01-31', 'month', 1)).toBe('2024-02-29');
    expect(range('2024-02-29', 'month').days).toContain('2024-02-29');
    expect(range('2021-02-10', 'month').days).toHaveLength(28);
    expect(range('2027-05-11', 'month').days).toHaveLength(42);
    expect(range('2027-12-31', 'day').until).toBe('2028-01-01');
  });

  it.each([
    ['UTC', 24],
    ['Europe/London', 23],
    ['America/New_York', 23],
    ['Australia/Lord_Howe', 23.5],
    ['Asia/Kathmandu', 24],
    ['Asia/Singapore', 24],
  ] as const)('uses actual day length in %s', (zone, hours) => {
    const date =
      (
        {
          'Europe/London': '2027-03-28',
          'America/New_York': '2027-03-14',
          'Australia/Lord_Howe': '2027-10-03',
        } as Record<string, string>
      )[zone] ?? '2027-01-11';

    const b = bounds(date, zone);
    expect((b.end - b.start) / 3600000).toBe(hours);
    expect(slotsForDay(date, zone)).toHaveLength(hours * 2);

    expect(wall(resolveLocal(date + 'T12:34:56.789', zone), zone)).toBe(
      date + 'T12:34:56.789',
    );
  });

  it('rejects gaps, folds, invalid civil inputs and skipped dates', () => {
    const zone = 'America/New_York';
    expect(() => resolveLocal('2027-03-14T02:30', zone)).toThrow();
    expect(() => resolveLocal('2027-11-07T01:30', zone)).toThrow();
    expect(slotsForDay('2027-11-07', zone)).toHaveLength(50);
    expect(slotsForDay('2027-04-04', 'Australia/Lord_Howe')).toHaveLength(49);
    expect(slotsForDay('2011-12-30', 'Pacific/Apia')).toHaveLength(0);
    expect(() => addDays('2027-02-29', 1)).toThrow();
    expect(() => slotsForDay('2027-01-01', 'UTC', 0)).toThrow();
    expect(civil('2027-01-01T18:15:00Z', 'Asia/Kathmandu')).toBe('2027-01-02');
  });

  it('labels both offsets through a fold and both dates across midnight', () => {
    const fold = clockRange(
      '2027-11-07T05:30Z',
      '2027-11-07T06:30Z',
      'America/New_York',
    );

    expect(fold).toMatch(/GMT-4.*GMT-5/);

    expect(clockRange('2027-11-07T23:30Z', '2027-11-08T00:30Z', 'UTC')).toMatch(
      /Nov 7.*Nov 8/,
    );
  });

  it('anchors intervals at opening and clips the last slot at closing', () => {
    const slots = slotsForDay('2027-01-11', 'UTC', 45, [8, 9]);

    expect(slots.map((s) => s.id)).toEqual([
      '2027-01-11T08:00:00.000Z',
      '2027-01-11T08:45:00.000Z',
    ]);

    expect(slots.at(-1)?.end).toBe(Date.parse('2027-01-11T09:00Z'));

    expect(
      slotsForDay('2027-03-14', 'America/New_York', 30, [2, 3]),
    ).toHaveLength(0);

    expect(
      slotsForDay('2027-11-07', 'America/New_York', 30, [1, 2]),
    ).toHaveLength(4);

    expect(
      slotsForDay('2027-10-03', 'Australia/Lord_Howe', 30, [2, 3]),
    ).toHaveLength(1);
  });

  it('rejects impossible record dates and all-day boundaries before indexing', () => {
    const invalid: EventData[] = [
      { id: '1', title: 'Due', kind: 'date', date: '2027-02-29' },
      {
        id: '2',
        title: 'Travel',
        kind: 'allDay',
        date: '2027-02-27',
        until: '2027-02-30',
      },
    ];

    for (const event of invalid) {
      const rows = entries<EventData>({ events: [event] });
      expect(() => indexDays(rows, ['2027-02-27'], 'UTC')).toThrow();
    }
  });

  it('indexes civil vs timed midnight ranges and never invents partial totals', () => {
    const events: EventData[] = [
      { id: 'a', kind: 'date', date: '2027-01-11', title: 'Due' },
      {
        id: 'b',
        title: 'Shoot',
        kind: 'allDay',
        date: '2027-01-10',
        until: '2027-01-12',
      },
      {
        kind: 'timed',
        id: 'c',
        title: 'Call',
        start: '2027-01-11T04:00Z',
        end: '2027-01-11T05:00Z',
      },
    ];

    const rows = entries<EventData>({ events });

    const map = indexDays(
      rows,
      ['2027-01-10', '2027-01-11', '2027-01-12'],
      'America/New_York',
    );

    expect(map.get('2027-01-10')?.map((r) => r.event.id)).toEqual(['b', 'c']);
    expect(map.get('2027-01-11')?.map((r) => r.event.id)).toEqual(['a', 'b']);
    expect(map.has('2027-01-12')).toBe(false);
    expect(overflow(4, 3, true)).toBe('1+');
    expect(overflow(4, 3, true, 16)).toBe('13');
    expect(overflow(1, 3, true)).toBe('');

    expect(shift(events[1]!, '2027-01-14', 'UTC')).toEqual({
      kind: 'allDay',
      date: '2027-01-14',
      until: '2027-01-16',
    });
  });
});

describe('layout', () => {
  it('clips, orders stable ties, partitions connected intervals and reuses columns at adjacency', () => {
    const input = [
      [-2, 0],
      [0, 10],
      [1, 6],
      [1, 6],
      [3, 4],
      [6, 9],
      [10, 11],
      [11, 19],
      [12, 20],
    ].map(([start, end], n) => ({ id: String(n), start: start!, end: end! }));

    const result = layout(input, 1, 12);
    expect(result).toEqual(layout([...input].reverse(), 1, 12));

    expect(result.map((b) => [b.column, b.columns])).toEqual([
      [0, 4],
      [1, 4],
      [2, 4],
      [3, 4],
      [1, 4],
      [0, 1],
      [0, 1],
    ]);

    expect(result[0]?.start).toBe(1);
    expect(result.at(-1)?.end).toBe(12);
  });

  it('keeps dense overlapping intervals disjoint in each column', () => {
    const rows = Array.from({ length: 800 }, (_, i) => ({
      start: i % 100,
      end: (i % 100) + 7,
      id: String(i),
    }));

    const end = new Map<number, number>();

    for (const b of layout(rows, 0, 200)) {
      expect(end.get(b.column) ?? 0).toBeLessThanOrEqual(b.start);
      end.set(b.column, b.end);
    }

    expect(end.size).toBe(56);
  });
});

describe('schedules', () => {
  it('accepts replacement closures and exclusive midnight and retains draft errors', () => {
    const hours = [
      { start: '09:00', end: '12:00' },
      { start: '13:00', end: '24:00' },
    ];

    expect(validHours(hours)).toBe(true);
    expect(validTime('24:00')).toBe(false);
    expect(validTime('24:00', true)).toBe(true);

    expect(validHours([...hours, { start: '11:00', end: '13:00' }])).toBe(
      false,
    );

    expect(validHours([{ start: '23:00', end: '02:00' }])).toBe(false);
    expect(validHours([{ start: '', end: '10:00' }])).toBe(false);

    const schedule = {
      timeZone: 'UTC',
      rules: hours.map((h) => ({ ...h, weekday: 1 as const })),
      overrides: [{ date: '2027-01-01', intervals: [] }],
    };

    expect(validSchedule(schedule)).toBe(true);
    expect(validSchedule({ ...schedule, timeZone: 'No/Such' })).toBe(false);

    expect(
      validSchedule({
        ...schedule,
        overrides: schedule.overrides.concat(schedule.overrides),
      }),
    ).toBe(false);
  });

  it('rejects unsupported frequencies received from a saved draft', () => {
    const rule = JSON.parse(
      '{"frequency":"monthly","count":3,"timeZone":"UTC"}',
    );

    expect(() => occurrences('2027-03-07T15:00Z', rule)).toThrow(
      'daily or weekly',
    );
  });

  it('previews local weekly recurrence, diagnoses gaps and shows earlier fold', () => {
    const rule = {
      frequency: 'weekly' as const,
      count: 3,
      timeZone: 'America/New_York',
    };

    expect(occurrences('2027-03-07T15:00Z', rule)[1]).toBe(
      '2027-03-14T14:00:00.000Z',
    );

    expect(occurrences('2027-10-31T05:30Z', rule)[1]).toBe(
      '2027-11-07T05:30:00.000Z',
    );

    expect(() => occurrences('2027-03-07T07:30Z', rule)).toThrow(
      'occurrence 2',
    );

    expect(() =>
      occurrences('2027-03-07T15:00Z', { ...rule, count: 53 }),
    ).toThrow();
  });
});

describe('private calendar overlays', () => {
  const query = {
    calendarIds: ['work'],
    from: '2027-03-08',
    until: '2027-03-15',
    timeZone: 'America/New_York',
  };

  it('uses half-open instants, masks untitled events and ignores other calendars', () => {
    const schedule = personalSchedule(
      [
        {
          kind: 'timed',
          calendarId: 'work',
          start: '2027-03-08T14:15Z',
          end: '2027-03-08T15:00Z',
        },
        {
          kind: 'timed',
          calendarId: 'work',
          title: 'Optional',
          busy: false,
          start: '2027-03-08T14:00Z',
          end: '2027-03-08T16:00Z',
        },
        {
          kind: 'date',
          calendarId: 'other',
          title: 'Private',
          date: '2027-03-08',
        },
      ],
      query,
    );

    expect(schedule.onDay(query.from).map((e) => e.title)).toEqual([
      'Optional',
      'Busy',
    ]);

    const overlaps = (from: string, to: string) =>
      schedule.conflicts({
        startsAt: '2027-03-08T' + from + '-05:00',
        endsAt: '2027-03-08T' + to + '-05:00',
      });

    expect(overlaps('09:00', '09:15')).toEqual([]);
    expect(overlaps('09:00', '09:30').map((e) => e.title)).toEqual(['Busy']);
    expect(overlaps('10:00', '10:30')).toEqual([]);
  });

  it('uses local midnights across DST and includes events crossing the week boundary', () => {
    const schedule = personalSchedule(
      [
        {
          kind: 'allDay',
          date: '2027-03-14',
          until: '2027-03-15',
          calendarId: 'work',
        },
        {
          kind: 'timed',
          calendarId: 'work',
          start: '2027-03-08T03:00Z',
          end: '2027-03-08T06:00Z',
        },
        { kind: 'date', date: '2027-03-15', calendarId: 'work' },
      ],
      query,
    );

    expect(schedule.onDay(query.from)).toHaveLength(1);
    const event = schedule.onDay('2027-03-14')[0]!;
    expect(event.end - event.start).toBe(23 * 3600000);

    expect(
      schedule.conflicts({
        startsAt: '2027-03-15T03:30Z',
        endsAt: '2027-03-15T04:00Z',
      }),
    ).toHaveLength(1);

    expect(schedule.onDay(query.until)).toEqual([]);

    expect(
      schedule.covers({
        startsAt: '2027-03-15T03:30Z',
        endsAt: '2027-03-15T04:00Z',
      }),
    ).toBe(true);

    expect(
      schedule.covers({
        startsAt: '2027-03-15T03:30Z',
        endsAt: '2027-03-15T04:30Z',
      }),
    ).toBe(false);
  });

  it('distinguishes repeated hours and fails closed on malformed results', () => {
    const fold = { ...query, from: '2027-11-01', until: '2027-11-08' };

    const event = {
      kind: 'timed' as const,
      calendarId: 'work',
      start: '2027-11-07T01:00-05:00',
      end: '2027-11-07T01:30-05:00',
    };

    const schedule = personalSchedule([event], fold);

    expect(
      schedule.conflicts({
        startsAt: '2027-11-07T05:00Z',
        endsAt: '2027-11-07T05:30Z',
      }),
    ).toHaveLength(0);

    expect(
      schedule.conflicts({
        startsAt: '2027-11-07T06:00Z',
        endsAt: '2027-11-07T06:30Z',
      }),
    ).toHaveLength(1);

    expect(() =>
      personalSchedule([{ ...event, end: event.start }], fold),
    ).toThrow();

    expect(() =>
      personalSchedule([{ ...event, start: 'not an instant' }], fold),
    ).toThrow();
  });
});
