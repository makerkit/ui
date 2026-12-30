'use client';
import { Search } from 'lucide-react';
import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';

import {
  CodeNode,
  COMMAND_PRIORITY_CRITICAL,
  DocumentSurface,
  HeadingNode,
  KEY_DOWN_COMMAND,
  ListNode,
  mergeRegister,
  ParagraphNode,
  QuoteNode,
  type LexicalEditor,
} from '@kit/editor/extensions';

import { useDropSurface } from './drag-provider';
import type { Studio } from './model';
import { useStudioAccess } from './studio-access';
import { BlockHandle, Headers } from './writing-chrome';
import { WritingContext } from './writing-context';
import { bindKeys } from './writing-keys';
import { insertCommands, WritingMenu } from './writing-menu';
import { writingNodes } from './writing-nodes';
import { WritingPalette } from './writing-palette';
import { WritingPanels } from './writing-panels';
import { bindPointer } from './writing-pointer';
import { SelectionActions, TextTools } from './writing-selection';
import { createWritingSession } from './writing-session';

const prose =
  // The document's own rhythm.
  'min-h-[60vh] text-[15px] leading-7 [&_p]:relative [&_p]:my-2 [&_p]:min-h-7 [&_h1]:my-4 [&_h1]:text-3xl [&_h1]:tracking-tight [&_h2]:relative [&_h2]:mt-7 [&_h2]:mb-2 [&_h2]:text-2xl [&_h2]:leading-snug [&_h2]:font-semibold [&_h2]:tracking-tight [&_h3]:my-3 [&_:is(ul,ol)]:my-2 ' +
  // What an empty line can become, only where the caret or an empty box is.
  '[&_p[data-empty]]:before:text-muted-foreground/60 [&_p[data-empty]]:before:pointer-events-none [&_p[data-empty]]:before:absolute [&_p[data-empty]]:before:inset-x-0 [&_p[data-empty]]:before:truncate [&_p[data-empty][data-caret]]:before:content-["Write,_or_press_/_to_add"] [&_[data-section]>p[data-prompt][data-empty]:not([data-caret])]:before:content-["Write,_or_press_/"] ' +
  // An empty page says what to do, and an empty heading what it is.
  '[&_[data-page]:not(:has([data-block]:not(h1,h2,h3,[data-empty])))>p[data-prompt]]:before:content-["Write,_or_press_/_to_add"] [&_:is(h1,h2,h3)[data-empty]]:relative [&_:is(h1,h2,h3)[data-empty]]:before:text-muted-foreground/60 [&_:is(h1,h2,h3)[data-empty]]:before:pointer-events-none [&_:is(h1,h2,h3)[data-empty]]:before:absolute [&_:is(h1,h2,h3)[data-empty]]:before:content-["Heading"] ' +
  // Folded pages and sections keep only their header.
  '[&_[data-collapsed]>:not([data-chrome]:not([data-chrome=action]))]:hidden! ' +
  // The editor marks where a line could go beside a question.
  '[&_img[data-lexical-linebreak]]:hidden! ' +
  // Selected blocks are tinted. Nothing else draws a ring at the same time.
  '[&_[data-block]]:rounded-md [&_[data-selected]]:bg-indigo-500/10! [&_[data-selected]]:shadow-[0_0_0_6px_--alpha(var(--color-indigo-500)/10%)] [&_[data-section][data-selected]]:shadow-[0_0_0_1.5px_var(--color-indigo-500)] [&_[data-within]]:bg-indigo-500/10';

