import { ConversationThread, type Message, ConversationList } from '@kit/inbox';
type Sale = { sku: string; account: string };
type Booking = { key: number; guest: string; room: string };
export function Orders({ messages }: { messages: Message<Sale>[] }) {
  return (
    <ConversationThread
      messages={messages}
      renderCustom={(order) => (
        <span>
          {order.account} · {order.sku}
        </span>
      )}
    />
  );
}
export function Appointments({ items }: { items: Booking[] }) {
  return (
    <ConversationList
      title="Bookings"
      items={items}
      active={null}
      onSelect={() => {}}
      getItem={(r) => ({
        id: String(r.key),
        customer: { role: 'customer', name: r.guest, id: String(r.key) },
        time: 'Friday',
        subject: r.room,
        preview: r.guest,
      })}
    />
  );
}
