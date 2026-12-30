'use client';

import type { ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Switch } from '@kit/ui/switch';

import { Calendar, type CalendarProps, type Lane } from './calendar';
import { DurationPicker, type Control } from './controls';
import { Choice } from './display';
import {
  clock,
  clockRange,
  civil,
  formatDay,
  zoned,
  type EventData,
} from './model';
import {
  ConflictMark,
  conflictLabel,
  conflictStyle,
  type OverlayWeek,
} from './overlay';

export function ResourceCalendar<R, T = EventData>({
  resources,
  getResource,
  ...props
}: CalendarProps<T> & {
  resources: ReadonlyArray<R>;
  getResource: (r: R) => Lane;
}) {
  return (
    <Calendar<T>
      key="resources"
      linkedResources
      {...(props as CalendarProps<T>)}
      lanes={resources.map(getResource)}
      views={['day', 'week']}
    />
  );
}

export type Slot = {
  startsAt: string;
  endsAt: string;
  resourceIds: ReadonlyArray<string>;
  remaining?: number;
  disabled?: boolean;
};
export function slotKey(slot: Slot) {
  return JSON.stringify([slot.startsAt, slot.endsAt, slot.resourceIds]);
}
export type Availability = Slot & {
  kind: 'available' | 'working' | 'busy' | 'blocked';
  label: string;
};

