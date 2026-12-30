'use client';
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';

import { RichTextEditor } from '@kit/editor';
import {
  fromText,
  inspectDocument,
  type EditorDocument,
} from '@kit/editor/model';
import { FormCopy, copyClass } from '@kit/forms';
import type { FormLayoutBlock as Block } from '@kit/forms/model';

import { afterBlock, insertPiece, run } from './block-actions';
import { blocks } from './contracts';
import { keepSelection } from './design-caret';
import type { useEditing } from './editing';
import { Mirror } from './mirror';
import { studioLayoutOf, type Studio } from './model';
import { structureOf } from './plan';
import { retype } from './rich-text';
import { documentPage } from './studio-document';
import { elements, toolEntries, toolWords } from './tools';

export const Editing = createContext<ReturnType<typeof useEditing> | null>(
  null,
);

export function focusNear(node: HTMLElement, delta: number) {
  const items = [
    ...(node
      .closest('[data-editing=true]')
      ?.querySelectorAll<HTMLElement>(
        '[data-block] [data-question-label],[data-content] [contenteditable=true],[data-writer]',
      ) ?? []),
  ];

  const current = items.findIndex((n) => n.contains(node) || node.contains(n));
  const next = items[current + delta];

  if (!next) {
    return false;
  }

  next.focus();

  if (next instanceof HTMLTextAreaElement) {
    next.setSelectionRange(
      delta > 0 ? 0 : next.value.length,
      delta > 0 ? 0 : next.value.length,
    );
  } else if (next.isContentEditable) {
    const range = document.createRange();
    range.selectNodeContents(next);
    range.collapse(delta > 0);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
  }

  return true;
}

