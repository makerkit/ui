// Between form blocks and editor nodes: serialization, character offsets and
// the in-place reconciliation that keeps the caret and the DOM alive.
import {
  $createParagraphNode,
  $isElementNode,
  $isLineBreakNode,
  $isListNode,
  $isTextNode,
  $parseSerializedNode,
  type LexicalNode,
  type PointType,
} from '@kit/editor/extensions';
import {
  element,
  fromBlocks,
  fromText,
  inspectDocument,
  textNode,
  type EditorDocument,
  type NodeData,
} from '@kit/editor/model';
import {
  isColumns,
  type FormLayoutBlock as Block,
  type LayoutNode,
} from '@kit/forms/model';

import type { StudioState } from './store';
import { documentPage } from './studio-document';
import {
  $idOf,
  $isContainer,
  $isEmptyLine,
  $linesOf,
  $setId,
  BlockNode,
  PageNode,
  SectionNode,
  sectionLook,
  type ContainerNode,
  type LeafKind,
} from './writing-nodes';

export const isText = (block: Block) =>
  !block.field &&
  (block.kind === 'slot' || (block.kind === 'spacer' && !!block.rich));

function linesOf(block: Block, copy: LayoutNode | undefined): Array<NodeData> {
  const text = copy && copy.type !== 'field' ? copy : undefined;
  const heading = text?.type === 'heading';

  if (block.rich) {
    const [first, ...rest] = block.rich.state.root.children as Array<NodeData>;

    return first?.type === 'paragraph' && heading
      ? [element('heading', first.children ?? [], { tag: 'h2' }), ...rest]
      : [first ?? element('paragraph', []), ...rest];
  }

  const children = (text?.text ?? '')
    .split('\n')
    .flatMap((line, i): Array<NodeData> => [
      ...(i ? [{ type: 'linebreak', version: 1 }] : []),
      ...(line ? [textNode(line)] : []),
    ]);

  return [
    element(
      heading ? 'heading' : 'paragraph',
      children,
      heading ? { tag: 'h2' } : {},
    ),
  ];
}

function $serialize(node: LexicalNode): NodeData {
  const { $: _, ...data } = node.exportJSON() as unknown as NodeData;

  return {
    ...data,
    ...($isElementNode(node) && {
      children: node.getChildren().map($serialize),
    }),
  } as NodeData;
}

export type WrittenText = {
  rich: EditorDocument;
  text: string;
  type: 'heading' | 'paragraph';
  /** The words are complete, their formatting could not be stored. */
  plain?: boolean;
};

export function $readText(node: LexicalNode): WrittenText {
  const lines = $linesOf(node);
  const data = lines.map($serialize);
  const type = data[0]?.type === 'heading' ? 'heading' : 'paragraph';

  const read = (rich: EditorDocument) => {
    const { empty, text } = inspectDocument(rich);
    return { rich, text: empty ? '' : text, type } as const;
  };

  try {
    return read(fromBlocks(data));
  } catch {
    // A format that forms cannot store must never cost the words.
    const words = lines.map((line) =>
      element(
        type,
        [textNode(line.getTextContent().slice(0, 5000))],
        type === 'heading' ? { tag: 'h2' } : {},
      ),
    );

    return { ...read(fromBlocks(words)), plain: true };
  }
}

const gap = (node: LexicalNode) => ($isListNode(node) ? 1 : 0);

function $length(node: LexicalNode): number {
  if ($isTextNode(node)) {
    return node.getTextContentSize();
  }

  if ($isLineBreakNode(node)) {
    return 1;
  }

  if (!$isElementNode(node)) {
    return 0;
  }

  const children = node.getChildren();

  return (
    children.reduce((n, child) => n + $length(child), 0) +
    gap(node) * Math.max(0, children.length - 1)
  );
}

export const $textLength = (node: LexicalNode) =>
  $linesOf(node).reduce((n, line, i) => n + $length(line) + (i ? 1 : 0), 0);

