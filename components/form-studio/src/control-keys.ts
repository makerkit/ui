import type { KeyboardEvent as ReactKeyboardEvent } from 'react';

import { act as actOn, findBlock, pathTo } from './block-actions';
import type { BlockRef, EditPlan, FieldPath, TextPoint } from './contracts';
import { fragmentOf, type FragmentData } from './fragments';
import { isSampleOption } from './naming';
import type { DraftLine } from './questionnaire';
import type { Structure } from './structure';
import { documentPage } from './studio-document';
import { stopsIn } from './writing-navigation';
import type { WritingSession } from './writing-session';

type Key = Pick<
  KeyboardEvent,
  'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'
>;

const blankLine: DraftLine = { kind: 'paragraph', text: '' };

export const originOf = (session: WritingSession) =>
  session.studio().draft.getSnapshot().editable.id;

/** Lines as portable content. Without any, one empty line. */
export const linesFragment = (
  session: WritingSession,
  lines: ReadonlyArray<DraftLine> = [blankLine],
) => fragmentOf({ lines }, originOf(session));

/** Put content where the caret is, whatever it is in. */
export function insertAtCaret(
  session: WritingSession,
  content: FragmentData,
  finish = (plan: EditPlan) => plan,
) {
  const now = session.where();
  session.store.flush();
  const { selection } = session.store.get();
  let loses: ReadonlyArray<string> = [];

  const place = (x: Structure) => {
    if (now?.prompt) {
      return x.insert(content, now.to);
    }

    if (selection.type === 'text') {
      return x.replace(selection, content);
    }

    if (selection.type === 'blocks') {
      return x.insert(content, session.after(selection.blocks.at(-1)!));
    }

    return x.insert(content, { page: session.studio().step.id, parent: null });
  };

  const result = session.act((x) => {
    const plan = finish(place(x));

    if (plan.ok) {
      loses = plan.loses ?? [];
    }

    return plan;
  });

  // Rules and answers that point at questions of the other form.
  if (result === 'done' && loses.length) {
    session.studio().report('Left out, not in this form: ' + loses.join(', '));
  }

  return result;
}

/** Nothing selected and nothing focused, with the page still current. */
export function leave(session: WritingSession, page: string) {
  session.park();
  session.host()?.blur();
  session.store.select({ type: 'page', page });
}

/** Escape selects what the caret is in, then climbs one container at a time. */
export function climb(session: WritingSession) {
  const { selection } = session.store.get();

  if (selection.type === 'text') {
    const refs = session.currentRefs();
    const [first] = refs;

    if (first) {
      session.selectRefs(refs);
    }

    return;
  }

  if (selection.type !== 'blocks') {
    return;
  }

  const [first] = selection.blocks;
  const parent = pathTo(session.studio(), first).at(-2);

  if (parent) {
    session.selectBlocks(first.page, [parent.id]);
  } else {
    leave(session, first.page);
  }
}

/** Put the caret back into a block that was selected as a whole. */
export function resume(session: WritingSession, ref: BlockRef) {
  const el = session.elementOf(ref);

  if (!el) {
    return false;
  }

  const stop = el.matches('p,h1,h2,h3,h4,pre') ? el : stopsIn(el)[0];

  if (!stop) {
    return false;
  }

  session.nav().enter(stop, 'end');
  session.track();
  return true;
}

/** Shortcuts that mean the same in text, in a question and on a block. */
export function shortcuts(session: WritingSession, e: Key): boolean {
  const mod = e.metaKey || e.ctrlKey;
  const key = e.key.toLowerCase();

  const run = (action: Parameters<typeof actOn>[1]) => {
    session.track();
    session.store.flush();
    const refs = session.currentRefs();
    const before = session.store.get().selection;
    const moves = action === 'earlier' || action === 'later';

    // Moving a line keeps the caret in it.
    if (
      refs.length &&
      actOn(session.studio(), action, refs) &&
      moves &&
      before.type === 'text'
    ) {
      session.store.select(before, true);
    }

    return true;
  };

  if (e.altKey && !mod && !e.shiftKey) {
    if (e.key === 'ArrowUp') {
      return run('earlier');
    }

    if (e.key === 'ArrowDown') {
      return run('later');
    }

    return false;
  }

  if (!mod || e.altKey) {
    return false;
  }

  if (key === 'd' && !e.shiftKey) {
    return run('duplicate');
  }

  if (key === 'g') {
    return run(e.shiftKey ? 'unwrap' : 'section');
  }

  return false;
}

/** Every block of the page, then of the whole form. */
export function selectPage(session: WritingSession) {
  const { definition, presentation, selection } = session.store.get();

  const pages = definition.steps.map((step) =>
    documentPage(step, presentation).roots.map((b) => ({
      page: step.id,
      id: b.id,
    })),
  );

  const own = pages.find((refs) => refs[0]?.page === session.studio().step.id);
  const chosen = selection.type === 'blocks' ? selection.blocks : [];

  const all = own?.every((ref) =>
    chosen.some((b) => b.page === ref.page && b.id === ref.id),
  );

  session.selectRefs(own && !all ? own : pages.flat());
}

/** Keys inside a question's own text controls. */
export function controlKeys(
  session: WritingSession,
  e: ReactKeyboardEvent<HTMLTextAreaElement>,
) {
  const nav = session.nav();

  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') {
    nav.forget();
  }

  if (!controlKey(session, e, e.currentTarget)) {
    return;
  }

  e.preventDefault();
  e.stopPropagation();
}

