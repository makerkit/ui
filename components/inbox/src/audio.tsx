import { Mic } from 'lucide-react';
import { useState, useEffect, useRef, useLayoutEffect } from 'react';

import { Button } from '@kit/ui/button';
export {
  duration,
  AudioWaveform,
  type Playback,
  AudioPlayer,
  VoiceMessage,
  Voicemail,
} from './audio-player';
import { duration, AudioPlayer } from './audio-player';

export type Recording = {
  pause?: () => void;
  resume?: () => void;
  stop: () => Promise<Blob>;
  cancel: () => void;
};

export type RecorderAdapter = (
  signal: AbortSignal,
  level: (value: number) => void,
  limit: number,
) => Promise<Recording>;

export const browserRecorder: RecorderAdapter = async (
  signal,
  level,
  limit,
) => {
  if (
    typeof MediaRecorder === 'undefined' ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    throw Error('Recording unsupported');
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

  let context: AudioContext | undefined,
    frame = 0;

  function release() {
    cancelAnimationFrame(frame);
    stream.getTracks().forEach((t) => t.stop());
    void context?.close();
    context = undefined;
  }

  try {
    signal.throwIfAborted();

    const mimeType = [
      'audio/webm;codecs=opus',
      'audio/ogg;codecs=opus',
      'audio/mp4',
    ].find((v) => MediaRecorder.isTypeSupported(v));

    const device = new MediaRecorder(stream, mimeType ? { mimeType } : {});
    const chunks: Array<Blob> = [];

    let bytes = 0,
      failed = false;

    const result = new Promise<Blob>((resolve, reject) => {
      device.ondataavailable = (e) => {
        bytes += e.data.size;

        if (bytes <= limit) {
          chunks.push(e.data);
        }
      };

      device.onerror = () => {
        failed = true;
        release();
        reject(Error('Recording failed'));
      };

      device.onstop = () => {
        release();

        if (!failed && bytes <= limit && bytes) {
          resolve(new Blob(chunks, { type: device.mimeType }));
        } else {
          reject(Error('Recording empty or too large'));
        }
      };
    });

    void result.catch(() => {});

    if (typeof AudioContext !== 'undefined') {
      context = new AudioContext();
      const analyser = context.createAnalyser();
      context.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(256);

      const tick = () => {
        analyser.getByteTimeDomainData(data);
        level(Math.max(...data.map((n) => Math.abs(n - 128))) / 128);
        frame = requestAnimationFrame(tick);
      };

      tick();
    }

    device.start(500);

    function stop() {
      if (device.state !== 'inactive') {
        device.stop();
      }

      release();
    }

    signal.addEventListener('abort', stop, { once: true });

    return {
      pause: () => device.pause(),
      resume: () => device.resume(),
      stop: () => {
        stop();
        return result;
      },
      cancel: stop,
    };
  } catch (e) {
    release();
    throw e;
  }
};

export type RecorderProps = {
  scope: string;
  adapter?: RecorderAdapter;
  maxSeconds?: number;
  maxBytes?: number;
  send: (
    blob: Blob,
    context: {
      requestId: string;
      signal: AbortSignal;
      progress: (n: number) => void;
    },
  ) => Promise<void>;
};

export function VoiceRecorder(p: RecorderProps) {
  return <Recorder key={p.scope} {...p} />;
}

function Recorder({
  adapter = browserRecorder,
  maxSeconds = 120,
  maxBytes = 5000000,
  send,
}: RecorderProps) {
  const [state, change] = useState<
    | 'idle'
    | 'requesting'
    | 'recording'
    | 'paused'
    | 'stopping'
    | 'preview'
    | 'uploading'
  >('idle');

  const [canPause, allowPause] = useState(false);

  const [error, fail] = useState(''),
    [url, set] = useState(''),
    [seconds, count] = useState(0),
    [progress, update] = useState(0);

  const meter = useRef<HTMLMeterElement>(null),
    controller = useRef<AbortController | null>(null),
    device = useRef<Recording | null>(null),
    clip = useRef<{ blob: Blob; id: string } | null>(null);

  function release() {
    controller.current?.abort();
    device.current?.cancel();
    device.current = null;
  }

  function reset() {
    release();
    clip.current = null;
    change('idle');
    set('');
    fail('');
    count(0);
  }

  useEffect(() => release, []);

  useEffect(
    () => () => {
      if (url) {
        URL.revokeObjectURL(url);
      }
    },
    [url],
  );

  async function start() {
    reset();
    const c = new AbortController();
    controller.current = c;
    change('requesting');

    try {
      const rec = await adapter(
        c.signal,
        (v) => {
          if (!c.signal.aborted && meter.current) {
            meter.current.value = v;
          }
        },
        maxBytes,
      );

      if (c.signal.aborted) {
        rec.cancel();
        return;
      }

      allowPause(!!rec.pause && !!rec.resume);
      device.current = rec;
      change('recording');
    } catch (e) {
      if (!c.signal.aborted) {
        reset();

        fail(
          e instanceof DOMException && e.name === 'NotAllowedError'
            ? 'Microphone permission denied'
            : 'Recording unavailable. Check your microphone and browser.',
        );
      }
    }
  }

  async function stop() {
    const rec = device.current,
      c = controller.current;

    if (!rec || !c) {
      return;
    }

    device.current = null;
    change('stopping');

    try {
      const blob = await rec.stop();

      if (c.signal.aborted) {
        return;
      }

      if (!blob.size || blob.size > maxBytes) {
        throw Error();
      }

      clip.current = { blob, id: crypto.randomUUID() };
      set(URL.createObjectURL(blob));
      change('preview');
    } catch {
      rec.cancel();

      if (!c.signal.aborted) {
        reset();
        fail('Recording empty, too large or interrupted.');
      }
    }
  }

  const recording = useRef({ seconds, stop });

  useLayoutEffect(() => {
    recording.current = { seconds, stop };
  });

  useEffect(() => {
    if (state !== 'recording') {
      return;
    }

    const begin = performance.now(),
      base = recording.current.seconds;

    const timer = setInterval(() => {
      const elapsed = base + (performance.now() - begin) / 1000;
      count(elapsed);

      if (elapsed >= maxSeconds) {
        void recording.current.stop();
      }
    }, 100);

    return () => clearInterval(timer);
  }, [state, maxSeconds]);

  async function upload() {
    const c = controller.current!,
      record = clip.current!;

    fail('');
    change('uploading');
    update(0);

    try {
      await send(record.blob, {
        requestId: record.id,
        signal: c.signal,
        progress: (n) => {
          if (!c.signal.aborted) {
            update(n);
          }
        },
      });

      if (!c.signal.aborted) {
        reset();
      }
    } catch {
      if (!c.signal.aborted) {
        change('preview');
        fail('Upload failed');
      }
    }
  }

  function recordingControls() {
    if (state === 'idle') {
      return (
        <Button variant="outline" onClick={() => void start()}>
          <Mic />
          Record voice
        </Button>
      );
    }

    if (state === 'preview') {
      return (
        <>
          <div className="w-full">
            <AudioPlayer compact src={url} seconds={seconds} />
          </div>
          <Button onClick={() => void upload()}>
            {error ? 'Retry upload' : 'Send recording'}
          </Button>
          <Button variant="outline" onClick={() => void start()}>
            Re-record
          </Button>
          <Button variant="ghost" onClick={reset}>
            Delete
          </Button>
        </>
      );
    }

    return (
      <>
        {captureProgress()}
        <Button variant="ghost" onClick={reset}>
          Cancel
        </Button>
      </>
    );
  }

  function captureProgress() {
    if (state === 'uploading') {
      return <progress aria-label="Uploading" value={progress} max={100} />;
    }

    if (state === 'requesting') {
      return 'Waiting for microphone…';
    }

    if (state === 'stopping') {
      return 'Preparing preview…';
    }

    return (
      <>
        <meter ref={meter} aria-label="Audio level" className="w-20" />
        {duration(seconds)}
        {canPause && (
          <Button
            variant="outline"
            onClick={() => {
              if (state === 'recording') {
                device.current?.pause?.();
                change('paused');
              } else {
                device.current?.resume?.();
                change('recording');
              }
            }}
          >
            {state === 'paused' ? 'Resume' : 'Pause'}
          </Button>
        )}
        <Button onClick={() => void stop()}>Stop</Button>
      </>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {error && <p role="alert">{error}</p>}
      {recordingControls()}
    </div>
  );
}
