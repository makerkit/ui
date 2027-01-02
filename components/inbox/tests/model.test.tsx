import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { fromText, composerValue } from '@kit/editor/model';

import { ConversationList, Inbox } from '../src';
import { ReplyReview } from '../src/ai';
import { ChatConversation, ChatWidget, type InboxTranslate } from '../src/chat';
import {
  createDrafts,
  stackBody,
  ConversationComposer,
  SavedReplies,
} from '../src/composer';
import { ConversationThread } from '../src/conversation';
import {
  mergePage,
  mergeMessages,
  canReply,
  draftKey,
  scopeKey,
  groupable,
  recovery,
  safeLink,
  subscribeScoped,
  template,
  project,
  type Message,
} from '../src/model';
import { LiveTranscript, CallCard } from '../src/voice';
const scope = {
  tenantId: 'one',
  conversationId: 'case',
  actorId: 'agent',
  accessRevision: 1,
};

const msg: Message<{ sku: string }> = {
  id: 'a',
  at: '2026-01-01T01:02Z',
  author: { id: 'u', name: 'User', role: 'customer' },
  visibility: 'shared',
  parts: [{ type: 'custom', value: { sku: 'sku' }, fallback: 'Order' }],
};

const note = {
  ...msg,
  id: 'note',
  visibility: 'staff' as const,
  parts: [{ type: 'text' as const, text: 'Private' }],
};

it('supports a single branded saved reply trigger and keeps the default accessible name', () => {
  const props = { items: [], fields: {}, onInsert: () => {} };

  expect(render(<SavedReplies {...props} />)).toContain(
    'aria-label="Saved replies"',
  );

  const html = render(
    <SavedReplies
      {...props}
      trigger={<button type="button">Case templates</button>}
    />,
  );

  expect(html.match(/<button/g)).toHaveLength(1);
  expect(html).toContain('Case templates');
  expect(html).toContain('aria-expanded="false"');
});

it('renders queue actions outside the select button with the current record and selection', () => {
  const html = render(
    <ConversationList
      title="Queue"
      active="a"
      items={[msg, note]}
      onSelect={() => {}}
      getItem={(row) => ({
        id: row.id,
        customer: row.author,
        subject: row.id,
        time: '',
        preview: '',
      })}
      bulk={{ selected: new Set(['note']), toggle: () => {}, actions: null }}
      renderRowActions={(row, { active, checked }) => (
        <button type="button">{[row.id, active, checked].join('-')}</button>
      )}
    />,
  );

  expect(html).toContain('</button><button type="button">a-true-false');
  expect(html).toContain('</button><button type="button">note-false-true');
});

it('separates audience, actor and channel groups', () => {
  expect(groupable(msg, { ...msg, id: 'b' })).toBe(true);

  for (const next of [
    note,
    { ...msg, channel: 'SMS' },
    { ...msg, author: { ...msg.author, id: 'other' } },
  ])
    expect(groupable(msg, next)).toBe(false);

  expect(canReply('reply', note)).toBe(false);
  expect(canReply('note', note)).toBe(true);
});

it('deduplicates page boundaries, preserving positions and newer revisions', () => {
  expect(
    mergePage(
      [{ id: 'z', revision: 3 }],
      [
        { id: 'z', revision: 2 },
        { id: 'a', revision: 4 },
      ],
    ),
  ).toEqual([
    { id: 'z', revision: 3 },
    { id: 'a', revision: 4 },
  ]);
});

it('projects optimistic and streaming updates once and never across scopes', () => {
  const item = {
    kind: 'stream' as const,
    scope: 'one',
    id: 'tmp',
    message: msg,
    confirmedId: 'stored',
  };

  expect(project('one', [], [item, item])).toHaveLength(1);
  expect(project('two', [], [item])).toHaveLength(0);
  expect(project('one', [{ ...msg, id: 'stored' }], [item])).toHaveLength(1);

  expect(
    project(
      'one',
      [{ ...msg, id: 'server', requestId: 'k' }],
      [{ ...item, kind: 'optimistic', message: { ...msg, requestId: 'k' } }],
    ),
  ).toHaveLength(1);
});

it('isolates drafts and reconciles only matching receipts', () => {
  const key = draftKey(scope, 'reply', 'email', 'to'),
    cache = createDrafts();

  cache.update(key, {
    attempt: { id: 'k', state: 'unknown', signature: 'sig' },
    document: fromText('draft'),
  });

  for (const change of [
    { actorId: 'other' },
    { tenantId: 'two' },
    { conversationId: 'alt' },
    { accessRevision: 2 },
  ])
    expect(scopeKey({ ...scope, ...change })).not.toEqual(scopeKey(scope));

  for (const other of [
    draftKey(scope, 'note', 'email', 'to'),
    draftKey(scope, 'reply', 'sms', 'to'),
    draftKey(scope, 'reply', 'email', 'cc'),
  ])
    expect(cache.read(other).document).toBeUndefined();

  cache.reconcile(key, 'old', true);
  expect(cache.read(key).attempt?.state).toBe('unknown');
  cache.reconcile(key, 'k', false);
  expect(cache.read(key).attempt?.id).toBe('k');
  cache.reconcile(key, 'k', true);
  expect(cache.read(key).document).toBeUndefined();
  expect(stackBody(composerValue(fromText('Hi'), []))).toBe('Hi');
  expect(() => stackBody(composerValue(fromText(' '), []))).toThrow();
});

