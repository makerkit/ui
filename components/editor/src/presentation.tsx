import { createElement, Fragment, type ReactNode } from 'react';

import type { Asset, EditorDocument, EntityReference, NodeData } from './model';
import {
  tree,
  typography,
  mentionClass,
  type Presentation,
  type Tree,
} from './tree';

export type RichTextProps = Presentation & {
  value: EditorDocument;
  className?: string;
  fallback?: ReactNode;
  summary?: ReactNode;
  renderMention?: (ref: EntityReference) => ReactNode;
  renderImage?: (asset: Asset) => ReactNode;
  renderNode?: (node: NodeData) => ReactNode;
};
export function RichText(p: RichTextProps) {
  function render(node: Tree): ReactNode {
    if (typeof node === 'string') {
      return node;
    }

    if (node.mention && p.renderMention) {
      return p.renderMention(node.mention);
    }

    if (node.asset && p.renderImage) {
      return p.renderImage(node.asset);
    }

    if (node.custom && p.renderNode) {
      return p.renderNode(node.custom);
    }

    const contents = node.children.map((item, i) => (
      <Fragment key={i}>{render(item)}</Fragment>
    ));

    return createElement(
      node.tag,
      {
        ...node.attrs,
        ...(node.mention ? { className: mentionClass } : {}),
        ...(node.tag === 'img' ? { loading: 'lazy' } : {}),
      },
      node.tag === 'img' || node.tag === 'br' || node.tag === 'hr'
        ? undefined
        : contents,
    );
  }

  let nodes: Array<Tree>;

  try {
    nodes = tree(p.value, p);
  } catch {
    return <>{p.fallback ?? 'Content unavailable'}</>;
  }

  const content = (
    <div
      data-slot="rich-text"
      className={
        typography +
        ' space-y-2 text-sm whitespace-pre-wrap ' +
        (p.className ?? '')
      }
    >
      {nodes.map((n, i) => (
        <Fragment key={i}>{render(n)}</Fragment>
      ))}
    </div>
  );

  return p.summary ? (
    <details>
      <summary className="cursor-pointer">{p.summary}</summary>
      {content}
    </details>
  ) : (
    content
  );
}
