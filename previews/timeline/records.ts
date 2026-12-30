import type { ComposerValue, AttachmentReference } from '@kit/editor';
import {
  composerValue,
  element,
  fromBlocks,
  fromText,
  textNode,
} from '@kit/editor/model';
import type { Activity, Actor, Identity } from '@kit/timeline/model';
export const now = Date.parse('2026-04-21T12:00:00Z');
export const minute = 60000;
export type Scenario = 'deal' | 'issue' | 'support' | 'lab';
export type Audience = 'team' | 'customer';
export type Note = Identity & {
  createdAt: number;
  author: Actor;
  value: ComposerValue;
  parentId?: string;
  editedAt?: number;
  deleted?: boolean;
  mine?: boolean;
  audience: Audience;
};
export type Snapshot = { amount: number; close: string; priority: string };
export type Change = Identity & { createdAt: number } & (
    | { kind: 'event'; event: Activity }
    | { kind: 'changes'; before: Snapshot; after: Snapshot }
    | { kind: 'file'; reference: AttachmentReference }
    | { kind: 'meeting'; title: string }
  );
export const me: Actor = { kind: 'person', name: 'You' };
const ada: Actor = { kind: 'person', name: 'Ada Lin' };

const external: Actor = {
  kind: 'external',
  name: 'Robin Park',
  verified: false,
};
export const proposal = {
  id: 'brief',
  name: 'Fjord proposal.txt',
  mime: 'text/plain',
  size: 42,
};
export const screenshot = {
  id: 'screen',
  name: 'Keyboard focus.svg',
  mime: 'image/svg+xml',
  size: 310,
};
export const seedFiles = new Map([
  [
    'brief',
    new Blob(['Fjord Labs · Annual renewal for 80 seats.'], {
      type: proposal.mime,
    }),
  ],
  [
    'screen',
    new Blob(
      [
        '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="110"><rect x="5" y="5" width="380" height="90" rx="12" fill="none" stroke="currentColor"/><text x="24" y="52">Press Tab to focus the next issue</text></svg>',
      ],
      { type: screenshot.mime },
    ),
  ],
]);
function mentioned(text: string) {
  return composerValue(
    fromBlocks([
      element('paragraph', [
        {
          ...textNode('@Ada Lin'),
          type: 'mention',
          mode: 'token',
          id: 'user-0',
          label: 'Ada Lin',
          entityType: 'user',
          trigger: '@',
        },
        textNode(text),
      ]),
    ]),
  );
}
export function notes(scenario: Scenario): Note[] {
  const intro: Note = {
    id: 'intro',
    createdAt: now - 45 * minute,
    author: { kind: 'person', name: 'Sarah Chen' },
    value: mentioned(
      ' can you send the revised proposal today? Procurement confirmed the annual plan for 80 seats.',
    ),
    audience: 'team',
  };

  const reply: Note = {
    ...intro,
    id: 'answer',
    parentId: 'intro',
    author: ada,
    createdAt: now - 32 * minute,
    value: composerValue(
      fromText('Sent. I also added the renewal terms to the order form.'),
    ),
  };

  if (scenario === 'support')
    return [
      {
        ...intro,
        author: external,
        audience: 'customer',
        value: composerValue(
          fromText('Can I get a copy of the renewal quote?'),
        ),
      },
      {
        ...reply,
        parentId: 'intro',
        value: composerValue(
          fromText('Finance cleared the discount. Keep the margin private.'),
        ),
      },
      {
        ...intro,
        id: 'response',
        createdAt: now - 21 * minute,
        author: external,
        audience: 'customer',
        value: composerValue(fromText('That works for us. Thank you!')),
      },
    ];

  if (scenario === 'issue')
    return [
      {
        ...intro,
        value: {
          ...mentioned(
            ' focus skips the second row when I use Tab. Screenshot attached.',
          ),
          attachments: [screenshot],
        },
      },
      {
        ...reply,
        value: composerValue(
          fromText(
            'Fixed the focus order and added a keyboard regression test.',
          ),
        ),
      },
    ];

  return [
    intro,
    reply,
    {
      ...intro,
      id: 'email',
      createdAt: now - 96 * minute,
      author: external,
      value: composerValue(
        fromText(
          'We have approval for the annual subscription. Please forward the final order form.',
        ),
      ),
    },
  ];
}
export function changes(scenario: Scenario): Change[] {
  const event = (
    age: number,
    description: string,
    actor: Actor = ada,
  ): Change => {
    const createdAt = now - minute * age,
      id = 'event-' + age;

    return {
      id,
      createdAt,
      kind: 'event',
      event: { id, createdAt, kind: 'custom', description, actor },
    };
  };

  const file: Change = {
    id: 'file',
    kind: 'file',
    createdAt: now - 68 * minute,
    reference: proposal,
  };

  if (scenario === 'issue')
    return [
      event(8, 'resolved the issue'),
      event(90, 'linked MK-157 · Search indexing'),
      event(130, 'assigned the issue to Ada Lin'),
      event(150, 'raised priority from Medium to High'),
      event(180, 'updated the description'),
      event(1600, 'opened the issue'),
    ];

  if (scenario === 'support')
    return [
      event(3, 'resolved the ticket'),
      event(14, 'changed status to Waiting for customer'),
      { ...file, createdAt: now - 26 * minute },
      event(41, 'assigned this ticket to Ada Lin'),
    ];

  return [
    event(6, 'closed the deal as won'),
    event(18, 'approved the renewal', { kind: 'person', name: 'Mei Lin' }),
    {
      id: 'changes',
      kind: 'changes',
      createdAt: now - 52 * minute,
      before: { amount: 42000, close: '2026-04-12', priority: 'Medium' },
      after: { amount: 48000, close: '2026-04-20', priority: 'High' },
    },
    file,
    event(105, 'requested pricing approval'),
    {
      id: 'meeting',
      kind: 'meeting',
      title: 'Procurement review',
      createdAt: now - 131 * minute,
    },
    event(185, 'linked Robin Park from Fjord Labs'),
    event(1530, 'moved the deal from Qualified to Proposal'),
    event(2400, 'assigned the deal to Ada Lin'),
    event(3100, 'created the deal'),
  ];
}
