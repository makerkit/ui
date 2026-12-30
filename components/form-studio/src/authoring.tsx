'use client';
import type { PublishDefinitionInput } from '@makerkit/forms';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  useRef,
} from 'react';

import { surveyExtensions } from '@kit/forms/model';

import type { BuilderProps } from './builder';
import type { Question } from './confirm-dialog';
import type { StudioView } from './contracts';
import { newTitle } from './form-templates';
import {
  type AuthoringCandidate,
  type AuthoringRemote,
  type StudioCommand,
  type Presentation,
  type Layout,
  type FlowDefinition,
  createStudioScenarios,
  tools,
} from './model';
import { createStudioStore } from './store';
import { createStudio } from './studio';

// Studio is interactive only after hydration. Avoid losing a first click or edit.
export function useAuthoring(props: BuilderProps) {
  const t = props.translate ?? ((label: string) => label);

  const ready = useSyncExternalStore(
    subscribeReady,
    () => true,
    () => false,
  );

  const {
    draft,
    extensions = surveyExtensions,
    sampleFields = {},
    revisions = [],
  } = props;

  const snapshot = useSyncExternalStore(
    draft.subscribe,
    draft.getSnapshot,
    draft.getSnapshot,
  );

  const [mode, set] = useState<StudioView>(props.initialView ?? 'design');

  // Logic and validation links return to the surface the author came from.
  const [authoring, author] = useState<'writing' | 'design' | 'journey'>(
    mode === 'writing' || mode === 'journey' ? mode : 'design',
  );

  const [message, report] = useState('');

  const [question, ask] = useState<Question>();

  const [layout, arrange] = useState<Layout>({ positions: {} });

  const [menu, toggleMenu] = useState(false);

  const [modal, open] = useState('');

  const [candidate, capture] = useState<AuthoringCandidate>();

  const [retry, remember] = useState<PublishDefinitionInput>();

  const [pending, wait] = useState(false);

  const [remote, remoteState] = useState<
    AuthoringRemote & { presentation?: Presentation }
  >();

  const [failed, fail] = useState(false);

  // Long enough to read twice. An unconfirmed save stays until it is settled.
  useEffect(() => {
    if (!message || failed) {
      return;
    }

    const timer = window.setTimeout(report, 4000 + message.length * 60, '');
    return () => window.clearTimeout(timer);
  }, [message, failed]);

  const [prompt, write] = useState('');

  const [proposal, propose] = useState<{
    after: FlowDefinition;
    commands: ReadonlyArray<StudioCommand>;
    version: number;
  }>();

  const busy = useRef(false);

  const scenarios = useMemo(
    () => createStudioScenarios({ definition: draft.getSnapshot().definition }),
    [draft],
  );

  // Checking every scenario costs as much as the edit itself, so writing and
  // designing leave it until a mode that shows scenarios opens.
  const testing = mode !== 'writing' && mode !== 'design';

  const scenariosLive = useRef(testing);

  const syncScenarios = useCallback(() => {
    const { definition, identityChanges } = draft.getSnapshot();

    if (scenariosLive.current || identityChanges.length) {
      scenarios.updateDefinition(definition, identityChanges);
    }
  }, [draft, scenarios]);

  useLayoutEffect(() => {
    scenariosLive.current = testing;

    if (testing) {
      scenarios.updateDefinition(draft.getSnapshot().definition, []);
    }
  }, [testing, draft, scenarios]);

  useEffect(() => {
    let before = draft.getSnapshot().workingVersion;

    return draft.subscribe(() => {
      const { workingVersion } = draft.getSnapshot();

      if (workingVersion === before) {
        return;
      }

      before = workingVersion;
      syncScenarios();
    });
  }, [draft, syncScenarios]);

  const hostDesign = useRef(props.onPresentation);

  useLayoutEffect(() => {
    hostDesign.current = props.onPresentation;
  });

  const [store] = useState(() => {
    const store = createStudioStore({
      draft,
      extensions,
      presentation: props.presentation ?? { theme: {}, appearance: {} },
      onPresentation: (value) => hostDesign.current?.(value),
    });

    const title = mode === 'writing' && newTitle(store.get().definition);

    if (title) {
      store.select(title);
    }

    return store;
  });

  const state = useSyncExternalStore(store.subscribe, store.get, store.get);

  // The host may replace the design, for example when it reloads a revision.
  useLayoutEffect(() => {
    if (props.presentation) {
      store.adopt(props.presentation);
    }
  }, [store, props.presentation]);

  const currentDesign = state.presentation;

  const d = state.definition;

  const workingVersion = state.version;

  const [savedDesign, saved] = useState(currentDesign);

  const [reviewDesign, review] = useState(currentDesign);

  const dirty =
    snapshot.dirty ||
    JSON.stringify(currentDesign) !== JSON.stringify(savedDesign);

  const available = useMemo(
    () =>
      tools({
        upload: !!sampleFields.upload,
        lookup: !!sampleFields.renderControl,
        ...(props.customTools && { custom: props.customTools }),
      }),
    [sampleFields.upload, sampleFields.renderControl, props.customTools],
  );

  const studio = createStudio(store, state, {
    draft,
    extensions,
    report,
    edit: () => switchMode(authoring === 'journey' ? 'design' : authoring),
    logic: () => switchMode('logic'),
    go: switchMode,
    samples: sampleFields,
    tools: available,
    ...(props.renderNode && { renderNode: props.renderNode }),
    ...(props.media && { media: props.media }),
  });

  function switchMode(next: StudioView) {
    // What was refused here means little over the next view.
    report('');
    store.flush();

    if (next !== 'logic' && next !== 'preview') {
      author(next);
    }

    set(next);
  }

  function travel(forward = false) {
    if (forward) {
      store.redo();
    } else {
      store.undo();
    }
  }

  // A control that removes itself leaves the focus on the page.
  const roaming = (mode === 'logic' || mode === 'journey') && !modal;

  useEffect(() => {
    if (!roaming) {
      return;
    }

    function undo(e: KeyboardEvent) {
      if (
        e.target !== document.body ||
        e.defaultPrevented ||
        !(e.metaKey || e.ctrlKey) ||
        e.key.toLowerCase() !== 'z'
      ) {
        return;
      }

      e.preventDefault();

      if (e.shiftKey) {
        store.redo();
      } else {
        store.undo();
      }
    }

    document.addEventListener('keydown', undo);
    return () => document.removeEventListener('keydown', undo);
  }, [roaming, store]);

  const scenariosState = useSyncExternalStore(
    scenarios.subscribe,
    scenarios.getSnapshot,
    scenarios.getSnapshot,
  );

  const current = scenariosState.scenarios.find(
    (x) => x.id === scenariosState.activeId,
  )!;

  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      // The last keystrokes may not have reached the draft yet.
      store.flush();
      const design = JSON.stringify(store.get().presentation);
      const saved = JSON.stringify(savedDesign);

      if (!draft.getSnapshot().dirty && design === saved) {
        return;
      }

      e.preventDefault();
      e.returnValue = true;
    }

    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [draft, savedDesign, store]);

  async function persist(
    c: AuthoringCandidate,
    input?: PublishDefinitionInput,
    { auto = false } = {},
  ) {
    if (busy.current) {
      return;
    }

    const design = input ? reviewDesign : store.get().presentation;
    busy.current = true;
    wait(true);
    // Nobody asked for an autosave, so it leaves what the author is reading.
    if (!auto) {
      report('');
    }

    try {
      if (input) {
        remember(input);
      }

      const result = input
        ? await props.publish!(input, design)
        : {
            editable: await props.save!(c, design),
            published: undefined,
          };

      if (!draft.acknowledge(c, result.editable, result.published)) {
        throw Error('Stale acknowledgement');
      }

      saved(design);
      remember(undefined);
      fail(false);

      if (input) {
        open('');
      }

      if (input || !props.autosaveMs) {
        report(input ? 'Publication confirmed' : 'Draft saved');
      }
    } catch {
      fail(true);
      open('');
      report('Write not confirmed. Recover the saved version or retry.');

      if (props.load) {
        try {
          const latest = await props.load();

          if (
            !input &&
            JSON.stringify(latest.presentation ?? savedDesign) ===
              JSON.stringify(design) &&
            draft.recoverSave(c, latest)
          ) {
            saved(design);
            remember(undefined);
            fail(false);
            report('Recovered committed version');
          } else if (latest.editable.version > c.form.version) {
            // The question about both versions says what happened.
            report('');
            remoteState(latest);
          }
        } catch {
          report('Cannot reload yet. Retry later.');
        }
      }
    } finally {
      wait(false);
      busy.current = false;
    }
  }

  /** Endings belong to the saved baseline, so changing them saves at once. */
  async function changeEndings(
    change: (definition: FlowDefinition) => FlowDefinition,
  ) {
    if (busy.current || !props.saveOutcomes) {
      return false;
    }

    busy.current = true;
    wait(true);
    report('');

    try {
      store.flush();
      const candidate = draft.capture();

      const remote = await props.saveOutcomes(
        candidate,
        change(candidate.definition),
      );

      const { kind } = draft.reconcile(
        remote,
        'use-remote',
        candidate.workingVersion,
      );

      if (kind !== 'reconciled') {
        throw Error(kind);
      }

      return true;
    } catch {
      report('Endings were not saved. Reload the form, then try again.');
      return false;
    } finally {
      wait(false);
      busy.current = false;
    }
  }

  const saveRef = useRef(persist);

  useLayoutEffect(() => {
    saveRef.current = persist;
  });

  // Endings change the saved form, so they open once this draft is saved.
  const [endings, waitForEndings] = useState(false);

  if (endings && !pending && (!dirty || failed)) {
    waitForEndings(false);

    if (!failed) {
      open('Endings');
    }
  }

  useEffect(() => {
    if (!endings || pending) {
      return;
    }

    if (dirty && !failed) {
      store.flush();
      void saveRef.current(draft.capture(), undefined, { auto: true });
      return;
    }
  }, [endings, dirty, pending, failed, draft, store]);

  useEffect(() => {
    if (
      !dirty ||
      pending ||
      failed ||
      !props.autosaveMs ||
      !props.save ||
      modal
    ) {
      return;
    }

    const timer = setTimeout(() => {
      store.flush();
      void saveRef.current(draft.capture(), undefined, { auto: true });
    }, props.autosaveMs);

    return () => clearTimeout(timer);
  }, [
    dirty,
    currentDesign,
    workingVersion,
    store,
    props.autosaveMs,
    pending,
    failed,
    draft,
    props.save,
    modal,
  ]);

  return {
    t,
    ready,
    draft,
    extensions,
    sampleFields,
    revisions,
    snapshot,
    mode,
    message,
    report,
    question,
    ask,
    layout,
    arrange,
    menu,
    toggleMenu,
    modal,
    open,
    candidate,
    capture,
    retry,
    remember,
    pending,
    wait,
    remote,
    remoteState,
    failed,
    fail,
    prompt,
    write,
    proposal,
    propose,
    scenarios,
    store,
    state,
    currentDesign,
    d,
    workingVersion,
    saved,
    review,
    dirty,
    studio,
    switchMode,
    travel,
    current,
    persist,
    changeEndings,
    waitForEndings,
  };
}

export const views = [
  ['writing', 'Writing'],
  ['design', 'Design'],
  ['journey', 'Journey'],
  ['logic', 'Logic'],
  ['preview', 'Preview'],
] as const;

const subscribeReady = () => () => {};
