'use client';
import {
  Maximize2,
  Monitor,
  RefreshCcw,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

import {
  ConversationEnding,
  FormRenderer,
  type FieldOptions,
  type RendererProps,
} from '@kit/forms';
import { createPreviewSession, type Answers } from '@kit/forms/model';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import {
  answersFor,
  journeyScreens,
  type JourneyScreen,
} from './journey-model';
import { caretOf } from './journey-text';
import { plainLabel } from './labels';
import type { Studio, StudioScenario } from './model';
import { StudioSelect } from './picker';

type Size = 'Desktop' | 'Tablet' | 'Mobile';

const sizes: ReadonlyArray<{
  name: Size;
  icon: typeof Monitor;
  width: number;
  height: number;
}> = [
  { name: 'Desktop', icon: Monitor, width: 1024, height: 576 },
  { name: 'Tablet', icon: Tablet, width: 560, height: 640 },
  { name: 'Mobile', icon: Smartphone, width: 375, height: 640 },
];

type Mode = NonNullable<RendererProps['mode']>;

function Sizes({
  value,
  choose,
}: {
  value: Size;
  choose: (size: Size) => void;
}) {
  return sizes.map(({ name, icon: Icon }) => (
    <Button
      key={name}
      size="icon-sm"
      title={name}
      aria-label={name}
      aria-pressed={value === name}
      variant={value === name ? 'secondary' : 'ghost'}
      onClick={() => choose(name)}
    >
      <Icon />
    </Button>
  ));
}

function Respondent({
  studio: s,
  fields,
  scenario,
  answers,
  mode,
  from,
  playing = false,
}: {
  studio: Studio;
  fields: FieldOptions;
  scenario: Pick<StudioScenario, 'answers' | 'context'>;
  answers?: Answers | undefined;
  mode: Mode;
  from?: string | undefined;
  /** Opened to be answered right away. */
  playing?: boolean;
}) {
  const demo = useMemo(
    () =>
      createPreviewSession(
        s.definition,
        s.extensions,
        answers ?? scenario.answers,
        scenario.context,
      ),
    [s.definition, s.extensions, scenario, answers],
  );

  const { submitLabel } = s.presentation.theme;

  return (
    <FormRenderer
      {...demo}
      {...fields}
      {...s.presentation}
      mode={mode}
      startAt={from}
      autoFocus={playing}
      {...(mode !== 'conversation' && {
        submitLabel: submitLabel || 'Test submission',
      })}
    />
  );
}

export function FormPreview({
  studio: s,
  fields,
  scenario,
}: {
  studio: Studio;
  fields: FieldOptions;
  scenario: StudioScenario;
}) {
  const [epoch, restart] = useState(0);
  const [size, resize] = useState<Size>('Desktop');
  const [full, expand] = useState(false);

  const [mode, set] = useState<Mode>(
    s.presentation.theme.conversation?.enabled ? 'conversation' : 'wizard',
  );

  useEffect(() => {
    if (!full) {
      return;
    }

    const exit = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        expand(false);
      }
    };

    window.addEventListener('keydown', exit);
    return () => window.removeEventListener('keydown', exit);
  }, [full]);

  const { width, height } = sizes.find((x) => x.name === size)!;

  return (
    <div
      className={
        full
          ? 'bg-background fixed inset-0 z-50 grid grid-rows-[auto_1fr] gap-4 overflow-auto p-4'
          : 'dark:bg-muted/40 grid h-[var(--studio-height)] min-w-0 content-start gap-6 overflow-y-auto bg-slate-100/70 p-4'
      }
    >
      <div className="bg-card mx-auto flex w-fit flex-wrap items-center justify-center gap-1 rounded-xl border p-1.5 shadow-xs">
        <Sizes value={size} choose={resize} />
        <Button
          size="icon-sm"
          title="Fullscreen"
          aria-label="Fullscreen"
          aria-pressed={full}
          variant={full ? 'secondary' : 'ghost'}
          onClick={() => expand(!full)}
        >
          <Maximize2 />
        </Button>
        <StudioSelect
          compact
          label="Preview presentation"
          value={mode}
          onChange={(chosen) => set(chosen as Mode)}
          choices={[
            { value: 'standard', label: 'Single form' },
            { value: 'wizard', label: 'Multi-step' },
            { value: 'conversation', label: 'Conversational' },
          ]}
        />
        <Button
          size="icon-sm"
          variant="ghost"
          title="Restart preview"
          aria-label="Restart preview"
          onClick={() => restart((x) => x + 1)}
        >
          <RefreshCcw />
        </Button>
      </div>
      <div
        style={
          {
            maxWidth: full && size === 'Desktop' ? '100%' : width,
            '--conversation-height':
              full && size === 'Desktop'
                ? 'calc(100dvh - 6rem)'
                : height + 'px',
          } as CSSProperties
        }
        className="mx-auto w-full self-center [&_form]:border [&_form]:shadow-sm"
      >
        <Respondent
          key={epoch}
          studio={s}
          fields={fields}
          scenario={scenario}
          mode={mode}
        />
      </div>
    </div>
  );
}

