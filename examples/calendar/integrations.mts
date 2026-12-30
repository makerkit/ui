import type { AnyBookingClient, Booking } from '@makerkit/booking';
import { createEntitlements } from '@makerkit/entitlements';
import type { FormsCollectorClient, SubmitRequest } from '@makerkit/forms';
import { admitUsage } from '@makerkit/limits';
import type { MessagingClient } from '@makerkit/messaging';
import type { NotificationsClient } from '@makerkit/notifications';

// Supply clients bound to the same authenticated tenant and collector.
export async function intake(
  forms: FormsCollectorClient,
  client: AnyBookingClient,
  form: NonNullable<SubmitRequest['form']>,
  answers: NonNullable<SubmitRequest['answers']>,
  key: string,
  bookingTypeId: string,
  startsAt: string,
) {
  const receipt = await forms.submit({
    form,
    intent: 'finalize',
    answers,
    idempotencyKey: key,
  });

  if (receipt.status !== 'finalized')
    throw Error('Complete the form before reserving');

  return client.bookings.create({
    bookingTypeId,
    startsAt,
    idempotencyKey: 'intake-' + receipt.submission.id,
  });
}

export function notify(
  notifications: NotificationsClient,
  b: Booking,
  userId: string,
) {
  return notifications.publish({
    recipientId: userId,
    key: 'booking/' + b.id + '/' + b.version,
    topic: 'bookings',
    title: 'Appointment ' + b.status,
    body: b.startsAt,
    defaults: { inbox: true, email: true },
  });
}

// Workers read the latest authorized booking first. Reuse the same key on a move.
export function reminder(
  messages: MessagingClient,
  b: Booking,
  recipientId: string,
) {
  const subject = 'appointment/' + b.id;

  if (b.status !== 'confirmed')
    return messages.cancel({
      subject,
      recipientId,
      topics: ['appointment_reminder'],
    });

  const start = new Date(b.startsAt);

  return messages.schedule({
    subject,
    recipientId,
    scheduleKey: 'one_hour_before',
    version: b.version,
    topic: 'appointment_reminder',
    channel: 'email',
    payload: { bookingId: b.id },
    sendAt: new Date(start.getTime() - 3600000),
    expiresAt: start,
  });
}
const access = createEntitlements({
  plans: [{ id: 'studio', revision: '1', allowances: { sessions: 20 } }],
});
// Read usage under the same tenant lock and transaction as commit.
export async function withQuota<T>(
  tenantId: string,
  subscription: {
    tenantId: string;
    planId: string;
    revision: string;
    status: 'active' | 'canceled';
  },
  readUsed: () => Promise<number>,
  commit: () => Promise<T>,
) {
  const rule = access
    .forTenant(tenantId)
    .check({ feature: 'sessions', subscription });

  if (rule.status !== 'allowed') throw Error('Scheduling unavailable');

  return admitUsage({
    quantity: 1,
    read: async () => [
      { scope: tenantId, used: await readUsed(), cap: rule.cap },
    ],
    commit,
  });
}
