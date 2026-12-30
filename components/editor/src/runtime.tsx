import { CodeExtension, CodeNode, CodeHighlightNode } from '@lexical/code-core';
import { HorizontalRuleExtension } from '@lexical/extension';
import { HistoryExtension } from '@lexical/history';
import { LinkExtension } from '@lexical/link';
import { ListExtension, CheckListExtension } from '@lexical/list';
import { LexicalExtensionComposer } from '@lexical/react/LexicalExtensionComposer';
import { RichTextExtension } from '@lexical/rich-text';
import { defineExtension, configExtension } from 'lexical';
import { useEffect, useState, useLayoutEffect, useRef } from 'react';

import { fromText, validateDocument, safeHref } from './model';
import { ImageContext, ImageNode, MentionNode } from './nodes';
import { Surface } from './surface';
import { editorTheme } from './theme';
import type { SurfaceProps } from './types';

export default function Runtime(p: SurfaceProps) {
  const [session] = useState(() => {
    const initial = p.value ?? p.defaultValue ?? fromText('');

    try {
      validateDocument(initial, p);
    } catch {
      return null;
    }

    const extension = defineExtension({
      name: '@kit/editor',
      namespace: 'makerkit-editor-v1',
      dependencies: [
        RichTextExtension,
        HistoryExtension,
        ListExtension,
        CheckListExtension,
        HorizontalRuleExtension,
        configExtension(LinkExtension, {
          validateUrl: (url) => !!safeHref(url, p.links),
        }),
        ...(p.codeBlocks ? [CodeExtension] : []),
        ...(p.extensions ?? []),
      ],
      nodes: [
        MentionNode,
        ImageNode,
        ...(p.codeBlocks ? [] : [CodeNode, CodeHighlightNode]),
        ...(p.nodes ?? []),
      ],
      editable: !p.disabled && !p.readOnly,
      $initialEditorState: JSON.stringify(initial.state),
      theme: editorTheme,
    });

    return { initial, extension };
  });

  const [reset, restart] = useState(0);

  const onReset = useRef(p.onChange);

  useLayoutEffect(() => {
    onReset.current = p.onChange;
  }, [p.onChange]);

  useEffect(() => {
    if (reset) {
      onReset.current?.(session?.initial ?? fromText(''));
    }
  }, [reset, session]);

  if (!session) {
    return (
      <div role="alert">
        {p.translate?.('Content unavailable') ?? 'Content unavailable'}
      </div>
    );
  }

  return (
    <ImageContext.Provider value={p.images?.resolve}>
      <LexicalExtensionComposer
        key={reset}
        extension={session.extension}
        contentEditable={null}
      >
        <Surface
          {...p}
          initial={session.initial}
          reset={() => restart((n) => n + 1)}
        />
      </LexicalExtensionComposer>
    </ImageContext.Provider>
  );
}
