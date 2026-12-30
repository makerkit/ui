import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { ConversationList } from '../src';
import { ConversationThread } from '../src/conversation';
import { mergeMessages, project, type Message } from '../src/model';
import { LiveTranscript } from '../src/voice';
it('samples paged rendering, delivery and streaming without eager media', () => {
  const author = { name: 'Alex', id: 'u', role: 'agent' as const };

  const history: Message[] = Array.from({ length: 10000 }, (_, i) => ({
    id: String(i),
    at: '2026-01-01T00:00Z',
    author,
    visibility: 'shared',
    revision: 1,
    parts: [
      { type: 'text', text: 'Message ' + i },
      {
        type: 'attachment',
        file: { id: String(i), name: 'Recording', kind: 'voice' },
      },
    ],
  }));

  function sample(name: string, run: () => void) {
    const start = performance.now();
    run();
    console.log(name, Math.round(performance.now() - start), 'ms');
  }

  sample('10k ordered messages + 1k receipt updates', () => {
    const list = mergeMessages(
      history,
      history.slice(0, 1000).map((m) => ({
        ...m,
        revision: 2,
        delivery: { status: 'read' as const, revision: 2 },
      })),
    );

    expect(list).toHaveLength(10000);
    expect(list[0]?.revision).toBe(2);
  });

  sample('1000 stream frames over 100 visible messages', () => {
    const visible = history.slice(0, 100);

    for (let i = 0; i < 1000; i++) {
      const messages = project('s', visible, [
        {
          scope: 's',
          id: 's',
          kind: 'stream',
          message: { ...history[101]!, revision: i },
        },
      ]);

      if (messages.length !== 101) throw Error('Duplicate');
    }
  });

  sample('100 list rows from 10k', () => {
    expect(
      render(
        <ConversationList
          title="Inbox"
          items={history.slice(0, 100)}
          active={null}
          getItem={(m) => ({
            id: m.id,
            customer: author,
            time: m.at,
            subject: 'Booking',
            preview: 'Request',
          })}
          onSelect={() => {}}
        />,
      ),
    ).toContain('Booking');
  });

  sample('100 messages + 100 voice references', () => {
    expect(
      render(<ConversationThread messages={history.slice(0, 100)} />),
    ).not.toContain('<audio');
  });

  sample('500 corrected transcript segments', () => {
    expect(
      render(
        <LiveTranscript
          segments={history.slice(0, 500).flatMap((m, i) =>
            [0, 1].map((revision) => ({
              speaker: author,
              at: i,
              id: m.id,
              text: revision ? 'Corrected' : 'Interim',
              revision,
            })),
          )}
        />,
      ),
    ).not.toContain('Interim');
  });
});
