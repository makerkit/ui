'use client';
import { CodeNode, CodeHighlightNode } from '@lexical/code-core';
import { HorizontalRuleExtension } from '@lexical/extension';
import { LinkExtension } from '@lexical/link';
import { ListExtension, CheckListExtension, ListNode } from '@lexical/list';
import { registerMarkdownShortcuts, type Transformer } from '@lexical/markdown';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { LexicalExtensionComposer } from '@lexical/react/LexicalExtensionComposer';
import { RichTextExtension } from '@lexical/rich-text';
import {
  configExtension,
  defineExtension,
  $getSelection,
  $isRangeSelection,
  type CreateEditorArgs,
  type LexicalEditor,
} from 'lexical';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { safeHref, type LinkPolicy } from './model';
import { ImageNode, MentionNode } from './nodes';
import { editorTheme } from './theme';
import { FloatingToolbar, LinkEditor } from './toolbar';
import { transforms } from './transforms';
import { typography } from './tree';
import type { EditorActions } from './types';

export type DocumentSurfaceProps = {
  label: string;
  /** The app's own block and container nodes. */
  nodes: NonNullable<CreateEditorArgs['nodes']>;
  /** Fill the root once. Later changes go through the editor. */
  initialize: () => void;
  /** Bind commands and listeners. Runs once per editor, returns the cleanup. */
  register: (editor: LexicalEditor) => () => void;
  /** Extra Markdown shortcuts, tried before the built-in ones. */
  shortcuts?: ReadonlyArray<Transformer>;
  links?: LinkPolicy;
  /** Tools beside the formatting buttons on a text selection. */
  tools?: (actions: EditorActions) => ReactNode;
  className?: string;
  children?: ReactNode;
};

/** The editor joins lists that touch. Here each belongs to its own block, and
 * joining two would show the content of one block in both. */
function keepListsApart(editor: LexicalEditor) {
  const { transforms } = editor.getRegisteredNode(ListNode);

  for (const transform of Array.from(transforms)) {
    transforms.delete(transform);

    transforms.add((node) => {
      transform(
        Object.create(node, { getNextSibling: { value: () => null } }) as never,
      );
    });
  }
}

/**
 * One editor over an app-owned tree of pages, sections and columns. Unlike
 * RichTextEditor it holds no document value, history or validation: the app
 * reads the nodes it needs and stays the owner of the content.
 */
export function DocumentSurface(p: DocumentSurfaceProps) {
  const [extension] = useState(() =>
    defineExtension({
      name: '@kit/editor/document',
      namespace: 'makerkit-editor-v1',
      dependencies: [
        RichTextExtension,
        ListExtension,
        CheckListExtension,
        HorizontalRuleExtension,
        configExtension(LinkExtension, {
          validateUrl: (url) => !!safeHref(url, p.links),
        }),
      ],
      nodes: [MentionNode, ImageNode, CodeNode, CodeHighlightNode, ...p.nodes],
      build: keepListsApart,
      $initialEditorState: p.initialize,
      theme: editorTheme,
    }),
  );

  return (
    <LexicalExtensionComposer extension={extension} contentEditable={null}>
      <Content {...p} />
    </LexicalExtensionComposer>
  );
}

function Content(p: DocumentSurfaceProps) {
  const [editor] = useLexicalComposerContext();
  const [link, open] = useState(false);
  const [held, hold] = useState(false);
  const live = useRef(p);

  useLayoutEffect(() => {
    live.current = p;
  });

  useLayoutEffect(() => live.current.register(editor), [editor]);

  useEffect(
    () =>
      registerMarkdownShortcuts(editor, [
        ...(live.current.shortcuts ?? []),
        ...transforms(false).filter(
          (t) => !('regExp' in t && t.regExp.test('---')),
        ),
      ]),
    [editor],
  );

  useEffect(() => {
    const root = editor.getRootElement();

    if (!root) {
      return;
    }

    const press = () => hold(true);
    const release = () => hold(false);
    root.addEventListener('pointerdown', press);
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);

    return () => {
      root.removeEventListener('pointerdown', press);
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
    };
  }, [editor]);

  const actions: EditorActions = {
    editor,
    openLink: () => open(true),
    insertText: (text) =>
      editor.update(() => {
        const selection = $getSelection();

        if ($isRangeSelection(selection)) {
          selection.insertText(text);
        }
      }),
  };

  return (
    <>
      <ContentEditable
        aria-label={p.label}
        aria-multiline
        className={typography + ' outline-none ' + (p.className ?? '')}
        onKeyDown={(e) => {
          if (
            (e.metaKey || e.ctrlKey) &&
            e.key.toLowerCase() === 'k' &&
            e.target === e.currentTarget &&
            (!window.getSelection()?.isCollapsed ||
              window.getSelection()?.anchorNode?.parentElement?.closest('a'))
          ) {
            e.preventDefault();
            e.stopPropagation();
            open(true);
          }
        }}
      />
      {p.children}
      <FloatingToolbar {...actions} held={held} t={(s) => s}>
        {p.tools?.(actions)}
      </FloatingToolbar>
      <LinkEditor
        editor={editor}
        open={link}
        setOpen={open}
        t={(s) => s}
        policy={p.links}
      />
    </>
  );
}
