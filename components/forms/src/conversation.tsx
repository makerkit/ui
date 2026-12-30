'use client';
import { ArrowDown, ArrowRight, Check } from 'lucide-react';
import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import { Progress as Bar } from '@kit/ui/progress';

import type { ConversationScreen, Theme } from './model';
import { FormSurface, Paint } from './surface';
export { ConversationFrame } from './conversation-frame';

export const conversationTitle =
  'text-[clamp(1.75rem,6cqi,2.5rem)] leading-[1.12] font-semibold tracking-[-.03em] text-balance wrap-anywhere';

export const conversationText =
  'text-muted-foreground max-w-prose text-base leading-relaxed whitespace-pre-wrap wrap-anywhere in-[.text-center]:mx-auto';

/** The welcome screen. Studio passes editable text into the same slots. */
export function ConversationIntro({
  theme,
  title,
  description,
  action,
}: {
  theme: Theme;
  title: ReactNode;
  description?: ReactNode;
  action: ReactNode;
}) {
  return (
    <FormSurface theme={theme} conversation="reading">
      <h1 className={conversationTitle}>{title}</h1>
      {description && <div className={conversationText}>{description}</div>}
      <div
        data-conversation-actions=""
        className="mt-1 flex flex-wrap items-center gap-3"
      >
        {action}
      </div>
    </FormSurface>
  );
}

export function ConversationOutro({
  theme,
  title,
  description,
  receipt,
}: {
  theme: Theme;
  title: ReactNode;
  description?: ReactNode;
  receipt?: ReactNode;
}) {
  return (
    <FormSurface theme={theme} conversation="reading">
      <Check
        aria-hidden
        className="bg-primary text-primary-foreground size-10 justify-self-start rounded-full p-2 in-[.text-center]:justify-self-center"
      />
      <h2 tabIndex={-1} className={conversationTitle + ' outline-none'}>
        {title}
      </h2>
      {description && <div className={conversationText}>{description}</div>}
      {receipt && (
        <small className="text-muted-foreground absolute inset-x-0 bottom-5 mx-auto w-full max-w-3xl px-5 @md:px-9 @xl:px-12">
          {receipt}
        </small>
      )}
    </FormSurface>
  );
}

export function FormProgress({
  position,
  total,
}: {
  position: number;
  total: number;
}) {
  return (
    <div className="text-muted-foreground flex items-center gap-4 text-xs font-medium tabular-nums [&>[data-slot=progress]]:flex-1">
      <Bar
        className="w-full"
        aria-label="Form progress"
        value={(100 * position) / Math.max(total, 1)}
      />
      <span className="shrink-0">
        {position} / {total}
      </span>
    </div>
  );
}

export function ConversationProgress({
  theme,
  position,
  total,
}: {
  theme: Theme;
  position: number;
  total: number;
}) {
  const style = theme.conversation?.progress ?? 'bar';

  if (theme.hideProgress || style === 'none' || total < 1) {
    return null;
  }

  return style === 'counter' ? (
    <span className="text-muted-foreground in-data-[over=media]:bg-background in-data-[over=media]:text-foreground absolute end-5 top-4 z-10 text-xs tabular-nums in-data-[over=media]:end-3 in-data-[over=media]:top-3 in-data-[over=media]:rounded-full in-data-[over=media]:px-2 in-data-[over=media]:py-1">
      {position} / {total}
    </span>
  ) : (
    <Bar
      className="in-data-[over=media]:bg-background absolute inset-x-0 top-0 z-10 **:data-[slot=progress-track]:rounded-none **:data-[slot=progress-track]:bg-current/15"
      aria-label="Form progress"
      aria-valuetext={position + ' / ' + total}
      value={(100 * position) / total}
    />
  );
}

/** Class and variant shared by the respondent's button and the editable one. */
/** A theme picks its color for the text on it. The usual hover fades the color
 * and can leave the text too faint to read. */
