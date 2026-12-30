// Cut, join and read formatted text. Offsets index into the text that
// `inspectDocument` reports: a line break and the gap between two paragraphs of
// one block count as one character, a mention as its visible label.
import {
  element,
  fromBlocks,
  fromText,
  inspectDocument,
  type EditorDocument,
  type NodeData,
} from '@kit/editor/model';

import { answerToken } from './labels';

const read = new WeakMap<
  EditorDocument,
  { text: string; empty: boolean; answers: Array<string> }
>();

/** Text, emptiness and referenced answers. Documents are never mutated. */
export function readText(doc: EditorDocument) {
  let value = read.get(doc);

  if (!value) {
    const { text, empty, mentions } = inspectDocument(doc);

    value = {
      text,
      empty,
      answers: mentions.flatMap((m) =>
        m.entityType === 'answer' ? [m.id] : [],
      ),
    };

    read.set(doc, value);
  }

  return value;
}

function joined(node: NodeData) {
  return node.type === 'root' || node.type === 'list';
}

function size(node: NodeData): number {
  if (node.type === 'linebreak') {
    return 1;
  }

  if (typeof node.text === 'string' && node.type !== 'image') {
    return node.text.length;
  }

  const children = node.children ?? [];
  let total = joined(node) ? Math.max(0, children.length - 1) : 0;

  for (const child of children) {
    total += size(child);
  }

  return total;
}

function divide(
  node: NodeData,
  offset: number,
): [Array<NodeData>, Array<NodeData>] {
  const left: Array<NodeData> = [];
  const right: Array<NodeData> = [];
  let rest = offset;

  for (const [i, child] of (node.children ?? []).entries()) {
    if (joined(node) && i) {
      rest--;
    }

    const length = size(child);

    if (rest <= 0) {
      right.push(child);
    } else if (rest >= length) {
      left.push(child);
    } else if (child.children) {
      const [a, b] = divide(child, rest);

      if (a.length) {
        left.push({ ...child, children: a });
      }

      if (b.length) {
        right.push({ ...child, children: b });
      }
    } else if (child.type === 'text' && typeof child.text === 'string') {
      left.push({ ...child, text: child.text.slice(0, rest) });
      right.push({ ...child, text: child.text.slice(rest) });
    } else {
      left.push(child);
    }

    rest -= length;
  }

  return [left, right];
}

export function cutText(doc: EditorDocument, offset: number) {
  const [left, right] = divide(doc.state.root as NodeData, offset);
  return [fromBlocks(left), fromBlocks(right)] as const;
}

export function sliceText(doc: EditorDocument, from: number, to: number) {
  const [head] = cutText(doc, to);
  return from ? cutText(head, from)[1] : head;
}

/** Join the last paragraph of one document with the first of another. */
export function joinText(a: EditorDocument, b: EditorDocument) {
  const left = [...((a.state.root as NodeData).children ?? [])];
  const right = [...((b.state.root as NodeData).children ?? [])];
  const last = left.at(-1);
  const first = right[0];

  const inline = (n?: NodeData) =>
    n?.type === 'paragraph' || n?.type === 'heading';

  if (last && first && inline(last) && inline(first)) {
    left[left.length - 1] = {
      ...last,
      children: [...(last.children ?? []), ...(first.children ?? [])],
    };

    right.shift();
  }

  return fromBlocks([...left, ...right]);
}

export function removeText(doc: EditorDocument, from: number, to: number) {
  return joinText(cutText(doc, from)[0], cutText(doc, to)[1]);
}

export function emptyText() {
  return fromText('');
}

/** An empty heading has no text yet, so its level lives in the document. */
export function emptyHeading() {
  return fromBlocks([element('heading', [], { tag: 'h2' })]);
}

export function isHeading(doc: EditorDocument) {
  const [first] = (doc.state.root as NodeData).children ?? [];
  return first?.type === 'heading';
}

/** Change paragraphs into a heading or back, keeping the formatting. */
export function retype(doc: EditorDocument, type: 'heading' | 'paragraph') {
  const children = (doc.state.root as NodeData).children ?? [];

  return fromBlocks(
    children.map((n) => {
      if (n.type !== 'heading' && n.type !== 'paragraph') {
        return n;
      }

      if (n.type === type || (type === 'heading' && n !== children[0])) {
        return n;
      }

      return element(
        type,
        n.children ?? [],
        type === 'heading' ? { tag: 'h2' } : {},
      );
    }),
  );
}

/** Formatted text as a question label, where only answer references survive. */
export function labelText(doc: EditorDocument): {
  label: string;
  formatted: boolean;
} {
  let formatted = false;

  function walk(n: NodeData): string {
    if (n.type === 'mention' && n.entityType === 'answer') {
      return answerToken(String(n.id));
    }

    if (n.type === 'linebreak') {
      return ' ';
    }

    if (typeof n.text === 'string') {
      if (n.format) {
        formatted = true;
      }

      return n.text;
    }

    if (['link', 'list', 'image', 'code', 'quote'].includes(n.type)) {
      formatted = true;
    }

    return (n.children ?? []).map(walk).join(joined(n) ? ' ' : '');
  }

  return {
    label: walk(doc.state.root as NodeData).trim(),
    formatted,
  };
}
