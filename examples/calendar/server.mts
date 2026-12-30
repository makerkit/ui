import { createHash } from 'node:crypto';

import {
  createBooking,
  isBookingError,
  type AnyBookingClient,
  type Booking,
  type BookingType,
  type Clock,
  type ExternalBusyOptions,
  type AvailabilitySlot,
  type AvailabilityDraft,
  type Weekday,
} from '@makerkit/booking';
import { memoryAdapter } from '@makerkit/booking/memory';

import type {
  BookingAdapter,
  BookingAction,
  Command,
  Reservation,
  Service,
} from '@kit/calendar/booking';
import type { Schedule, ServiceSettings } from '@kit/calendar/scheduling';

export const today = '2027-01-11';
export const epoch = '2027-01-10T08:00:00Z';
const at = (time: string) => today + 'T' + time + ':00.000Z';

// This example loads the whole small tenant. A live loader should cover the
// candidate resources and full buffered search or placement window.
type BusyLoader = (
  resourceIds: string[],
) => Promise<NonNullable<ExternalBusyOptions['externalBusy']>>;
export const demoBusy: BusyLoader = async (ids) =>
  Object.fromEntries(
    ids.map((id) => [
      id,
      id === 'r13' ? [{ startsAt: at('11:00'), endsAt: at('11:30') }] : [],
    ]),
  );
