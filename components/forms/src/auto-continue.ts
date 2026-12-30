'use client';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';

/** Long enough to see what was picked. */
const SEEN = 350;
/** A typed 1 may be the start of 10. */
const MORE = 1200;

/** Continue once a one-tap question is answered.
 *
 * Only a deliberate pick counts: a tap, a click, Space or the key printed on a
 * choice. Arrow keys also select radio buttons, on the way to another one, so
 * they never continue. Anything else the respondent does in the meantime
 * cancels it.
 *
 * `eligible` receives the ID of the answer. `go` checks the page with that
 * answer in it, and `live` says whether the pick still stands. */
export function useAutoContinue(
  eligible: (answer: string) => boolean,
  go: (answer: string, live: () => boolean) => Promise<void>,
) {
  /** The answer that is about to continue. */
  const [picked, show] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const turn = useRef(0);
  const last = useRef<string>(undefined);
  const arrows = useRef(false);
  const taps = useRef(0);
  const latest = useRef({ eligible, go });

  useLayoutEffect(() => {
    latest.current = { eligible, go };
  });

  useEffect(
    () => () => {
      turn.current++;
      clearTimeout(timer.current);
    },
    [],
  );

  function cancel() {
    turn.current++;
    clearTimeout(timer.current);
    show(undefined);
  }

  function pick(input: HTMLInputElement) {
    const question = input.closest<HTMLElement>('[data-answer]');
    const id = question?.dataset.answer;

    if (!question || !id || !latest.current.eligible(id)) {
      return;
    }
    // The second half of a double tap lands on the question that followed.
    if (taps.current > 1 && last.current !== id) {
      return;
    }

    last.current = id;
    cancel();
    show(id);
    const now = turn.current;
    const { key } = input.dataset;

    const longer =
      !taps.current &&
      !!key &&
      [...question.querySelectorAll<HTMLElement>('input[data-key]')].some(
        ({ dataset }) => dataset.key !== key && dataset.key!.startsWith(key),
      );

    timer.current = setTimeout(
      () => {
        void latest.current
          .go(id, () => turn.current === now)
          .finally(() => {
            if (turn.current === now) {
              show(undefined);
            }
          });
      },
      longer ? MORE : SEEN,
    );
  }

  return {
    picked,
    handlers: {
      onPointerDownCapture() {
        arrows.current = false;
        cancel();
      },
      onKeyDownCapture(e: KeyboardEvent) {
        arrows.current = e.key.startsWith('Arrow');
        taps.current = 0;
        cancel();
      },
      onKeyUpCapture(e: KeyboardEvent) {
        arrows.current = false;
        const input = e.target as HTMLInputElement;

        // Space on the answer already given is a choice too, without a click.
        if (e.key === ' ' && input.matches('input[type=radio]:checked')) {
          pick(input);
        }
      },
      onClickCapture(e: MouseEvent) {
        // A label passes its click on without the count.
        if (e.detail) {
          taps.current = e.detail;
        }
      },
      onClick(e: MouseEvent) {
        const input = e.target as HTMLInputElement;

        if (arrows.current || !input.matches('input[type=radio]')) {
          return;
        }

        pick(input);
      },
    },
  };
}