function controlKey(
  session: WritingSession,
  e: Key,
  control: HTMLTextAreaElement,
): boolean {
  if (shortcuts(session, e)) {
    return true;
  }

  const nav = session.nav();
  const mod = e.metaKey || e.ctrlKey;
  const page = control.closest<HTMLElement>('[data-page]')?.dataset.page;
  const id = control.closest<HTMLElement>('[data-block]')?.dataset.block;

  if (!page) {
    return false;
  }

  if (!id) {
    return actionKey({ session, e, control, page });
  }

  const ref = { page, id };
  const { selectionStart: start, selectionEnd: end, value } = control;

  if (e.key === 'Escape') {
    session.track();
    session.selectBlocks(page, [id]);
    return true;
  }

  if (mod && e.key.toLowerCase() === 'a' && !start && end === value.length) {
    selectPage(session);
    return true;
  }

  if (mod || e.altKey) {
    return false;
  }

  if (e.key === 'Tab') {
    return nav.tab(!e.shiftKey);
  }

  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    const down = e.key === 'ArrowDown';

    if (!e.shiftKey) {
      return nav.vertical(down);
    }

    if (down ? end < value.length : start > 0) {
      return false;
    }

    session.selectBlocks(page, [id], ref);
    return true;
  }

  if (e.shiftKey) {
    return false;
  }

  if (e.key === 'ArrowLeft') {
    return nav.horizontal(false);
  }

  if (e.key === 'ArrowRight') {
    return nav.horizontal(true);
  }

  if (e.key === 'Enter') {
    session.track();

    if (end === value.length && toOptions(session, ref, control)) {
      return true;
    }

    session.act((x) => x.split({ ...ref, part: 'label', offset: Infinity }));

    return true;
  }

  if (e.key !== 'Backspace' || start || end) {
    return false;
  }
  // An emptied description goes away as the caret leaves it.
  if (control.dataset.part !== 'label') {
    return nav.step(false);
  }

  const path = JSON.parse(control.dataset.path!) as Array<string>;

  if (path.length > 1) {
    if (value) {
      nav.step(false);
    } else {
      removeNested(session, ref, path);
    }

    return true;
  }

  if (!value) {
    session.act((x) =>
      x.replace({ type: 'blocks', blocks: [ref] }, linesFragment(session)),
    );

    return true;
  }

  const point = { ...ref, part: 'label' as const, offset: 0 };

  if (session.act((x) => x.merge(point, 'back')) === 'same') {
    stepBack(session, ref);
  }

  return true;
}

/** A choice is not finished by its title. Its options come next. */
function toOptions(
  session: WritingSession,
  ref: BlockRef,
  control: HTMLTextAreaElement,
) {
  if (control.dataset.part !== 'label') {
    return false;
  }

  const field = JSON.parse(control.dataset.path!) as FieldPath;

  const first = control
    .closest('[data-address]')
    ?.querySelector<HTMLTextAreaElement>('textarea[data-part^="choice:"]');

  if (!first || first.dataset.path !== control.dataset.path) {
    return false;
  }

  const point = (offset: number) => ({
    ...ref,
    part: first.dataset.part as TextPoint['part'],
    field,
    offset,
  });

  const { value } = first;

  // Typing replaces a sample, and continues what the author wrote.
  session.store.select(
    {
      type: 'text',
      anchor: point(isSampleOption(value) ? 0 : value.length),
      focus: point(value.length),
    },
    true,
  );

  return true;
}

/** The page's button is one line of text and not a block. */
function actionKey({
  session,
  e,
  control,
  page,
}: {
  session: WritingSession;
  e: Key;
  control: HTMLTextAreaElement;
  page: string;
}): boolean {
  const nav = session.nav();

  if (e.key === 'Enter') {
    return true;
  }

  if (e.key === 'Escape') {
    leave(session, page);
    return true;
  }

  if (e.metaKey || e.ctrlKey || e.altKey) {
    return false;
  }

  if (e.key === 'Tab') {
    return nav.tab(!e.shiftKey);
  }

  if (e.shiftKey) {
    return false;
  }

  if (e.key === 'ArrowUp') {
    return nav.vertical(false);
  }

  if (e.key === 'ArrowDown') {
    return nav.vertical(true);
  }

  if (e.key === 'ArrowLeft') {
    return nav.horizontal(false);
  }

  if (e.key === 'ArrowRight') {
    return nav.horizontal(true);
  }

  if (e.key !== 'Backspace' || control.value) {
    return false;
  }

  return true;
}

function removeNested(
  session: WritingSession,
  ref: BlockRef,
  path: ReadonlyArray<string>,
) {
  session.store.flush();

  const removed = session.studio().commit({
    commands: [
      {
        type: 'field.remove',
        target: {
          stepId: ref.page,
          fieldId: path.at(-1)!,
          groups: path.slice(0, -1),
        },
      },
    ],
  });

  if (removed) {
    resume(session, ref);
  }
}

/** Backspace against something that cannot be joined: select an object, or
 * continue at the end of the text before it. */
export function stepBack(session: WritingSession, ref: BlockRef) {
  const found = findBlock(session.studio(), ref);
  const near = found?.siblings[found.index - 1];

  if (
    near &&
    ['image', 'divider', 'spacer'].includes(near.kind) &&
    !near.rich
  ) {
    session.selectBlocks(ref.page, [near.id]);
  } else {
    session.nav().step(false);
  }
}