function displaySlot({ remainingSeats, ...slot }: AvailabilitySlot) {
  return remainingSeats === undefined
    ? slot
    : { ...slot, remaining: remainingSeats };
}
export async function setup(
  client: AnyBookingClient,
  clock: Clock,
  loadBusy: BusyLoader = demoBusy,
) {
  const people = [
    'Ada Lin',
    'Sam Lee',
    'Dr Singh',
    'Exam room',
    'Studio A',
    'Studio B',
    'Camera 1',
    'Camera 2',
    'Sound kit',
    'Maya',
    'Leo',
    'Workshop',
    'Session host',
    'Studio manager',
  ];

  const resources = [];
  const schedules = [];

  for (const [index, name] of people.entries()) {
    const capacity = name === 'Workshop' ? 4 : 1;

    const resource = await client.resources.create({
      kind: ['Exam room', 'Studio A', 'Studio B', 'Workshop'].includes(name)
        ? 'room'
        : 'resource',
      name,
      capacity,
      id: 'r' + index,
    });

    resources.push(resource);

    const rules = ([1, 2, 3, 4, 5] as Weekday[]).flatMap((weekday) => [
      { weekday, start: '09:00', end: '12:00' },
      { weekday, start: '13:00', end: '17:00' },
    ]);

    schedules.push(
      await client.schedules.create({
        resourceId: resource.id,
        name: name + ' hours',
        isDefault: true,
        timeZone: 'UTC',
        rules,
        overrides: [{ date: '2027-01-13', intervals: [] }],
      }),
    );
  }

  const types = new Map<string, BookingType>();

  async function service(
    id: string,
    name: string,
    ids: number[],
    durationMinutes: number,
    approval = false,
  ) {
    const [first, ...rest] = ids.map((n) => ({ resourceId: 'r' + n }));
    if (!first) throw Error('Missing resources');

    const type = await client.bookingTypes.create({
      name,
      id,
      durationMinutes,
      slotIntervalMinutes: durationMinutes,
      assignments: [first, ...rest],
      requiresConfirmation: approval,
      ...(id === 'settings'
        ? { metadata: { description: 'Planning call' } }
        : {}),
      assignmentStrategy: id === 'sales' ? 'round-robin' : 'collective',
      ...(id === 'series' ? { bookingLimits: { perDay: 1 } } : {}),
    });

    types.set(id, type);
  }

  await service('sales', 'Sales consultation', [0, 1], 30);
  await service('demo', 'Product walkthrough', [0], 45);
  await service('clinic', 'New patient visit', [2, 3], 30, true);
  await service('studio', 'Studio A · Camera 1', [4, 6, 9], 60, true);
  await service('crew', 'Studio B · Camera 1', [5, 6, 10], 60, true);
  await service('second', 'Studio B · Camera 2', [5, 7, 10], 60, true);
  await service('class', 'Lighting workshop', [11], 60);
  await service('series', 'Weekly recording', [12], 60);
  await service('settings', 'Production planning', [13], 30);

  const block = await client.staff().blocks.create({
    resourceId: 'r7',
    startsAt: at('14:00'),
    endsAt: at('16:00'),
    reason: 'Camera maintenance',
  });

  await client.bookings.create({
    bookingTypeId: 'second',
    startsAt: at('10:00'),
  });

  await client.bookings.create({
    bookingTypeId: 'class',
    startsAt: at('09:00'),
    seats: 2,
    attendees: [{ name: 'Alex', email: 'alex@example.org' }],
  });

  const names = new Map(resources.map((r) => [r.id, r.name]));

  const services: Service[] = [...types.values()].map((t) => ({
    id: t.id,
    name: t.name,
    durationMinutes: t.durationMinutes,
    description:
      t.id === 'sales'
        ? 'Next available representative'
        : t.assignments.map((a) => names.get(a.resourceId)).join(' · '),
    requiresConfirmation: !!t.requiresConfirmation,
    ...(t.id === 'class' ? { hold: true, maxSeats: 4 } : {}),
  }));

  const schedule = schedules.at(-1)!;

  const publicResources = resources.map((r) => ({
    id: r.id,
    label: r.name,
    capacity: r.capacity ?? 1,
  }));

  const owned = new Set<string>();
  const scheduling = client.staff();

  async function hostOptions() {
    const externalBusy = await loadBusy([...names.keys()]);

    if (
      !externalBusy ||
      [...names.keys()].some(
        (id) =>
          !Object.hasOwn(externalBusy, id) || !Array.isArray(externalBusy[id]),
      )
    )
      throw Error('Incomplete host calendar coverage');

    return { externalBusy };
  }
  // Each demo session has a separate tenant. Scope live keys by authenticated
  // actor on the server and independently authorize the resulting booking.
  const requestKey = (key: string) => 'calendar:' + key;
  // Bind each key to the fields executed by the server. The SDK owns the
  // outcome. Use durable, actor-scoped storage for this binding in a live app.
  const intents = new Map<string, string>();

  const nonempty = (value: unknown) =>
    typeof value === 'string' && !!value.trim();

  function bind(
    operation: string,
    key: string,
    fields: unknown[],
    check: boolean,
  ) {
    if (!nonempty(key) || Buffer.byteLength(requestKey(key)) > 255)
      throw Error('Invalid booking command');

    const identity = JSON.stringify([operation, key]);

    const digest = createHash('sha256')
      .update(JSON.stringify(fields))
      .digest('hex');

    const previous = intents.get(identity);
    if (check) return previous === digest;

    if (previous && previous !== digest)
      throw Error('Key belongs to a different request');

    if (!previous && intents.size >= 1000) throw Error('Demo session full');
    intents.set(identity, digest);
    return true;
  }

  function workshopKit(input: Command) {
    if (!('answers' in input)) return;
    const value = input.answers;

    if (
      !('service' in input) ||
      input.action !== 'hold' ||
      input.service !== 'class' ||
      !value ||
      typeof value !== 'object' ||
      Array.isArray(value) ||
      Object.keys(value).length !== 1 ||
      !('gear' in value) ||
      (value.gear !== 'Standard' && value.gear !== 'Compact')
    )
      throw Error('Invalid workshop answers');

    return value.gear;
  }

  function bindCommand(input: Command, check: boolean) {
    const gear = workshopKit(input);
    const { action, key } = input;

    if ('service' in input) {
      if (
        (action !== 'create' && action !== 'hold') ||
        'id' in input ||
        !types.has(input.service) ||
        !Number.isSafeInteger(input.seats) ||
        input.seats < 1 ||
        ![input.name, input.email, input.timeZone, input.slot?.startsAt].every(
          nonempty,
        )
      )
        throw Error('Invalid booking command');

      return bind(
        action,
        key,
        [
          input.service,
          input.slot.startsAt,
          input.seats,
          input.name,
          input.email,
          input.timeZone,
          gear,
        ],
        check,
      );
    }

    if (
      !['cancel', 'reject', 'approve', 'confirm', 'reschedule'].includes(
        action,
      ) ||
      !nonempty(input.id) ||
      !Number.isSafeInteger(input.version) ||
      input.version < 1 ||
      (input.action === 'reschedule'
        ? !nonempty(input.slot?.startsAt)
        : input.reason !== undefined && typeof input.reason !== 'string')
    )
      throw Error('Invalid booking command');

    return bind(
      action,
      key,
      [
        input.id,
        input.version,
        input.action === 'reschedule' ? input.slot.startsAt : input.reason,
      ],
      check,
    );
  }

  function bindSeries(
    data: {
      key: string;
      start: string;
      recurrence: { frequency: string; count: number; timeZone: string };
    },
    check: boolean,
  ) {
    const { frequency, count, timeZone } = data.recurrence;

    return bind(
      'createRecurring',
      data.key,
      [data.start, frequency, count, timeZone],
      check,
    );
  }

  async function present(b: Booking, staff: boolean): Promise<Reservation> {
    const actions: BookingAction[] = [];
    const now = clock.now();

    if (Date.parse(b.startsAt) > now.getTime()) {
      if (b.status === 'pending' && staff) actions.push('approve', 'reject');

      if (
        b.status === 'held' &&
        b.holdExpiresAt &&
        Date.parse(b.holdExpiresAt) > now.getTime()
      )
        actions.push('confirm');

      if (b.status === 'confirmed') actions.push('reschedule');

      if (['held', 'confirmed', 'pending'].includes(b.status))
        actions.push('cancel');
    }

    const events = staff
      ? (await client.bookings.history({ id: b.id })).events
      : [];

    return {
      id: b.id,
      service: types.get(b.bookingTypeId)!.name,
      serviceId: b.bookingTypeId,
      version: b.version,
      status: b.status,
      startsAt: b.startsAt,
      endsAt: b.endsAt,
      serverNow: now.toISOString(),
      actions,
      seats: b.allocations[0]?.seats ?? 1,
      resources: b.allocations.map((a) => names.get(a.resourceId)!),
      participants: b.attendees.map((a) => a.name),
      ...(staff
        ? { history: events.map(({ id, type, at }) => ({ id, type, at })) }
        : {}),
      ...(b.holdExpiresAt ? { holdExpiresAt: b.holdExpiresAt } : {}),
    };
  }

  function authorize(id: string) {
    if (!owned.has(id)) throw Error('Access denied');
  }

  function adapter(staff = false): BookingAdapter {
    return {
      async list(q) {
        const dates = { from: q.from, to: q.to, timeZone: q.timeZone };

        if (q.bookingId) {
          authorize(q.bookingId);
          const current = await client.bookings.get({ id: q.bookingId });

          const result = await scheduling.availability.listForReschedule(
            {
              bookingId: q.bookingId,
              dates,
              includeRemainingSeats: current.bookingTypeId === 'class',
            },
            await hostOptions(),
          );

          return { ...result, slots: result.slots.map(displaySlot) };
        }

        if (!types.has(q.service)) throw Error('Unknown service');

        const result = await scheduling.availability.list(
          {
            bookingTypeId: q.service,
            dates,
            seats: q.seats,
            includeRemainingSeats: q.service === 'class',
          },
          await hostOptions(),
        );

        return { slots: result.slots.map(displaySlot) };
      },
      async write(input) {
        const { key, action } = input;
        if ('id' in input) authorize(input.id);

        if (!staff && (action === 'approve' || action === 'reject'))
          return {
            ok: false,
            denied: true,
            message: 'Reviewer access required',
          };

        bindCommand(input, false);

        async function commit(command: Command) {
          const idempotencyKey = requestKey(key);

          if ('service' in command) {
            if ((command.action === 'hold') !== (command.service === 'class'))
              throw Error('Unavailable service');

            const gear = workshopKit(command);

            const args = {
              ...(gear ? { metadata: { gear } } : {}),
              bookingTypeId: command.service,
              startsAt: command.slot.startsAt,
              seats: command.seats,
              idempotencyKey,
              attendees: [
                {
                  name: command.name,
                  email: command.email,
                  timeZone: command.timeZone,
                },
              ],
            };

            if (command.action === 'hold')
              return scheduling.bookings.hold(
                { ...args, ttlMinutes: 5 },
                await hostOptions(),
              );

            return scheduling.bookings.create(args, await hostOptions());
          }

          const args = { id: command.id, idempotencyKey },
            options = { expectedVersion: command.version };

          switch (command.action) {
            case 'reschedule':
              return scheduling.bookings.reschedule(
                { ...args, startsAt: command.slot.startsAt },
                { ...options, ...(await hostOptions()) },
              );
            case 'confirm':
              return client.bookings.confirm(args, options);
            case 'approve':
              return client.bookings.approve(args, options);
            case 'reject':
              return client.bookings.reject(
                {
                  ...args,
                  ...(command.reason ? { reason: command.reason } : {}),
                },
                options,
              );
            case 'cancel':
              return client.bookings.cancel(
                {
                  ...args,
                  ...(command.reason ? { reason: command.reason } : {}),
                },
                options,
              );
          }
        }

        let booking: Booking;

        try {
          booking = await commit(input);
        } catch (e) {
          if (!isBookingError(e) || e.code === 'ADAPTER_ERROR') throw e;

          const slotConflict =
            e.code === 'SLOT_UNAVAILABLE' &&
            e.details.reason !== 'booking_limit_reached';

          let message =
            'That action is no longer available. Review the current reservation.';

          if (e.code === 'VERSION_CONFLICT')
            message = 'Booking changed. Review the latest version.';

          if (e.code === 'SLOT_UNAVAILABLE')
            message = slotConflict
              ? 'That time is no longer available. Choose another time.'
              : 'The booking limit was reached. Choose another date.';

          const result = {
            ok: false,
            conflict: slotConflict,
            message,
            ...('id' in input
              ? {
                  booking: await present(
                    await client.bookings.get({ id: input.id }),
                    staff,
                  ),
                }
              : {}),
          } as const;

          return result;
        }
        // The mutation has committed. A failed receipt read needs reconciliation.
        owned.add(booking.id);
        return { ok: true, booking: await present(booking, staff) };
      },
      async reconcile(input) {
        if ('id' in input) authorize(input.id);

        if (!staff && (input.action === 'approve' || input.action === 'reject'))
          throw Error('Reviewer access required');

        if (!bindCommand(input, true)) return 'unknown';

        const claim = await client.bookings.reconcile({
          operation: input.action,
          idempotencyKey: requestKey(input.key),
        });

        if (claim.status === 'unknown') return 'unknown';
        authorize(claim.bookingId);

        if ('id' in input && input.id !== claim.bookingId)
          throw Error('Mismatched reservation');

        const booking = await client.bookings.get({ id: claim.bookingId });

        if ('service' in input && input.service !== booking.bookingTypeId)
          throw Error('Mismatched service');

        return { ok: true, booking: await present(booking, staff) };
      },
    };
  }

  function serviceSettings(t: BookingType): ServiceSettings {
    return {
      name: t.name,
      description:
        typeof t.metadata?.description === 'string'
          ? t.metadata.description
          : '',
      durationMinutes: t.durationMinutes,
      slotIntervalMinutes: t.slotIntervalMinutes,
      bufferBeforeMinutes: t.bufferBeforeMinutes,
      bufferAfterMinutes: t.bufferAfterMinutes,
      minNoticeMinutes: t.minNoticeMinutes,
      windowDays: t.bookingWindow.days,
      perDay: t.bookingLimits?.perDay ?? 0,
      perWeek: t.bookingLimits?.perWeek ?? 0,
      assignmentStrategy: t.assignmentStrategy ?? 'collective',
      requiresConfirmation: !!t.requiresConfirmation,
    };
  }

  function snapshot(saved: typeof schedule, type: BookingType) {
    return {
      schedule: saved,
      service: serviceSettings(type),
      serviceVersion: type.version,
    };
  }

  async function readSettings() {
    return client.transaction(async (tx) =>
      snapshot(
        await tx.schedules.get({ id: schedule.id }),
        await tx.bookingTypes.get({ id: 'settings' }),
      ),
    );
  }

  function draftRules(
    value: Schedule,
    service: ServiceSettings,
  ): AvailabilityDraft {
    const {
      durationMinutes,
      slotIntervalMinutes,
      minNoticeMinutes,
      bufferBeforeMinutes,
      bufferAfterMinutes,
      requiresConfirmation,
      windowDays,
      perDay,
      perWeek,
    } = service;

    return {
      durationMinutes,
      slotIntervalMinutes,
      minNoticeMinutes,
      bufferBeforeMinutes,
      bufferAfterMinutes,
      requiresConfirmation,
      bookingWindow: { kind: 'rolling', days: windowDays },
      bookingLimits:
        perDay || perWeek
          ? {
              ...(perDay ? { perDay } : {}),
              ...(perWeek ? { perWeek } : {}),
              timeZone: value.timeZone,
            }
          : null,
    };
  }

  async function previewSettings(
    value: Schedule,
    service: ServiceSettings,
    day: string,
  ) {
    return scheduling.availability.list(
      {
        bookingTypeId: 'settings',
        dates: { from: day, to: day, timeZone: value.timeZone },
      },
      {
        ...(await hostOptions()),
        policy: {
          schedule: {
            timeZone: value.timeZone,
            rules: value.rules,
            overrides: value.overrides,
          },
        },
        draft: draftRules(value, service),
      },
    );
  }

  async function settings(
    value: Schedule,
    service: ServiceSettings,
    version: number,
    serviceVersion: number,
  ) {
    if (!Number.isSafeInteger(version) || !Number.isSafeInteger(serviceVersion))
      throw Error('Reload settings');

    const result = await client.transaction(async (tx) => {
      const id = schedule.id;

      let updated = await tx.schedules.update(
        { id, timeZone: value.timeZone, rules: value.rules },
        { expectedVersion: version },
      );

      const dates = updated.overrides
        .map((o) => o.date)
        .filter((d) => !value.overrides.some((o) => o.date === d));

      if (dates.length)
        updated = await tx.schedules.removeOverrides(
          { id, dates },
          { expectedVersion: updated.version },
        );

      if (value.overrides.length)
        updated = await tx.schedules.setOverrides(
          { id, overrides: value.overrides },
          { expectedVersion: updated.version },
        );

      const type = await tx.bookingTypes.update(
        {
          id: 'settings',
          name: service.name,
          metadata: { description: service.description },
          ...draftRules(value, service),
        },
        { expectedVersion: serviceVersion },
      );

      return { updated, type };
    });

    types.set('settings', result.type);
    return snapshot(result.updated, result.type);
  }

  async function staffCalendar({
    resourceIds,
    ...range
  }: {
    from: string;
    to: string;
    resourceIds: string[];
  }) {
    if (!Array.isArray(resourceIds) || resourceIds.some((id) => !names.has(id)))
      throw Error('Unknown resource');

    const span = Date.parse(range.to) - Date.parse(range.from);

    if (!(span > 0 && span <= 8 * 86400000))
      throw Error('Choose a day or week');

    const items: Booking[] = [];
    let cursor: string | undefined;

    do {
      const page = await client.bookings.list({
        range,
        resourceIds,
        limit: 100,
        ...(cursor ? { cursor } : {}),
      });

      items.push(...page.items);
      cursor = page.nextCursor ?? undefined;
    } while (cursor);

    return items
      .filter(
        (b) =>
          ['pending', 'confirmed', 'held'].includes(b.status) &&
          (!b.holdExpiresAt ||
            b.status !== 'held' ||
            Date.parse(b.holdExpiresAt) > clock.now().getTime()),
      )
      .map((b) => ({
        id: b.id,
        title: types.get(b.bookingTypeId)!.name,
        start: b.startsAt,
        end: b.endsAt,
        resources: b.allocations.map((a) => a.resourceId),
        kind: 'timed',
        status: b.status,
        readOnly: true,
      }));
  }

  return {
    client,
    services,
    adapter,
    schedule,
    serviceVersion: types.get('settings')!.version,
    previewSettings,
    hostOptions,
    bindSeries,
    rules: serviceSettings(types.get('settings')!),
    readSettings,
    settings,
    resources: publicResources,
    block,
    staffCalendar,
    present,
    owned,
  };
}

