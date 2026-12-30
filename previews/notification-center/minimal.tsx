'use client';
import { AtSign, Mail, FileDown } from 'lucide-react';
import { useState } from 'react';

import { NotificationCenter, type Notice } from '@kit/notification-center';
const initial: Notice[] = [
  {
    id: 'deal',
    topic: 'Mentions',
    title: 'Sarah mentioned you in Acme',
    body: 'Could you review the updated proposal?',
    createdAt: '2026-12-17T09:54:00Z',
    readAt: null,
  },
  {
    id: 'contact',
    topic: 'Forms',
    title: 'New enquiry received',
    body: 'Open the contact form queue to review it.',
    createdAt: '2026-12-17T09:21:00Z',
    readAt: null,
  },
  {
    id: 'export',
    topic: 'Exports',
    title: 'Your export is ready',
    body: 'The December activity report is available for 24 hours.',
    createdAt: '2026-12-16T16:00:00Z',
    readAt: '2026-12-16T16:10:00Z',
  },
];
export default function Minimal({
  navigate,
}: {
  navigate?: (story: string) => void;
}) {
  const [items, set] = useState(initial);

  return (
    <header className="flex items-center justify-between gap-3 border-b px-4 py-2">
      <span className="text-sm font-semibold">
        North Studio{' '}
        <span className="text-muted-foreground ms-2 font-normal">
          Workspace
        </span>
      </span>
      <NotificationCenter
        variant="compact"
        {...(navigate && {
          onPreferences: () => navigate('Notification preferences'),
          overlay: { onViewAll: () => navigate('Full notification inbox') },
        })}
        slots={(item) => {
          const Icon =
            { deal: AtSign, contact: Mail, export: FileDown }[item.id] ?? Mail;

          return {
            leading: (
              <span className="bg-muted text-foreground grid size-8 place-items-center rounded-full">
                <Icon className="size-4" aria-hidden />
              </span>
            ),
          };
        }}
        scopeKey="north/mei/1"
        items={items}
        count={items.filter((item) => item.readAt === null).length}
        now="2026-12-17T10:00:00Z"
        read={{
          write: async (item, { signal }) => {
            await new Promise((resolve) => setTimeout(resolve, 650));
            if (signal.aborted) return 'unknown';

            set((rows) =>
              rows.map((row) =>
                row.id === item.id
                  ? { ...row, readAt: '2026-12-17T10:00:00Z' }
                  : row,
              ),
            );

            return 'confirmed';
          },
          refresh: async () => {},
        }}
      />
    </header>
  );
}
