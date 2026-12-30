// One synchronous owner for the authoring session. Surfaces read `get()` at
// the moment they act, so an edit never starts from a stale React render.
import {
  inspectStudioFallthroughChanges,
  type AuthoringDraft,
  type StudioCommand,
} from '@makerkit/forms-client/authoring';

import type { CustomFields, FlowDefinition } from '@kit/forms/model';

import type {
  DocumentEdit,
  DocumentSelection,
  EditingContext,
} from './contracts';
import { quote } from './dependencies';
import { synchronizeSections } from './linked';
import { title, type Presentation } from './model';
import { explain, type Issues } from './refusal';
import { reuse } from './reuse';
import {
  createStudioDocument,
  documentPage,
  planDocumentEdit,
} from './studio-document';

export type StudioState = {
  definition: FlowDefinition;
  presentation: Presentation;
  selection: DocumentSelection;
  /** Rises when code, not the author's pointer, moved the selection. A surface
   * answers a new number by placing the DOM caret and revealing the block. */
  focus: number;
  /** Set with `focus` when undo or a mode switch also restores the scroll. */
  scroll?: EditingContext['scroll'];
  version: number;
  canUndo: boolean;
  canRedo: boolean;
};

type Moment = {
  definition: FlowDefinition;
  presentation: Presentation;
  context: EditingContext;
};

type Entry = {
  before: Moment;
  after: Moment;
  renames: ReadonlyArray<StudioCommand>;
  typing?: string | undefined;
  at: number;
};

export type CommitResult =
  /** `notice` tells the author about a consequence they may not have seen. */
  | { ok: true; notice?: string }
  /** `issues` is set when the definition itself refused the edit. */
  | { ok: false; reason: string; issues?: Issues };

export type StudioStoreOptions = {
  draft: AuthoringDraft;
  presentation: Presentation;
  extensions: CustomFields;
  onPresentation?: (value: Presentation) => void;
};

const HISTORY = 100;
const PAUSE = 750;

export type StudioStore = ReturnType<typeof createStudioStore>;

