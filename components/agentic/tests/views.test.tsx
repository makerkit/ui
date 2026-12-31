import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import {
  AgentTurnView,
  AgentTranscript,
  AgentWorkspace,
  Approval,
  ScrollShadow,
  ToolCall,
  createSession,
  emitSession,
} from '../src';

const started = emitSession(
  createSession<number>({ id: 'a', scopeKey: 'one' }),
  't',
  { type: 'start', prompt: 'Read <private>' },
);

const called = emitSession(started, 't', {
  type: 'tool',
  id: 'a',
  title: 'Read data',
  status: 'succeeded',
  data: 31,
});

const waiting = emitSession(called, 't', {
  type: 'request',
  id: 'b',
  title: 'Continue?',
  data: 12,
});

it('renders a standalone turn, hides opaque data and escapes prompt text', () => {
  const html = renderToStaticMarkup(<AgentTurnView turn={waiting.turns[0]!} />);
  expect(html).toContain('Read &lt;private&gt;');
  expect(html).toContain('Read data');
  expect(html).toContain('Continue?');
  expect(html).not.toContain('>31<');
  expect(html).toContain('pending');
});

it('lays out a custom transcript and footer without requiring a panel or composer', () => {
  const html = renderToStaticMarkup(
    <AgentWorkspace title="Results">
      <AgentTranscript
        session={waiting}
        translate={(text) => text.toUpperCase()}
        renderTool={(part) => <output>{part.data}</output>}
        renderRequest={() => null}
        renderFooter={(turn) => <span>{turn.id}</span>}
      />
    </AgentWorkspace>,
  );

  expect(html).toContain('aria-label="SESSION"');
  expect(html).toContain('<output>31</output>');
  expect(html).toContain('<span>t</span>');
  expect(html).not.toContain('Continue?');
  expect(html).not.toContain('Open sessions');
});

it('keeps a controlled disclosure and supplied approval actions bound while pending', () => {
  const html = renderToStaticMarkup(
    <ToolCall title="Review" status="running" open>
      <Approval
        requestKey="one"
        title="Publish?"
        pending
        choices={[
          { value: 'confirm', label: 'Publish' },
          { value: 'skip', label: 'Skip' },
        ]}
        renderActions={(buttons) => <footer>{buttons}</footer>}
        onChoose={() => {}}
      />
    </ToolCall>,
  );

  expect(html).toContain('aria-expanded="true"');
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain('<footer>');
  expect(html.match(/<button[^>]* disabled=/g)).toHaveLength(2);
});

it('renders an independent labelled scroll viewport with decorative shadows', () => {
  const html = renderToStaticMarkup(
    <ScrollShadow aria-label="Files" tabIndex={0} className="h-40">
      <ul>
        <li>cart.ts</li>
      </ul>
    </ScrollShadow>,
  );

  expect(html).toContain('aria-label="Files"');
  expect(html).toContain('h-40');
  expect(html).toContain('<ul><li>cart.ts</li></ul>');
  expect(html.match(/aria-hidden="true"/g)).toHaveLength(2);
  expect(html).not.toContain('role="log"');
});
