import { Check, ClipboardList, Unplug, Wifi } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';

import { AgentTranscript, Approval } from '@kit/agentic';
import {
  createSession,
  type AgentDecision,
  type AgentRequestPart,
} from '@kit/agentic/model';
import { Button } from '@kit/ui/button';
import { Textarea } from '@kit/ui/textarea';

import type { Payload } from './api';
import { openRun, read, receipt, subscribe, type Session } from './transport';

const sample = [
  '• Confirm launch date with the team',
  '1. Send artwork to Elise',
  '- Schedule the customer demo',
  '- Confirm launch date with the team',
  '2. Proofread release notes',
  '3. Share the recording',
].join('\n');

type Status =
  | 'streaming'
  | 'offline'
  | 'review'
  | 'deciding'
  | 'uncertain'
  | 'checking'
  | 'complete';

function Run({
  initial,
  onNotes,
}: {
  initial: Session;
  onNotes: (notes: string) => void;
}) {
  const [session, setSession] = useState(initial);
  const [status, setStatus] = useState<Status>('streaming');
  const [drop, setDrop] = useState(false);
  const [saved, setSaved] = useState('');
  const controller = useRef<AbortController | null>(null);

  async function connect(current: Session) {
    controller.current?.abort();
    const next = new AbortController();
    controller.current = next;
    setStatus('streaming');

    try {
      const turn = await subscribe(current, next.signal, (updated) => {
        setSession(updated);
        if (updated.turns[0]) onNotes(updated.turns[0].prompt);
      });

      if (!turn || next.signal.aborted) return;

      if (turn.status === 'waiting') {
        setStatus('review');
        return;
      }

      const request = turn.parts.find((part) => part.type === 'request');
      if (!request) throw Error('Missing request');

      const content = await receipt(current.id, request.id);
      if (next.signal.aborted) return;
      if (content === null) throw Error('Missing receipt');
      setSaved(content);
      setStatus('complete');
    } catch {
      if (!next.signal.aborted) setStatus('offline');
    }
  }

  useEffect(() => {
    void connect(initial);
    return () => controller.current?.abort();
  }, [initial]);

  async function choose(
    request: AgentRequestPart<Payload>,
    decision: AgentDecision,
    id: string,
  ) {
    if (status !== 'review' || request.id !== id) return;

    setStatus('deciding');

    try {
      await read('/' + session.id + '/decision', {
        id,
        revision: request.data.revision,
        decision,
        dropReply: drop,
      });

      await connect(session);
    } catch {
      setStatus('uncertain');
    }
  }

  async function check(id: string) {
    setStatus('checking');

    try {
      const result = await receipt(session.id, id);

      if (result === null) setStatus('review');
      else await connect(session);
    } catch {
      setStatus('uncertain');
    }
  }

  function review(request: AgentRequestPart<Payload>) {
    if (request.status !== 'pending') return null;

    if (status === 'uncertain' || status === 'checking') {
      return (
        <section className="warning">
          <p role="alert">
            No confirmation received. Check the server before trying again.
          </p>
          <Button
            disabled={status === 'checking'}
            onClick={() => check(request.id)}
          >
            Check receipt
          </Button>
        </section>
      );
    }

    return (
      <Approval
        requestKey={request.id}
        title={request.title}
        pending={status !== 'review'}
        choices={[
          { value: 'approved', label: 'Save checklist', variant: 'default' },
          { value: 'denied', label: 'Discard' },
        ]}
        onChoose={(decision, id) => choose(request, decision, id)}
      >
        <label className="fault">
          <input
            type="checkbox"
            disabled={status !== 'review'}
            checked={drop}
            onChange={(event) => setDrop(event.target.checked)}
          />{' '}
          Drop the reply after the decision
        </label>
      </Approval>
    );
  }

  return (
    <>
      <div className="connection">
        <span>
          {status === 'offline' ? <Unplug /> : <Wifi />} Event {session.cursor}
        </span>
        {status === 'streaming' && (
          <Button
            variant="outline"
            onClick={() => {
              controller.current?.abort();
              setStatus('offline');
            }}
          >
            Disconnect
          </Button>
        )}
        {status === 'offline' && (
          <Button onClick={() => connect(session)}>Reconnect</Button>
        )}
      </div>
      {status === 'offline' && (
        <p role="alert">
          Disconnected. The server keeps working. Reconnect from event{' '}
          {session.cursor}.
        </p>
      )}
      <AgentTranscript
        session={session}
        follow={false}
        renderPrompt={() => null}
        renderRequest={review}
        renderText={(part) => <pre>{part.text}</pre>}
      />
      {status === 'complete' && (
        <section className="result">
          <strong role="status">
            <Check />
            {saved ? 'Checklist saved' : 'Checklist discarded'}
          </strong>
          {saved && (
            <a
              download="tasks.md"
              href={
                'data:text/markdown;charset=utf-8,' + encodeURIComponent(saved)
              }
            >
              Download Markdown
            </a>
          )}
        </section>
      )}
      {(status === 'complete' || status === 'offline') && (
        <a href="/">Start over</a>
      )}
    </>
  );
}

function App() {
  const [notes, setNotes] = useState(sample);
  const [initial, setInitial] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function open(id: string | null, text: string) {
    setBusy(true);
    setError('');

    try {
      const identity = await openRun(id, text);
      history.replaceState(null, '', '?run=' + identity.id);
      setNotes('');
      setInitial(createSession(identity));
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Could not open this run.',
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const id = new URLSearchParams(location.search).get('run');
    if (id) void open(id, '');
  }, []);

  return (
    <main>
      <header>
        <span>
          <ClipboardList /> Local workspace
        </span>
        <h1>Notes to checklist</h1>
        <p>
          Paste one task per line. Remove duplicate notes and turn them into a
          Markdown checklist.
        </p>
      </header>
      <article>
        <section>
          <h2>Source notes</h2>
          {initial ? (
            <pre>{notes}</pre>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void open(null, notes);
              }}
            >
              <Textarea
                required
                aria-label="Source notes"
                maxLength={3000}
                disabled={busy}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
              <Button type="submit" disabled={!notes.trim() || busy}>
                {busy ? 'Connecting…' : 'Prepare checklist'}
              </Button>
              {error && <p role="alert">{error}</p>}
            </form>
          )}
        </section>
        <section>
          <h2>Checklist</h2>
          {initial ? (
            <Run initial={initial} onNotes={setNotes} />
          ) : (
            <div className="empty">
              <Wifi />
              <h3>Ready to stream</h3>
              <p>
                Once work starts, try disconnecting. Reconnect to pick up where
                you left off.
              </p>
            </div>
          )}
        </section>
      </article>
      <footer>
        Local HTTP · No external services · Runs expire after 15 minutes
      </footer>
    </main>
  );
}

const root = document.getElementById('app');
if (root) createRoot(root).render(<App />);