export function createStudioStore(options: StudioStoreOptions) {
  const { draft, extensions } = options;
  const listeners = new Set<() => void>();
  const writers = new Set<() => void>();
  const scrolls = new Map<string, NonNullable<EditingContext['scroll']>>();
  let capture: (() => EditingContext['scroll']) | undefined;
  let past: Array<Entry> = [];
  let future: Array<Entry> = [];
  // Edits made by the host on the same draft. Studio defers to its history.
  let external = draft.getSnapshot().canUndo;
  let writing = false;
  let flushing = false;
  const first = draft.getSnapshot();

  let state: StudioState = {
    definition: first.definition,
    presentation: options.presentation,
    selection: { type: 'page', page: first.definition.steps[0]!.id },
    focus: 0,
    version: first.workingVersion,
    canUndo: external,
    canRedo: false,
  };

  function publish(next: Partial<StudioState>) {
    const { scroll: _, ...rest } = state;

    state = {
      ...rest,
      ...next,
      canUndo: past.length > 0 || (external && draft.getSnapshot().canUndo),
      canRedo: future.length > 0,
    };

    for (const listener of Array.from(listeners)) {
      listener();
    }
  }

  /** A selection must always point at something that exists. */
  function settle(
    selection: DocumentSelection,
    definition = state.definition,
    presentation = state.presentation,
  ): DocumentSelection {
    const has = (page: string, id?: string) => {
      const step = definition.steps.find((s) => s.id === page);
      return !!step && (!id || documentPage(step, presentation).byId.has(id));
    };

    const page = (id?: string): DocumentSelection => ({
      type: 'page',
      page: id && has(id) ? id : definition.steps[0]!.id,
    });

    if (selection.type === 'screen') {
      return selection;
    }

    if (selection.type === 'page') {
      return has(selection.page) ? selection : page();
    }

    if (selection.type === 'text') {
      return has(selection.anchor.page, selection.anchor.id) &&
        has(selection.focus.page, selection.focus.id)
        ? selection
        : page(selection.focus.page);
    }

    const [head, ...tail] = selection.blocks.filter((b) => has(b.page, b.id));

    if (!head) {
      return page(selection.blocks[0].page);
    }

    if (tail.length + 1 === selection.blocks.length) {
      return selection;
    }

    return { type: 'blocks', blocks: [head, ...tail] };
  }

  /** The draft copies the whole form on every edit. Whatever did not change
   * stays the same object here, so untouched questions do not render again. */
  function read() {
    const { definition, workingVersion: version } = draft.getSnapshot();
    return { definition: reuse(state.definition, definition), version };
  }

  function moment(selection = state.selection): Moment {
    const scroll = capture?.();

    return {
      definition: state.definition,
      presentation: state.presentation,
      context: { selection, ...(scroll && { scroll }) },
    };
  }

  function show(presentation: Presentation) {
    if (presentation !== state.presentation) {
      options.onPresentation?.(presentation);
    }
  }

  function apply(commands: ReadonlyArray<StudioCommand>) {
    if (!commands.length) {
      return true;
    }

    writing = true;

    try {
      const { kind } = draft.apply(
        commands,
        draft.getSnapshot().workingVersion,
      );

      return kind === 'applied' || kind === 'unchanged';
    } finally {
      writing = false;
    }
  }

  function flush() {
    if (flushing) {
      return;
    }

    flushing = true;

    try {
      for (const write of Array.from(writers)) {
        write();
      }
    } finally {
      flushing = false;
    }
  }

  /** The undo step an edit becomes part of, while the author keeps typing. */
  function joins(edit: DocumentEdit) {
    const last = past.at(-1);

    return edit.typing &&
      last?.typing === edit.typing &&
      !future.length &&
      Date.now() - last.at < PAUSE
      ? last
      : undefined;
  }

  /** Everything an edit will do, linked copies included, without doing it. */
  function prepare(edit: DocumentEdit, linked: boolean) {
    const before = createStudioDocument(state.definition, state.presentation);

    let plan = planDocumentEdit(
      before,
      edit.commands,
      extensions,
      edit.presentation,
    );

    if (plan.ok && linked) {
      const sync = synchronizeSections(before, plan.value, {
        extensions,
        start: joins(edit)?.before,
      });

      if ('error' in sync) {
        return { ok: false as const, reason: sync.error };
      }

      if (
        sync.changes.length ||
        sync.presentation !== plan.value.presentation
      ) {
        plan = planDocumentEdit(
          before,
          [...plan.commands, ...sync.changes],
          extensions,
          sync.presentation,
        );
      }
    }

    if (plan.ok) {
      return plan;
    }

    return {
      ok: false as const,
      reason: explain(before, edit.commands, {
        issues: plan.issues,
        extensions,
      }),
      issues: plan.issues,
    };
  }

  /** `version` rejects an edit planned before someone else changed the draft.
   * `linked: false` writes instances as given, for a whole-document restore. */
  function commit(
    edit: DocumentEdit,
    { version, linked = true }: { version?: number; linked?: boolean } = {},
  ): CommitResult {
    if (version !== undefined && version !== state.version) {
      return {
        ok: false,
        reason: 'Draft changed. Review the latest version.',
      };
    }

    const plan = prepare(edit, linked);

    if (!plan.ok) {
      return plan;
    }

    const { definition, presentation } = plan.value;

    const notice = plan.commands.length
      ? redirected(state.definition, definition)
      : undefined;

    const from = moment(edit.from);

    if (!apply(plan.commands)) {
      return {
        ok: false,
        reason: 'Draft changed. Review the latest version.',
      };
    }

    const snapshot = read();

    const selection = settle(
      typeof edit.selection === 'function'
        ? edit.selection({ definition: snapshot.definition, presentation })
        : (edit.selection ?? state.selection),
      snapshot.definition,
      presentation,
    );

    const changed =
      snapshot.definition !== state.definition ||
      presentation !== state.presentation;

    if (changed) {
      const scroll = from.context.scroll;

      const after: Moment = {
        definition: snapshot.definition,
        presentation,
        context: { selection, ...(scroll && { scroll }) },
      };

      const last = joins(edit);
      const now = Date.now();

      const renames = plan.commands.filter(
        (c) => c.type === 'field.rename' || c.type === 'option.rename',
      );

      if (last) {
        past = [
          ...past.slice(0, -1),
          { ...last, after, renames: [...last.renames, ...renames], at: now },
        ];
      } else {
        past = [
          ...past.slice(1 - HISTORY),
          {
            before: from,
            after,
            renames,
            typing: edit.typing,
            at: now,
          },
        ];
      }

      future = [];
      external = false;
      show(presentation);
    }

    publish({
      definition: snapshot.definition,
      presentation,
      selection,
      version: snapshot.version,
      ...(edit.selection && { focus: state.focus + 1 }),
    });

    return { ok: true, ...(notice && { notice }) };
  }

  function travel(forward: boolean) {
    flush();
    const entry = (forward ? future : past).at(-1);

    if (!entry) {
      if (!external) {
        return false;
      }

      return forward ? draft.redo() : draft.undo();
    }

    const to = forward ? entry.after : entry.before;
    const renames = forward ? entry.renames : invert(entry.renames);

    if (
      !apply([...renames, ...restoreCommands(state.definition, to.definition)])
    ) {
      return false;
    }

    if (forward) {
      future = future.slice(0, -1);
      past = [...past, entry];
    } else {
      past = past.slice(0, -1);
      future = [...future, entry];
    }

    show(to.presentation);
    const snapshot = read();

    publish({
      definition: snapshot.definition,
      presentation: to.presentation,
      selection: settle(
        to.context.selection,
        snapshot.definition,
        to.presentation,
      ),
      version: snapshot.version,
      focus: state.focus + 1,
      ...(to.context.scroll && { scroll: to.context.scroll }),
    });

    return true;
  }

  function reset() {
    past = [];
    future = [];
  }

  /** Endings are saved outside this history. Every step keeps its pages and
   * takes the endings the form has now, unless a page leads to a removed one. */
  function carry(now: FlowDefinition) {
    const has = new Set(now.outcomes?.map((o) => o.id));

    const sound = ({ definition }: Moment) =>
      definition.steps.every((s) =>
        (s.branches ?? []).every(
          ({ to }) => !to || typeof to === 'string' || has.has(to.outcome),
        ),
      );

    const update = (m: Moment): Moment => ({
      ...m,
      definition: withEndings(m.definition, now),
    });

    const keep = (entries: Array<Entry>, side: 'before' | 'after') =>
      entries
        .slice(entries.findLastIndex((e) => !sound(e[side])) + 1)
        .map((e) => ({
          ...e,
          before: update(e.before),
          after: update(e.after),
        }));

    past = keep(past, 'before');
    future = keep(future, 'after');
  }

  draft.subscribe(() => {
    if (writing) {
      return;
    }

    const { definition, version } = read();

    if (version === state.version) {
      return;
    }

    if (onlyEndings(state.definition, definition)) {
      carry(definition);
    } else {
      reset();
      external = true;
    }

    publish({
      definition,
      version,
      selection: settle(state.selection, definition),
    });
  });

  return {
    get: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    commit,
    /** Whether an edit would be accepted now. A drag asks before it offers. */
    check(edit: DocumentEdit): CommitResult {
      const plan = prepare(edit, true);
      return plan.ok ? { ok: true } : plan;
    },
    undo: () => travel(false),
    redo: () => travel(true),
    /** Move the selection. Pass `reveal` when the DOM has to follow. */
    select(selection: DocumentSelection, reveal = false) {
      const next = settle(selection);

      if (!reveal && JSON.stringify(next) === JSON.stringify(state.selection)) {
        return;
      }

      publish({
        selection: next,
        ...(reveal && { focus: state.focus + 1 }),
      });
    },
    /** Host-supplied design, for example after loading a remote revision. */
    adopt(presentation: Presentation) {
      // Hosts often hand back a copy of what they were just given.
      if (
        presentation === state.presentation ||
        JSON.stringify(presentation) === JSON.stringify(state.presentation)
      ) {
        return;
      }

      reset();

      publish({
        presentation,
        selection: settle(state.selection, state.definition, presentation),
      });
    },
    /** Surfaces that batch keystrokes register how to write what is pending. */
    writer(write: () => void) {
      writers.add(write);

      return () => {
        writers.delete(write);
      };
    },
    /** Write pending keystrokes before planning any other edit. */
    flush,
    /** The mounted surface describes its scroll position for undo. */
    surface(read: () => EditingContext['scroll']) {
      capture = read;

      return () => {
        if (capture === read) {
          capture = undefined;
        }
      };
    },
    /** Scroll positions per surface, kept outside React so scrolling is free. */
    scroll: scrolls,
  };
}