export const steadyHover =
  ' hover:bg-primary hover:ring-3 hover:ring-primary/25';

export function conversationButton(
  theme: Theme,
  screen: ConversationScreen | undefined,
) {
  const style = screen?.navigation ?? theme.conversation?.navigation;

  return {
    variant: style === 'outline' ? ('outline' as const) : ('default' as const),
    className:
      'min-h-11 px-5 text-base ' +
      (theme.fullButton || style === 'wide' ? 'w-full' : '') +
      (style === 'outline' ? '' : steadyHover),
  };
}

export function ConversationAction({
  theme,
  screen,
  children,
  ...props
}: {
  theme: Theme;
  screen: ConversationScreen | undefined;
  children: ReactNode;
  type?: 'button' | 'submit';
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <Paint part="action" skin={theme.button}>
      <Button type="button" {...conversationButton(theme, screen)} {...props}>
        {children} <ArrowRight />
      </Button>
    </Paint>
  );
}

/** The room the held row keeps around itself, `bottom-3` and `-inset-y-3`. */
const EDGE = 12;

function scroller(el: Element) {
  let at = el.parentElement;

  while (at && !/auto|scroll/.test(getComputedStyle(at).overflowY)) {
    at = at.parentElement;
  }

  return at === document.body || at === document.documentElement ? null : at;
}

/** The way on stays in view when a question is taller than the window, unless
 * it would take a quarter of it. Whatever is behind it is covered completely, and
 * an answer that is used always comes out from under it. */