export default function WritingSurface({
  studio,
  scroller,
}: {
  studio: Studio;
  scroller: RefObject<HTMLElement | null>;
}) {
  const read = useStudioAccess(studio);
  const [session] = useState(() => createWritingSession(read));
  const [commands] = useState(() => () => insertCommands(session));
  const [palette, search] = useState(false);
  const [arranged, arrange] = useState(true);

  useDropSurface(scroller, { beside: arranged });

  // Questions draw after the editor. Their controls exist from here on.
  useEffect(() => session.resume(), [session]);
  useLayoutEffect(() => () => session.leave(), [session]);

  useEffect(() => {
    const open = (e: KeyboardEvent) => {
      if (
        !(e.metaKey || e.ctrlKey) ||
        e.shiftKey ||
        e.altKey ||
        e.key.toLowerCase() !== 'k'
      ) {
        return;
      }

      // With words selected the same keys make a link, inside one they edit it.
      const range = window.getSelection();
      const root = session.editor().getRootElement();
      const within = range?.anchorNode?.parentElement?.closest('a');

      if (document.activeElement === root && (!range?.isCollapsed || within)) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      session.track();
      search(true);
    };

    window.addEventListener('keydown', open, true);
    return () => window.removeEventListener('keydown', open, true);
  }, [session]);

  // Escape and a click beside the text leave nothing focused. Undo still means
  // this form, unless the author is in a field or a dialog.
  useEffect(() => {
    const travel = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      if (e.defaultPrevented || e.altKey || !(e.metaKey || e.ctrlKey)) {
        return;
      }

      if (key !== 'z' && (key !== 'y' || e.metaKey)) {
        return;
      }

      if (
        document.activeElement?.closest(
          'input,textarea,select,[contenteditable=true],[role=dialog],[role=alertdialog],[role=menu],[role=listbox]',
        )
      ) {
        return;
      }

      e.preventDefault();
      const { store } = session;

      if (key === 'y' || e.shiftKey) {
        store.redo();
      } else {
        store.undo();
      }
    };

    window.addEventListener('keydown', travel);
    return () => window.removeEventListener('keydown', travel);
  }, [session]);

  function register(editor: LexicalEditor) {
    const root = editor.getRootElement()!;
    const host = root.closest<HTMLElement>('[data-writing-host]')!;
    const view = root.closest<HTMLElement>('[data-writing-scroll]')!;

    return mergeRegister(
      session.bind(editor, host),
      bindKeys(session, host),
      bindPointer(session, host, view),
      editor.registerNodeTransform(ParagraphNode, session.$adopt),
      editor.registerNodeTransform(HeadingNode, session.$adopt),
      editor.registerNodeTransform(QuoteNode, session.$adopt),
      editor.registerNodeTransform(ListNode, session.$adopt),
      editor.registerNodeTransform(CodeNode, session.$adopt),
      // Keys typed in a question's own controls are not for the editor.
      editor.registerCommand(
        KEY_DOWN_COMMAND,
        (e) => e.target !== editor.getRootElement(),
        COMMAND_PRIORITY_CRITICAL,
      ),
    );
  }

  return (
    <WritingContext.Provider value={session}>
      <div
        data-writing-host=""
        data-stage=""
        data-reading={arranged ? undefined : ''}
        data-single={studio.definition.steps.length < 2 ? '' : undefined}
        tabIndex={-1}
        className="@container relative outline-none [&[data-reading]_[data-grid]]:block!"
      >
        <DocumentSurface
          label="Form"
          nodes={writingNodes}
          initialize={() => session.$fill()}
          register={register}
          tools={() => <TextTools />}
          className={prose + ' ps-7 @min-[640px]:px-12'}
        >
          <Headers />
          <BlockHandle />
          <WritingMenu commands={commands} />
          <WritingPanels />
        </DocumentSurface>
      </div>
      <SelectionActions />
      <button
        type="button"
        aria-label="Search this form"
        title="Search this form (⌘K)"
        className="bg-background text-muted-foreground hover:text-foreground hover:bg-muted absolute end-4 top-3 z-20 grid size-8 place-items-center rounded-md"
        onPointerDown={() => session.track()}
        onClick={() => search(true)}
      >
        <Search className="size-4" />
      </button>
      <WritingPalette
        open={palette}
        toggle={search}
        arranged={arranged}
        arrange={arrange}
      />
    </WritingContext.Provider>
  );
}
