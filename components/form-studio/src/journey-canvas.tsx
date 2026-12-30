'use client';
import { ArrowRight } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import {
  ConversationFrame,
  ConversationIntro,
  ConversationOutro,
  ConversationProgress,
  FormCover,
  Paint,
  conversationButton,
  ink,
  paper,
} from '@kit/forms';
import {
  continuesByTap,
  resolveScreen,
  type ConversationScreen,
} from '@kit/forms/model';
import { Button } from '@kit/ui/button';

import type { ScreenId } from './contracts';
import { spotsOf, QuestionContent, FocalPoint } from './journey-content';
import { Editable, domCaret, spotElement } from './journey-editable';
import {
  designEdit,
  designOf,
  mediaEdit,
  selectScreen,
  type JourneyScreen,
  type Patch,
} from './journey-model';
import {
  caretOf,
  lengthOf,
  placeCaret,
  screenSpot,
  type Spot,
} from './journey-text';
import type { Studio } from './model';
import { QUIET, QUIET_TITLE } from './naming';

export type Device = 'desktop' | 'phone';

const between = (min: number, value: number, max: number) =>
  Math.max(min, Math.min(value, max));

/** A whole screen, as large as the space allows and never enlarged. A narrow
 * space shrinks the desktop screen instead of turning it into a phone. */
function frameIn(device: Device, room: { width: number; height: number }) {
  if (device === 'phone') {
    return {
      width: 375,
      height: between(560, room.height, 740),
      scale: Math.min(1, room.width / 375),
    };
  }

  const width = between(1024, room.width, 1280);
  const scale = between(0.25, room.width / width, 1);

  return {
    width,
    height: between(480, room.height / scale, width * 0.75),
    scale,
  };
}