it('rejects a stale negative lookup while retrying the same id, but accepts a receipt', () => {
  const store = createDrafts();
  const key = draftKey(scope, 'reply', 'chat', 'customer');
  const attempt = { id: 'k', signature: 's', state: 'pending' as const };
  store.update(key, { attempt, document: fromText('Reply') });
  store.reconcile(key, 'k', false);
  expect(store.read(key).attempt).toBe(attempt);
  store.reconcile(key, 'k', true);
  expect(store.read(key).attempt).toBeUndefined();
  expect(store.read(key).document).toBeUndefined();
  store.clear();
  store.reconcile(key, 'k', false);
  expect(store.read(key)).toEqual({});
});

it('requires explicit retry permission and handles missing variables', () => {
  expect(recovery({ status: 'unknown', retryable: true, revision: 1 })).toBe(
    'reconcile',
  );

  expect(recovery({ status: 'failed', revision: 1 })).toBeNull();

  expect(recovery({ status: 'failed', retryable: true, revision: 1 })).toBe(
    'retry',
  );

  expect(
    template('{{name}} {{constructor}} {{missing}}', { name: 'Ada' }),
  ).toEqual({
    body: 'Ada {{constructor}} {{missing}}',
    missing: ['constructor', 'missing'],
  });

  for (const value of [
    'javascript:alert(1)',
    '//tracking.example',
    '/\\bad',
    'data:text/html,unsafe',
  ])
    expect(safeLink(value)).toBeUndefined();
});

it('ignores replayed notifications, invalidates on gaps and unsubscribes', () => {
  const events: string[] = [];
  let push: Parameters<Parameters<typeof subscribeScoped>[2]>[0] = () => {};

  const stop = subscribeScoped(
    'one',
    2,
    (receive) => {
      push = receive;
      return () => events.push('stop');
    },
    (e) => events.push(e.kind),
    () => events.push('gap'),
  );

  for (const sequence of [2, 3, 3, 5, 6])
    push({ id: String(sequence), sequence, scope: 'one', kind: 'delivery' });

  stop();
  expect(events).toEqual(['delivery', 'gap', 'stop']);
});

it('filters staff data before invoking customer renderers', () => {
  const markup = render(
    <ChatConversation
      messages={[msg, note]}
      renderCustom={(part) => <span>{part.sku}</span>}
    />,
  );

  expect(markup).toContain('sku');
  expect(markup).not.toContain('Private');

  expect(
    render(<ConversationThread messages={[msg, note]} audience="staff" />),
  ).toContain('Internal note');

  expect(render(<ConversationThread messages={[msg]} />)).toContain('Order');
});

it('renders visible parts only, preserving safe destinations and choice capabilities', () => {
  const seen: string[] = [];

  const publicRow: Message<{ sku: string }> = {
    ...msg,
    parts: [
      ...msg.parts,
      { type: 'article', title: 'FAQ', href: '/articles/faq' },
      { type: 'link', title: 'Bad link', href: 'javascript:alert(1)' },
      { type: 'choices', options: [{ id: 'copy', label: 'Send' }] },
      { type: 'text', text: 'Hidden by renderer' },
    ],
  };

  const html = render(
    <ChatConversation
      messages={[note, publicRow]}
      renderCustom={(part) => <strong>{part.sku}</strong>}
      renderPart={(part, content, { message, href, choose, index }) => {
        seen.push(message.id + '-' + index);
        expect(choose).toBeUndefined();
        if (part.type === 'article') return <a href={href}>Our FAQ</a>;
        if (part.type === 'link') expect(href).toBeUndefined();
        if (part.type === 'text') return null;
        if (part.type === 'custom') return <div data-sku="true">{content}</div>;
      }}
    />,
  );

  expect(seen).toEqual(['a-0', 'a-1', 'a-2', 'a-3', 'a-4']);
  expect(html).toContain('href="/articles/faq"');
  expect(html).toContain('<strong>sku</strong>');
  expect(html).toContain('Send');
  expect(html).not.toMatch(/javascript:|Hidden by renderer|Private/);
});

