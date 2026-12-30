import { useEffect, useState } from 'react';

import { ConversationSummary, ToolActivity } from '@kit/inbox/ai';
import { Translation } from '@kit/inbox/conversation';
import {
  AudioPlayer,
  CallCard,
  LiveTranscript,
  VoiceMessage,
  VoiceRecorder,
  type Call,
  type CallAdapter,
  type RecorderAdapter,
  type RecorderProps,
  type Segment,
} from '@kit/inbox/voice';
import { Button } from '@kit/ui/button';

import { bot, staff, delay } from './records';

// Three seconds of a modulated test tone. Measure the peaks from the same PCM.
function tone() {
  const data = new ArrayBuffer(48044),
    v = new DataView(data);

  function put(offset: number, text: string) {
    Array.from(text).forEach((s, i) => v.setUint8(offset + i, s.charCodeAt(0)));
  }

  put(0, 'RIFF');
  v.setUint32(4, 48036, true);
  put(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true);
  v.setUint32(28, 16000, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  put(36, 'data');
  v.setUint32(40, 48000, true);
  const peaks: number[] = [];

  for (let i = 0; i < 24000; i++) {
    const n =
      Math.sin((2 * Math.PI * 330 * i) / 8000) *
      Math.sin(i / 1650) *
      Math.sin(i / 890);

    v.setInt16(44 + i * 2, n * 3500, true);
    const j = Math.floor(i / 400);
    peaks[j] = Math.max(peaks[j] ?? 0, Math.abs(n));
  }

  return { peaks, blob: new Blob([data], { type: 'audio/wav' }) };
}

const fake: RecorderAdapter = async (signal, level) => {
  const measure = () => level(Math.abs(Math.sin(performance.now() / 140)));
  let timer = setInterval(measure, 100);
  const cancel = () => clearInterval(timer);
  signal.addEventListener('abort', cancel);

  return {
    pause: cancel,
    resume: () => {
      timer = setInterval(measure, 100);
    },
    cancel,
    async stop() {
      cancel();
      return tone().blob;
    },
  };
};
export function RecordClip(props: Pick<RecorderProps, 'scope' | 'send'>) {
  return <VoiceRecorder adapter={fake} {...props} />;
}
const customer = { id: 'm', name: 'Maya', role: 'customer' } as const;

const parts: Segment[] = [
  {
    id: '1',
    revision: 1,
    at: 0,
    speaker: customer,
    text: 'Can we move my booking?',
  },
  { id: '2', revision: 1, at: 1, speaker: bot, text: 'Let me check Friday.' },
  {
    id: '3',
    revision: 1,
    at: 2,
    speaker: staff,
    text: 'I’ll handle the change.',
  },
];
export default function Voice({ view }: { view: string }) {
  const [audio] = useState(tone),
    [src, url] = useState(''),
    [clip, save] = useState<Blob>(),
    [time, tick] = useState(0),
    [seek, jump] = useState(0),
    [ready, retry] = useState(false),
    [deny, simulate] = useState(false),
    [failure, fail] = useState(false);

  useEffect(() => {
    const path = URL.createObjectURL(clip ?? audio.blob);
    url(path);
    return () => URL.revokeObjectURL(path);
  }, [clip, audio]);

  if (view === 'agent' || view === 'call')
    return <Agent history={view === 'call'} />;

  return (
    <div className="space-y-4">
      {view === 'support' && (
        <>
          <p>Simulated recorder · Local test tone with sample transcript</p>
          <div className="flex flex-wrap gap-3">
            <label>
              <input
                type="checkbox"
                checked={deny}
                onChange={() => simulate(!deny)}
              />{' '}
              Deny microphone
            </label>
            <label>
              <input
                type="checkbox"
                checked={failure}
                onChange={() => fail(!failure)}
              />{' '}
              Fail next upload
            </label>
          </div>
          <VoiceRecorder
            scope="voice"
            adapter={
              deny
                ? async () => {
                    throw new DOMException('Denied', 'NotAllowedError');
                  }
                : fake
            }
            send={async (blob, { signal, progress }) => {
              progress(60);
              await delay(200);
              signal.throwIfAborted();

              if (failure) {
                fail(false);
                throw Error();
              }

              save(blob);
            }}
          />
        </>
      )}
      {src && (
        <VoiceMessage
          sender={clip ? 'You' : 'Maya Patel'}
          status={ready ? 'Staff transcript ready' : 'Transcription failed'}
          {...(!ready && { retry: () => retry(true) })}
          transcript={
            ready && (
              <Translation
                language="Spanish"
                original="¿Podemos cambiar mi reserva?"
                translate={async () => 'Can we move my booking?'}
              />
            )
          }
        >
          <AudioPlayer
            src={src}
            seconds={3}
            peaks={audio.peaks}
            onTime={tick}
            seekTo={seek}
          />
        </VoiceMessage>
      )}
      {view === 'support' && (
        <LiveTranscript segments={parts} current={time} seek={jump} />
      )}
    </div>
  );
}
function Agent({ history }: { history: boolean }) {
  const [state, set] = useState<Call['state']>(history ? 'ended' : 'ringing'),
    [human, take] = useState(false),
    [muted, mute] = useState(false),
    [count, show] = useState(history ? 2 : 0),
    [task, create] = useState(false);

  useEffect(() => {
    if (human || state !== 'active' || count >= 2) return;
    const timer = setTimeout(() => show((c) => c + 1), 1100);
    return () => clearTimeout(timer);
  }, [state, count, human]);

  const call: Call = {
    id: '1',
    kind: 'audio',
    direction: 'incoming',
    state,
    party: 'Maya Patel · ' + (human ? 'Alex' : 'Atlas AI'),
    transcribing: state === 'active',
  };

  function availableActions(): CallAdapter {
    if (state === 'ringing') {
      return { Answer: () => set('active'), Decline: () => set('ended') };
    }

    if (state === 'active') {
      return {
        End: () => set('ended'),
        Hold: () => set('on hold'),
        ...(muted ? { Unmute: () => mute(false) } : { Mute: () => mute(true) }),
      };
    }

    if (state === 'on hold') {
      return { Resume: () => set('active'), End: () => set('ended') };
    }

    if (state === 'failed') {
      return { Reconnect: () => set('active') };
    }

    return {};
  }

  const actions: CallAdapter = availableActions();

  function toolStatus(): 'completed' | 'cancelled' | 'running' {
    if (count === 2) {
      return 'completed';
    }

    if (human) {
      return 'cancelled';
    }

    return 'running';
  }

  return (
    <CallCard call={call} actions={actions}>
      <p>North Studio · Booking NS-204 · Simulated call</p>
      {state === 'active' && (
        <>
          <ToolActivity name="Check Friday availability" state={toolStatus()} />
          <div className="flex flex-wrap gap-2">
            {!human && <Button onClick={() => take(true)}>Take over</Button>}
            <Button variant="outline" onClick={() => set('failed')}>
              Simulate disconnect
            </Button>
          </div>
        </>
      )}
      {!history && (
        <LiveTranscript
          segments={[
            ...parts.slice(0, human ? Math.max(1, count) : count),
            ...(!human && state !== 'ended' && count === 1
              ? [{ ...parts[1]!, revision: 0, text: 'Let me', interim: true }]
              : []),
            ...(human ? [parts[2]!] : []),
          ]}
        />
      )}
      {state === 'ended' && (
        <ConversationSummary
          current={count}
          revision={count}
          generatedAt="Call end"
        >
          <p>
            {count || human
              ? 'Requested a new booking time. Confirm Friday availability.'
              : 'Call ended without a transcript.'}
          </p>
          <Button disabled={task} onClick={() => create(true)}>
            {task ? 'Follow-up queued' : 'Create follow-up'}
          </Button>
        </ConversationSummary>
      )}
    </CallCard>
  );
}