/** Characters of the block's rendered text before an editor point. */
export function $offsetOf(line: LexicalNode, point: PointType): number {
  function find(node: LexicalNode): number | undefined {
    if (node.getKey() === point.key) {
      if (point.type === 'text' || !$isElementNode(node)) {
        return point.offset;
      }

      return node
        .getChildren()
        .slice(0, point.offset)
        .reduce((n, child) => n + $length(child) + gap(node), 0);
    }

    if (!$isElementNode(node)) {
      return;
    }

    let before = 0;

    for (const child of node.getChildren()) {
      const inside = find(child);

      if (inside !== undefined) {
        return before + inside;
      }

      before += $length(child) + gap(node);
    }

    return;
  }

  let total = 0;

  for (const node of $linesOf(line)) {
    const inside = find(node);

    if (inside !== undefined) {
      return total + inside;
    }

    total += $length(node) + 1;
  }

  return Math.max(0, total - 1);
}

/** The editor point at a character offset of the block's rendered text. */
export function $setPoint(point: PointType, line: LexicalNode, offset: number) {
  let left = offset;

  function visit(node: LexicalNode): boolean {
    if ($isTextNode(node)) {
      const size = node.getTextContentSize();

      if (left <= size) {
        point.set(node.getKey(), left, 'text');
        return true;
      }

      left -= size;
      return false;
    }

    if (!$isElementNode(node)) {
      left -= $length(node);
      return false;
    }

    const children = node.getChildren();

    for (const [i, child] of children.entries()) {
      const isBreak = $isLineBreakNode(child);
      const next = children[i + 1];

      // Between a break and the end of the line there is no text to hold it.
      if (isBreak && left === 0) {
        point.set(node.getKey(), i, 'element');
        return true;
      }

      if (visit(child)) {
        return true;
      }

      if (next) {
        left -= gap(node);
      }

      if (isBreak && left === 0 && !$isTextNode(next)) {
        point.set(node.getKey(), i + 1, 'element');
        return true;
      }
    }

    if (left > 0 || children.length) {
      return false;
    }

    point.set(node.getKey(), 0, 'element');
    return true;
  }

  const nodes = $linesOf(line);

  for (const [i, node] of nodes.entries()) {
    if (i) {
      left -= 1;
    }

    if (visit(node)) {
      return;
    }
  }

  const last = nodes.at(-1)!;
  const end = $isElementNode(last) ? last.getLastDescendant() : null;

  if ($isTextNode(end)) {
    point.set(end.getKey(), end.getTextContentSize(), 'text');
  } else if ($isElementNode(last)) {
    point.set(last.getKey(), last.getChildrenSize(), 'element');
  }
}

export type Mirror = ReturnType<typeof createMirror>;

