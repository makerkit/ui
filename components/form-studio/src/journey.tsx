'use client';
import {
  Monitor,
  PanelLeft,
  Play,
  Smartphone,
  SlidersHorizontal,
} from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react';

import { Button } from '@kit/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@kit/ui/sheet';

import { ConfirmDialog, type Question } from './confirm-dialog';
import type { MediaAdapter } from './contracts';
import { endingChanges } from './journey-actions';
import { JourneyCanvas, type Device } from './journey-canvas';
import { Segmented } from './journey-controls';
import { useMediaUpload } from './journey-media';
import {
  conversationEdit,
  journeyScreens,
  lateMediaEdit,
  screenAt,
  selectScreen,
  type EndingScreen,
} from './journey-model';
import { JourneyNavigator } from './journey-navigator';
import { JourneyPanel, type SaveEndings } from './journey-panel';
import type { Studio, StudioScenario } from './model';
import { JourneyPlayer } from './preview';

const fresh = { answers: {}, context: {} };

/** The screen each open draft showed last, kept while another mode is open. */
const opened = new WeakMap<Studio['store'], string>();

/** The conversation as respondents see it, edited in place. */
export function ConversationDesigner({
  studio: s,
  scenario,
  media = s.media,
  endings,
}: {
  studio: Studio;
  scenario?: StudioScenario;
  media?: MediaAdapter | undefined;
  /** Endings live outside draft history, so the app saves them. */
  endings?: SaveEndings | undefined;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [width, measure] = useState(1280);
  const [chosen, choose] = useState<Device>();
  const [sheet, open] = useState<'screens' | 'settings'>();
  const [playing, play] = useState(false);
  const [question, ask] = useState<Question>();
  const [arranging, arrange] = useState<string>();
  const { definition, presentation } = s;

  const screens = useMemo(
    () => journeyScreens({ definition, presentation }),
    [definition, presentation],
  );

  const { selection } = s.store.get();
  const screen = screenAt(screens, s, { selection, last: opened.get(s.store) });
  const design = presentation.theme.conversation;

  useLayoutEffect(() => {
    const el = root.current!;
    const read = () => measure(el.clientWidth);
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const navigator = width >= 960;
  const panel = width >= 720;
  const device = chosen ?? (width < 560 ? 'phone' : 'desktop');

  useLayoutEffect(() => {
    opened.set(s.store, screen.key);
  }, [s.store, screen.key]);

  // Without a caret the browser would mark the whole app as text.
  useEffect(() => {
    const all = (e: globalThis.KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === 'a' &&
        !(e.target as HTMLElement).closest(
          'input,textarea,select,[contenteditable=true],[role=dialog]',
        )
      ) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', all);
    return () => window.removeEventListener('keydown', all);
  }, []);

  const upload = useMediaUpload(media, (target, patch) => {
    const edit = lateMediaEdit(s.store.get(), target, patch);

    if (edit) {
      s.commit(edit);
    }
  });

  const drop = (e: DragEvent) => {
    if (!upload || ![...e.dataTransfer.types].includes('Files')) {
      return;
    }

    e.preventDefault();

    if (e.type !== 'drop') {
      return;
    }

    const [file] = e.dataTransfer.files;

    if (file) {
      upload(screen.key).send(file);
    }
  };

  function removeEnding(x: EndingScreen) {
    const { outcome } = x;

    if (!outcome || !endings) {
      return;
    }

    const run = async () => {
      if (!(await endings(endingChanges.remove(outcome)))) {
        return;
      }

      const at = screens.indexOf(x);
      const next = screens[at + 1] ?? screens[at - 1]!;
      s.store.select(selectScreen(next));
      // On a phone the sheet was about the ending that is gone.
      open(undefined);

      // Its row is gone, so the keyboard continues from the next one.
      const row = [
        ...(root.current?.querySelectorAll<HTMLElement>('[data-screen]') ?? []),
      ].find((el) => el.dataset.screen === next.key);

      (
        row?.querySelector<HTMLElement>('button') ??
        root.current?.querySelector<HTMLElement>('[data-open-screens]')
      )?.focus();
    };

    // Show what is about to go.
    s.store.select(selectScreen(x));

    ask({
      title: 'Delete “' + x.title + '”?',
      description: 'This can’t be undone.',
      action: 'Delete ending',
      run: () => void run(),
    });
  }

  const list = (picked?: () => void) => (
    <JourneyNavigator
      studio={s}
      screens={screens}
      screen={screen}
      endings={endings}
      removeEnding={removeEnding}
      play={start}
      {...(picked && { picked })}
    />
  );

  const settings = (
    <JourneyPanel
      studio={s}
      screens={screens}
      screen={screen}
      device={device}
      media={media}
      upload={upload}
      arranging={arranging === screen.key}
      arrange={(on) => {
        arrange(on ? screen.key : undefined);
        // The picture is behind the sheet.
        if (on && !panel) {
          open(undefined);
        }
      }}
      endings={endings}
      removeEnding={removeEnding}
    />
  );

  function start() {
    s.store.flush();
    open(undefined);
    play(true);
  }

  const controls = (
    <>
      <Segmented
        label="Canvas size"
        value={device}
        options={[
          { value: 'desktop', label: 'Desktop', icon: <Monitor size={15} /> },
          { value: 'phone', label: 'Phone', icon: <Smartphone size={15} /> },
        ]}
        onChange={choose}
      />
      <Button size="sm" aria-label="Play journey" onClick={start}>
        <Play />
        Play
      </Button>
    </>
  );

  const total = screens.filter((x) => x.kind === 'question').length;

  const here =
    screen.kind === 'question' ? screen.number + ' / ' + total : screen.title;

  let columns = 'minmax(0,1fr)';

  if (panel) {
    columns += ' 17.5rem';
  }

  if (navigator) {
    columns = '15rem ' + columns;
  }

  return (
    <div
      ref={root}
      data-journey=""
      className="grid h-[var(--studio-height)] min-h-96 min-w-0 grid-rows-[auto_minmax(0,1fr)] text-[13px]"
    >
      <div>
        {!navigator && (
          <div className="flex min-w-0 items-center gap-2 border-b px-3 py-2">
            <Button
              size="sm"
              variant="ghost"
              className="min-w-0 shrink"
              data-open-screens=""
              aria-label={'Screens, ' + here}
              onClick={() => open('screens')}
            >
              <PanelLeft />
              <span className="truncate">{here}</span>
            </Button>
            <span className="ms-auto" />
            {!panel && (
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Screen settings"
                title="Screen settings"
                onClick={() => open('settings')}
              >
                <SlidersHorizontal />
              </Button>
            )}
            {controls}
          </div>
        )}
        {!design?.enabled && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2">
            This form still opens as a regular page.
            <button
              type="button"
              className="focus-visible:ring-ring rounded font-medium text-indigo-700 underline-offset-4 hover:underline focus-visible:ring-2 dark:text-indigo-300"
              onClick={() =>
                s.commit(conversationEdit(s.store.get(), { enabled: true }))
              }
            >
              Use conversational layout
            </button>
          </p>
        )}
      </div>
      <div
        className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)]"
        style={{ gridTemplateColumns: columns }}
      >
        {navigator && (
          <aside aria-label="Screens" className="min-h-0 min-w-0 border-e">
            {list()}
          </aside>
        )}
        <div
          className="bg-muted/60 min-h-0 min-w-0"
          onDragOver={drop}
          onDrop={drop}
        >
          <JourneyCanvas
            studio={s}
            screens={screens}
            screen={screen}
            device={device}
            arranging={arranging === screen.key}
            arrange={(on) => arrange(on ? screen.key : undefined)}
          />
        </div>
        {panel && (
          <aside
            aria-label="Screen settings"
            className="grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] border-s"
          >
            {navigator ? (
              <div className="flex items-center justify-between gap-2 px-3 pt-2">
                {controls}
              </div>
            ) : (
              <span />
            )}
            <div className="min-h-0 overflow-y-auto overscroll-contain">
              {settings}
            </div>
          </aside>
        )}
      </div>
      <Sheet
        open={!!sheet}
        onOpenChange={(next) => {
          if (!next) {
            open(undefined);
          }
        }}
      >
        <SheetContent
          side={sheet === 'settings' ? 'right' : 'left'}
          className="gap-0"
        >
          <SheetTitle className="border-b px-4 py-4 text-sm">
            {sheet === 'settings' ? 'Screen settings' : 'Screens'}
          </SheetTitle>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {sheet === 'settings' && settings}
            {sheet === 'screens' && list(() => open(undefined))}
          </div>
        </SheetContent>
      </Sheet>
      <ConfirmDialog question={question} close={() => ask(undefined)} />
      {playing && (
        <JourneyPlayer
          studio={s}
          fields={s.samples ?? {}}
          scenario={scenario ?? fresh}
          screen={screen}
          size={device === 'phone' ? 'Mobile' : 'Desktop'}
          close={() => play(false)}
        />
      )}
    </div>
  );
}
