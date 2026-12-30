import { isColumns } from '@kit/forms/model';

import { findBlock } from './block-actions';
import { readClipboard, writeClipboard } from './clipboard';
import type { DocumentSelection, EditPlan } from './contracts';
import type { FragmentData } from './fragments';
import { isSampleTitle } from './naming';
import { readLines, type DraftLine } from './questionnaire';
import type { Structure } from './structure';
import type { Where, WritingSession } from './writing-session';
export {
  originOf,
  linesFragment,
  insertAtCaret,
  leave,
  controlKeys,
} from './control-keys';
import {
  linesFragment,
  insertAtCaret,
  climb,
  resume,
  shortcuts,
  selectPage,
  stepBack,
} from './control-keys';

/** Enter in prose. False leaves it to the editor, inside lists for example. */
function newLine(session: WritingSession, now: Where): boolean {
  const { selection, prompt } = now;

  const splitHere = (x: Structure): EditPlan => {
    const after = session.store.get().selection;

    return after.type === 'text'
      ? x.split(after.focus)
      : { ok: false, reason: '' };
  };

  if (now.across) {
    session.act((x) => x.removeRange(selection), splitHere);
    return true;
  }

  if (now.type === 'list' || now.type === 'code') {
    return false;
  }

  if (prompt === 'page') {
    // The new line takes the place of the waiting one, which moves down.
    session.act((x) => {
      const plan = x.insert(linesFragment(session), now.to);

      if (!plan.ok) {
        return plan;
      }

      const { page } = now.to;

      return {
        ...plan,
        edit: { ...plan.edit, selection: { type: 'page', page } },
      };
    });

    return true;
  }

  if (prompt) {
    session.act((x) => x.split({ ...prompt, part: 'text', offset: 0 }));
    return true;
  }

  if (selection.type !== 'text') {
    return false;
  }

  if (now.collapsed) {
    session.act((x) => x.split(selection.focus));
  } else {
    session.act((x) => x.removeRange(selection), splitHere);
  }

  return true;
}

function erase(session: WritingSession, now: Where, back: boolean): boolean {
  const { selection, prompt } = now;

  if (now.across) {
    session.act((x) => x.removeRange(selection));
    return true;
  }

  if (!now.collapsed || !(back ? now.start : now.end)) {
    return false;
  }

  if (prompt) {
    if (!back) {
      return true;
    }

    const box =
      prompt === 'page' ? undefined : findBlock(session.studio(), prompt);

    const grid =
      box?.parent &&
      isColumns(box.parent, session.store.get().presentation.theme.styles)
        ? box.parent
        : undefined;

    // An empty section goes away. A column stays while its row has content.
    if (!box || grid?.children?.some((c) => c.children?.length)) {
      session.nav().step(false);
    } else {
      const target = { page: now.to.page, id: (grid ?? box.block).id };

      session.act((x) =>
        x.replace({ type: 'blocks', blocks: [target] }, linesFragment(session)),
      );
    }

    return true;
  }

  // The editor turns an empty heading, quote or list item back into text.
  if (
    back &&
    (now.type === 'list' || (now.empty && now.type !== 'paragraph'))
  ) {
    return false;
  }

  if (selection.type !== 'text' || !now.ref) {
    return false;
  }

  const joined = session.act((x) =>
    x.merge(selection.focus, back ? 'back' : 'forward'),
  );

  if (joined === 'same' && back) {
    stepBack(session, now.ref);
  }

  return true;
}

function proseKey(session: WritingSession, e: KeyboardEvent): boolean {
  if (shortcuts(session, e)) {
    return true;
  }

  const nav = session.nav();
  const mod = e.metaKey || e.ctrlKey;

  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') {
    nav.forget();
  }

  if (e.key === 'Escape') {
    session.track();
    climb(session);
    return true;
  }

  if (mod && !e.altKey && e.key.toLowerCase() === 'a') {
    selectMore(session);
    return true;
  }

  if (!mod && !e.altKey) {
    if (!e.shiftKey) {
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
    }

    if (e.key === 'Tab') {
      // Escape selects the list, and from there Tab goes on to what follows.
      if (session.where()?.type !== 'list') {
        return nav.tab(!e.shiftKey);
      }

      session.indent(!e.shiftKey);
      return true;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      const now = session.where();
      return !!now && newLine(session, now);
    }
  }

  if (e.key === 'Backspace' || e.key === 'Delete') {
    const now = session.where();
    return !!now && erase(session, now, e.key === 'Backspace');
  }

  // Typing over several blocks: make room, then let the key type as usual.
  if (!mod && (e.key.length === 1 || e.key === 'Dead' || e.keyCode === 229)) {
    const now = session.where();

    if (now?.across) {
      session.clear(now.selection);
    }
  }

  return false;
}