export function RichBlock({
  studio: s,
  index,
  node,
  type,
  text,
}: {
  studio: Studio;
  /** An emptied block has no text in the form, only its place on the page. */
  index?: number;
  node: Block;
  type: 'heading' | 'paragraph';
  text: string;
}) {
  const ed = useContext(Editing);
  // Written once the caret leaves, because an emptied block is drawn anew.
  const cleared = useRef<EditorDocument>(undefined);
  const mirror = useContext(Mirror);
  const ref = { page: s.step.id, id: node.id };
  const element = useRef<HTMLDivElement>(null);
  const [epoch, reset] = useState(0);
  const current = JSON.stringify(node.rich ?? text);
  const last = useRef(current);

  useLayoutEffect(() => {
    const caret = ed?.caret.current;
    const el = element.current?.querySelector<HTMLElement>('[contenteditable]');
    // Changed text is drawn by a fresh editor in the next pass.
    if (caret?.id !== node.id || !el || last.current !== current) {
      return;
    }

    ed?.clearCaret();
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest' });
    collapse(el, caret.offset);
    keepSelection(el);
  });

  useLayoutEffect(() => {
    if (last.current !== current) {
      last.current = current;
      reset((v) => v + 1);
    }
  }, [current]);

  const choose = () =>
    index === undefined
      ? s.store.select(blocks(ref.page, [ref.id]))
      : s.select({ stepId: s.step.id }, index);

  if (mirror) {
    return (
      <div onClick={choose}>
        <FormCopy block={node} type={type} text={text} />
      </div>
    );
  }

  const previous = s.definition.steps
    .slice(0, s.definition.steps.indexOf(s.step))
    .flatMap((p) => p.fields);

  const prior = studioLayoutOf(s.step)
    .slice(0, index ?? 0)
    .flatMap((n) =>
      n.type === 'field' ? s.step.fields.filter((f) => f.id === n.field) : [],
    );

  const answers = [...previous, ...prior].filter(
    (f) =>
      !['attachment', 'repeat', 'lookup', 'multi_lookup', 'custom'].includes(
        f.type,
      ),
  );

  const change = (value: EditorDocument) => {
    const { text: plain, empty } = inspectDocument(value);
    cleared.current = empty ? value : undefined;

    if (empty) {
      return;
    }

    write(value, plain);
  };

  function write(value: EditorDocument, plain = '') {
    if (plain.trim().length > (type === 'heading' ? 120 : 2000)) {
      s.report('Text exceeds the length limit for this block.');
      reset((v) => v + 1);
      return;
    }

    // The editor turns an emptied heading into a paragraph.
    const rich = type === 'heading' ? retype(value, type) : value;
    const plan = structureOf(s).write([{ ...ref, type, rich }]);

    if (!plan.ok) {
      return plan.unchanged ? undefined : s.report(plan.reason);
    }

    if (s.commit({ ...plan.edit, typing: 'text:' + node.id })) {
      last.current = JSON.stringify(rich);
    }
  }

  return (
    <div
      ref={element}
      data-content={index ?? ''}
      className={
        'min-w-0 [&:has(>[aria-busy=true])>.loading-copy]:block [&>[aria-busy=true]]:hidden ' +
        copyClass(type)
      }
      onFocus={(e) => {
        const { selection } = s.store.get();

        // Lexical can restore its caret after a drag selected whole blocks.
        if (selection.type === 'blocks' && selection.anchor) {
          e.currentTarget
            .closest<HTMLElement>('[data-editing=true]')
            ?.focus({ preventScroll: true });
        } else {
          choose();
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        const { selection } = s.store.get();
        // While its editor is loading there is nothing to focus yet.
        if (selection.type !== 'blocks' || !selection.anchor) {
          choose();
        }
      }}
      onKeyDownCapture={(e) => {
        if (
          e.nativeEvent.isComposing ||
          !(e.target instanceof HTMLElement) ||
          !e.target.isContentEditable
        ) {
          return;
        }

        const target = e.target;

        if (document.querySelector('[id^="typeahead-item-"]')) {
          return;
        }

        const sel = window.getSelection();

        if (!sel?.rangeCount) {
          return;
        }

        const range = sel.getRangeAt(0).cloneRange();
        range.selectNodeContents(target);
        range.setEnd(sel.anchorNode!, sel.anchorOffset);
        const before = range.toString();

        if (
          e.key === '/' &&
          (!before || before.length === (target.textContent ?? '').length)
        ) {
          e.preventDefault();
          e.stopPropagation();
          ed?.command(node.id, !before, '/');
          return;
        }

        const end = before.length === target.textContent?.length;

        if (
          e.key === 'Enter' &&
          sel.isCollapsed &&
          !e.shiftKey &&
          !e.altKey &&
          !e.metaKey &&
          !e.ctrlKey
        ) {
          e.preventDefault();
          e.stopPropagation();

          if (end || !before) {
            ed?.command(node.id, !before && !end);
            return;
          }

          ed?.write((x) =>
            x.split({ ...ref, part: 'text', offset: before.length }),
          );

          return;
        }

        if (
          sel.isCollapsed &&
          ((e.key === 'Backspace' && !before) || (e.key === 'Delete' && end))
        ) {
          e.preventDefault();
          e.stopPropagation();
          const forward = e.key === 'Delete';
          const step = forward ? 1 : -1;

          if (!target.textContent?.trim()) {
            const { all } = documentPage(s.step, s.presentation);

            if (all.length === 1) {
              return;
            }

            cleared.current = undefined;

            if (!focusNear(target, step)) {
              focusNear(target, -step);
            }

            run(s, (x) => x.remove([ref]));
            return;
          }

          const merged = ed?.write((x) =>
            x.merge(
              { ...ref, part: 'text', offset: before.length },
              forward ? 'forward' : 'back',
            ),
          );

          if (!merged) {
            focusNear(target, step);
          }

          return;
        }

        if (
          sel.isCollapsed &&
          !e.shiftKey &&
          !e.metaKey &&
          !e.ctrlKey &&
          ((['ArrowUp', 'ArrowLeft'].includes(e.key) && !before) ||
            (['ArrowDown', 'ArrowRight'].includes(e.key) && end))
        ) {
          if (
            focusNear(target, ['ArrowUp', 'ArrowLeft'].includes(e.key) ? -1 : 1)
          ) {
            e.preventDefault();
            e.stopPropagation();
          }
        }
      }}
      onBlur={(e) => {
        if (
          e.target instanceof HTMLElement &&
          e.target.isContentEditable &&
          cleared.current &&
          // The window lost the focus, not this text.
          document.activeElement !== e.target
        ) {
          const value = cleared.current;
          cleared.current = undefined;
          write(value);
        }
      }}
    >
      <div className="loading-copy hidden">
        <FormCopy block={node} type={type} text={text} />
      </div>
      <RichTextEditor
        scopeKey={node.id}
        resetKey={epoch}
        // Any text that is not its own arrives with a new `resetKey`. As a
        // controlled value, what the form made of each keystroke would look
        // like the edit of someone else.
        defaultValue={node.rich ?? fromText(text)}
        label={index === undefined ? 'Empty ' + type : type + ' ' + (index + 1)}
        toolbar="floating"
        preset="compact"
        minHeight={0}
        placeholder={type === 'heading' ? 'Heading' : 'Type / to insert'}
        onChange={change}
        // The editor's placeholder is for paragraphs, so a heading has its own.
        className="[&_[contenteditable]]:p-0! [&_[contenteditable]]:text-[color:inherit]! [&_[contenteditable]]:[font:inherit]! [&_[contenteditable]_h2:has(>br:only-child)]:before:pointer-events-none [&_[contenteditable]_h2:has(>br:only-child)]:before:absolute [&_[contenteditable]_h2:has(>br:only-child)]:before:opacity-40 [&_[contenteditable]_h2:has(>br:only-child)]:before:content-['Heading'] [&_[contenteditable]_p]:my-0! [&_[contenteditable]_p]:[font:inherit]! [&_[contenteditable]+[aria-hidden]]:inset-x-0! [&_[contenteditable]+[aria-hidden]]:top-0! [&_[data-slot=input-group]]:border-0! [&_[data-slot=input-group]]:bg-transparent! [&_[data-slot=input-group]]:shadow-none! [&_[data-slot=input-group]]:ring-0!"
        mentions={{
          search: async (q) =>
            answers
              .filter((f) => f.label.toLowerCase().includes(q.toLowerCase()))
              .map((f) => ({ id: f.id, entityType: 'answer', label: f.label })),
        }}
        commands={[
          ...toolEntries(s.tools).map((tool) => ({
            id: 'form-' + tool.command,
            label: tool.name,
            keywords: toolWords(tool).split(' '),
            group: 'Questions',
            onSelect: () => insertPiece(s, { tool }, afterBlock(s, ref)),
          })),
          ...elements.map(([element, name]) => ({
            id: 'layout-' + element,
            label: name,
            group: 'Layout',
            onSelect: () => insertPiece(s, { element }, afterBlock(s, ref)),
          })),
        ]}
      />
    </div>
  );
}

function collapse(el: HTMLElement, offset: number) {
  const nodes = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let skip = offset;

  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    const { length } = node.textContent ?? '';

    if (skip <= length) {
      window.getSelection()?.collapse(node, skip);
      return;
    }

    skip -= length;
  }

  window.getSelection()?.collapse(el, el.childNodes.length);
}

export function fieldKeys(e: KeyboardEvent<HTMLTextAreaElement>) {
  const el = e.currentTarget;

  if (el.selectionStart !== el.selectionEnd || e.metaKey || e.ctrlKey) {
    return;
  }

  const prev =
    ['ArrowUp', 'ArrowLeft', 'Backspace'].includes(e.key) &&
    el.selectionStart === 0;

  const next =
    ['ArrowDown', 'ArrowRight', 'Delete'].includes(e.key) &&
    el.selectionEnd === el.value.length;

  if (
    !e.altKey &&
    !e.shiftKey &&
    (prev || next) &&
    focusNear(el, prev ? -1 : 1)
  ) {
    e.preventDefault();
  }
}
