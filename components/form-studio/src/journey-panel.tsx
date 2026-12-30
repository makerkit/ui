'use client';
import {
  AlignCenter,
  AlignLeft,
  ArrowDown,
  ArrowUp,
  GitBranch,
  Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';

import {
  move,
  resolveScreen,
  type ConversationDesign,
  type ConversationScreen,
} from '@kit/forms/model';
import { Button } from '@kit/ui/button';

import type { MediaAdapter } from './contracts';
import {
  addBranch,
  endingChanges,
  leadsTo,
  routeTo,
  saveBranches,
} from './journey-actions';
import type { Device } from './journey-canvas';
import {
  Color,
  Entry,
  Section,
  Segmented,
  Setting,
  Toggle,
} from './journey-controls';
import { MediaSection, type MediaUpload } from './journey-media';
import {
  conversationEdit,
  designEdit,
  designOf,
  everywhere,
  mediaEdit,
  nextScreen,
  patched,
  routesOf,
  type EndingScreen,
  type JourneyScreen,
  type Patch,
  type QuestionScreen,
} from './journey-model';
import { QuestionSection } from './journey-settings';
import {
  listStudioRuleOperands,
  type FlowDefinition,
  type Studio,
} from './model';
import { StudioSelect } from './picker';
import { BranchDraft, ConditionEditor } from './rules';
import { ThemeBasics } from './theme-basics';

export type SaveEndings = (
  change: (definition: FlowDefinition) => FlowDefinition,
) => Promise<boolean>;

export type JourneyPanelProps = {
  studio: Studio;
  screens: ReadonlyArray<JourneyScreen>;
  screen: JourneyScreen;
  device: Device;
  media: MediaAdapter | undefined;
  /** Uploads for one screen, or for all of them. */
  upload: ((target: string) => MediaUpload) | undefined;
  arranging: boolean;
  arrange: (on: boolean) => void;
  endings: SaveEndings | undefined;
  /** Asks first, because the host saves it at once. */
  removeEnding: (ending: EndingScreen) => void;
};

function label(screen: JourneyScreen) {
  if (screen.kind === 'question') {
    return screen.number + ' · ' + screen.title;
  }

  if (screen.kind === 'ending') {
    return 'Ending · ' + screen.title;
  }

  return screen.title;
}

export function JourneyPanel(props: JourneyPanelProps) {
  const [scope, choose] = useState<'screen' | 'all'>('screen');
  const { studio: s, screen, device, media, upload } = props;
  const design = s.presentation.theme.conversation;
  const all = scope === 'all';
  const own = designOf(s, screen);

  const shown: ConversationScreen =
    (all ? resolveScreen(design, undefined) : resolveScreen(design, own)) ?? {};

  function edit(patch: Patch<ConversationScreen>, typing?: string) {
    const doc = s.store.get();

    const plan = all
      ? conversationEdit(doc, {
          defaults: patched(
            doc.presentation.theme.conversation?.defaults,
            patch,
          ),
        })
      : designEdit(doc, screen, patch);

    s.commit({
      ...plan,
      ...(typing && { typing: ['journey', scope, screen.key, typing].join() }),
    });
  }

  return (
    <div className="min-w-0 text-[13px]">
      <div className="border-b p-3">
        <Segmented
          label="Settings for"
          value={scope}
          options={[
            { value: 'screen', label: 'This screen' },
            { value: 'all', label: 'All screens' },
          ]}
          onChange={choose}
        />
      </div>
      {!all && screen.kind === 'question' && (
        <QuestionSection studio={s} screen={screen} />
      )}
      {!all && screen.kind === 'ending' && (
        <EndingSection {...props} screen={screen} />
      )}
      {all && (
        <Section title="Theme">
          <div className="[&_h3]:text-muted-foreground grid gap-3 [&_h3]:mb-2 [&_h3]:text-xs">
            <ThemeBasics studio={s} />
          </div>
        </Section>
      )}
      <MediaSection
        key={scope + screen.key}
        screen={shown}
        inherited={!all && !own?.art && !!design?.defaults?.art}
        scope={scope}
        device={device}
        media={media}
        upload={upload?.(all ? everywhere : screen.key)}
        arranging={props.arranging}
        arrange={all ? undefined : props.arrange}
        edit={(patch, typing) => {
          if (all) {
            return edit(patch, typing);
          }

          s.commit({
            ...mediaEdit(s.store.get(), screen, patch),
            ...(typing && {
              typing: ['journey', screen.key, typing].join(),
            }),
          });
        }}
      />
      <Look screen={shown} own={all ? undefined : (own ?? {})} edit={edit} />
      {!all && screen.kind === 'question' && (
        <NextSection
          key={screen.key}
          studio={s}
          screens={props.screens}
          screen={screen}
        />
      )}
      {all && <Motion studio={s} design={design} />}
    </div>
  );
}

function Look({
  screen,
  own,
  edit,
}: {
  screen: ConversationScreen;
  /** This screen's settings, or undefined when all screens are edited. */
  own: ConversationScreen | undefined;
  edit: (patch: Patch<ConversationScreen>, typing?: string) => void;
}) {
  function setting(
    name: string,
    key: 'align' | 'navigation' | 'background' | 'color',
  ) {
    const mine = (own ?? screen)[key] !== undefined;
    // Say where a value comes from only when there is one.
    const inherited = !mine && screen[key] !== undefined;

    return {
      label: name,
      own: mine || (inherited ? false : undefined),
      reset: () => edit({ [key]: undefined }),
    };
  }

  return (
    <Section title="Look">
      <Setting {...setting('Alignment', 'align')}>
        <Segmented
          label="Alignment"
          value={screen.align ?? 'start'}
          options={[
            { value: 'start', label: 'Left', icon: <AlignLeft size={15} /> },
            {
              value: 'center',
              label: 'Center',
              icon: <AlignCenter size={15} />,
            },
          ]}
          onChange={(align) => edit({ align })}
        />
      </Setting>
      <Setting {...setting('Button', 'navigation')}>
        <Segmented
          label="Button style"
          value={screen.navigation ?? 'solid'}
          options={[
            { value: 'solid', label: 'Solid' },
            { value: 'outline', label: 'Outline' },
            { value: 'wide', label: 'Wide' },
          ]}
          onChange={(navigation) => edit({ navigation })}
        />
      </Setting>
      <Setting {...setting('Background', 'background')}>
        <Color
          label="Background color"
          value={screen.background}
          fallback="#ffffff"
          onChange={(background) => edit({ background }, 'background')}
        />
      </Setting>
      <Setting {...setting('Text', 'color')}>
        <Color
          label="Text color"
          value={screen.color}
          fallback="#18181b"
          onChange={(color) => edit({ color }, 'color')}
        />
      </Setting>
    </Section>
  );
}

function Motion({
  studio: s,
  design,
}: {
  studio: Studio;
  design: ConversationDesign | undefined;
}) {
  const edit = (patch: Patch<ConversationDesign>) =>
    s.commit(conversationEdit(s.store.get(), patch));

  return (
    <Section title="Conversation">
      <Toggle
        label="Use conversational layout"
        checked={!!design?.enabled}
        onChange={(enabled) => edit({ enabled })}
      />
      <Setting label="Transition">
        <Segmented
          label="Transition"
          value={design?.transition ?? 'none'}
          options={[
            { value: 'none', label: 'None' },
            { value: 'fade', label: 'Fade' },
            { value: 'slide', label: 'Slide' },
          ]}
          onChange={(transition) => edit({ transition })}
        />
      </Setting>
      <Setting label="Progress">
        <Segmented
          label="Progress"
          value={design?.progress ?? 'bar'}
          options={[
            { value: 'bar', label: 'Bar' },
            { value: 'counter', label: 'Counter' },
            { value: 'none', label: 'None' },
          ]}
          onChange={(progress) => edit({ progress })}
        />
      </Setting>
    </Section>
  );
}

function NextSection({
  studio: s,
  screens,
  screen,
}: {
  studio: Studio;
  screens: ReadonlyArray<JourneyScreen>;
  screen: QuestionScreen;
}) {
  const routes = routesOf(s, screens, screen);
  const branches = screen.step.branches ?? [];
  const next = nextScreen(screens, screen);
  const page = s.definition.steps.indexOf(screen.step);
  const root = useRef<HTMLDivElement>(null);
  const [drafting, write] = useState(false);
  const question = screen.fields.at(-1)?.id;
  // Whatever was used may be gone, and the shortcuts need a place to arrive.
  const stay = () =>
    root.current?.querySelector<HTMLElement>('[data-add-branch]')?.focus();

  // A route can only lead forward, past the page that holds it.
  const later = screens.filter(
    (x) =>
      x.kind === 'ending' ||
      (x.kind === 'question' && s.definition.steps.indexOf(x.step) > page),
  );

  // A new branch may also lead to the rest of this page, which it splits.
  const ahead = screens
    .slice(screens.indexOf(screen) + 1)
    .filter((x) => x.kind !== 'welcome');

  return (
    <div ref={root}>
      <Section
        title="Next"
        action={
          screen.fields.length ? (
            <Button
              size="sm"
              variant="ghost"
              data-add-branch=""
              onClick={() => {
                if (
                  listStudioRuleOperands(s.definition, {
                    stepId: screen.step.id,
                  }).some((o) => o.reference.field === question)
                ) {
                  write(true);
                } else {
                  s.report('Answers to this question can’t decide a route.');
                }
              }}
            >
              <GitBranch />
              Add branch
            </Button>
          ) : undefined
        }
      >
        {routes.map(({ index, branch, to }) => (
          <div
            key={index}
            role="group"
            aria-label={'Branch ' + (index + 1)}
            className="grid min-w-0 gap-2 border-b pb-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-xs">
                {index ? 'Otherwise, if' : 'If'}
              </span>
              <span className="flex">
                {routes.length > 1 &&
                  [-1, 1].map((delta) => (
                    <Button
                      key={delta}
                      size="icon-xs"
                      variant="ghost"
                      disabled={!branches[index + delta]}
                      aria-label={delta < 0 ? 'Earlier branch' : 'Later branch'}
                      onClick={() =>
                        saveBranches(
                          s,
                          screen,
                          move(branches, index, index + delta),
                        )
                      }
                    >
                      {delta < 0 ? <ArrowUp /> : <ArrowDown />}
                    </Button>
                  ))}
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label="Remove branch"
                  onClick={() => {
                    if (
                      saveBranches(
                        s,
                        screen,
                        branches.filter((_, i) => i !== index),
                      )
                    ) {
                      stay();
                    }
                  }}
                >
                  <Trash2 />
                </Button>
              </span>
            </div>
            <ConditionEditor
              studio={s}
              label="Edit condition"
              location={{ stepId: screen.step.id }}
              condition={branch.when}
              onChange={(when) =>
                when &&
                saveBranches(
                  s,
                  screen,
                  branches.map((b, i) => (i === index ? { ...b, when } : b)),
                )
              }
            />
            <StudioSelect
              label="Go to"
              value={to?.key ?? ''}
              choices={later.map((x) => ({ value: x.key, label: label(x) }))}
              onChange={(key) => {
                const target = later.find((x) => x.key === key);

                if (target) {
                  routeTo(s, screen, { index, to: target });
                }
              }}
            />
          </div>
        ))}
        {drafting && (
          <BranchDraft
            studio={s}
            location={{ stepId: screen.step.id }}
            question={question}
            choices={ahead.map((x) => ({ value: x.key, label: label(x) }))}
            word={routes.length ? 'Otherwise, if' : 'If'}
            done={(when, key) => {
              const to = ahead.find((x) => x.key === key);

              if (!to || !addBranch(s, screen, { when, to })) {
                return;
              }

              write(false);
              stay();
            }}
            cancel={() => {
              write(false);
              stay();
            }}
          />
        )}
        <p className="text-muted-foreground min-w-0 wrap-anywhere">
          {routes.length ? 'Otherwise ' : ''}
          <span className="text-foreground">
            {next ? label(next) : 'Finish'}
          </span>
        </p>
      </Section>
    </div>
  );
}

function EndingSection({
  studio: s,
  screens,
  screen,
  endings,
  removeEnding,
}: Omit<JourneyPanelProps, 'screen'> & { screen: EndingScreen }) {
  const [busy, wait] = useState(false);
  const { outcome } = screen;

  const save = async (change: Parameters<SaveEndings>[0]) => {
    wait(true);

    try {
      await endings!(change);
    } finally {
      wait(false);
    }
  };

  if (!outcome) {
    const others = screens.some((x) => x.kind === 'ending' && x.outcome);
    let note = 'Your app manages which endings this form has.';

    if (endings) {
      note = 'Everyone sees this ending until you add others.';
    }

    if (others) {
      note = 'Everyone sees this ending unless a branch leads to another.';
    }

    return (
      <Section title="Ending">
        <p className="text-muted-foreground">{note}</p>
      </Section>
    );
  }

  if (!endings) {
    return (
      <Section title="Ending">
        <p>{screen.title}</p>
        <p className="text-muted-foreground">
          Your app manages which endings this form has. You can still design
          each one.
        </p>
      </Section>
    );
  }

  const used = leadsTo(s.definition, outcome);

  return (
    <Section title="Ending">
      <fieldset disabled={busy} className="grid min-w-0 gap-3">
        <Setting label="Name">
          <Entry
            key={outcome}
            label="Ending name"
            value={screen.title}
            save={(name) =>
              name && void save(endingChanges.rename(outcome, name))
            }
          />
        </Setting>
        {screen.primary ? (
          <p className="text-muted-foreground">
            Shown when no branch leads elsewhere
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                void save(
                  endingChanges.primary(
                    outcome,
                    screens.find((x) => x.key === 'ending')?.title,
                  ),
                )
              }
            >
              Make default
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={used}
              title={used ? 'A branch leads here' : undefined}
              onClick={() => removeEnding(screen)}
            >
              <Trash2 />
              Delete
            </Button>
          </div>
        )}
      </fieldset>
    </Section>
  );
}