/** Select all takes the line first, then the page. */
function selectMore(session: WritingSession) {
  const now = session.where();
  const range = window.getSelection();
  const line = now?.ref && session.elementOf(now.ref);
  const text = line?.textContent?.trim();

  if (!line || !text || !range || range.toString().trim() === text) {
    selectPage(session);
  } else {
    range.selectAllChildren(line);
  }
}

/** Keys while whole blocks are selected and nothing has a caret. */
function blockKey(session: WritingSession, e: KeyboardEvent): boolean {
  const { selection } = session.store.get();

  if (selection.type !== 'blocks') {
    return false;
  }

  if (shortcuts(session, e)) {
    return true;
  }

  const { blocks } = selection;

  if (e.metaKey || e.ctrlKey) {
    if (e.key.toLowerCase() !== 'a') {
      return false;
    }

    selectPage(session);
    return true;
  }

  switch (e.key) {
    case 'Escape':
      climb(session);
      return true;

    case 'Enter':
      if (!resume(session, blocks[0])) {
        // Nothing to type in: continue on a new line below.
        const last = blocks.at(-1)!;
        session.act((x) => x.split({ ...last, part: 'text', offset: 0 }));
      }

      return true;

    case 'Backspace':
    case 'Delete':
      session.act((x) => x.remove(blocks));
      return true;

    case 'Tab':
      return resume(session, blocks[0]) && session.nav().tab(!e.shiftKey);

    case 'ArrowUp':
    case 'ArrowLeft':
      moveSelection({ session, selection, down: false, extend: e.shiftKey });
      return true;

    case 'ArrowDown':
    case 'ArrowRight':
      moveSelection({ session, selection, down: true, extend: e.shiftKey });
      return true;
  }

  return false;
}

function moveSelection({
  session,
  selection,
  down,
  extend,
}: {
  session: WritingSession;
  selection: Extract<DocumentSelection, { type: 'blocks' }>;
  down: boolean;
  extend: boolean;
}) {
  const s = session.studio();
  const { blocks } = selection;
  const last = blocks.at(-1)!;
  const step = down ? 1 : -1;

  if (!extend) {
    const from = down ? last : blocks[0];
    const found = findBlock(s, from);
    const near = found?.siblings[found.index + step] ?? found?.parent;

    if (near) {
      session.selectBlocks(from.page, [near.id]);
    }

    return;
  }

  // The end that moves is the one away from the anchor.
  const anchor = selection.anchor ?? blocks[0];
  const found = findBlock(s, blocks[0].id === anchor.id ? last : blocks[0]);

  if (!found) {
    return;
  }

  const { siblings } = found;
  const from = siblings.findIndex((b) => b.id === anchor.id);
  const to = found.index + step;

  if (from < 0 || !siblings[to]) {
    return;
  }

  session.selectBlocks(
    anchor.page,
    siblings.slice(Math.min(from, to), Math.max(from, to) + 1).map((b) => b.id),
    anchor,
  );
}

function copy(session: WritingSession, e: ClipboardEvent, now?: Where) {
  if (!e.clipboardData) {
    return false;
  }

  const selection = now?.selection ?? session.store.get().selection;
  const content = session.structure().copy(selection);

  if (!content) {
    return false;
  }

  void writeClipboard(content, e.clipboardData);

  if (e.type === 'cut') {
    session.act((x) =>
      selection.type === 'blocks'
        ? x.remove(selection.blocks)
        : x.removeRange(selection),
    );
  }

  return true;
}

const isListLine = (line: DraftLine | undefined) =>
  line?.kind !== 'field' && line?.rich?.state.root.children[0]?.type === 'list';

