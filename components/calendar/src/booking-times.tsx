'use client';
import { useEffect, useState, useMemo } from 'react';

import { Button } from '@kit/ui/button';
import { Calendar as Picker } from '@kit/ui/calendar';

import {
  civil,
  clock,
  formatDay,
  range,
  pickerLabels,
  startWeek,
  type Weekday,
  addDays,
  zoned,
} from './model';
import { PersonalAgenda, PersonalWeek, type OverlayWeek } from './overlay';
import type {
  Service,
  Reservation,
  Search,
  BookingAdapter,
  BookingProps,
} from './reservations';
import { TimeSlotPicker, slotKey, type Slot } from './resources';

export function Times({
  translate: t,
  weekStart,
  personal,
  compare,
  setCompare,
  adapter,
  service,
  booking,
  date,
  zone,
  locale,
  seats,
  refresh,
  onSelect,
  onDateChange,
  onRefresh,
  alternativeTo,
}: {
  translate: NonNullable<BookingProps['translate']>;
  adapter: Pick<BookingAdapter, 'list'>;
  weekStart: Weekday;
  service: Service;
  booking?: Reservation | undefined;
  date: string;
  zone: string;
  locale?: string | undefined;
  seats: number;
  refresh: number;
  onSelect: (s: Slot, version?: number) => void;
  onDateChange: (d: string) => void;
  onRefresh: () => void;
  alternativeTo?: string | undefined;
  personal: OverlayWeek | undefined;
  compare: boolean;
  setCompare: (value: boolean) => void;
}) {
  const [expanded, expand] = useState(false);
  const [allTimes, showAll] = useState(false);

  const [page, load] = useState<{
    key: string;
    slots: Array<Slot>;
    bookingVersion?: number;
    error?: boolean;
  }>();

  const grid = range(date, 'month', weekStart);

  const bookingId = booking?.id;
  const to = grid.days.at(-1)!;

  const query = useMemo<Search>(
    () => ({
      service: service.id,
      seats,
      from: grid.from,
      to,
      timeZone: zone,
      ...(bookingId !== undefined ? { bookingId } : {}),
    }),
    [service.id, seats, grid.from, to, zone, bookingId],
  );

  const key = JSON.stringify([query, refresh, booking?.version]);
  const current = page?.key === key ? page : undefined;

  useEffect(() => {
    const controller = new AbortController();

    void adapter
      .list(query, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) {
          return;
        }

        if (bookingId !== undefined && result.bookingVersion === undefined) {
          throw Error('Missing booking version');
        }

        load({
          ...result,
          slots: [...result.slots].sort(
            (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
          ),
          key,
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          load({ key, slots: [], error: true });
        }
      });

    return () => controller.abort();
  }, [adapter, key, query, bookingId]);

  const byDay = new Map<string, Array<Slot>>();

  for (const slot of current?.slots ?? []) {
    const d = civil(slot.startsAt, zone);
    const list = byDay.get(d) ?? [];
    list.push(slot);
    byDay.set(d, list);
  }

  if (current?.error) {
    return (
      <div
        role="alert"
        className="grid justify-items-start gap-3 rounded-lg border p-4"
      >
        {t('Could not load availability for {date}.').replace('{date}', () =>
          formatDay(date, locale),
        )}
        <Button type="button" variant="outline" onClick={onRefresh}>
          {t('Try again')}
        </Button>
      </div>
    );
  }

  const slots = byDay.get(date) ?? [];

  const available = (s: Slot) =>
    !s.disabled &&
    (!booking || Date.parse(s.startsAt) !== Date.parse(booking.startsAt));

  const nextDay = [...byDay.keys()]
    .sort((a, b) => a.localeCompare(b))
    .find((d) => d > date && byDay.get(d)?.some(available));

  const select = (s: Slot) => {
    if (!current || !available(s)) {
      return;
    }

    onSelect(s, current.bookingVersion);
  };

  const agenda = (
    <PersonalAgenda
      week={personal}
      date={date}
      timeZone={zone}
      locale={locale}
    />
  );

  if (alternativeTo && !allTimes && current && slots.some(available)) {
    const distance = (s: Slot) =>
      Math.abs(Date.parse(s.startsAt) - Date.parse(alternativeTo));

    const nearest = slots
      .filter(available)
      .sort((a, b) => distance(a) - distance(b))
      .slice(0, 3)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

    return (
      <div className="grid gap-3">
        {agenda}
        <TimeSlotPicker
          translate={t}
          overlay={personal}
          timeZone={zone}
          slots={nearest}
          date={date}
          hideZone
          onChange={select}
          {...(locale ? { locale } : {})}
        />
        <Button type="button" variant="outline" onClick={() => showAll(true)}>
          {t('See all remaining times')}
        </Button>
      </div>
    );
  }

  const first = startWeek(date, weekStart);
  const week = Array.from({ length: 7 }, (_, i) => addDays(first, i));

  const dates = (d: string) =>
    formatDay(d, locale, { month: 'short', day: 'numeric' });

  const weekNavigation = (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        size="icon"
        variant="outline"
        aria-label={t('Previous week')}
        onClick={() => onDateChange(addDays(date, -7))}
      >
        ‹
      </Button>
      <Button
        type="button"
        size="icon"
        variant="outline"
        aria-label={t('Next week')}
        onClick={() => onDateChange(addDays(date, 7))}
      >
        ›
      </Button>
    </div>
  );

  return (
    <div className="@container min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label={t('Availability view')}
          className="bg-muted flex rounded-lg p-0.5"
        >
          {['By date', 'Compare week'].map((label, index) => {
            const active = compare === !!index;

            return (
              <Button
                key={label}
                type="button"
                size="sm"
                aria-pressed={active}
                variant={active ? 'outline' : 'ghost'}
                onClick={() => setCompare(!!index)}
              >
                {t(label)}
              </Button>
            );
          })}
        </div>
        {compare ? (
          weekNavigation
        ) : (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-muted-foreground h-8"
            disabled={!current}
            onClick={onRefresh}
          >
            {t('Refresh times')}
          </Button>
        )}
      </div>
      {compare ? (
        <section aria-label={t('Weekly openings')} className="grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-medium" aria-live="polite">
              {dates(first)} – {formatDay(week[6]!, locale)}
            </h4>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8"
              disabled={!current}
              onClick={onRefresh}
            >
              {t('Refresh times')}
            </Button>
          </div>
          {current && personal?.status === 'ready' && (
            <PersonalWeek
              weekStart={weekStart}
              date={date}
              timeZone={zone}
              locale={locale}
              schedule={personal.schedule}
              slots={current.slots.filter(available)}
              onSelect={select}
            />
          )}
          {!current && <p role="status">{t('Checking times…')}</p>}
          {current && personal?.status !== 'ready' && (
            <div className="max-h-[56dvh] divide-y overflow-auto overscroll-contain rounded-lg border">
              {week.map((d) => {
                const options = byDay.get(d)?.filter(available) ?? [];

                const dayLabel = formatDay(d, locale, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                });

                const offsets = new Set(
                  options.map((s) => zoned(s.startsAt, zone).offset),
                );

                return (
                  <section
                    key={d}
                    aria-label={dayLabel}
                    className="grid gap-2 p-3 @lg:grid-cols-[7.5rem_minmax(0,1fr)]"
                  >
                    <h5 className="flex flex-wrap items-baseline gap-2 font-medium @lg:block">
                      {dayLabel}
                      <span className="text-muted-foreground text-xs font-normal @lg:block">
                        {options.length
                          ? options.length +
                            ' ' +
                            t(
                              options.length === 1 ? 'opening' : 'openings',
                              options.length,
                            )
                          : t('No openings')}
                      </span>
                    </h5>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(6.25rem,100%),1fr))] gap-1.5 empty:hidden">
                      {options.map((s) => (
                        <Button
                          key={slotKey(s)}
                          type="button"
                          variant="outline"
                          className="h-auto min-h-11 flex-wrap px-2 whitespace-normal tabular-nums"
                          aria-description={dayLabel + ' · ' + zone}
                          onClick={() => select(s)}
                        >
                          {clock(s.startsAt, zone, locale, offsets.size > 1)}
                        </Button>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <div className="grid min-w-0 items-start gap-4 @2xl:grid-cols-[auto_minmax(0,1fr)] @2xl:gap-6">
          <div className="grid min-w-0 gap-3 @2xl:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">
                {formatDay(date, locale, { month: 'long', year: 'numeric' })}
              </span>
              <div className="flex items-center gap-2">
                {!expanded && weekNavigation}
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 text-xs"
                  aria-expanded={expanded}
                  onClick={() => expand(!expanded)}
                >
                  {expanded ? t('Show week') : t('Full calendar')}
                </Button>
              </div>
            </div>
            {!expanded && (
              <div className="grid grid-cols-7 gap-1">
                {week.map((d) => {
                  const selected = date === d;

                  return (
                    <Button
                      key={d}
                      type="button"
                      variant={selected ? 'default' : 'outline'}
                      className="h-auto min-w-0 flex-col gap-1 px-0 py-2"
                      aria-pressed={selected}
                      aria-description={formatDay(d, locale, {
                        dateStyle: 'full',
                      })}
                      disabled={!byDay.get(d)?.some(available)}
                      onClick={() => onDateChange(d)}
                    >
                      <span className="text-xs">
                        {formatDay(d, locale, { weekday: 'short' })}
                      </span>
                      <strong>
                        {formatDay(d, locale, { day: 'numeric' })}
                      </strong>
                    </Button>
                  );
                })}
              </div>
            )}
          </div>
          <div className={expanded ? 'min-w-0' : 'hidden min-w-0 @2xl:block'}>
            <Picker
              mode="single"
              timeZone="UTC"
              labels={pickerLabels(locale)}
              weekStartsOn={weekStart === 7 ? 0 : weekStart}
              month={new Date(date)}
              onMonthChange={(d) => onDateChange(d.toISOString().slice(0, 10))}
              selected={new Date(date)}
              className="mx-auto [--cell-size:clamp(1.75rem,10cqw,2.25rem)]"
              disabled={(d) =>
                !byDay.get(d.toISOString().slice(0, 10))?.some(available)
              }
              onSelect={(d) => {
                if (d) {
                  onDateChange(d.toISOString().slice(0, 10));
                  expand(false);
                }
              }}
            />
          </div>
          <div className="grid min-w-0 gap-3">
            {agenda}
            <TimeSlotPicker
              translate={t}
              overlay={personal}
              slots={slots.filter(
                (s) =>
                  !booking ||
                  Date.parse(s.startsAt) !== Date.parse(booking.startsAt),
              )}
              timeZone={zone}
              {...(locale ? { locale } : {})}
              loading={!current}
              date={date}
              hideZone
              onChange={select}
            />
            {current && !slots.some(available) && nextDay && (
              <Button
                type="button"
                className="mt-3"
                variant="outline"
                onClick={() => onDateChange(nextDay)}
              >
                {t('Next opening')} · {formatDay(nextDay, locale)}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
