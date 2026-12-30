import { Mic, Play, Pause, Volume2, VolumeX } from 'lucide-react';
import { useState, useEffect, useRef, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kit/ui/select';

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
  peaks?: ReadonlyArray<number> | undefined;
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
  peaks?: ReadonlyArray<number>;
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

      if (active === el) {
        active = undefined;
      }
    };
  }, []);

  useEffect(() => {
    if (p.seekTo !== undefined && audio.current) {
      audio.current.currentTime = p.seekTo;
    }
  }, [p.seekTo]);

  return (
    <div className="bg-background text-foreground space-y-1 rounded-lg border p-2">
      <audio
        ref={audio}
        preload="none"
        onPlay={(e) => {
          if (active !== e.currentTarget) {
            active?.pause();
          }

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
          if (Number.isFinite(e.currentTarget.duration)) {
            length(e.currentTarget.duration);
          }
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
        <Select
          defaultValue="1"
          onValueChange={(speed) => {
            if (audio.current && speed) {
              audio.current.playbackRate = Number(speed);
            }
          }}
        >
          <SelectTrigger aria-label="Playback speed" size="sm">
            <SelectValue>{(speed) => String(speed) + '×'}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
              <SelectItem value={String(rate)} key={rate}>
                {rate}×
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