it('isolates widget labels, announcements and composer actions across languages', () => {
  const t: InboxTranslate = (label, n) =>
    'FR ' + label.replace('{count}', String(n));

  const props = { title: 'Aide', onOpenChange: () => {}, unread: 2 };

  const html = render(
    <>
      <ChatWidget {...props} open={false} translate={t}>
        {null}
      </ChatWidget>
      <ChatWidget {...props} open={false}>
        {null}
      </ChatWidget>
      <ChatWidget
        {...props}
        open
        translate={t}
        mode="embedded"
        className="brand"
      >
        <ChatConversation
          messages={[note, msg]}
          unreadId={msg.id}
          composer={
            <ConversationComposer
              mode="reply"
              channel={{ id: 'chat', name: 'Chat', features: ['text'] }}
              scope={scope}
              recipient="agent"
              drafts={createDrafts()}
              onSubmit={() => {}}
            />
          }
          onReply={() => {}}
        />
      </ChatWidget>
    </>,
  );

  expect(html).toContain('FR Chat with us · FR 2 unread');
  expect(html).toContain('Chat with us · 2 unread');
  expect(html).toContain('brand');

  for (const label of [
    'Close chat',
    'Messages',
    'New messages',
    'Send reply',
    'Reply to User',
  ])
    expect(html).toContain('FR ' + label);

  expect(html).not.toContain('Private');
});

it('does not infer channel capabilities from translated labels', () => {
  const html = render(
    <ConversationComposer
      mode="reply"
      channel={{ id: 'chat', name: 'Chat', features: ['text', 'references'] }}
      scope={scope}
      parent={note}
      recipient="agent"
      drafts={createDrafts()}
      onSubmit={() => {}}
      translate={() => ''}
    />,
  );

  expect(html).toContain('role="status"');
  expect(html).not.toContain('Private');
  expect(html).not.toContain('aria-busy');
});

it('denies self review and shows stale recovery', () => {
  const props = {
    scope: 's',
    draft: { authorId: 'me', id: 'd', body: 'hello', conversationRevision: 1 },
    revision: 2,
    ticketRevision: 2,
    onDecision: async () => 'stale' as const,
  };

  expect(render(<ReplyReview {...props} reviewer="me" />)).not.toContain(
    'Approve and send',
  );

  expect(render(<ReplyReview {...props} reviewer="other" />)).toContain(
    'Propose updated draft',
  );
});

it('keeps corrected transcripts and call actions provider controlled', () => {
  const segment = {
    id: 'a',
    speaker: msg.author,
    text: 'secret',
    at: 1,
    revision: 1,
  };

  const html = render(
    <LiveTranscript
      segments={[
        segment,
        { ...segment, revision: 2, text: 'corrected' },
        { ...segment, id: 'b', redacted: true },
      ]}
    />,
  );

  expect(html).toContain('corrected');
  expect(html).not.toContain('secret');

  const call = render(
    <CallCard
      call={{
        id: 'c',
        party: 'Ada',
        kind: 'audio',
        state: 'ringing',
        direction: 'incoming',
      }}
      actions={{ Answer: () => {} }}
    />,
  );

  expect(call).toContain('Answer');
  expect(call).not.toContain('Mute');
});

it('resolves visibility before rendering old page overlaps', () => {
  const stale = { ...msg, revision: 1 };
  const restricted = { ...note, id: msg.id, revision: 2 };
  const html = render(<ChatConversation messages={[restricted, stale]} />);
  expect(html).not.toContain('Order');
  expect(html).not.toContain('Private');
});

it('keeps independent message and receipt revisions when pages replay', () => {
  const updated = {
    ...msg,
    revision: 3,
    delivery: { revision: 1, status: 'queued' as const },
  };

  const delivered = {
    ...msg,
    revision: 2,
    delivery: { revision: 4, status: 'read' as const },
  };

  for (const page of [
    [updated, delivered],
    [delivered, updated],
  ]) {
    expect(mergeMessages(page, [updated])).toEqual([
      { ...updated, delivery: delivered.delivery },
    ]);
  }
});

it('deduplicates reconnects and ignores out-of-order stream fragments', () => {
  const current = {
    scope: 'one',
    id: 'stream',
    kind: 'stream' as const,
    message: { ...msg, revision: 4, requestId: 'req' },
  };

  const old = { ...current, message: { ...current.message, revision: 3 } };

  expect(
    project(
      'one',
      [],
      [
        current,
        old,
        { ...old, id: 'retry', message: { ...old.message, id: 'new' } },
      ],
    ),
  ).toEqual([current.message]);
});

it('keeps subsequent edits when the first send is confirmed later', () => {
  const drafts = createDrafts();
  const document = fromText('Next');

  drafts.update('chat', {
    document,
    attempt: {
      id: 'a',
      signature: 'sig',
      state: 'unknown',
      submitted: fromText('Sent'),
    },
  });

  drafts.reconcile('chat', 'a', true);
  expect(drafts.read('chat').document).toEqual(document);
  expect(drafts.read('chat').attempt).toBeUndefined();
});

it('shows a custom reader prompt only when there is no selection', () => {
  const props = {
    list: <div>Tickets</div>,
    onBack: () => {},
    selected: null,
    children: 'Conversation',
  };

  expect(render(<Inbox {...props} />)).toContain(
    'Choose a conversation to read and reply.',
  );

  expect(render(<Inbox {...props} empty="No tickets" />)).toContain(
    'No tickets',
  );

  expect(
    render(<Inbox {...props} selected="t1" empty="No tickets" />),
  ).not.toContain('No tickets');
});