function paste(session: WritingSession, data: DataTransfer): boolean {
  let content: FragmentData | undefined;

  try {
    content = readClipboard(data);
  } catch {
    session.studio().report('This content can’t be pasted here.');
    return true;
  }

  if (document.activeElement instanceof HTMLTextAreaElement) {
    // Inline text belongs in the control, blocks go below the question.
    if (!content || (content.open?.start && content.open.end)) {
      return false;
    }

    insertAtCaret(session, content);
    return true;
  }

  if (content) {
    insertAtCaret(session, content);
    return true;
  }

  const text = data.getData('text/plain').replace(/\r\n?/g, '\n');
  const now = session.where();

  const lines = readLines(data, session.studio().tools);
  const [only] = lines;

  // Words for the sentence at the caret, which the editor adds itself.
  const inline =
    !text.trim().includes('\n') &&
    lines.length < 2 &&
    (only?.kind !== 'heading' || (!!now && !now.prompt && !now.empty)) &&
    !isListLine(only);

  if (now && inline) {
    if (now.across) {
      session.clear(now.selection);
    }

    return false;
  }

  if (!lines.length) {
    return !now;
  }

  const fragment = linesFragment(session, titled(session, lines));

  // Prose pasted into a sentence continues it at both ends. A list does not.
  if (
    now &&
    !now.prompt &&
    !now.empty &&
    lines.every((line) => line.kind === 'paragraph')
  ) {
    fragment.open = {
      start: !isListLine(lines[0]),
      end: !isListLine(lines.at(-1)),
    };
  }

  insertAtCaret(session, fragment);
  return true;
}

/** A plain-text questionnaire names itself on its first line. Only a form with
 * nothing but its untouched title takes that line for its own. */
function titled(
  session: WritingSession,
  lines: Array<DraftLine>,
): Array<DraftLine> {
  const { steps } = session.studio().definition;
  const [step, more] = steps;
  const [only, other] = step?.layout ?? [];
  const [first, ...rest] = lines;

  return !more &&
    !other &&
    !step?.fields.length &&
    only?.type === 'heading' &&
    (!only.text.trim() || isSampleTitle(only.text)) &&
    first?.kind === 'paragraph' &&
    !isListLine(first) &&
    first.text.length <= 80 &&
    !/[.!?:;,]$/.test(first.text) &&
    rest.some((line) => line.kind === 'field')
    ? [{ kind: 'heading', text: first.text }, ...rest]
    : lines;
}

/** Listen in the capture phase, before the editor handles the same event. */
export function bindKeys(session: WritingSession, host: HTMLElement) {
  const inProse = () =>
    document.activeElement === session.editor().getRootElement();

  const inBlocks = () => document.activeElement === host;

  function claim(e: Event) {
    e.preventDefault();
    e.stopPropagation();
  }

  function keydown(e: KeyboardEvent) {
    if (e.isComposing) {
      return;
    }

    session.catchUp();

    if (
      session.menuKeys(e) ||
      (inProse() && proseKey(session, e)) ||
      (inBlocks() && blockKey(session, e))
    ) {
      claim(e);
    }
  }

  function beforeInput(e: InputEvent) {
    const { inputType } = e;

    if (inputType === 'historyUndo' || inputType === 'historyRedo') {
      claim(e);

      if (inputType === 'historyUndo') {
        session.store.undo();
      } else {
        session.store.redo();
      }

      return;
    }

    if (e.isComposing) {
      return;
    }

    session.catchUp();
    // On-screen keyboards send no usable key for these.
    const now = session.where();

    if (!now) {
      return;
    }

    if (inputType === 'insertParagraph') {
      if (newLine(session, now)) {
        claim(e);
      }
    } else if (/^delete.*Backward$/.test(inputType)) {
      if (erase(session, now, true)) {
        claim(e);
      }
    } else if (/^delete.*Forward$/.test(inputType)) {
      if (erase(session, now, false)) {
        claim(e);
      }
    } else if (now.across && inputType.startsWith('insert')) {
      session.clear(now.selection);
    }
  }

  function clipboard(e: ClipboardEvent) {
    if ((e.target as Element).closest('[data-chrome]')) {
      return;
    }

    session.catchUp();

    if (e.type === 'paste') {
      if (e.clipboardData && paste(session, e.clipboardData)) {
        claim(e);
      }

      return;
    }

    const now = session.where();
    const whole = now ? now.across : inBlocks();

    if (whole && copy(session, e, now)) {
      claim(e);
    }
  }

  const options = { capture: true };
  host.addEventListener('keydown', keydown, options);
  host.addEventListener('beforeinput', beforeInput, options);
  host.addEventListener('paste', clipboard, options);
  host.addEventListener('copy', clipboard, options);
  host.addEventListener('cut', clipboard, options);

  return () => {
    host.removeEventListener('keydown', keydown, options);
    host.removeEventListener('beforeinput', beforeInput, options);
    host.removeEventListener('paste', clipboard, options);
    host.removeEventListener('copy', clipboard, options);
    host.removeEventListener('cut', clipboard, options);
  };
}
