'use client';

import { CheckCheck, Clock3, Stethoscope } from 'lucide-react';
import { useEffect, useState } from 'react';

import { zoned, type View } from '@kit/calendar/model';
import { ResourceCalendar } from '@kit/calendar/scheduling';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@kit/ui/select';

import {
  clinicians,
  doctor,
  services,
  time,
  today,
  now,
  working,
  zone,
  type Visit,
  type Booking,
} from './visits';

export function Schedule({
  active,
  name,
  view,
  changeView,
  date,
  jump,
  book,
  inspect,
  selected,
  choose,
}: {
  active: Visit[];
  name: (v: Visit) => string;
  view: View;
  changeView: (v: View) => void;
  date: string;
  jump: (day: string) => void;
  book: (data: Booking) => void;
  inspect: (id: string) => void;
  selected: string;
  choose: (id: string) => void;
}) {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 680px)');
    const sync = () => setCompact(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  const lanes = compact ? [doctor(selected)] : clinicians;

  return (
    <ResourceCalendar
      resources={lanes}
      toolbarActions={
        compact && (
          <Select
            value={selected}
            items={clinicians.map((c) => ({ value: c.id, label: c.name }))}
            onValueChange={(v) => {
              if (v) choose(v);
            }}
          >
            <SelectTrigger aria-label="Schedule clinician">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {clinicians.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      }
      getResource={(c) => ({
        id: c.id,
        label: c.name,
        header: (
          <span className="flex items-center gap-2">
            <span
              className={
                'inline-grid size-6 place-items-center rounded-full text-[10px] ' +
                c.tone
              }
            >
              {c.initials}
            </span>
            {c.name}
          </span>
        ),
      })}
      view={view}
      onViewChange={changeView}
      events={compact ? active.filter((v) => v.clinician === selected) : active}
      getEvent={(v) => ({
        kind: 'timed',
        id: v.id,
        title: name(v),
        status: v.stage,
        start: v.start,
        end: v.end,
        resources: [v.clinician],
        color: doctor(v.clinician).color,
      })}
      renderEvent={(v) => (
        <span className="grid w-full min-w-0 gap-0.5 text-start">
          <span className="flex min-w-0 items-center gap-1.5">
            {v.stage === 'Completed' && <CheckCheck size={13} />}
            {v.stage === 'Checked in' && <Clock3 size={13} />}
            {v.stage === 'In visit' && <Stethoscope size={13} />}
            <span className="truncate font-semibold">{name(v)}</span>
            <span className="ms-auto text-[10px] font-normal tabular-nums">
              {time(v.start)}
            </span>
          </span>
          {services[v.service] === 60 ? (
            <span className="truncate text-[11px] font-normal">
              {v.service} · {v.stage}
            </span>
          ) : (
            <span className="sr-only">{v.stage}</span>
          )}
        </span>
      )}
      date={date}
      onDateChange={jump}
      timeZone={zone}
      locale="en-GB"
      today={today}
      now={now}
      hours={[8, 17]}
      initialHour={date === today ? zoned(now, zone).hour : 8}
      working={(s) => !!s.start && working(s.start)}
      canSelectSlot={(s) =>
        !!s.resource &&
        !!s.start &&
        !!s.end &&
        s.start >= now &&
        working(s.start) &&
        Date.parse(s.end) - Date.parse(s.start) === 1800000 &&
        !active.some(
          (v) =>
            v.clinician === s.resource && v.start < s.end! && v.end > s.start!,
        )
      }
      onSelectSlot={(s) => {
        if (s.start && s.resource) {
          jump(s.date);
          book({ start: s.start, clinician: s.resource });
        }
      }}
      onEventClick={(v) => inspect(v.id)}
    />
  );
}
