import { Mic } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';

import type { Actor, Message, Mode } from '@kit/inbox/model';
import { Button } from '@kit/ui/button';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';

import { message, type Extra } from './records';
const Recorder = lazy(async () => ({
  default: (await import('./voice')).RecordClip,
}));

const Player = lazy(async () => ({
  default: (await import('@kit/inbox/voice')).AudioPlayer,
}));

export function Clip({ src }: { src: string }) {
  return (
    <Suspense fallback="Loading recording…">
      <Player src={src} seconds={3} compact />
    </Suspense>
  );
}
export function RecordAction({
  scope,
  actor,
  mode,
  channel,
  files,
  append,
}: {
  scope: string;
  actor: Actor;
  mode: Mode;
  channel: string;
  files: Map<string, string>;
  append: (m: Message<Extra>) => void;
}) {
  const [open, show] = useState(false);

  return (
    <Popover open={open} onOpenChange={show}>
      <PopoverTrigger
        render={
          <Button aria-label="Voice reply" size="icon-sm" variant="ghost" />
        }
      >
        <Mic />
      </PopoverTrigger>
      <PopoverContent>
        <p className="text-xs">Simulated microphone · 3-second test tone</p>
        <Suspense fallback="Loading recorder…">
          <Recorder
            scope={scope}
            send={async (blob, { requestId: id, signal }) => {
              signal.throwIfAborted();
              const m = message(id, actor, '', channel, mode, 48);

              m.parts = [
                {
                  type: 'attachment',
                  file: {
                    kind: 'voice',
                    name: 'Voice message',
                    size: blob.size,
                    id,
                  },
                },
              ];

              m.requestId = id;
              files.set(id, URL.createObjectURL(blob));
              append(m);
              show(false);
            }}
          />
        </Suspense>
      </PopoverContent>
    </Popover>
  );
}