/** Try the journey from one screen without leaving the editor behind it. */
export function JourneyPlayer({
  studio: s,
  fields,
  scenario,
  screen,
  size: initial,
  close,
}: {
  studio: Studio;
  fields: FieldOptions;
  scenario: Pick<StudioScenario, 'answers' | 'context'>;
  screen: JourneyScreen;
  size: Size;
  close: () => void;
}) {
  const [size, resize] = useState(initial);
  const [run, restart] = useState({ epoch: 0, start: false });
  const popup = useRef<HTMLDivElement>(null);
  const { width, height } = sizes.find((x) => x.name === size)!;

  const answers = useMemo(() => {
    if (screen.kind !== 'question') {
      return;
    }

    return answersFor(s, screen, { extensions: s.extensions, start: scenario });
  }, [s, screen, scenario]);

  const first = journeyScreens(s)[0]?.key === screen.key;

  const from =
    screen.kind === 'question' && answers && !run.start && !first
      ? screen.key
      : undefined;

  let content: ReactNode = (
    <Respondent
      key={run.epoch}
      studio={s}
      fields={fields}
      scenario={scenario}
      answers={from ? answers : undefined}
      from={from}
      playing
      mode="conversation"
    />
  );

  if (screen.kind === 'ending' && !run.start) {
    content = (
      <ConversationEnding
        theme={s.presentation.theme}
        outcome={screen.outcome}
        label={screen.outcome ? screen.title : undefined}
        recall={(text) => plainLabel(s.definition, text)}
        renderVideo={fields.renderVideo}
      />
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        ref={popup}
        showCloseButton={false}
        initialFocus={() =>
          popup.current?.querySelector<HTMLElement>(
            '[data-answer] :is(input:not([type=hidden]),textarea):not(:disabled),section button,[data-player] h2[tabindex]',
          ) ??
          // Questions take the focus themselves when they arrive.
          false
        }
        finalFocus={() => {
          const { selection } = s.store.get();

          if (!caretOf(selection)) {
            return true;
          }
          // Asking for the caret again also puts it back at its offset.
          s.store.select(selection, true);
          return false;
        }}
        className="bg-background inset-0 top-0 left-0 grid h-dvh w-full max-w-none translate-x-0 translate-y-0 grid-rows-[auto_minmax(0,1fr)] gap-0 rounded-none p-0 ring-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">Play journey</DialogTitle>
        <div className="flex items-center gap-1 border-b px-3 py-2">
          <Sizes value={size} choose={resize} />
          {screen.kind === 'question' && !answers && (
            <p role="status" className="text-muted-foreground mx-2 text-xs">
              No answers lead to this screen, so this starts at the beginning.
            </p>
          )}
          <span className="ms-auto" />
          <Button
            size="sm"
            variant="ghost"
            aria-label="Play from the start"
            title="Play from the start"
            onClick={() =>
              restart(({ epoch }) => ({ epoch: epoch + 1, start: true }))
            }
          >
            <RefreshCcw />
            <span className="hidden sm:inline">From the start</span>
          </Button>
          <Button size="sm" variant="ghost" aria-label="Close" onClick={close}>
            <X />
            <span className="hidden sm:inline">Close</span>
          </Button>
        </div>
        <div className="grid min-h-0 overflow-auto">
          <div
            data-player=""
            style={
              {
                maxWidth: size === 'Desktop' ? '100%' : width,
                '--conversation-height':
                  size === 'Desktop' ? 'calc(100dvh - 3.25rem)' : height + 'px',
              } as CSSProperties
            }
            className={
              size === 'Desktop'
                ? 'w-full [&_form]:max-w-none! [&_form]:rounded-none!'
                : 'm-auto w-full rounded-2xl border shadow-sm'
            }
          >
            {content}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