export function AvailabilityGrid({
  intervals,
  emptyMessage = 'No availability for this day.',
  timeZone,
  locale,
  value,
  onChange,
  loading,
}: {
  intervals: ReadonlyArray<Availability>;
  emptyMessage?: string;
  timeZone: string;
  locale?: string;
  value?: Slot;
  onChange?: (slot: Availability) => void;
  loading?: boolean;
}) {
  const offsets = new Set(
    intervals.map((i) => zoned(i.startsAt, timeZone).offset),
  );

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(10rem,100%),1fr))] gap-2">
      {loading && 'Checking availability…'}
      {!loading &&
        !intervals.some((i) => i.kind === 'available' && !i.disabled) && (
          <p
            className="text-muted-foreground col-span-full text-sm"
            role="status"
          >
            {emptyMessage}
          </p>
        )}

      {!loading &&
        intervals.map((i) => {
          const key = slotKey(i) + i.kind + i.label;

          const body = (
            <>
              <span className="text-xs font-medium capitalize">{i.kind}</span>
              <span className="font-medium tabular-nums">
                {clockRange(
                  i.startsAt,
                  i.endsAt,
                  timeZone,
                  locale,
                  offsets.size > 1,
                )}
                {i.remaining !== undefined ? ' · ' + i.remaining + ' left' : ''}
              </span>
              <span className="text-xs font-normal wrap-anywhere">
                {i.label}
              </span>
            </>
          );

          if (!onChange || i.kind !== 'available') {
            return (
              <div
                key={key}
                className={
                  'grid content-start gap-1 rounded-lg border border-s-2 px-3 py-2 text-sm ' +
                  {
                    available: 'border-s-emerald-500',
                    busy: 'border-s-sky-500',
                    working: 'border-s-muted-foreground',
                    blocked: 'bg-muted/40 border-s-amber-500',
                  }[i.kind]
                }
              >
                {body}
              </div>
            );
          }

          const selected = !!value && slotKey(i) === slotKey(value);

          return (
            <Button
              type="button"
              key={key}
              aria-pressed={selected}
              className="h-auto flex-col items-start gap-1 py-2 text-start whitespace-normal"
              disabled={!!i.disabled}
              variant={selected ? 'default' : 'outline'}
              onClick={() => onChange(i)}
            >
              {body}
            </Button>
          );
        })}
    </div>
  );
}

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
export function TimeSlotPicker({
  translate: t = (label) => label,
  overlay,
  slots,
  value,
  onChange,
  timeZone,
  locale,
  loading,
  onRefresh,
  renderInfo,
  hideZone,
  date,
}: SlotProps) {
  const groups = new Map<string, Array<Slot>>();

  const selectedDay =
    date && slots.every((s) => civil(s.startsAt, timeZone) === date)
      ? date
      : undefined;

  const offsets = new Set(slots.map((s) => zoned(s.startsAt, timeZone).offset));

  for (const slot of slots) {
    const hour = zoned(slot.startsAt, timeZone).hour;
    const later = hour < 17 ? 'Afternoon' : 'Evening';

    const key =
      (selectedDay
        ? ''
        : formatDay(civil(slot.startsAt, timeZone), locale) + ' · ') +
      t(hour < 12 ? 'Morning' : later);

    const group = groups.get(key) ?? [];
    group.push(slot);
    groups.set(key, group);
  }

  return (
    <div className="grid min-w-0 gap-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-1 empty:hidden">
        {selectedDay && (
          <span className="font-medium">
            {formatDay(selectedDay, locale, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}
          </span>
        )}
        {!hideZone && (
          <span className="text-muted-foreground text-xs">{timeZone}</span>
        )}
        {onRefresh && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-muted-foreground ms-auto h-8"
            disabled={!!loading}
            onClick={onRefresh}
          >
            {t('Refresh times')}
          </Button>
        )}
      </div>
      {loading && <p role="status">{t('Checking times…')}</p>}
      {!loading && !slots.some((s) => !s.disabled) && (
        <p role="status">{t('No available times. Choose another day.')}</p>
      )}
      {!loading &&
        [...groups].map(([key, list]) => (
          <section key={key}>
            <h4 className="text-muted-foreground mb-2 text-xs font-medium">
              {key}
            </h4>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(6.25rem,100%),1fr))] gap-1.5">
              {list.map((s) => {
                const selected = !!value && slotKey(value) === slotKey(s);
                const note = conflictLabel(overlay, s);

                const content = (
                  <>
                    {clock(s.startsAt, timeZone, locale, offsets.size > 1)}
                    {s.remaining !== undefined && (
                      <span className="block w-full text-xs font-normal">
                        {s.remaining}{' '}
                        {t(
                          s.remaining === 1 ? 'seat left' : 'seats left',
                          s.remaining,
                        )}
                      </span>
                    )}
                    {renderInfo?.(s)}
                  </>
                );

                if (!onChange) {
                  return (
                    <span
                      key={slotKey(s)}
                      className={
                        'bg-muted/60 rounded-md px-2 py-2 text-center tabular-nums ' +
                        (note ? conflictStyle : '')
                      }
                      title={note}
                    >
                      {content}
                      {note && (
                        <>
                          <ConflictMark />
                          <span className="sr-only">{note}</span>
                        </>
                      )}
                    </span>
                  );
                }

                return (
                  <Button
                    type="button"
                    key={slotKey(s)}
                    disabled={!!s.disabled}
                    aria-pressed={selected}
                    variant={selected ? 'default' : 'outline'}
                    aria-label={
                      s.remaining === undefined
                        ? undefined
                        : clock(s.startsAt, timeZone, locale, offsets.size > 1)
                    }
                    aria-description={
                      [
                        s.remaining === undefined
                          ? undefined
                          : s.remaining +
                            ' ' +
                            t(
                              s.remaining === 1 ? 'seat left' : 'seats left',
                              s.remaining,
                            ),
                        note,
                      ]
                        .filter(Boolean)
                        .join(' · ') || undefined
                    }
                    title={note}
                    className={
                      'h-auto min-h-11 flex-wrap gap-y-0.5 px-2 whitespace-normal tabular-nums ' +
                      (note && !selected ? conflictStyle : '')
                    }
                    onClick={() => onChange(s)}
                  >
                    {content}
                    {note && <ConflictMark />}
                  </Button>
                );
              })}
            </div>
          </section>
        ))}
    </div>
  );
}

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
// Match the Booking SDK's limits, including zero as the UI's uncapped value.
const ruleMax = {
  durationMinutes: 527040,
  slotIntervalMinutes: 2147483647,
  minNoticeMinutes: 2147483647,
  windowDays: 3660,
  bufferBeforeMinutes: 527040,
  bufferAfterMinutes: 527040,
  perDay: 32767,
  perWeek: 32767,
} as const;

