'use client';
import {
  CalendarDays,
  FileCheck2,
  Inbox,
  MessageSquare,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useState, useRef } from 'react';

import {
  NotificationPreferences,
  type Notice,
  type PreferenceChange,
  type PreferenceTopic,
  type Writer,
} from '@kit/notification-center';
import { Avatar, AvatarFallback } from '@kit/ui/avatar';
import { Button } from '@kit/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@kit/ui/dropdown-menu';

export const now = '2026-12-17T10:00:00Z';
export const scope = 'north/mei/rev1';
export const wait = (ms = 350) =>
  new Promise((resolve) => setTimeout(resolve, ms));
export function notice(
  id: string,
  topic: string,
  title: string,
  body: string,
  age: number,
  read = false,
): Notice {
  return {
    id,
    topic,
    title,
    body,
    createdAt: new Date(Date.parse(now) - age * 60000).toISOString(),
    readAt: read ? now : null,
  };
}
export const crm = [
  notice(
    'mention',
    'Mentions',
    'Sarah mentioned you in Acme',
    '“Can you confirm the launch date before we share the proposal?”',
    4,
  ),
  notice(
    'lead',
    'Leads',
    'New lead from the contact form',
    'A new enquiry is ready for review.',
    28,
  ),
  notice(
    'assigned',
    'Deals',
    'James assigned Acme to you',
    'Enterprise renewal · Negotiation',
    73,
  ),
  notice(
    'reminder',
    'Reminders',
    'Follow up with Acme',
    'Discovery call starts in 15 minutes.',
    128,
  ),
  notice(
    'comments',
    'Comments',
    'Mei commented on Acme',
    '“I attached the revised order.”',
    1500,
    true,
  ),
  notice(
    'deadline',
    'Reminders',
    'Proposal due tomorrow',
    'Send the revised annual offer to Acme.',
    3000,
    true,
  ),
  notice(
    'stage',
    'Deals',
    'Acme moved to Negotiation',
    'James updated the stage from Qualified.',
    10200,
    true,
  ),
];
export function lead(item: Notice) {
  const names: Record<string, string> = {
    mention: 'SL',
    assigned: 'JW',
    comments: 'ML',
    stage: 'JW',
  };

  if (names[item.id])
    return (
      <Avatar aria-hidden className="size-8">
        <AvatarFallback className="text-foreground text-xs font-semibold">
          {names[item.id]}
        </AvatarFallback>
      </Avatar>
    );

  const icons: Record<string, typeof Inbox> = {
    Leads: UserPlus,
    Reminders: CalendarDays,
    Bookings: CalendarDays,
    Comments: MessageSquare,
    Transfers: Upload,
    Approvals: FileCheck2,
  };

  const Icon = icons[item.topic] ?? Inbox;

  return (
    <span className="bg-muted grid size-8 place-items-center rounded-full">
      <Icon aria-hidden className="size-4" />
    </span>
  );
}
export function useInbox(initial: Notice[]) {
  const [items, set] = useState(initial);

  const mark = (ids: string[]) =>
    set((rows) =>
      rows.map((row) =>
        ids.includes(row.id) && !row.readAt ? { ...row, readAt: now } : row,
      ),
    );

  const read: Writer<Notice> = {
    write: async (item, { signal }) => {
      await wait();
      if (!signal.aborted) mark([item.id]);
      return 'confirmed';
    },
    refresh: async () => {},
  };

  return {
    items,
    set,
    mark,
    read,
    count: items.filter((item) => item.readAt === null).length,
  };
}
export const topics: PreferenceTopic[] = [
  {
    id: 'mentions',
    category: 'Collaboration',
    label: 'Mentions and replies',
    description: 'Someone mentions you or responds to your comment.',
    defaults: { inbox: true, email: true },
    preferences: null,
  },
  {
    id: 'assignments',
    category: 'Collaboration',
    label: 'Deal assignments',
    description: 'You become the owner of a deal.',
    defaults: { inbox: true, email: true },
    preferences: { inbox: true, email: false },
  },
  {
    id: 'contact',
    category: 'Workspace',
    label: 'Form submissions',
    description: 'New enquiries in the review queue.',
    defaults: { inbox: true, email: true },
    preferences: null,
  },
  {
    id: 'imports',
    category: 'Workspace',
    label: 'Imports and exports',
    description: 'A file is ready or a transfer needs attention.',
    defaults: { inbox: true, email: false },
    preferences: null,
    locked: { email: 'Email is unavailable for file transfers.' },
  },
  {
    id: 'security',
    category: 'Account',
    label: 'Security alerts',
    description: 'Changes to sign-in methods and recovery settings.',
    defaults: { inbox: true, email: true },
    preferences: { inbox: true, email: true },
    locked: { email: 'Required by your organization.' },
  },
];
export function applySettings(
  rows: PreferenceTopic[],
  changes: readonly PreferenceChange[],
) {
  return rows.map((row) => {
    const edits = changes.filter((change) => change.topic === row.id);
    if (!edits.length) return row;

    return {
      ...row,
      preferences: {
        ...row.defaults,
        ...row.preferences,
        ...Object.fromEntries(edits.map((c) => [c.channel, c.enabled])),
      },
    };
  });
}
export function useSettings(initial = topics) {
  const [rows, set] = useState(initial);
  const [fail, simulate] = useState(false);
  const [unknown, lose] = useState(false);
  const [email, enable] = useState(true);

  const reconciliation = useRef<{
    requestId: string;
    offline: boolean;
    updated: PreferenceTopic[];
  } | null>(null);

  const settings = (immediate = false, buttons = false) => (
    <NotificationPreferences
      scopeKey={scope}
      topics={rows}
      mode={immediate ? 'immediate' : 'explicit'}
      layout={buttons ? 'stacked' : 'auto'}
      renderChannel={({ topic, channel, checked, change, reason }) => {
        if (!buttons || reason !== undefined) return;

        return (
          <Button
            type="button"
            className="my-1 min-h-10 w-full justify-between"
            variant={checked ? 'secondary' : 'outline'}
            disabled={!change}
            aria-label={topic.label + ' · ' + channel.label}
            aria-pressed={checked}
            onClick={() => change?.(!checked)}
          >
            {channel.label} <span>{checked ? 'Enabled' : 'Off'}</span>
          </Button>
        );
      }}
      channels={[
        { id: 'inbox', label: 'Inbox' },
        ...(email ? [{ id: 'email', label: 'Email' }] : []),
      ]}
      save={{
        write: async (changes, { signal, requestId }) => {
          await wait();
          if (signal.aborted) return 'unknown';

          if (fail) {
            simulate(false);
            return 'rejected';
          }

          const updated = applySettings(rows, changes);

          if (unknown) {
            lose(false);
            reconciliation.current = { requestId, offline: true, updated };
            return 'unknown';
          }

          set(updated);
          return 'confirmed';
        },
        refresh: async ({ requestId, signal }) => {
          const saved = reconciliation.current;

          if (!saved || saved.requestId !== requestId)
            throw Error('Unknown request');

          if (saved.offline) {
            saved.offline = false;
            throw Error('Offline');
          }

          await wait();
          if (signal.aborted) return;
          set(saved.updated);
          reconciliation.current = null;
          return 'confirmed';
        },
      }}
    />
  );

  return { rows, settings, fail, simulate, email, enable, unknown, lose };
}
export function Preferences() {
  const [buttons, setButtons] = useState(false);

  const { settings, simulate, fail, email, enable, unknown, lose } =
    useSettings();

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">
          Notification preferences
        </h1>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
            {fail || unknown ? 'Failure armed' : 'Test conditions'}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => {
                lose(false);
                simulate(!fail);
              }}
            >
              {fail ? 'Cancel failure' : 'Fail next save'}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                simulate(false);
                lose(!unknown);
              }}
            >
              {unknown ? 'Cancel timeout' : 'Lose save acknowledgement'}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => enable(!email)}>
              {email ? 'Remove email channel' : 'Restore email channel'}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setButtons(!buttons)}>
              {buttons ? 'Use channel switches' : 'Use channel buttons'}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <p className="text-muted-foreground mt-1 mb-4 text-sm">
        Choose how to receive future updates from North Studio.
      </p>
      {settings(false, buttons)}
    </>
  );
}
