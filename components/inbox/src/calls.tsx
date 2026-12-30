import { Phone } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import { duration } from './audio';
import { mergePage, type Actor } from './model';
export type CallState =
  | 'idle'
  | 'connecting'
  | 'ringing'
  | 'active'
  | 'on hold'
  | 'transferring'
  | 'reconnecting'
  | 'ended'
  | 'failed';
export type CallAction =
  | 'Answer'
  | 'Decline'
  | 'End'
  | 'Mute'
  | 'Unmute'
  | 'Hold'
  | 'Resume'
  | 'Keypad'
  | 'Audio device'
  | 'Transfer'
  | 'Add participant'
  | 'Camera'
  | 'Share screen'
  | 'Record'
  | 'Stop recording'
  | 'Reconnect';
export type Call = {
  id: string;
  state: CallState;
  direction: 'incoming' | 'outgoing';
  kind: 'audio' | 'video';
  party: string;
  recording?: boolean;
  transcribing?: boolean;
  seconds?: number;
  outcome?: 'missed' | 'voicemail' | 'transferred';
};
export type CallAdapter = Partial<Record<CallAction, (call: Call) => void>>;
function callVariant(label: string) {
  if (label === 'End' || label === 'Decline') {
    return 'destructive';
  }

  if (label === 'Answer') {
    return 'default';
  }

  return 'outline';
}
export function CallControls({
  call,
  actions,
}: {
  call: Call;
  actions: CallAdapter;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {Object.entries(actions).map(
        ([label, act]) =>
          act && (
            <Button
              variant={callVariant(label)}
              className={
                label === 'End' || label === 'Decline'
                  ? 'text-red-800 dark:text-red-200'
                  : ''
              }
              key={label}
              onClick={() => act(call)}
            >
              {label}
            </Button>
          ),
      )}
    </div>
  );
}
export function CallCard({
  call,
  actions,
  children,
  layout = 'card',
}: {
  call: Call;
  actions?: CallAdapter;
  children?: ReactNode;
  layout?: 'overlay' | 'bar' | 'card';
}) {
  return (
    <section
      aria-label="Call"
      className={
        'bg-background text-foreground rounded-xl border p-4 text-sm ' +
        {
          overlay:
            'fixed inset-x-3 top-3 z-40 mx-auto max-w-sm space-y-3 shadow-lg',
          bar: 'flex flex-wrap items-center gap-3',
          card: 'space-y-3',
        }[layout]
      }
    >
      <div role="status" className="flex flex-wrap items-center gap-2">
        <Phone size={16} />
        <strong>{call.party}</strong>
        {call.direction} {call.kind} · {call.outcome ?? call.state}
        {call.seconds !== undefined && ' · ' + duration(call.seconds)}
        {call.recording && <strong>● Recording</strong>}
        {call.transcribing && <strong>Transcribing</strong>}
      </div>
      {actions && <CallControls call={call} actions={actions} />}
      {children}
    </section>
  );
}
export type Segment = {
  id: string;
  revision: number;
  at: number;
  speaker: Actor;
  text: string;
  interim?: boolean;
  translation?: string;
  redacted?: boolean;
};
export type TranscriptProps = {
  segments: ReadonlyArray<Segment>;
  current?: number;
  seek?: (seconds: number) => void;
  onExport?: () => void;
};
export function LiveTranscript({
  segments,
  current,
  seek,
  onExport,
}: TranscriptProps) {
  const [query, search] = useState(''),
    [translated, toggle] = useState(false);

  const rows = mergePage([], segments);

  return (
    <section className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          className="min-w-32 flex-1"
          aria-label="Find in transcript"
          placeholder="Find in transcript"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {rows.some((s) => !s.redacted && s.translation) && (
          <Button variant="outline" onClick={() => toggle(!translated)}>
            {translated ? 'Original' : 'Translation'}
          </Button>
        )}
        {onExport && (
          <Button variant="outline" onClick={onExport}>
            Export
          </Button>
        )}
      </div>
      <ol className="max-h-80 space-y-2 overflow-auto">
        {rows.map((s, i) => {
          function segmentText() {
            if (s.redacted) {
              return '[Redacted]';
            }

            if (translated) {
              return s.translation ?? s.text;
            }

            return s.text;
          }

          const text = segmentText();

          if (!text.toLowerCase().includes(query.toLowerCase())) {
            return null;
          }

          return (
            <li
              key={s.id}
              aria-current={
                current !== undefined &&
                s.at <= current &&
                current < (rows[i + 1]?.at ?? Infinity)
                  ? 'true'
                  : undefined
              }
              className="aria-current:bg-muted flex items-start gap-3 rounded p-1"
            >
              {seek ? (
                <Button size="sm" variant="ghost" onClick={() => seek(s.at)}>
                  {duration(s.at)}
                </Button>
              ) : (
                <span className="text-muted-foreground tabular-nums">
                  {duration(s.at)}
                </span>
              )}
              <div>
                {(query || s.speaker.id !== rows[i - 1]?.speaker.id) && (
                  <strong>
                    {s.speaker.name} · {s.speaker.role}
                  </strong>
                )}
                <p
                  dir="auto"
                  className={s.interim ? 'text-muted-foreground italic' : ''}
                >
                  {text}
                  {s.interim && ' …'}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
export const CallTranscript = LiveTranscript;
