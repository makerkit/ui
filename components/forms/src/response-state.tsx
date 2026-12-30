'use client';
import type { Receipt, Submission } from '@makerkit/forms';
import type {
  FormJourneySnapshot,
  DraftConflictResolution,
} from '@makerkit/forms-client';
import {
  useState,
  useMemo,
  useReducer,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';

import { continuesOnAnswer } from './advance';
import { paper } from './appearance';
import { adoptEarlyAnswers } from './early';
import {
  createFormJourney,
  startFormAutosave,
  projectFormStep,
  evaluateProgress,
  controlId,
  fieldKey,
  requiresServerContext,
  conversationGroups,
  planConversation,
  resolveScreen,
  screenDesign,
  type Progress,
  type FormSession,
  type Issue,
} from './model';
import type { RendererProps } from './respondent';
import { currentField, screenNodes } from './response-content';

export function useResponseState(props: RendererProps) {
  const t = props.translate ?? ((label: string) => label);

  const {
    session,
    publication,
    mode = props.theme?.conversation?.enabled ? 'conversation' : 'standard',
    theme = {},
    customFields,
    onActivity,
  } = props;

  const { definition } = publication;

  const state = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    session.getSnapshot,
  );

  const { status, answers } = state;

  const ending = useRef<HTMLDivElement>(null);

  const arrival = useRef(status);

  // The button that sent the answers is gone, so its focus goes to what they
  // led to. A form that was already finished takes no focus from its page.
  useLayoutEffect(() => {
    const before = arrival.current;
    arrival.current = status;

    if (status !== 'finalized' || before === 'finalized') {
      return;
    }

    const title = ending.current?.querySelector<HTMLElement>('h2');

    if (document.activeElement?.contains(title ?? null)) {
      title?.focus();
    }
  }, [status]);

  // The session writes synchronously but notifies subscribers in a microtask.
  // Read its new snapshot in the same render as a controlled input's draft.
  const [, readAnswers] = useReducer((n: number) => n + 1, 0);

  const fieldSession: Pick<FormSession, 'setAnswerAt' | 'editRepeat'> = {
    setAnswerAt(path, value) {
      session.setAnswerAt(path, value);
      readAnswers();
    },
    editRepeat: (...args) => session.editRepeat(...args),
  };

  const server =
    props.server ||
    requiresServerContext(definition) ||
    Boolean(definition.formatVersion === 2 && definition.context?.length);

  const prefix = useId();

  const root = useRef<HTMLFormElement>(null);

  const [active, page] = useState<string>();

  const [screen, show] = useState<FormJourneySnapshot | null>(null);

  const design = mode === 'conversation' ? theme.conversation : undefined;

  const surface = paper(theme) + (design ? ' max-w-none!' : '');

  const [started, start] = useState(
    !!props.startAt || (!props.welcome && !design?.welcome),
  );

  const jump = useRef(props.startAt);

  const [attempted, attempt] = useState(false);

  const [message, report] = useState('');

  const [waiting, wait] = useState(false);

  const [sought, seek] = useState<{
    issue: Issue | undefined;
    origin: Element | null;
  }>();

  const settled = useRef(sought);

  const [held, hold] = useState(false);

  const [receipt, finish] = useState<Receipt>();

  const [uploads, track] = useState<Set<string>>(() => new Set());

  const [merge, resolve] = useState<{
    latest: Submission;
    pending: Array<DraftConflictResolution>;
  }>();

  const [remote, update] = useState<Progress>();

  const [refresh, reload] = useState(0);

  const plan = useMemo(
    () =>
      mode === 'conversation'
        ? planConversation(definition, props.layouts)
        : [],
    [mode, definition, props.layouts],
  );

  const groups = useMemo(
    () => props.groups ?? conversationGroups(plan),
    [props.groups, plan],
  );

  const journey = useMemo(
    () =>
      mode === 'conversation'
        ? createFormJourney({
            session,
            publication,
            evaluation: server ? 'server' : 'local',
            ...(customFields && { customFields }),
            groups,
          })
        : null,
    [session, publication, mode, customFields, server, groups],
  );

  useEffect(() => {
    if (!started || !journey) {
      return;
    }

    const unsubscribe = onActivity && journey.subscribeEvents(onActivity);

    return () => {
      journey.leave();
      unsubscribe?.();
    };
  }, [journey, started, onActivity]);

  useEffect(() => {
    if (!started || status !== 'editing' || state.recoveryPending) {
      return;
    }

    let live = true;

    if (journey) {
      void (jump.current ? journey.goTo(jump.current) : journey.refresh()).then(
        (result) => {
          if (!live) {
            return;
          }

          jump.current = undefined;

          if ('snapshot' in result) {
            show(result.snapshot);
            journey.recordView();
          } else if (result.kind !== 'obsolete') {
            report('Unable to load this question.');
          }
        },
      );
    } else if (server) {
      void session.preview().then((result) => {
        if (!live) {
          return;
        }

        if (result.kind === 'ready') {
          update(result.progress);
        } else if (result.kind !== 'obsolete') {
          report('Unable to check the current page.');
        }
      });
    }

    return () => {
      live = false;
    };
  }, [
    session,
    journey,
    answers,
    started,
    server,
    status,
    state.recoveryPending,
    refresh,
  ]);

  useEffect(() => {
    if (!props.autosaveMs || props.readOnly || props.disabled || uploads.size) {
      return;
    }

    const saver = startFormAutosave(session, { delayMs: props.autosaveMs });
    return () => saver.stop();
  }, [session, props.autosaveMs, props.readOnly, props.disabled, uploads]);

  const progress = useMemo(
    () =>
      server || journey
        ? remote
        : evaluateProgress(definition, answers, customFields, {
            includeStepIssues: true,
          }),
    [server, journey, definition, answers, customFields, remote],
  );

  const steps = progress?.steps ?? [];

  const index = Math.max(
    0,
    steps.findIndex((s) => s.id === active),
  );

  const step = steps[index];

  const current = screen?.current;

  const planned = plan.find((s) => s.id === current?.id);

  const screenId = current?.id ?? '';

  const activeScreen = design
    ? resolveScreen(
        design,
        planned ? screenDesign(planned, design) : design.questions?.[screenId],
      )
    : undefined;

  const wizard = mode === 'wizard';

  const list = wizard && step ? [step] : steps;

  const pages = list.map((s) =>
    projectFormStep({
      step: s,
      definition,
      answers,
      calculations: progress?.calculations,
      decimalCalculations: progress?.decimalCalculations,
    }),
  );

  const more = journey
    ? (screen?.position ?? 0) < (screen?.total ?? 0)
    : wizard && index + 1 < steps.length;

  const issues = useMemo(() => {
    if (journey) {
      return current?.issues ?? [];
    }

    if (wizard && more) {
      return step?.issues ?? [];
    }

    return progress?.issues ?? [];
  }, [journey, wizard, more, step, current, progress]);

  const errors =
    state.problem?.issues ?? (attempted ? issues : state.draftIssues);

  const locked =
    status !== 'editing' ||
    waiting ||
    !!props.disabled ||
    !!props.readOnly ||
    state.recoveryPending;

  /** Questions the respondent sees now. */
  let shownNodes: ReturnType<typeof projectFormStep> = pages.flat();

  if (journey) {
    shownNodes = current ? screenNodes(definition, planned, current) : [];
  }

  const onPage = shownNodes.flatMap((n) =>
    n.type === 'field' ? [journey ? currentField(n, answers) : n] : [],
  );

  const lastAsked = onPage.findLast(
    ({ field }) => !field.type.startsWith('calculated'),
  );

  const advances =
    lastAsked &&
    !props.readOnly &&
    continuesOnAnswer(
      lastAsked.field,
      props.appearance?.[fieldKey(lastAsked.path)],
    )
      ? controlId(prefix, lastAsked.path)
      : undefined;

  const focus = (issue?: Issue) => {
    const owner = steps.find((s) => s.fieldIds.includes(issue?.path[0] ?? ''));

    if (owner) {
      page(owner.id);
    }

    seek({ issue, origin: document.activeElement });
  };

  const loading = waiting || (!!journey && !screen);

  // Focus moves in the same commit that shows a screen, so a key pressed as
  // soon as the question is visible already belongs to it.
  useLayoutEffect(() => {
    if (!sought || loading || sought === settled.current) {
      return;
    }

    settled.current = sought;
    const { issue, origin } = sought;

    if (
      document.activeElement !== origin &&
      document.activeElement !== document.body &&
      root.current?.contains(document.activeElement)
    ) {
      return;
    }

    const field = issue
      ? Array.from(
          root.current?.querySelectorAll<HTMLElement>('[data-answer]') ?? [],
        ).find((el) => el.dataset.answer === controlId(prefix, issue.path))
      : journey && root.current?.querySelector<HTMLElement>('[data-answer]');

    const target =
      field?.querySelector<HTMLElement>('input:checked:not(:disabled)') ??
      field?.querySelector<HTMLElement>(
        'input:not(:disabled),textarea,select,button',
      ) ??
      root.current;

    target?.focus();
    target?.scrollIntoView({ block: 'nearest' });
  }, [sought, loading, journey, prefix]);

  useLayoutEffect(() => {
    if (root.current) {
      adoptEarlyAnswers(root.current);
    }
  }, []);

  // Submitted again once the answers entered before hydration are known.
  useEffect(() => {
    if (held) {
      root.current?.requestSubmit();
    }
  }, [held]);

  const arrived = !!journey && !!screen;

  const settle = useRef(focus);

  useLayoutEffect(() => {
    settle.current = focus;
  });

  // Questions load after the form appears, so only the form knows when.
  useEffect(() => {
    if (arrived && props.autoFocus) {
      settle.current();
    }
  }, [arrived, props.autoFocus]);

  return {
    t,
    session,
    mode,
    theme,
    customFields,
    definition,
    state,
    status,
    answers,
    ending,
    fieldSession,
    server,
    prefix,
    root,
    page,
    screen,
    show,
    design,
    surface,
    started,
    start,
    attempt,
    message,
    report,
    waiting,
    wait,
    hold,
    markStill: () => {
      root.current?.setAttribute('data-still', '');
    },
    receipt,
    finish,
    uploads,
    track,
    merge,
    resolve,
    update,
    reload,
    plan,
    journey,
    progress,
    steps,
    index,
    current,
    planned,
    screenId,
    activeScreen,
    wizard,
    list,
    pages,
    more,
    errors,
    locked,
    onPage,
    advances,
    focus,
  };
}