// Each explorer session has isolated synthetic tenants. Tokens are minted here.
// This staff training sandbox never opens a customer database.
function session() {
  let delta = 0;
  const started = Date.now();

  const clock = {
    now: () => new Date(Date.parse(epoch) + Date.now() - started + delta),
  };

  const client = createBooking({
    clock,
    adapter: memoryAdapter({ clock }),
  }).forTenant(crypto.randomUUID());

  return {
    lastUsed: Date.now(),
    ready: setup(client, clock),
    advance: () => {
      delta += 301000;
    },
  };
}

const sessions = new Map<string, ReturnType<typeof session>>();
export async function demo(
  request: Request,
  policy?: { maxSessions: number; idleMs: number },
) {
  const body = await request.json();

  if (policy) {
    const cutoff = Date.now() - policy.idleMs;

    for (const [token, context] of sessions) {
      if (context.lastUsed < cutoff) sessions.delete(token);
    }
  }

  if (body.op === 'init') {
    // Keep active visitors' reservations. The local explorer uses a small rotating fixture.
    if (policy && sessions.size >= policy.maxSessions)
      return new Response(null, { status: 503 });

    if (!policy && sessions.size >= 16)
      sessions.delete(sessions.keys().next().value!);

    const token = crypto.randomUUID();
    const context = session();
    sessions.set(token, context);

    const { services, schedule, rules, serviceVersion, resources, block } =
      await context.ready;

    return Response.json({
      token,
      services,
      schedule,
      rules,
      serviceVersion,
      resources,
      block,
    });
  }

  const context = sessions.get(body.token);
  if (!context) return new Response(null, { status: policy ? 410 : 403 });
  context.lastUsed = Date.now();
  const api = await context.ready;
  const { client } = api;
  const adapter = api.adapter();
  const json = (value: unknown) => Response.json(value);

  try {
    switch (body.op) {
      case 'list':
        return json(await adapter.list(body.data, request.signal));
      case 'write':
        return json(await adapter.write(body.data));
      case 'check':
        return json(await adapter.reconcile(body.data));
      case 'calendar':
        return json(await api.staffCalendar(body.data));
      case 'staff-inspect':
      case 'inspect': {
        if (!api.owned.has(body.data))
          return new Response(null, { status: 403 });

        return json(
          await api.present(
            await client.bookings.get({ id: body.data }),
            body.op === 'staff-inspect',
          ),
        );
      }
      case 'review-check':
      case 'review': {
        if (!['approve', 'reject'].includes(body.data.action))
          return new Response(null, { status: 403 });

        const reviewer = api.adapter(true);

        return json(
          body.op === 'review-check'
            ? await reviewer.reconcile(body.data)
            : await reviewer.write(body.data),
        );
      }
      case 'expire':
        context.advance();
        return json(await client.maintenance.expireHolds());
      case 'read-settings':
        return json(await api.readSettings());
      case 'preview-settings':
        return json(
          await api.previewSettings(
            body.data.schedule,
            body.data.service,
            body.data.day,
          ),
        );
      case 'settings':
        return json(
          await api.settings(
            body.data.schedule,
            body.data.service,
            body.data.version,
            body.data.serviceVersion,
          ),
        );
      case 'compete': {
        const service = body.data.service;
        const bookingTypeId = service === 'studio' ? 'crew' : service;
        const slot = { bookingTypeId, startsAt: body.data.slot.startsAt };
        const before = (await client.bookings.list()).items.length;
        await client.staff().bookings.create(slot, await api.hostOptions());

        if (service === 'sales')
          await client.staff().bookings.create(slot, await api.hostOptions());

        if (service === 'class')
          await client.staff().bookings.create(slot, await api.hostOptions());

        return json({
          before,
          after: (await client.bookings.list()).items.length,
        });
      }
      case 'block':
        return json(
          await client.staff().blocks.create({
            resourceId: 'r13',
            startsAt: at('10:00'),
            endsAt: at('11:00'),
            reason: 'Cleaning',
            idempotencyKey: 'clean',
          }),
        );
      case 'conflict':
        return json(
          await client.bookings.create({
            bookingTypeId: 'series',
            startsAt: '2027-01-18T10:00:00Z',
            idempotencyKey: 'conflict',
          }),
        );
      case 'check-series': {
        if (!api.bindSeries(body.data, true))
          return json({ error: 'Series unverified' });

        const result = await client.bookings.reconcile({
          operation: 'createRecurring',
          idempotencyKey: body.data.key,
        });

        if (
          result.status === 'unknown' ||
          !result.seriesBookingIds ||
          result.seriesBookingIds.length !== body.data.recurrence.count
        )
          return json({ error: 'Series unverified' });

        if (result.seriesBookingIds.some((id) => !api.owned.has(id)))
          return new Response(null, { status: 403 });

        return json(
          await Promise.all(
            result.seriesBookingIds.map(async (id) =>
              api.present(await client.bookings.get({ id }), false),
            ),
          ),
        );
      }
      case 'series': {
        api.bindSeries(body.data, false);
        const { frequency, count, timeZone } = body.data.recurrence;

        const series = await client.staff().bookings.createRecurring(
          {
            bookingTypeId: 'series',
            startsAt: body.data.start,
            recurrence: { frequency, count, timeZone },
            idempotencyKey: body.data.key,
          },
          await api.hostOptions(),
        );

        for (const b of series.bookings) api.owned.add(b.id);

        return json(
          await Promise.all(series.bookings.map((b) => api.present(b, false))),
        );
      }
      default:
        return new Response(null, { status: 400 });
    }
  } catch (e) {
    if (!isBookingError(e))
      return json({ error: 'Review the current schedule and try again.' });

    const index =
      'seriesIndex' in e.details ? e.details.seriesIndex : undefined;

    return json({
      error:
        e.code +
        (typeof index === 'number' ? ' · occurrence ' + (index + 1) : ''),
    });
  }
}