function DeviceStage({
  device,
  children,
}: {
  device: Device;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [room, measure] = useState({ width: 1024, height: 576 });

  useLayoutEffect(() => {
    const el = ref.current!;

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      measure({ width: Math.floor(width), height: Math.floor(height) - 2 });
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { width, height, scale } = frameIn(device, room);

  return (
    <div
      ref={ref}
      className="grid h-full min-w-0 content-center overflow-auto p-3 @3xl:p-5"
    >
      <div
        data-device={device}
        className="mx-auto rounded-2xl"
        style={
          {
            width,
            zoom: scale,
            '--conversation-height': Math.floor(height) + 'px',
          } as CSSProperties
        }
      >
        {children}
      </div>
    </div>
  );
}

export function JourneyCanvas({
  studio: s,
  screens,
  screen,
  device,
  arranging,
  arrange,
}: {
  studio: Studio;
  screens: ReadonlyArray<JourneyScreen>;
  screen: JourneyScreen;
  device: Device;
  /** Whether the picture's focal point is being placed. */
  arranging: boolean;
  arrange: (on: boolean) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [live, preview] = useState<Partial<ConversationScreen>>();
  const theme = s.presentation.theme;
  const own = designOf(s, screen);
  const design = theme.conversation;
  const state = s.store.get();

  const shown = {
    ...resolveScreen(design, own),
    ...live,
  };

  // The store answers undo, new text and jumps from other surfaces with a
  // new focus number. Its selection says exactly where the caret belongs.
  const placed = useRef(state.focus);

  useLayoutEffect(() => {
    placed.current = state.focus;

    if (!state.focus) {
      return;
    }

    const caret = caretOf(s.store.get().selection);
    const el = caret && spotElement(root.current, caret.key);

    if (!el) {
      // Undo can take away the text that had the caret. Stay on the canvas, so
      // the next shortcut still arrives.
      if (document.activeElement === document.body) {
        root.current?.focus();
      }

      return;
    }

    if (document.activeElement !== el) {
      el.focus({ preventScroll: true });
    }

    placeCaret(el, caret.anchor, caret.focus);
    el.scrollIntoView({ block: 'nearest' });
  }, [s.store, state.focus]);

  // Typing already records the caret. This covers moving it by hand, only
  // when it enters another text or something needs the exact position.
  useEffect(() => {
    function record(exact: boolean) {
      // A caret that is still to be placed wins over where the last one was.
      if (s.store.get().focus !== placed.current) {
        return;
      }

      const caret = domCaret(root.current);

      if (!caret) {
        return;
      }

      const spot = spots.current.get(caret.key);

      if (!spot) {
        return;
      }

      const current = caretOf(s.store.get().selection);

      if (!exact && current?.key === caret.key) {
        return;
      }

      s.store.select(spot.select(caret.anchor, caret.focus));
    }

    const moved = () => record(false);
    const left = () => record(true);
    const node = root.current;
    document.addEventListener('selectionchange', moved);
    node?.addEventListener('focusout', left);
    const release = s.store.writer(() => record(true));

    return () => {
      document.removeEventListener('selectionchange', moved);
      node?.removeEventListener('focusout', left);
      release();
    };
  }, [s.store]);

  const spots = useRef(new Map<string, Spot>());
  spots.current = spotsOf(s, screen);

  const revise = useCallback(
    (patch: Patch<ConversationScreen>) => {
      const { definition, presentation } = s.store.get();
      return designEdit({ definition, presentation }, screen, patch);
    },
    [s.store, screen],
  );

  function text(
    part: 'title' | 'text',
    label: string,
    ...[value, fallback]: [value: string | undefined, fallback: string]
  ) {
    const key = part === 'title' ? 'title' : 'description';

    return (
      <Editable
        studio={s}
        spot={screenSpot(screen.key as ScreenId, part)}
        label={label}
        value={value ?? ''}
        placeholder={fallback || 'Add a description'}
        faint={!fallback}
        // An ending comes after every question.
        {...(screen.kind === 'ending' && { answers: { page: '', block: '' } })}
        multiline
        onEnter={() => step(1)}
        change={(next) =>
          revise({
            // An empty description is a choice. An empty title is not.
            [key]: next || (part === 'text' ? '' : undefined),
          })
        }
      />
    );
  }

  function step(delta: number) {
    const all = Array.from(
      root.current?.querySelectorAll<HTMLElement>('[data-spot]') ?? [],
    );

    const el = all[all.indexOf(document.activeElement as HTMLElement) + delta];

    if (!el) {
      return false;
    }

    el.focus();
    const end = delta < 0 ? lengthOf(el) : 0;
    placeCaret(el, end, end);
    return true;
  }

  function keys(e: KeyboardEvent) {
    if (e.defaultPrevented || e.nativeEvent.isComposing) {
      return;
    }

    if (e.key === 'Escape' && domCaret(root.current)) {
      e.preventDefault();
      (document.activeElement as HTMLElement | null)?.blur();
      s.store.select(selectScreen(screen));
      return;
    }

    if (e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) {
      return;
    }

    const caret = domCaret(root.current);

    if (!caret || caret.anchor !== caret.focus) {
      return;
    }

    const end = caret.focus >= lengthOf(caret.el);

    const delta =
      (['ArrowUp', 'ArrowLeft'].includes(e.key) && !caret.focus && -1) ||
      (['ArrowDown', 'ArrowRight'].includes(e.key) && end && 1);

    if (delta && step(delta)) {
      e.preventDefault();
    }
  }

  // Respondents tap an answer instead, and see it when they come back.
  const quiet =
    screen.kind === 'question' &&
    continuesByTap(
      screen.fields,
      (f) => s.presentation.appearance[JSON.stringify([f.id])],
    );

  function action(spot: Spot, value: string | undefined, fallback: string) {
    const { variant, className } = conversationButton(theme, shown);

    return (
      <Paint part="action" skin={theme.button}>
        <Button
          nativeButton={false}
          variant={variant}
          className={className + ' cursor-text select-text'}
          render={({ className: look, children }) => (
            <div
              data-action=""
              title={quiet ? QUIET_TITLE : undefined}
              className={look + (quiet ? QUIET : '')}
              onClick={(e) =>
                e.currentTarget
                  .querySelector<HTMLElement>('[data-spot]')
                  ?.focus()
              }
            >
              {children}
            </div>
          )}
        >
          <Editable
            studio={s}
            spot={spot}
            label="Button text"
            value={value ?? ''}
            placeholder={fallback}
            className="hover:bg-current/10 focus:bg-current/10"
            change={(next) =>
              revise({ action: next.trim() ? next : undefined })
            }
          />{' '}
          <ArrowRight aria-hidden />
        </Button>
      </Paint>
    );
  }

  let content: ReactNode;

  if (screen.kind === 'welcome') {
    content = (
      <ConversationIntro
        theme={theme}
        title={text('title', 'Welcome title', own?.title, 'Welcome')}
        description={text('text', 'Welcome text', own?.description, '')}
        action={action(screenSpot('welcome', 'action'), own?.action, 'Start')}
      />
    );
  } else if (screen.kind === 'ending') {
    content = (
      <ConversationOutro
        theme={theme}
        title={text(
          'title',
          'Ending title',
          own?.title,
          screen.outcome ? screen.title : 'Thank you',
        )}
        description={text(
          'text',
          'Ending text',
          own?.description,
          own?.description === undefined ? 'Response received' : '',
        )}
      />
    );
  } else {
    content = (
      <QuestionContent
        studio={s}
        screens={screens}
        screen={screen}
        design={own}
        text={text}
        action={action}
      />
    );
  }

  const pictured = shown.art === 'image' || shown.art === 'video';

  const phoneSide =
    shown.mobile?.side ??
    (shown.side === 'background' || shown.side === 'inline'
      ? shown.side
      : 'top');

  const behind =
    (device === 'phone' ? phoneSide : (shown.side ?? 'left')) === 'background';

  const focal = arranging && pictured && (
    <FocalPoint
      over={behind}
      x={
        (device === 'phone' ? shown.mobile?.focalX : undefined) ??
        shown.focalX ??
        50
      }
      y={
        (device === 'phone' ? shown.mobile?.focalY : undefined) ??
        shown.focalY ??
        50
      }
      move={(focalX, focalY, done) => {
        const patch: Partial<ConversationScreen> =
          device === 'phone'
            ? { mobile: { ...shown.mobile, focalX, focalY } }
            : { focalX, focalY };

        if (!done) {
          return preview(patch);
        }

        preview(undefined);
        // An inherited picture becomes this screen's own when it is adjusted.
        s.commit(mediaEdit(s.store.get(), screen, patch));
      }}
    />
  );

  return (
    <div
      ref={root}
      data-journey-canvas=""
      tabIndex={-1}
      onKeyDown={keys}
      className="h-full min-h-0 min-w-0 outline-none"
    >
      <DeviceStage device={device}>
        <div
          style={ink(theme)}
          className={
            paper(theme) +
            ' max-w-none! border border-black/[.09] shadow-[0_2px_4px_#17203d06,0_8px_24px_#17203d06] dark:border-white/10'
          }
        >
          <ConversationFrame
            screen={shown}
            identity={screen.key}
            progress={
              screen.kind === 'question' && (
                <ConversationProgress
                  theme={theme}
                  position={screen.number}
                  total={screens.filter((x) => x.kind === 'question').length}
                />
              )
            }
            transition="none"
            theme={theme}
            renderVideo={s.samples?.renderVideo}
            tools={
              focal && !behind ? (
                focal
              ) : (
                <button
                  type="button"
                  aria-label="Edit media"
                  className="focus-visible:ring-ring absolute inset-0 cursor-pointer outline-none hover:ring-2 hover:ring-indigo-400 hover:ring-inset focus-visible:ring-2 focus-visible:ring-inset"
                  onClick={() => arrange(true)}
                />
              )
            }
            front={behind ? focal : undefined}
          >
            {screen.kind !== 'ending' && !shown.art && (
              <FormCover cover={theme.cover} />
            )}
            {content}
          </ConversationFrame>
        </div>
      </DeviceStage>
    </div>
  );
}
