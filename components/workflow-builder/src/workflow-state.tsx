'use client';
import { useReactFlow } from '@xyflow/react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { WorkflowWrite, BuilderProps } from './builder';
import {
  validateWorkflow,
  compareDrafts,
  graphIndex,
  indexSteps,
  history,
  type Draft,
  type Field,
} from './model';
import type { Insert } from './workflow-inspector';

export function useWorkflowState(props: BuilderProps) {
  const {
    value,
    registry,
    context = empty,
    scopeKey,
    disabled = false,
    initialPanel,
    onSelectionChange,
    selection,
    onSave,
    onPublish,
    autosaveMs,
    translate: t = (label) => label,
  } = props;

  const w = value.definition;

  const specs = useMemo(() => indexSteps(registry), [registry]);

  const flow = useReactFlow();

  const root = useRef<HTMLDivElement>(null);

  const [small, compact] = useState(false);

  const [active, setActive] = useState<Array<string>>(
    props.initialSelection ? [props.initialSelection] : [],
  );

  const [overview, setOverview] = useState(false);

  const [folded, fold] = useState<Array<string>>([]);

  const [wide, widen] = useState(false);

  const [layoutRequest, frame] = useState(0);

  const [reviewing, review] = useState(false);

  const [restore, proposeRestore] = useState<Draft>();

  const [recovery, keep] = useState<Draft>();

  const [more, setMore] = useState(false);

  const [settings, setSettings] = useState(false);

  const [showAll, setShowAll] = useState(false);

  const [ack, acknowledge] = useState(false);

  const returnTo = useRef<HTMLElement | null>(null);

  const origin = useRef<Panel | undefined>(undefined);

  const mobileList = small && !overview;

  const blank = !w.nodes.length;

  const starting = blank && w.mode === 'automation' && !showAll;

  const [guide, help] = useState(false);

  const ids = selection ?? active;

  const [panel, open] = useState<Panel | undefined>(
    initialPanel ??
      (selection?.length || active.length ? 'inspect' : undefined),
  );

  const [at, place] = useState<Insert>({});

  const [recent, remember] = useState<Array<string>>([]);

  const [minimap, toggle] = useState(false);

  const [deleting, confirm] = useState<Array<string>>([]);

  const afterRemoval = useRef<{ id: string | undefined } | null>(null);

  const [message, announce] = useState('');

  const [pending, busy] = useState(false);

  const writing = useRef(false);

  const [restored] = useState<Submitted | undefined>(() => {
    const initial = props.initialWrite;

    if (
      !initial ||
      initial.scopeKey !== scopeKey ||
      initial.draft.definition.id !== w.id ||
      initial.draft.definition.mode !== w.mode
    ) {
      return;
    }

    const intent = structuredClone(initial);

    const base =
      JSON.stringify(intent.draft) === JSON.stringify(value)
        ? value
        : intent.draft;

    return { intent, base };
  });

  const awaitingReceipt = useRef<Submitted | undefined>(restored);

  const [uncertain, hold] = useState(restored);

  const [saved, setSaved] = useState<Draft | undefined>(
    restored ? undefined : value,
  );

  const revision = useRef(
    restored?.intent.draft.definition.revision === w.revision
      ? restored.intent.expectedRevision
      : w.revision,
  );

  const [published, publish] = useState<Draft | undefined>(
    props.liveVersion?.definition.id === w.id ? props.liveVersion : undefined,
  );

  const [failure, fail] = useState(
    restored ? t('Check the saved revision before retrying.') : '',
  );

  const [stack, setStack] = useState(() => history(value));

  const sheetTitle = useRef<HTMLHeadingElement>(null);

  const inspector = useRef<HTMLDivElement>(null);

  const [focusField, focus] = useState<string>();

  const clipboard = useRef<{ from: Draft; ids: Array<string> } | undefined>(
    undefined,
  );

  const lastEdit = useRef(0);

  const live = useRef(true);

  const readOnly = !!(props.readOnly || disabled || !props.onChange);

  const issues = useMemo(() => {
    return validateWorkflow(
      w,
      registry,
      context,
      props.validate,
      props.transitionPolicy,
      props.permissions,
    );
  }, [
    w,
    registry,
    context,
    props.validate,
    props.permissions,
    props.transitionPolicy,
  ]);

  const displayIssues = useMemo(() => {
    const translate = props.translate;

    return translate
      ? issues.map((issue) => ({ ...issue, message: translate(issue.message) }))
      : issues;
  }, [issues, props.translate]);

  const invalid = issues.some((i) => i.severity === 'error');

  const dirty = value !== saved || (!!props.unsaved && !ack);

  const diff = useMemo(
    () => (published ? compareDrafts(published, value) : undefined),
    [published, value],
  );

  const unchanged = !!diff && !diff.changes.length && !props.allowRepublish;

  const errorCount = issues.filter((i) => i.severity === 'error').length;

  const warningCount = issues.length - errorCount;

  const validation = [
    errorCount &&
      t(errorCount + ' error' + (errorCount === 1 ? '' : 's'), errorCount),
    warningCount &&
      t(
        warningCount + ' warning' + (warningCount === 1 ? '' : 's'),
        warningCount,
      ),
  ]
    .filter(Boolean)
    .join(' · ');

  useEffect(() => {
    if (!pending && !uncertain && (!dirty || !onSave)) {
      return;
    }

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };

    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, onSave, pending, uncertain]);

  const current = stack.present === value ? stack : history(value);

  const index = useMemo(() => graphIndex(w), [w]);

  const hiddenSteps = useMemo(() => {
    const hidden = new Set<string>();
    // Fold only single-parent branches. Keep the complete graph for validation and writes.
    const queue = w.edges
      .filter((e) => folded.includes(e.id))
      .map((e) => e.target);

    for (const id of queue) {
      if (hidden.has(id) || index.incoming.get(id)?.length !== 1) {
        continue;
      }

      hidden.add(id);

      for (const next of index.outgoing.get(id) ?? []) {
        queue.push(next.target);
      }
    }

    return hidden;
  }, [w, folded, index]);

  if (
    hiddenSteps.size &&
    (ids.some((id) => hiddenSteps.has(id)) ||
      w.edges.some((e) => ids.includes(e.id) && hiddenSteps.has(e.target)))
  ) {
    fold([]);
  }

  useLayoutEffect(() => {
    live.current = true;

    const resize = new ResizeObserver(([e]) =>
      compact((e?.contentRect.width ?? 0) < 760),
    );

    resize.observe(root.current!);

    return () => {
      live.current = false;
      resize.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!focusField) {
      return;
    }

    const timer = setTimeout(() => {
      const field = Array.from(
        inspector.current?.querySelectorAll<HTMLElement>('[data-field]') ?? [],
      ).find((f) => f.dataset.field === focusField);

      field?.querySelector<HTMLElement>('input,button,textarea')?.focus();
      focus(undefined);
    }, 100);

    return () => clearTimeout(timer);
  }, [focusField]);

  return {
    value,
    registry,
    context,
    scopeKey,
    disabled,
    onSelectionChange,
    onSave,
    onPublish,
    autosaveMs,
    t,
    w,
    specs,
    flow,
    root,
    small,
    setActive,
    overview,
    setOverview,
    folded,
    fold,
    wide,
    widen,
    layoutRequest,
    frame,
    reviewing,
    review,
    restore,
    proposeRestore,
    recovery,
    keep,
    more,
    setMore,
    settings,
    setSettings,
    setShowAll,
    ack,
    acknowledge,
    returnTo,
    rememberFocus: (next: typeof returnTo.current) => {
      returnTo.current = next;
    },
    origin,
    setOrigin: (next: typeof origin.current) => {
      origin.current = next;
    },
    mobileList,
    blank,
    starting,
    guide,
    help,
    ids,
    panel,
    open,
    at,
    place,
    recent,
    remember,
    minimap,
    toggle,
    deleting,
    confirm,
    afterRemoval,
    queueFocus: (next: typeof afterRemoval.current) => {
      afterRemoval.current = next;
    },
    message,
    announce,
    pending,
    busy,
    writing,
    markWriting: (next: typeof writing.current) => {
      writing.current = next;
    },
    restored,
    awaitingReceipt,
    setReceipt: (next: typeof awaitingReceipt.current) => {
      awaitingReceipt.current = next;
    },
    uncertain,
    hold,
    setSaved,
    revision,
    recordRevision: (next: typeof revision.current) => {
      revision.current = next;
    },
    published,
    publish,
    failure,
    fail,
    setStack,
    sheetTitle,
    inspector,
    focus,
    clipboard,
    copySteps: (next: typeof clipboard.current) => {
      clipboard.current = next;
    },
    lastEdit,
    recordEdit: (next: typeof lastEdit.current) => {
      lastEdit.current = next;
    },
    live,
    readOnly,
    issues,
    displayIssues,
    invalid,
    dirty,
    diff,
    unchanged,
    errorCount,
    warningCount,
    validation,
    current,
    index,
    hiddenSteps,
  };
}

const empty: Array<Field> = [];

export type Submitted = { intent: WorkflowWrite; base: Draft };

type Panel = 'outline' | 'issues' | 'palette' | 'inspect' | 'test' | 'versions';
