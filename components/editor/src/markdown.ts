import { createEditor } from "lexical";
import { HorizontalRuleNode } from "@lexical/extension";
import { CodeNode, CodeHighlightNode } from "@lexical/code-core";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { ListNode, ListItemNode } from "@lexical/list";
import { LinkNode } from "@lexical/link";
import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
  type TextMatchTransformer,
} from "@lexical/markdown";
import { ImageNode, MentionNode } from "./nodes";
import { transforms } from "./transforms";
import { MAX_SOURCE, validateDocument, type EditorDocument } from "./model";

const image: TextMatchTransformer = {
  type: "text-match",
  dependencies: [ImageNode],
  regExp: /!\[([^\]]*)\]\(asset:([\w./-]+)\)$/,
  importRegExp: /!\[([^\]]*)\]\(asset:([\w./-]+)\)/,
  trigger: ")",
  export: (node) =>
    node instanceof ImageNode
      ? "![" + node.__asset.alt.replaceAll("]", "") + "](asset:" + node.__asset.id + ")"
      : null,
  replace(node, match) {
    node.replace(new ImageNode({ id: match[2]!, alt: match[1]! }));
  },
};
const transformers = [image, ...transforms(true)];
function engine() {
  return createEditor({
    nodes: [
      HorizontalRuleNode,
      CodeNode,
      CodeHighlightNode,
      HeadingNode,
      QuoteNode,
      ListNode,
      ListItemNode,
      LinkNode,
      ImageNode,
      MentionNode,
    ],
    onError(error) {
      throw error;
    },
  });
}
export function importMarkdown(markdown: string) {
  if (markdown.length > MAX_SOURCE) throw Error("Markdown too long");
  const editor = engine();
  editor.update(() => $convertFromMarkdownString(markdown, transformers), { discrete: true });
  return validateDocument({ version: 1, state: editor.getEditorState().toJSON() });
}
export function exportMarkdown(doc: EditorDocument) {
  const editor = engine();
  editor.setEditorState(editor.parseEditorState(validateDocument(doc).state));
  return editor.read(() => $convertToMarkdownString(transformers));
}
