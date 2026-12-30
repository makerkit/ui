'use client';
import { useId, useState } from 'react';

import {
  BookingWidget,
  slotKey,
  type BookingAdapter,
  type Slot,
  type MutationResult,
} from '@kit/calendar/booking';
import { resolveLocal, zoned, civil } from '@kit/calendar/model';
import { Input } from '@kit/ui/input';

const site = 'America/Chicago';
const date = '2027-03-16';

const resident = {
  name: 'Nina Flores',
  email: 'nina@example.org',
  readOnly: true,
};

const service = {
  id: 'heating',
  name: 'Harbor House inspection',
  durationMinutes: 30,
  description:
    'Building access closes at 5 PM Chicago time. Later visits require a visitor pass.',
};

type Access = { pass: string };

const late = (slot: Pick<Slot, 'startsAt'>) =>
  zoned(slot.startsAt, site).hour >= 17;

function appointments(): BookingAdapter<Access> {
  const receipts = new Map<string, MutationResult>();

  const slots: Slot[] = ['16:30', '17:30'].map((time) => {
    const startsAt = resolveLocal(date + 'T' + time, site);

    return {
      startsAt,
      endsAt: new Date(Date.parse(startsAt) + 30 * 60000).toISOString(),
      resourceIds: ['hvac-2'],
    };
  });

  return {
    async list({ from, to, timeZone }, signal) {
      signal.throwIfAborted();

      return {
        slots: slots.filter((slot) => {
          const day = civil(slot.startsAt, timeZone);
          return day >= from && day <= to;
        }),
      };
    },
    async write(command) {
      const previous = receipts.get(command.key);
      if (previous) return previous;

      if (
        command.action !== 'create' ||
        command.service !== service.id ||
        command.seats !== 1 ||
        command.email !== resident.email
      )
        return { ok: false, denied: true, message: 'Access changed' };

      const slot = slots.find((s) => slotKey(s) === slotKey(command.slot));

      if (!slot)
        return { ok: false, conflict: true, message: 'Choose another visit' };

      if (
        late(slot)
          ? command.answers?.pass !== 'FP-204'
          : command.answers !== undefined
      )
        return { ok: false, message: 'Review building access again.' };

      slots.splice(slots.indexOf(slot), 1);

      const receipt: MutationResult = {
        ok: true,
        booking: {
          id: command.key,
          version: 1,
          service: service.name,
          status: 'confirmed',
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          resources: ['Building technician'],
          participants: [resident.name],
          seats: 1,
          actions: [],
          location: 'Harbor House, Chicago',
          serverNow: new Date().toISOString(),
        },
      };

      receipts.set(command.key, receipt);
      return receipt;
    },
    async reconcile({ key }) {
      return receipts.get(key) ?? 'unknown';
    },
  };
}

export default function Visits() {
  const help = useId();
  const [adapter] = useState(appointments);
  const [pass, enter] = useState('');

  return (
    <BookingWidget
      adapter={adapter}
      scope="harbor/resident-12/access-3"
      service={service}
      attendee={resident}
      date={date}
      timeZone="America/New_York"
      locale="en-US"
      fieldsForSelection={({ slot }) =>
        late(slot)
          ? {
              fields: (
                <label className="grid gap-2 font-medium">
                  Visitor pass
                  <Input
                    value={pass}
                    onChange={(e) => enter(e.target.value)}
                    aria-describedby={help}
                  />
                  <span
                    id={help}
                    className="text-muted-foreground text-xs font-normal"
                  >
                    Use FP-204 for this example. The front desk closes before
                    this visit.
                  </span>
                </label>
              ),
              getAnswers: () => ({ pass: pass.trim() }),
              renderAnswers: () => (
                <p>After-hours entry approved for this visit.</p>
              ),
            }
          : null
      }
      validateAnswers={(answers) =>
        answers.pass === 'FP-204'
          ? undefined
          : 'Enter an approved visitor pass.'
      }
      details={(booking) => (
        <p className="text-sm">
          {late(booking)
            ? 'Meet security at the west entrance.'
            : 'Check in at the front desk.'}
        </p>
      )}
      onRestart={() => enter('')}
    />
  );
}