function withEndings(d: FlowDefinition, from: FlowDefinition): FlowDefinition {
  const { outcomes: _, defaultOutcome: __, ...rest } = d;

  return {
    ...rest,
    ...(from.outcomes && { outcomes: from.outcomes }),
    ...(from.defaultOutcome && { defaultOutcome: from.defaultOutcome }),
  };
}

const onlyEndings = (before: FlowDefinition, after: FlowDefinition) =>
  JSON.stringify(withEndings(before, after)) ===
  JSON.stringify(withEndings(after, after));

/**
 * A page without branches simply leads to the next one, so moving pages around
 * says enough. After a page with branches, the author may not notice where
 * everyone else goes now. Adding or removing the page in between is no news.
 */
function redirected(before: FlowDefinition, after: FlowDefinition) {
  const has = (d: FlowDefinition, id: string | null) =>
    id === null || d.steps.some((s) => s.id === id);

  const change = inspectStudioFallthroughChanges(before, after).find((c) => {
    const page = after.steps.find((s) => s.id === c.stepId);

    return (
      page?.branches?.length && has(before, c.after) && has(after, c.before)
    );
  });

  if (!change) {
    return;
  }

  const name = (id: string) =>
    quote(
      title(
        after.steps.find((s) => s.id === id)!,
        after,
      ),
    );

  return (
    `When no branch matches, ${name(change.stepId)} now ` +
    (change.after ? `leads to ${name(change.after)}.` : 'ends the form.')
  );
}

