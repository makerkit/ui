import { Check, Copy, SquareTerminal } from 'lucide-react';
import { useRef, useState } from 'react';

import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import { kitImports, pluginIds, type Plugin } from './install';

type Target = 'kit' | 'react';

function installation(instructions: string, plugins: Plugin[], target: Target) {
  const ids = pluginIds(instructions, plugins);
  if (!ids.length) return '';

  if (target === 'react') {
    const guides = ids.map(
      (id) => 'https://ui.makerkit.dev/docs/' + id + '#without-makerkit',
    );

    return `Start from my existing React app. Check for React 19, TypeScript and Tailwind CSS 4. Reuse my authentication, permissions, API and database. Do not use the MakerKit CLI or install @kit packages from npm.

Locate my MakerKit UI source checkout. If it is missing, ask me for it before editing. Follow each guide’s “Without a starter kit” instructions to copy the source and its dependencies, adapt the UI controls and map the @kit imports to local code.

${guides.join('\n')}`;
  }

  return `Check packages/ui/package.json for @kit/ui/plugins exports and check for older standalone installs. Keep their original imports. Remove already installed plugin IDs from the command below. If any are missing, run the remaining IDs together from the MakerKit project root before editing files. Skip the command if all are installed.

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

  const prompt = `Implement the MakerKit UI “${name}” example in my app. Inspect the repository instructions, routes, data model and existing UI first. Adapt the example to the closest existing screen and its real records. If the target is ambiguous, ask which screen and record type to use.

${installation(instructions, plugins, target)}

${target === 'kit' ? kitImports(instructions, plugins) : instructions}

Read the component README files and TypeScript exports. Use their public APIs, the app’s theme and existing data access patterns. Keep demo records and simulated APIs out of production.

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
