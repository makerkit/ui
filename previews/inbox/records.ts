import type {
  Actor,
  Message,
  Channel,
  TicketState,
  Mode,
} from '@kit/inbox/model';
export const staff: Actor = {
  id: 'me',
  name: 'Alex Chen',
  role: 'agent',
  label: 'You',
};
export const bot: Actor = { id: 'bot', name: 'Atlas', role: 'assistant' };
export const jo: Actor = { id: 'jo', name: 'Jo Ellis', role: 'agent' };
export const team = [
  { id: staff.id, label: staff.name },
  { id: jo.id, label: jo.name },
  { id: 'sam', label: 'Sam Rivera' },
];
function channelFeatures(i: number): Channel['features'] {
  if (i === 3) {
    return ['text', 'templates'];
  }

  if (i === 10 || i === 12) {
    return [];
  }

  if (i === 11) {
    return ['audio'];
  }

  return [
    'text',
    'references',
    'templates',
    'attachments',
    'rich',
    'mentions',
    'audio',
    'typing',
    'assist',
    ...(i === 2 ? ['subject' as const] : []),
  ];
}
export const channels: Channel[] = [
  'Website chat',
  'In-app',
  'Email',
  'SMS',
  'WhatsApp',
  'Telegram',
  'Instagram',
  'Messenger',
  'Slack',
  'Teams',
  'Phone',
  'Voice message',
  'Video call',
  'Partner portal',
].map((name, i) => ({
  id: name,
  name,
  features: channelFeatures(i),
  ...(i === 3 ? { maxLength: 160 } : {}),
  ...(i === 10 || i === 12
    ? { unavailable: 'This call is over. Choose a messaging channel.' }
    : {}),
  maxBytes: 5000000,
}));
export const web = channels[0]!;
export type Extra =
  | { kind: 'rich'; document: import('@kit/editor').EditorDocument }
  | { kind: 'email' | 'voice' | 'call'; text: string };
export function message(
  id: string,
  author: Actor,
  text: string,
  channel = 'Website chat',
  mode: Mode = 'reply',
  minute = 42,
): Message<Extra> {
  return {
    id,
    author,
    visibility: mode === 'note' ? 'staff' : 'shared',
    channel,
    at: '2026-12-03T10:' + String(minute).padStart(2, '0') + ':00Z',
    parts: [{ type: 'text', text }],
  };
}
export type Case = {
  id: string;
  customer: Actor;
  company: string;
  subject: string;
  channel: string;
  replyChannel?: string;
  envelope?: {
    to: string;
    from: string;
    cc: string;
    bcc: string;
    subject: string;
    replyType: string;
  };
  quotes?: Record<string, string | undefined>;
  owner: string | null;
  state: TicketState;
  messages: Message<Extra>[];
  review: boolean;
  proposal?: { authorId: string; body: string; revision: number };
  paused: boolean;
  unread: boolean;
  priority: string;
  events: string[];
  meeting?: Date | undefined;
  deal?: boolean;
  waitingSince: string | null;
};
const seed = [
  [
    'Maya Patel',
    'North Studio',
    'Moving to an annual plan',
    'Website chat',
    'Will our existing projects and invoices carry over?',
  ],
  [
    'Ethan Brooks',
    'Layers',
    'Invite link expired',
    'Email',
    'Could you send a fresh invitation to our designer?',
  ],
  [
    'Sofia Reyes',
    'Aster',
    'Change my booking',
    'WhatsApp',
    'Friday morning would be perfect, thank you.',
  ],
  [
    'Olivia Chen',
    'Fieldwork',
    'Workspace permissions',
    'In-app',
    'I need access to the client folder.',
  ],
  [
    'Noah Wilson',
    'Bento',
    'Missing invoice',
    'Email',
    'We need a copy for our finance team.',
  ],
  [
    'Isla Wright',
    'Orchard',
    'Exporting reports',
    'Slack',
    'Can we include archived projects?',
  ],
  [
    'Milo Costa',
    'Clay',
    'Seats for contractors',
    'SMS',
    'Are guests included in the plan?',
  ],
  [
    'Ava King',
    'Nova',
    'Account restored',
    'Website chat',
    'That fixed it. Thanks!',
  ],
] as const;

function initialState(i: number): TicketState {
  if (i === 7) return 'closed';
  if (i === 6) return 'waiting_for_customer';
  return 'waiting_for_team';
}
export function cases(view: string): Case[] {
  return seed.map(([name, company, title, channel, text], i) => {
    let subject: string = title;

    const customer: Actor = {
      name,
      id: String(i),
      role: 'customer',
      ...(i === 0 ? { presence: 'online' } : {}),
    };

    const messages = i
      ? [message('a', customer, text, channel)]
      : [
          message(
            'a',
            customer,
            'Hi! We’re ready to move our team of 12 to the annual plan. Can you help with the switch?',
            channel,
            'reply',
            30,
          ),
          message(
            'b',
            staff,
            'Of course, Maya. I can walk you through it. Are you keeping the same number of seats?',
            channel,
            'reply',
            33,
          ),
          message(
            'c',
            staff,
            'North Studio has a renewal next week. Confirm the billing date before changing plans.',
            channel,
            'note',
            36,
          ),
          message(
            'd',
            customer,
            'Yes, all 12 seats. ' + text,
            channel,
            'reply',
            40,
          ),
        ];

    if (i === 0) {
      if (view === 'crm') {
        subject = 'Brand identity project';

        messages.splice(
          0,
          4,
          message(
            'lead',
            customer,
            'We’re launching a new product in June. Can North Studio design our brand identity?',
          ),
        );
      }

      if (view === 'omni' || view === 'email') {
        messages.splice(1, 3);

        for (const [kind, medium, body] of [
          ['email', 'Email', 'Please keep all 12 seats.'],
          ['call', 'Phone', 'Account review'],
          ['voice', 'Voice message', 'Confirming the renewal date.'],
        ] as const) {
          if (view === 'email' && kind !== 'email') continue;

          messages.push({
            ...message(kind, customer, '', medium),
            parts: [
              { type: 'custom', value: { kind, text: body }, fallback: body },
            ],
          });
        }

        if (view === 'omni')
          messages.push(message('last', customer, 'Any updates?', 'WhatsApp'));
        else
          messages.push({
            ...message(
              'sent',
              staff,
              'I’ll check your current renewal date.',
              'Email',
            ),
            delivery: { status: 'failed', retryable: true, revision: 1 },
          });
      }
    }

    return {
      id: String(i),
      company,
      subject,
      customer,
      channel: view === 'email' && !i ? 'Email' : channel,
      owner: i % 2 ? null : 'me',
      state: initialState(i),
      messages,
      review: i === 1 || (view === 'saas' && !i),
      ...((i === 1 || (view === 'saas' && !i)) && {
        proposal: {
          authorId: 'Atlas',
          body:
            i === 1
              ? 'Hi Ethan, I can send a new invite. Which email address should I use for your designer?'
              : 'Hi Maya, switching to annual billing keeps your projects and invoices in the same workspace. Could you confirm your workspace?',
          revision: messages.length,
        },
      }),
      paused: false,
      unread: i === 1 || i === 3,
      priority: i === 2 ? 'High' : 'Normal',
      events: ['Request received'],
      waitingSince:
        i < 6
          ? '2026-12-03T10:' + String(40 - i * 4).padStart(2, '0') + ':00Z'
          : null,
    };
  });
}
export function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}
export async function* answer(text: string, signal: AbortSignal) {
  for (const word of text.split(' ')) {
    await delay(70);
    if (signal.aborted) return;
    yield word + ' ';
  }
}
