import { Check, Copy, SquareTerminal } from 'lucide-react';
import { useRef, useState } from 'react';

import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import type { Plugin } from './install';
import { integrationPrompt, type Target } from './integration-prompt';

export function ExamplePrompt({
  name,
  instructions,
  plugins,
}: {
  name: string;
  instructions: string;
  plugins: Plugin[];
}) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<Target>('kit');
  const [drafts, setDrafts] = useState<Partial<Record<Target, string>>>({});

  const [status, setStatus] = useState<
    'idle' | 'pending' | 'copied' | 'manual'
  >('idle');

  const editor = useRef<HTMLTextAreaElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const generation = useRef(0);

  function reset() {
    generation.current++;
    setStatus('idle');
  }

  async function copy() {
    const field = editor.current;
    if (!field) return;
    const id = ++generation.current;
    setStatus('pending');

    try {
      await navigator.clipboard.writeText(field.value);
      if (generation.current === id) setStatus('copied');
    } catch {
      if (generation.current !== id) return;
      field.focus();
      field.select();
      setStatus('manual');
    }
  }

  const prompt = integrationPrompt(name, instructions, plugins, target);

  return (
    <>
      <Button
        ref={trigger}
        size="sm"
        variant="outline"
        type="button"
        aria-label="AI prompt"
        title="AI prompt"
        aria-haspopup="dialog"
        aria-expanded={open}
        className="ms-auto shrink-0 gap-1.5 px-2 text-xs"
        onClick={() => setOpen(true)}
      >
        <SquareTerminal aria-hidden className="size-4" />
        <span className="hidden sm:inline">AI prompt</span>
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);

          if (!next) {
            reset();
            requestAnimationFrame(() => trigger.current?.focus());
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] gap-3 overflow-auto sm:max-w-xl">
          <DialogTitle className="pe-6">AI prompt · {name}</DialogTitle>
          <p className="text-muted-foreground text-sm">
            Add your page or record type, then paste this prompt into your
            coding assistant.
          </p>
          <div
            role="group"
            aria-label="Project type"
            className="bg-muted grid grid-cols-2 rounded-lg p-1"
          >
            {(['kit', 'react'] as const).map((key) => (
              <Button
                key={key}
                size="sm"
                type="button"
                variant="ghost"
                aria-pressed={target === key}
                className="aria-pressed:bg-background aria-pressed:shadow-sm"
                onClick={() => {
                  setTarget(key);
                  reset();
                }}
              >
                {key === 'kit' ? 'MakerKit starter kit' : 'Existing React app'}
              </Button>
            ))}
          </div>
          <textarea
            ref={editor}
            aria-label="Integration prompt"
            value={drafts[target] ?? prompt}
            onChange={(e) => {
              const text = e.currentTarget.value;
              setDrafts((current) => ({ ...current, [target]: text }));
              reset();
            }}
            spellCheck={false}
            className="bg-muted/35 focus-visible:outline-ring h-[44dvh] min-h-32 w-full resize-y rounded-lg border p-3 text-sm leading-relaxed focus-visible:outline-2"
          />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span
              role="status"
              className="text-muted-foreground me-auto text-xs"
            >
              {status === 'manual' &&
                'Text selected. Use your device’s Copy command.'}
              {status === 'copied' && 'Copied to clipboard'}
            </span>
            <Button
              type="button"
              size="sm"
              disabled={
                status === 'pending' || !(drafts[target] ?? prompt).trim()
              }
              onClick={copy}
            >
              {status === 'copied' ? (
                <Check aria-hidden />
              ) : (
                <Copy aria-hidden />
              )}{' '}
              Copy prompt
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
