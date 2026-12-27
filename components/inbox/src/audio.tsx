import { Mic, Play, Pause, Volume2, VolumeX } from 'lucide-react';
import { useState, useEffect, useRef, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import { safeLink } from './model';
export function duration(seconds: number) {
  const n = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
}
export function AudioWaveform({
  peaks,
  current,
  total,
  seek,
}: {
  peaks?: readonly number[] | undefined;
  current: number;
  total: number;
  seek: (time: number) => void;
}) {
  return (
    <div className="relative flex h-9 min-w-24 flex-1 items-center gap-px">
      {peaks?.map((n, i) => (
        <span
          aria-hidden
          key={i}
          className={
            'flex-1 rounded-full ' +
            (i * total < current * peaks.length
              ? 'bg-primary'
              : 'bg-muted-foreground/50')
          }
          style={{ height: Math.max(2, Math.min(32, 32 * Math.abs(n))) }}
        />
      ))}
      <input
        aria-label="Seek recording"
        aria-valuetext={duration(current)}
        className={
          'absolute inset-0 w-full cursor-pointer ' +
          (peaks?.length ? 'opacity-0 focus-visible:opacity-100' : '')
        }
        type="range"
        min="0"
        step="0.1"
        value={current}
        max={total || 1}
        disabled={!total}
        onChange={(e) => seek(+e.target.value)}
      />
    </div>
  );
}
let active: HTMLAudioElement | undefined;
export type Playback = {
  src: string;
  peaks?: readonly number[];
  seconds?: number;
  compact?: boolean;
  onRefresh?: () => void;
  onTime?: (time: number) => void;
  seekTo?: number;
};
export function AudioPlayer(p: Playback) {
  const url = p.src.startsWith('blob:') ? p.src : safeLink(p.src);
  return url ? (
    <Player key={url} {...p} src={url} />
  ) : (
    <span>
      Recording unavailable{' '}
      {p.onRefresh && <Button onClick={p.onRefresh}>Refresh</Button>}
    </span>
  );
}
function Player(p: Playback) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, play] = useState(false),
    [muted, mute] = useState(false),
    [current, update] = useState(0),
    [total, length] = useState(p.seconds ?? 0),
    [state, report] = useState('');
  useEffect(() => {
    const el = audio.current!;
    return () => {
      el.pause();
      el.removeAttribute('src');
      el.load();
      if (active === el) active = undefined;
    };
  }, []);
  useEffect(() => {
    if (p.seekTo !== undefined && audio.current)
      audio.current.currentTime = p.seekTo;
  }, [p.seekTo]);
  return (
    <div className="space-y-1 rounded-lg border bg-background p-2 text-foreground">
      <audio
        ref={audio}
        preload="none"
        onPlay={(e) => {
          if (active !== e.currentTarget) active?.pause();
          active = e.currentTarget;
          play(true);
        }}
        onPause={() => play(false)}
        onPlaying={() => report('')}
        onWaiting={() => report('Buffering…')}
        onError={() => report('Playback failed')}
        onTimeUpdate={(e) => {
          update(e.currentTarget.currentTime);
          p.onTime?.(e.currentTarget.currentTime);
        }}
        onDurationChange={(e) => {
          if (Number.isFinite(e.currentTarget.duration))
            length(e.currentTarget.duration);
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="icon"
          aria-label={playing ? 'Pause recording' : 'Play recording'}
          onClick={() => {
            const el = audio.current!;
            if (!el.paused) {
              el.pause();
              return;
            }
            if (!el.src || el.error) {
              el.src = p.src;
              report('Loading…');
            }
            void el.play().catch(() => report('Playback failed'));
          }}
        >
          {playing ? <Pause /> : <Play />}
        </Button>
        <AudioWaveform
          peaks={p.peaks}
          current={current}
          total={total}
          seek={(t) => {
            audio.current!.currentTime = t;
            update(t);
          }}
        />
        <span className="text-xs tabular-nums">
          {duration(current)} / {duration(total)}
        </span>
        <select
          aria-label="Playback speed"
          className="bg-background text-xs"
          defaultValue="1"
          onChange={(e) => (audio.current!.playbackRate = +e.target.value)}
        >
          {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
            <option value={rate} key={rate}>
              {rate}×
            </option>
          ))}
        </select>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={muted ? 'Unmute' : 'Mute'}
          onClick={() => {
            mute(!muted);
            audio.current!.muted = !muted;
          }}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </Button>
      </div>
      {!p.compact && (
        <div className="flex items-center gap-2 text-xs">
          <input
            aria-label="Volume"
            type="range"
            defaultValue={1}
            min="0"
            max="1"
            step="0.05"
            onChange={(e) => (audio.current!.volume = +e.target.value)}
          />
          {duration(total - current)} remaining
        </div>
      )}
      {state && (
        <div role="status" className="text-xs">
          {state}
          {state === 'Playback failed' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                p.onRefresh?.();
                report('');
                audio.current!.load();
              }}
            >
              Retry
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
export function VoiceMessage({
  sender,
  playback,
  status,
  transcript,
  retry,
  children,
}: {
  sender: ReactNode;
  playback?: Playback;
  status: string;
  transcript?: ReactNode;
  retry?: () => void;
  children?: ReactNode;
}) {
  return (
    <section className="space-y-2 text-sm">
      <div className="flex items-center gap-2">
        <Mic size={16} />
        {sender} · {status}
      </div>
      {playback && <AudioPlayer {...playback} />}
      {transcript && (
        <details>
          <summary>Transcript</summary>
          {transcript}
        </details>
      )}
      {retry && (
        <Button size="sm" variant="outline" onClick={retry}>
          Retry transcription
        </Button>
      )}
      {children}
    </section>
  );
}
export function Voicemail(p: Parameters<typeof VoiceMessage>[0]) {
  return (
    <section>
      <h3 className="font-semibold">Voicemail</h3>
      <VoiceMessage {...p} />
    </section>
  );
}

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
  )
    throw Error('Recording unsupported');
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
    const chunks: Blob[] = [];
    let bytes = 0,
      failed = false;
    const result = new Promise<Blob>((resolve, reject) => {
      device.ondataavailable = (e) => {
        bytes += e.data.size;
        if (bytes <= limit) chunks.push(e.data);
      };
      device.onerror = () => {
        failed = true;
        release();
        reject(Error('Recording failed'));
      };
      device.onstop = () => {
        release();
        if (!failed && bytes <= limit && bytes)
          resolve(new Blob(chunks, { type: device.mimeType }));
        else reject(Error('Recording empty or too large'));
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
      if (device.state !== 'inactive') device.stop();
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
      if (url) URL.revokeObjectURL(url);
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
          if (!c.signal.aborted && meter.current) meter.current.value = v;
        },
        maxBytes,
      );
      if (c.signal.aborted) {
        rec.cancel();
        return;
      }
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
    if (!rec || !c) return;
    device.current = null;
    change('stopping');
    try {
      const blob = await rec.stop();
      if (c.signal.aborted) return;
      if (!blob.size || blob.size > maxBytes) throw Error();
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
  useEffect(() => {
    if (state !== 'recording') return;
    const begin = performance.now(),
      base = seconds;
    const timer = setInterval(() => {
      const elapsed = base + (performance.now() - begin) / 1000;
      count(elapsed);
      if (elapsed >= maxSeconds) void stop();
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
          if (!c.signal.aborted) update(n);
        },
      });
      if (!c.signal.aborted) reset();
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
        {device.current?.pause && device.current.resume && (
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
