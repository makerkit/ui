import { Check, Copy, SquareTerminal } from 'lucide-react';
import { useRef, useState } from 'react';

import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import { pluginIds, type Plugin } from './install';

function installation(instructions: string, plugins: Plugin[]) {
  const ids = pluginIds(instructions, plugins);
  if (!ids.length) return '';
  return `Check the workspace packages and app dependencies first. Remove already installed plugin IDs from the command below. If any are missing, run the remaining IDs together from the MakerKit project root before editing files. Skip the command if all are installed.

npx @makerkit/cli plugins add ${ids.join(' ')}

Verify each @kit import resolves. If a plugin is unavailable or the CLI requires a clean working tree or authentication, report the blocker. Do not discard changes or bypass CLI checks.`;
}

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

  const prompt = `Implement the MakerKit UI “${name}” example in my app. Inspect the repository instructions, routes, data model and existing UI first. Adapt the example to the closest existing screen and its real records. If the target is ambiguous, ask which screen and record type to use.

${installation(instructions, plugins)}

${instructions}

Read the installed packages’ README files and TypeScript exports. Use their public APIs, the app’s theme and existing data access patterns. Keep demo records and simulated APIs out of production.

Preserve permissions and tenant boundaries. Validate queries and mutations on the server. Handle loading, empty and error states. Verify keyboard access and mobile layout, run the relevant tests and typecheck, then summarize changes and any remaining setup.`;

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
          <p className="text-sm text-muted-foreground">
            Add your page or record type, then paste this prompt into your
            coding assistant.
          </p>
          <textarea
            ref={editor}
            aria-label="Integration prompt"
            defaultValue={prompt}
            onChange={reset}
            spellCheck={false}
            className="h-[44dvh] min-h-32 w-full resize-y rounded-lg border bg-muted/35 p-3 text-sm leading-relaxed focus-visible:outline-2 focus-visible:outline-ring"
          />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span
              role="status"
              className="me-auto text-xs text-muted-foreground"
            >
              {status === 'manual' &&
                'Text selected. Use your device’s Copy command.'}
              {status === 'copied' && 'Copied to clipboard'}
            </span>
            <Button
              type="button"
              size="sm"
              disabled={status === 'pending'}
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
