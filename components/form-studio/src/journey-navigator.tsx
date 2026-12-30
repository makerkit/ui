'use client';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Flag,
  Group,
  Hand,
  Play,
  Plus,
  Text,
  Trash2,
  Ungroup,
} from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import { newEnding } from './diagnostics';
import {
  addQuestion,
  addStatement,
  duplicateScreen,
  endingChanges,
  groupScreens,
  leadsTo,
  moveScreen,
  removeScreen,
  ungroupScreen,
  type Drop,
} from './journey-actions';
import { QuestionPicker, type MenuItem } from './journey-menu';
import {
  conditionOf,
  conversationEdit,
  routesOf,
  selectScreen,
  type EndingScreen,
  type JourneyScreen,
} from './journey-model';
import type { SaveEndings } from './journey-panel';
import { asks, type RowActions, Row } from './journey-row';
import { blockSpot } from './journey-text';
import { plainLabel } from './labels';
import { uid, type Studio } from './model';

export function JourneyNavigator({
  studio: s,
  screens,
  screen,
  endings,
  removeEnding,
  play,
  picked,
}: {
  studio: Studio;
  screens: ReadonlyArray<JourneyScreen>;
  screen: JourneyScreen;
  endings: SaveEndings | undefined;
  removeEnding: (ending: EndingScreen) => void;
  play: () => void;
  /** A choice that should close the panel on a small display. */
  picked?: () => void;
}) {
  const root = useRef<HTMLElement>(null);
  const [term, filter] = useState('');
  const [closed, collapse] = useState<ReadonlySet<string>>(new Set());
  const [extent, extend] = useState<string>();
  const [drop, aim] = useState<Drop & { from: string }>();
  // Rows are replaced when a screen moves. The keyboard stays with the screen.
  const follow = useRef(false);
  const cancel = useRef<() => void>(undefined);
  useEffect(() => () => cancel.current?.(), []);

  const query = term.trim().toLowerCase();

  const visible = screens.filter(
    (x) =>
      !query ||
      [x.title, ...(asks(x) ? x.fields.map((f) => f.label) : [])]
        .join(' ')
        .toLowerCase()
        .includes(query),
  );

  const active = screens.indexOf(screen);
  const other = screens.findIndex((x) => x.key === extent);

  const chosen =
    other < 0
      ? [screen]
      : screens.slice(Math.min(active, other), Math.max(active, other) + 1);

  const questions = chosen.filter(asks);
  const several = questions.length > 1 && questions.length === chosen.length;

  useLayoutEffect(() => {
    if (!follow.current) {
      return;
    }

    follow.current = false;

    root.current
      ?.querySelector<HTMLElement>('[aria-current=true]')
      ?.focus({ preventScroll: false });
  });

  // The open screen can be far down the list, or chosen from the canvas.
  useLayoutEffect(() => {
    root.current
      ?.querySelector('[aria-current=true]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [screen.key]);

  const find = (id: string) => screens.find((x) => x.key === id)!;

  function select(next: JourneyScreen, keep = false) {
    if (keep) {
      extend((now) => now ?? screen.key);
    } else {
      extend(undefined);
    }

    s.store.select(selectScreen(next), true);
  }

  function walk(from: JourneyScreen, delta: number, keep: boolean) {
    const next = visible[visible.indexOf(from) + delta];

    if (!next) {
      return;
    }

    follow.current = true;
    select(next, keep);
  }

  function shift(from: JourneyScreen, delta: -1 | 1) {
    const next = screens[screens.indexOf(from) + delta];

    if (!asks(from) || !asks(next)) {
      return false;
    }

    follow.current = true;

    return moveScreen(s, from, {
      key: next.key,
      side: delta < 0 ? 'before' : 'after',
    });
  }

  function remove(x: JourneyScreen) {
    if (x.kind === 'ending') {
      if (!x.outcome || !endings) {
        return;
      }

      if (leadsTo(s.definition, x.outcome)) {
        return s.report('A branch leads here');
      }

      if (x.primary) {
        return s.report('Choose another default ending first');
      }

      removeEnding(x);
      return;
    }

    follow.current = true;

    if (asks(x)) {
      removeScreen(s, x);
    } else {
      const next = screens.find(asks);

      s.commit({
        ...conversationEdit(s.store.get(), { welcome: undefined }),
        ...(next && { selection: selectScreen(next) }),
      });
    }
  }

  function group() {
    follow.current = true;

    if (groupScreens(s, questions)) {
      extend(undefined);
    }
  }

  function keys(e: KeyboardEvent, x: JourneyScreen) {
    const command = e.metaKey || e.ctrlKey;

    const run = (() => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const delta = e.key === 'ArrowUp' ? -1 : 1;

        return e.altKey
          ? () => shift(x, delta)
          : () => walk(x, delta, e.shiftKey);
      }

      if (e.key === 'Home') {
        return () => walk(x, -visible.indexOf(x), false);
      }

      if (e.key === 'End') {
        return () => walk(x, visible.length - 1 - visible.indexOf(x), false);
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        return () => remove(x);
      }

      if (e.key === 'Escape' && extent) {
        return () => extend(undefined);
      }

      if (!command) {
        return;
      }

      // The screen on show stays, so the range ends there.
      if (e.key.toLowerCase() === 'a') {
        return () => {
          select(visible[0]!, false);
          extend(visible.at(-1)!.key);
        };
      }

      if (e.key.toLowerCase() === 'd' && asks(x)) {
        return () => {
          follow.current = true;
          duplicateScreen(s, x);
        };
      }

      if (e.key.toLowerCase() === 'g') {
        return () => {
          if (several) {
            group();
          } else if (asks(x) && x.plan.group) {
            follow.current = true;
            ungroupScreen(s, x);
          }
        };
      }

      return;
    })();

    if (!run) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    run();
  }

  function drag(e: PointerEvent<HTMLElement>, from: JourneyScreen) {
    // Touch scrolls the list. Reordering by touch starts on the handle.
    const handle = (e.target as Element).closest('[data-drag]');

    if (e.button || !asks(from) || (e.pointerType !== 'mouse' && !handle)) {
      return;
    }

    const start = { x: e.clientX, y: e.clientY };
    const list = root.current!;
    let target: Drop | undefined;
    let moving = false;

    const track = (event: globalThis.PointerEvent) => {
      const { clientX, clientY } = event;

      if (!moving && Math.hypot(clientX - start.x, clientY - start.y) < 5) {
        return;
      }

      moving = true;
      event.preventDefault();
      const box = list.getBoundingClientRect();

      if (clientY < box.top + 36) {
        list.scrollBy(0, -10);
      }

      if (clientY > box.bottom - 36) {
        list.scrollBy(0, 10);
      }

      const rows = [...list.querySelectorAll<HTMLElement>('[data-screen]')]
        .filter((el) => asks(screens.find((x) => x.key === el.dataset.screen)))
        .map((el) => ({ el, rect: el.getBoundingClientRect() }));

      const row = rows.find(({ rect }) => clientY < rect.bottom) ?? rows.at(-1);

      if (!row) {
        return;
      }

      const middle = row.rect.top + row.rect.height / 2;

      target = {
        key: row.el.dataset.screen!,
        side: clientY < middle ? 'before' : 'after',
      };

      aim({ ...target, from: from.key });
    };

    const stop = () => {
      window.removeEventListener('pointermove', track);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('keydown', escape, true);
      cancel.current = undefined;
      aim(undefined);
    };

    const finish = () => {
      stop();

      if (!moving) {
        return;
      }
      // The click that ends a drag must not also select the row under it.
      const mute = (event: Event) => event.stopPropagation();
      window.addEventListener('click', mute, { capture: true, once: true });

      requestAnimationFrame(() =>
        window.removeEventListener('click', mute, true),
      );

      if (target) {
        moveScreen(s, from, target);
      }
    };

    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      stop();
    };

    window.addEventListener('pointermove', track);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('keydown', escape, true);
    cancel.current = stop;
  }

  function menu(x: JourneyScreen): Array<MenuItem> {
    const items: Array<MenuItem> = [
      {
        key: 'play',
        label: 'Play from here',
        icon: <Play />,
        run: () => {
          s.store.select(selectScreen(x));
          play();
        },
      },
    ];

    if (asks(x)) {
      const at = screens.indexOf(x);
      const next = screens[at + 1];

      items.push(
        {
          key: 'duplicate',
          label: 'Duplicate',
          icon: <Copy />,
          run: () => duplicateScreen(s, x),
        },
        {
          key: 'up',
          label: 'Move up',
          icon: <ArrowUp />,
          disabled: !asks(screens[at - 1]),
          run: () => shift(x, -1),
        },
        {
          key: 'down',
          label: 'Move down',
          icon: <ArrowDown />,
          disabled: !asks(next),
          run: () => shift(x, 1),
        },
      );

      if (several && questions.includes(x)) {
        items.push({
          key: 'group',
          label: 'Group ' + questions.length + ' questions',
          icon: <Group />,
          run: group,
        });
      } else if (asks(next)) {
        items.push({
          key: 'group',
          label: 'Group with next',
          icon: <Group />,
          run: () => groupScreens(s, [x, next]),
        });
      }

      if (x.plan.group) {
        items.push({
          key: 'ungroup',
          label: 'Ungroup',
          icon: <Ungroup />,
          run: () => ungroupScreen(s, x),
        });
      }

      items.push({
        key: 'delete',
        label: 'Delete',
        icon: <Trash2 />,
        run: () => remove(x),
      });
    }

    if (x.kind === 'welcome') {
      items.push({
        key: 'delete',
        label: 'Delete',
        icon: <Trash2 />,
        run: () => remove(x),
      });
    }

    if (x.kind === 'ending' && x.outcome && endings) {
      const { outcome } = x;
      const used = leadsTo(s.definition, outcome);

      items.push(
        {
          key: 'primary',
          label: 'Make default',
          icon: <Flag />,
          disabled: x.primary,
          hint: 'This is the default ending',
          run: () =>
            void endings(
              endingChanges.primary(
                outcome,
                screens.find((o) => o.key === 'ending')?.title,
              ),
            ),
        },
        {
          key: 'delete',
          label: 'Delete',
          icon: <Trash2 />,
          disabled: used || x.primary,
          hint: used
            ? 'A branch leads here'
            : 'Choose another default ending first',
          run: () => remove(x),
        },
      );
    }

    return items;
  }

  const handlers: RowActions = {
    select(id, keep) {
      select(find(id), keep);

      if (!keep) {
        picked?.();
      }
    },
    ask(id, block, end) {
      const x = find(id);

      if (!asks(x)) {
        return;
      }

      s.store.select(
        blockSpot(x.step.id, block, 'label').select(end, end),
        true,
      );

      picked?.();
    },
    keys: (e, id) => keys(e, find(id)),
    drag: (e, id) => drag(e, find(id)),
    menu: (id) => menu(find(id)),
    toggle(id) {
      const next = new Set(closed);

      if (!next.delete(id)) {
        next.add(id);
      }

      collapse(next);
    },
  };

  const act = useRef(handlers);

  useLayoutEffect(() => {
    act.current = handlers;
  });

  const extra: Array<MenuItem> = [
    ...(screens.some((x) => x.kind === 'welcome')
      ? []
      : [
          {
            key: 'welcome',
            label: 'Welcome screen',
            words: 'intro start cover',
            icon: <Hand className="text-muted-foreground" />,
            run: () => {
              const added = s.commit({
                ...conversationEdit(s.store.get(), {
                  welcome: { title: 'Welcome' },
                }),
                selection: {
                  type: 'screen',
                  screen: 'welcome',
                  part: 'title',
                  // Typing replaces the sample.
                  anchor: 0,
                  offset: 7,
                },
              });

              if (added) {
                picked?.();
              }
            },
          },
        ]),
    {
      key: 'text',
      label: 'Text only',
      words: 'statement message content info',
      icon: <Text className="text-muted-foreground" />,
      run: () => {
        if (addStatement(s, screen)) {
          picked?.();
        }
      },
    },
    {
      key: 'ending',
      label: 'Ending',
      words: 'thank you finish outcome last',
      icon: <Flag className="text-muted-foreground" />,
      disabled: !endings,
      hint: 'Your app manages the endings of this form',
      run: () => {
        const id = uid('end');

        void endings!(endingChanges.add(id, newEnding)).then((saved) => {
          if (!saved) {
            return;
          }

          s.store.select(
            {
              type: 'screen',
              screen: `outcome:${id}`,
              part: 'title',
              offset: 0,
            },
            true,
          );

          picked?.();
        });
      },
    },
  ];

  return (
    <div className="grid h-full min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)]">
      <div className="flex items-center gap-1.5 p-2">
        <Input
          aria-label="Find a screen"
          placeholder="Find a screen"
          className="h-8 min-w-0 text-[13px]"
          value={term}
          onChange={(e) => filter(e.target.value)}
        />
        <QuestionPicker
          tools={s.tools}
          extra={extra}
          trigger={
            <Button
              size="icon-sm"
              variant="outline"
              aria-label="Add screen"
              title="Add screen"
              className="size-8 shrink-0"
            >
              <Plus />
            </Button>
          }
          choose={(tool) => {
            filter('');

            if (addQuestion(s, screen, tool)) {
              picked?.();
            }
          }}
        />
      </div>
      <nav
        ref={root}
        aria-label="Conversation screens"
        className="min-h-0 overflow-y-auto overscroll-contain px-2 pb-6"
      >
        <ol className="grid gap-0.5">
          {visible.map((x) => (
            <Row
              key={x.key}
              act={act}
              {...{
                id: x.key,
                kind: x.kind,
                title: x.title,
                number: asks(x) ? x.number : undefined,
                field: asks(x) && !x.plan.group ? x.fields[0]?.type : undefined,
                primary: x.kind === 'ending' && x.primary && !!x.outcome,
                condition: asks(x) ? conditionOf(s, x) : undefined,
                routes: (asks(x) ? routesOf(s, screens, x) : []).map((r) => ({
                  rule: r.rule,
                  to: r.to
                    ? (asks(r.to) ? r.to.number + ' · ' : '') + r.to.title
                    : 'Finish',
                })),
                group:
                  asks(x) && x.plan.group
                    ? x.plan.blocks.flatMap((block) => {
                        const field = x.fields.find(
                          (f) => f.id === block.field,
                        );

                        return field
                          ? [
                              {
                                block: block.id,
                                label: plainLabel(s.definition, field.label),
                              },
                            ]
                          : [];
                      })
                    : undefined,
                open: !closed.has(x.key),
                current: x.key === screen.key,
                lit: chosen.includes(x),
                reachable:
                  x.key === screen.key ||
                  (!visible.includes(screen) && x === visible[0]),
                moving: drop?.from === x.key,
                edge:
                  drop?.key === x.key && drop.from !== x.key
                    ? drop.side
                    : undefined,
              }}
            />
          ))}
        </ol>
        {!visible.length && (
          <p className="text-muted-foreground px-2 py-4 text-xs">
            Nothing found
          </p>
        )}
      </nav>
    </div>
  );
}
