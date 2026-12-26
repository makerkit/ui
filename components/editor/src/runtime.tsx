import { useEffect, useState } from "react";
import { defineExtension, configExtension } from "lexical";
import { HistoryExtension } from "@lexical/history";
import { RichTextExtension } from "@lexical/rich-text";
import { ListExtension, CheckListExtension } from "@lexical/list";
import { LinkExtension } from "@lexical/link";
import { HorizontalRuleExtension } from "@lexical/extension";
import { CodeExtension, CodeNode, CodeHighlightNode } from "@lexical/code-core";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { ImageContext, ImageNode, MentionNode } from "./nodes";
import { fromText, validateDocument, safeHref } from "./model";
import { Surface } from "./surface";
import type { SurfaceProps } from "./types";

export default function Runtime(p: SurfaceProps) {
  const [session] = useState(() => {
    const initial = p.value ?? p.defaultValue ?? fromText("");
    try {
      validateDocument(initial, p);
    } catch {
      return null;
    }
    const extension = defineExtension({
      name: "@kit/editor",
      namespace: "makerkit-editor-v1",
      dependencies: [
        RichTextExtension,
        HistoryExtension,
        ListExtension,
        CheckListExtension,
        HorizontalRuleExtension,
        configExtension(LinkExtension, { validateUrl: (url) => !!safeHref(url, p.links) }),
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
      theme: {
        text: {
          bold: "font-semibold",
          italic: "italic",
          underline: "underline",
          strikethrough: "line-through",
          underlineStrikethrough: "underline line-through",
          code: "rounded bg-muted px-1 font-mono text-[0.9em]",
          highlight: "bg-accent",
        },
        code: "block whitespace-pre-wrap bg-muted rounded p-3 font-mono",
        list: {
          checklist: "list-none!",
          listitemChecked:
            "relative line-through text-muted-foreground before:absolute before:-left-5 before:content-['☑']",
          listitemUnchecked: "relative before:absolute before:-left-5 before:content-['☐']",
        },
      },
    });
    return { initial, extension };
  });
  const [reset, restart] = useState(0);
  useEffect(() => {
    if (reset) p.onChange?.(session?.initial ?? fromText(""));
  }, [reset]);
  if (!session)
    return <div role="alert">{p.translate?.("Content unavailable") ?? "Content unavailable"}</div>;
  return (
    <ImageContext.Provider value={p.images?.resolve}>
      <LexicalExtensionComposer key={reset} extension={session.extension} contentEditable={null}>
        <Surface {...p} initial={session.initial} reset={() => restart((n) => n + 1)} />
      </LexicalExtensionComposer>
    </ImageContext.Provider>
  );
}