function invert(renames: ReadonlyArray<StudioCommand>): Array<StudioCommand> {
  return [...renames].reverse().flatMap((c): Array<StudioCommand> => {
    if (c.type === 'field.rename') {
      return [
        {
          ...c,
          target: { ...c.target, fieldId: c.id },
          id: c.target.fieldId,
        },
      ];
    }

    if (c.type === 'option.rename') {
      return [{ ...c, optionId: c.id, id: c.optionId }];
    }

    return [];
  });
}

/** Rewrite only the pages that differ, so one keystroke stays one page. */
export function restoreCommands(
  from: FlowDefinition,
  to: FlowDefinition,
): Array<StudioCommand> {
  if (from === to) {
    return [];
  }

  const text = new Map(from.steps.map((s) => [s.id, JSON.stringify(s)]));

  const same = new Set(
    to.steps
      .filter((s) => text.get(s.id) === JSON.stringify(s))
      .map((s) => s.id),
  );

  const kept = from.steps.filter((s) => same.has(s.id)).map((s) => s.id);
  const order = to.steps.filter((s) => same.has(s.id)).map((s) => s.id);

  if (kept.join('\n') !== order.join('\n')) {
    same.clear();
  }

  const commands: Array<StudioCommand> = from.steps
    .filter((s) => !same.has(s.id))
    .map((s) => ({ type: 'step.remove', stepId: s.id }));

  for (let i = to.steps.length - 1; i >= 0; i--) {
    const step = to.steps[i]!;

    if (same.has(step.id)) {
      continue;
    }

    const before = to.steps[i + 1]?.id;
    commands.push({ type: 'step.insert', step, ...(before && { before }) });
  }

  return commands;
}
