import { Inbox, MessageSquareText } from 'lucide-react';

import type { EditorDocument } from '@kit/editor';
import { defineFilters } from '@kit/filters';
import type { Message } from '@kit/inbox';

import { ScreenEmpty } from '../workspace';

export const me = { id: 'alex', label: 'Alex Morgan' };

export const staff = [
  me,
  { id: 'sam', label: 'Sam Rivera' },
  { id: 'maya', label: 'Maya Lin' },
];

export const tones: Record<string, string> = {
  alex: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
  sam: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
  maya: 'bg-teal-500/10 text-teal-700 dark:text-teal-300',
};

export const agent = { id: me.id, name: me.label, role: 'agent' } as const;

export function conversations() {
  return [
    [
      'Lena Ortiz',
      'Moving to an annual plan',
      'Can we pay annually for 100 seats?',
      'I’ll send a quote.',
      'Could you copy our finance lead?',
    ],
    [
      'Jonas Fischer',
      'CSV export',
      'How do I download last month’s visitor data?',
    ],
    [
      'Ana Costa',
      'Team access',
      'Our new designer needs access to the spring campaign.',
    ],
    [
      'Omar Khan',
      'Invoice address',
      'Can you update the VAT number on our account?',
    ],
    ['Mei Chen', 'Custom domains', 'Where do we add our custom domain?'],
    ['Ryan Lee', 'Calendar sync', 'Are updates synced to both calendars?'],
    ['Ava Reed', 'Thank you!', 'The workspace transfer went smoothly.'],
  ].map(([name, subject, ...lines], i) => {
    const id = 'case-' + (520 - i);
    const customer = { id, name: name!, role: 'customer' } as const;

    const messages: Message<EditorDocument>[] = lines.map((text, n) => ({
      id: id + n,
      author: n % 2 ? agent : customer,
      visibility: 'shared',
      at: new Date(
        Date.now() - (i * 35 + lines.length - n) * 60000,
      ).toISOString(),
      parts: [{ type: 'text', text }],
    }));

    return {
      id,
      customer,
      company: [
        'Orbit Studio',
        'Campfire',
        'Tidal',
        'Lattice',
        'Cobalt',
        'Beacon',
        'Daylight',
      ][i]!,
      seats: [100, 12, 18, 60, 8, 23, 16][i]!,
      subject: subject!,
      messages,
      owner: i === 1 || i === 4 ? null : staff[i % 3]!.id,
      closed: i === 6,
      preview: lines.at(-1)!,
    };
  });
}

export type Ticket = ReturnType<typeof conversations>[number];

export const ticketFields = defineFilters<Ticket>([
  { id: 'subject', label: 'Subject', type: 'text' },
  { id: 'seats', label: 'Seats', type: 'number' },
  { id: 'company', label: 'Company', type: 'text' },
  {
    id: 'owner',
    label: 'Assigned to',
    type: 'select',
    options: staff.map((s) => ({ label: s.label, value: s.id })),
  },
  {
    id: 'waiting',
    label: 'Awaiting reply',
    type: 'boolean',
    get: (t) => t.messages.at(-1)?.author.role === 'customer',
  },
]);

export const triageCatalog = {
  fields: ticketFields,
  outcomes: staff.map((s) => ({ value: s.id, label: s.label })),
};

export function QueueEmpty({
  hasItems,
  query,
  clear,
  hasOpen,
  go,
}: {
  query: string;
  clear: () => void;
  hasItems: boolean;
  hasOpen: boolean;
  go: (page: string) => void;
}) {
  if (hasItems)
    return (
      <ScreenEmpty
        icon={MessageSquareText}
        title="Select a conversation"
        description="Choose a ticket to see its messages and reply."
      />
    );

  if (query)
    return (
      <ScreenEmpty
        icon={MessageSquareText}
        title="No matching conversations"
        description="Try a different name or subject."
        action={{ label: 'Show conversations', onClick: clear }}
      />
    );

  return (
    <ScreenEmpty
      icon={Inbox}
      title="No conversations here"
      action={{
        label: hasOpen ? 'Open inbox' : 'View resolved tickets',
        onClick: () => go(hasOpen ? 'Inbox' : 'Resolved'),
      }}
    />
  );
}