export function ConversationActions({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [held, hold] = useState({ sticky: true, over: false, more: false });

  useLayoutEffect(() => {
    const row = ref.current;
    const surface = row?.parentElement;

    if (!row || !surface) {
      return;
    }

    const view = scroller(row);

    function measure() {
      if (!row || !surface) {
        return;
      }

      const bar = row.offsetHeight + EDGE * 2;
      const { top } = row.getBoundingClientRect();
      const before = row.previousElementSibling?.getBoundingClientRect();
      const hidden = (before?.bottom ?? 0) - (top - EDGE);
      surface.style.setProperty('--held', bar + EDGE + 'px');

      const next = {
        sticky: bar <= (view?.clientHeight ?? window.innerHeight) / 4,
        over: hidden > 1,
        // Padding under the last answer is nothing to look for.
        more: hidden > EDGE * 2,
      };

      hold((old) =>
        old.sticky === next.sticky &&
        old.over === next.over &&
        old.more === next.more
          ? old
          : next,
      );
    }

    function reveal(e: Event) {
      const target = e.target as Element;

      if (!row || row.contains(target) || !target.closest('[data-answer]')) {
        return;
      }

      const used = target.closest('[data-answer-control]') ?? target;
      const { bottom } = used.getBoundingClientRect();

      if (
        getComputedStyle(row).position === 'sticky' &&
        bottom > row.getBoundingClientRect().top - EDGE
      ) {
        used.scrollIntoView({ block: 'nearest' });
      }
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    observer.observe(surface);

    if (view) {
      observer.observe(view);
    }

    const moving = view ?? window;
    moving.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    surface.addEventListener('focusin', reveal);
    surface.addEventListener('change', reveal);

    return () => {
      observer.disconnect();
      moving.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      surface.removeEventListener('focusin', reveal);
      surface.removeEventListener('change', reveal);
    };
  }, []);

  const over = held.sticky && held.over;

  return (
    <div
      ref={ref}
      data-conversation-actions=""
      data-over={over ? 'answers' : undefined}
      className={
        'z-10 mt-1 flex flex-wrap items-center gap-3 before:pointer-events-none before:absolute before:-inset-x-5 before:-inset-y-3 before:-z-10 data-[over=answers]:before:border-t data-[over=answers]:before:bg-(--screen,var(--held-fill,var(--card))) @md:before:-inset-x-9 @xl:before:-inset-x-12 ' +
        (held.sticky ? 'sticky bottom-3' : 'relative')
      }
    >
      {children}
      {over && held.more && (
        // For pointers. The keyboard reaches the answers themselves.
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          title="Show more"
          className="bg-foreground text-background absolute start-1/2 -top-7 grid size-8 -translate-x-1/2 place-items-center rounded-full shadow-md"
          onClick={() => {
            const still = window.matchMedia(
              '(prefers-reduced-motion: reduce)',
            ).matches;

            ref.current?.parentElement?.scrollIntoView({
              block: 'end',
              behavior: still ? 'auto' : 'smooth',
            });
          }}
        >
          <ArrowDown className="size-4" />
        </button>
      )}
    </div>
  );
}

/** Says how the keyboard goes on, where there is one. In a long answer Enter
 * starts a new line. */
export function ConversationHint({ long }: { long: boolean }) {
  return (
    <span className="text-muted-foreground hidden text-xs [@media(pointer:fine)]:inline">
      {long ? (
        <>
          <kbd className="font-sans font-medium">
            <abbr title="Command" className="no-underline">
              ⌘
            </abbr>
            /Ctrl
          </kbd>{' '}
          + <kbd className="font-sans font-medium">Enter</kbd>
        </>
      ) : (
        <>
          press <kbd className="font-sans font-medium">Enter ↵</kbd>
        </>
      )}
    </span>
  );
}

function typing(el: Element) {
  return (
    el.matches(
      'textarea,select,[contenteditable],[role=combobox],[role=listbox] *',
    ) ||
    (el instanceof HTMLInputElement &&
      !['radio', 'checkbox', 'button', 'file'].includes(el.type))
  );
}

/** Enter continues, arrows move between screens, and the letter or number
 * printed on a choice selects it. Native control keys always win. */
/** The digit typed last, because a scale can go to 10. */
const digits = new WeakMap<Element, { key: string; at: number }>();

const TOGETHER = 1500;

export function conversationKeys(
  e: KeyboardEvent<HTMLElement>,
  go: { next: () => void; back: () => void },
) {
  const target = e.target as Element;
  const root = e.currentTarget;

  if (e.nativeEvent.isComposing || e.defaultPrevented) {
    return;
  }

  if (e.key === 'Enter') {
    const send =
      target === root ||
      ((e.metaKey || e.ctrlKey) && target.matches('textarea'));

    if (!send) {
      return;
    }

    e.preventDefault();
    go.next();
    return;
  }

  if (e.metaKey || e.ctrlKey || e.altKey) {
    return;
  }

  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const free =
      target === root ||
      target.matches(
        'button:not([aria-haspopup]),input:is([type=text],[type=email],[type=url],[type=tel])',
      );

    if (!free) {
      return;
    }

    e.preventDefault();

    if (e.key === 'ArrowDown') {
      go.next();
    } else {
      go.back();
    }

    return;
  }

  if (typing(target) || !/^[a-z0-9]$/i.test(e.key)) {
    return;
  }

  const key = e.key.toLowerCase();

  const scope =
    target.closest('[data-answer]') ??
    [...root.querySelectorAll('[data-answer]')].find((el) =>
      el.querySelector('[data-key]'),
    );

  const choices = [
    ...(scope?.querySelectorAll<HTMLInputElement>('input[data-key]') ?? []),
  ];

  const last = scope && digits.get(scope);
  const whole = last && e.timeStamp - last.at < TOGETHER ? last.key + key : '';

  if (scope) {
    digits.set(scope, { key, at: e.timeStamp });
  }

  const match =
    choices.find((el) => el.dataset.key === whole) ??
    choices.find((el) => el.dataset.key === key) ??
    (choices.some((el) => el.dataset.key === 'a')
      ? choices[Number(key) - 1]
      : undefined);

  if (!match || match.disabled) {
    return;
  }

  e.preventDefault();
  match.focus();
  match.click();
}