function validRule(key: keyof typeof ruleMax, value: number) {
  const min =
    key === 'durationMinutes' || key === 'slotIntervalMinutes' ? 1 : 0;

  return Number.isSafeInteger(value) && value >= min && value <= ruleMax[key];
}
export function validService(value: ServiceSettings) {
  return (
    !!value.name.trim() &&
    (Object.keys(ruleMax) as Array<keyof typeof ruleMax>).every((key) =>
      validRule(key, value[key]),
    )
  );
}
export function BookingTypeEditor({
  value,
  onChange,
  disabled,
  children,
  modes = ['collective', 'round-robin'],
}: Control<ServiceSettings> & {
  children?: ReactNode;
  modes?: Array<ServiceSettings['assignmentStrategy']>;
}) {
  const patch = (p: Partial<ServiceSettings>) => onChange({ ...value, ...p });

  return (
    <fieldset disabled={!!disabled} className="grid min-w-0 gap-3 text-sm">
      <label className="grid gap-1.5 font-medium">
        Service
        <Input
          required
          pattern=".*\S.*"
          value={value.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </label>
      <label className="grid gap-1.5 font-medium">
        Description
        <Input
          value={value.description}
          onChange={(e) => patch({ description: e.target.value })}
        />
      </label>
      <DurationPicker
        value={value.durationMinutes}
        onChange={(durationMinutes) => patch({ durationMinutes })}
      />
      {children}
      <details>
        <summary className="cursor-pointer py-2 font-medium">
          Booking rules
        </summary>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(10rem,100%),1fr))] gap-3">
          {(
            [
              ['slotIntervalMinutes', 'Slot interval (min)'],
              ['minNoticeMinutes', 'Minimum notice (min)'],
              ['bufferBeforeMinutes', 'Buffer before (min)'],
              ['bufferAfterMinutes', 'Buffer after (min)'],
              ['windowDays', 'Booking window (days)'],
              ['perDay', 'Daily limit (0 off)'],
              ['perWeek', 'Weekly limit (0 off)'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="grid content-end gap-1.5">
              {label}
              <Input
                type="number"
                required
                min={key === 'slotIntervalMinutes' ? 1 : 0}
                max={ruleMax[key]}
                aria-invalid={!validRule(key, value[key])}
                value={Number.isFinite(value[key]) ? value[key] : ''}
                onChange={(e) => patch({ [key]: e.target.valueAsNumber })}
              />
              {!validRule(key, value[key]) && (
                <span className="text-destructive text-xs">
                  Enter a whole number from{' '}
                  {key === 'slotIntervalMinutes' ? 1 : 0} to {ruleMax[key]}.
                </span>
              )}
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          {modes.length > 1 && (
            <Choice
              label="Assignment"
              value={value.assignmentStrategy}
              options={modes.map((m) => ({
                value: m,
                label:
                  m === 'collective' ? 'All assigned resources' : 'Round robin',
              }))}
              onChange={(assignmentStrategy) => patch({ assignmentStrategy })}
            />
          )}
          <label className="flex items-center gap-2">
            <Switch
              checked={value.requiresConfirmation}
              onCheckedChange={(requiresConfirmation) =>
                patch({ requiresConfirmation })
              }
            />
            Require approval
          </label>
        </div>
      </details>
      {validService(value) ? (
        <div
          className="bg-muted/50 text-muted-foreground space-y-1 rounded-lg p-3 text-xs leading-relaxed"
          aria-live="polite"
        >
          <p className="text-foreground font-medium">
            {value.durationMinutes} min · every {value.slotIntervalMinutes} min
            ·{' '}
            {value.requiresConfirmation
              ? 'Manual approval'
              : 'Instant confirmation'}
          </p>
          <p>
            {value.windowDays
              ? 'Today and the next ' +
                value.windowDays +
                (value.windowDays === 1 ? ' day' : ' days')
              : 'Same-day bookings only'}
            {value.minNoticeMinutes > 0
              ? ' · ' + value.minNoticeMinutes + ' min notice'
              : ''}
          </p>
          {(value.bufferBeforeMinutes > 0 || value.bufferAfterMinutes > 0) && (
            <p>
              Buffer · {value.bufferBeforeMinutes} min before ·{' '}
              {value.bufferAfterMinutes} min after
            </p>
          )}
          {(value.perDay > 0 || value.perWeek > 0) && (
            <p>
              Booking limit ·{' '}
              {[
                value.perDay > 0 ? value.perDay + ' per day' : '',
                value.perWeek > 0 ? value.perWeek + ' per week' : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>
      ) : (
        <p role="alert" className="text-destructive text-sm">
          Enter a service name, a positive duration and slot interval, and valid
          whole numbers for the booking rules.
        </p>
      )}
    </fieldset>
  );
}