/** Remembers what each block looked like when both sides last agreed. */
export function createMirror() {
  const seen = new Map<string, string>();
  const drawn = new Map<string, { step: unknown; blocks: unknown }>();
  const key = (page: string, id: string) => page + '\n' + id;

  function $sync(
    state: Pick<StudioState, 'definition' | 'presentation'>,
    root: ContainerRoot,
  ) {
    const { definition, presentation } = state;
    const pages = new Map<string, PageNode>();

    for (const node of root.getChildren()) {
      if (node instanceof PageNode) {
        pages.set(node.__page, node);
      } else {
        node.remove();
      }
    }

    const wanted = definition.steps.map((step) => {
      const page = pages.get(step.id) ?? new PageNode(step.id);
      const last = drawn.get(step.id);
      const blocks = presentation.layouts?.[step.id];

      if (
        !pages.has(step.id) ||
        last?.step !== step ||
        last.blocks !== blocks
      ) {
        $syncPage(page, documentPage(step, presentation));
      }

      drawn.set(step.id, { step, blocks });
      pages.delete(step.id);
      return page;
    });

    for (const [id, page] of pages) {
      page.remove();
      drawn.delete(id);
    }

    $arrange(root, wanted);

    function $syncPage(node: PageNode, page: ReturnType<typeof documentPage>) {
      const known = new Map<string, Array<LexicalNode>>();

      const collect = (parent: ContainerNode) => {
        for (const child of parent.getChildren()) {
          const id = $idOf(child);

          if (id) {
            known.set(id, [...(known.get(id) ?? []), child]);
          }

          if ($isContainer(child)) {
            collect(child);
          }
        }
      };

      collect(node);

      const fill = (
        parent: ContainerNode,
        blocks: ReadonlyArray<Block>,
        inGrid: boolean,
      ) => {
        const children = blocks.flatMap((block): Array<LexicalNode> => {
          const [old] = known.get(block.id) ?? [];

          if (block.kind === 'group') {
            const look = sectionLook(block, presentation.theme.styles, inGrid);

            const section =
              old instanceof SectionNode
                ? old
                : new SectionNode(block.id, look);

            section.setLook(look);

            fill(
              section,
              block.children ?? [],
              isColumns(block, presentation.theme.styles),
            );

            return [section];
          }

          if (!isText(block)) {
            const kind: LeafKind = block.field
              ? 'question'
              : (block.kind as LeafKind);

            return [
              old instanceof BlockNode && old.__kind === kind
                ? old
                : new BlockNode(node.__page, block.id, kind),
            ];
          }

          return $text({
            page: node.__page,
            block,
            copy: page.layout[page.index.get(block.id) ?? -1],
            old: known.get(block.id),
          });
        });

        const line = parent
          .getChildren()
          .find((child) => $isEmptyLine(child) && !$idOf(child));

        // An empty section needs somewhere to write, and so does the page end.
        if (!children.length || parent instanceof PageNode) {
          children.push(line ?? $createParagraphNode());
        }

        $arrange(parent, children);
      };

      fill(node, page.roots, false);
    }
  }

  function $text({
    page,
    block,
    copy,
    old = [],
  }: {
    page: string;
    block: Block;
    copy: LayoutNode | undefined;
    old?: Array<LexicalNode> | undefined;
  }) {
    const lines = linesOf(block, copy);
    const stamp = JSON.stringify(lines);
    const id = key(page, block.id);

    if (old.length && seen.get(id) === stamp) {
      return old;
    }

    seen.set(id, stamp);

    let nodes: Array<LexicalNode>;

    try {
      nodes = lines.map((line) => $parseSerializedNode(line));
    } catch {
      const text = copy && copy.type !== 'field' ? copy.text : '';

      nodes = (fromText(text).state.root.children as Array<NodeData>).map(
        (line) => $parseSerializedNode(line),
      );
    }

    return nodes.map((next, i) => {
      const current = old[i];

      if (
        current &&
        $isElementNode(current) &&
        $isElementNode(next) &&
        current.getType() === next.getType() &&
        !$isListNode(current) &&
        (next as { __tag?: string }).__tag ===
          (current as { __tag?: string }).__tag
      ) {
        current.splice(0, current.getChildrenSize(), next.getChildren());
        return current;
      }

      $setId(next, block.id);
      return next;
    });
  }

  return {
    $sync,
    /** The document now holds exactly what the editor shows. */
    agree(page: string, id: string, rich: EditorDocument) {
      seen.set(key(page, id), JSON.stringify(rich.state.root.children));
    },
  };
}

type ContainerRoot = {
  getChildren(): Array<LexicalNode>;
  getChildAtIndex(i: number): LexicalNode | null;
  append(...nodes: Array<LexicalNode>): unknown;
};

/** Reorder in place. Nodes that stay keep their key, DOM and caret. */
function $arrange(parent: ContainerRoot, wanted: Array<LexicalNode>) {
  for (const [i, node] of wanted.entries()) {
    const current = parent.getChildAtIndex(i);

    if (current?.is(node)) {
      continue;
    }

    if (current) {
      current.insertBefore(node, false);
    } else {
      parent.append(node);
    }
  }

  for (const child of parent.getChildren().slice(wanted.length)) {
    child.remove(true);
  }
}
