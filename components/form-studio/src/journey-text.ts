// Offsets and edits for text typed directly on a screen. A line break counts
// as one character, a mention as its visible label.
import {
  fromBlocks,
  fromText,
  inspectDocument,
  type EditorDocument,
  type NodeData,
} from '@kit/editor/model';

import type { DocumentSelection, Part, ScreenId } from './contracts';

/** One editable text on a screen and the selection that points into it. */
export type Spot = {
  key: string;
  select: (anchor: number, focus: number) => DocumentSelection;
};

const textKey = (page: string, id: string, part: Part) =>
  JSON.stringify([page, id, part]);

export const blockSpot = (page: string, id: string, part: Part): Spot => ({
  key: textKey(page, id, part),
  select: (anchor, focus) => ({
    type: 'text',
    anchor: { page, id, part, offset: anchor },
    focus: { page, id, part, offset: focus },
  }),
});

export const actionSpot = (page: string, screen: string): Spot => ({
  key: 'action:' + screen,
  select: (_, offset) => ({
    type: 'page',
    page,
    part: 'action',
    screen,
    offset,
  }),
});

export const screenSpot = (
  screen: ScreenId,
  part: 'title' | 'text' | 'action',
): Spot => ({
  key: 'screen:' + screen + ':' + part,
  select: (anchor, offset) => ({
    type: 'screen',
    screen,
    part,
    offset,
    ...(anchor !== offset && { anchor }),
  }),
});

/** Where the caret goes for a selection, whichever mode created it. */
export function caretOf(
  selection: DocumentSelection,
): { key: string; anchor: number; focus: number } | undefined {
  if (selection.type === 'text') {
    const { page, id, part, offset } = selection.focus;

    if (selection.focus.field && selection.focus.field.length > 1) {
      return;
    }

    const same =
      selection.anchor.page === page &&
      selection.anchor.id === id &&
      selection.anchor.part === part;

    return {
      key: textKey(page, id, part),
      anchor: same ? selection.anchor.offset : offset,
      focus: offset,
    };
  }

  if (selection.type === 'blocks' || selection.offset === undefined) {
    return;
  }

  const { offset } = selection;

  if (selection.type === 'screen') {
    return (
      selection.part && {
        key: 'screen:' + selection.screen + ':' + selection.part,
        anchor: selection.anchor ?? offset,
        focus: offset,
      }
    );
  }

  return selection.screen
    ? { key: 'action:' + selection.screen, anchor: offset, focus: offset }
    : undefined;
}

/** An answer shown in a text. It counts as what the document stores for it,
 * whatever name it shows. */
const chips = '[data-token]';

const tokenOf = (node: Node | null) =>
  node instanceof HTMLElement ? node.dataset.token : undefined;

function measure(node: ParentNode & Node) {
  const extra = [...node.querySelectorAll<HTMLElement>(chips)].reduce(
    (n, el) => n + el.dataset.token!.length - (el.textContent ?? '').length,
    0,
  );

  const breaks = [...node.querySelectorAll('br')].filter(
    (br) =>
      !(br.parentElement?.tagName === 'P' && !br.parentElement.textContent),
  ).length;

  return (
    (node.textContent ?? '').length +
    extra +
    breaks +
    Math.max(0, node.querySelectorAll('p').length - 1)
  );
}

export function offsetIn(root: HTMLElement, node: Node, offset: number) {
  if (!root.contains(node)) {
    return 0;
  }

  const range = document.createRange();
  range.setStart(root, 0);
  range.setEnd(node, offset);
  return measure(range.cloneContents());
}

/** The length of a text in the same units as its offsets. */
export const lengthOf = (root: HTMLElement) =>
  offsetIn(root, root, root.childNodes.length);

/** Where an answer is, for a range that touches or borders one. Answers are
 * only ever removed as a whole. */
export function aroundChips(
  root: HTMLElement,
  from: number,
  { to, backward }: { to: number; backward: boolean },
) {
  let start = from;
  let end = to;

  for (const chip of root.querySelectorAll<HTMLElement>(chips)) {
    const parent = chip.parentNode!;
    const at = [...parent.childNodes].indexOf(chip);
    const a = offsetIn(root, parent, at);
    const b = a + chip.dataset.token!.length;
    const beside = from === to && (backward ? b === from : a === from);

    if (beside || (a < to && b > from)) {
      start = Math.min(start, a);
      end = Math.max(end, b);
    }
  }

  return { from: start, to: end };
}

/** What the document stores for a text without formatting. */
export function rawText(root: Node): string {
  return [...root.childNodes]
    .map((n) => tokenOf(n) ?? (n instanceof Text ? n.data : rawText(n)))
    .join('');
}

/** What the author sees, with the same length rules as the offsets. */
export function visibleText(root: Node): string {
  let text = '';

  for (const node of root.childNodes) {
    if (node.nodeName === 'P' && node.previousSibling) {
      text += '\n';
    }

    const token = tokenOf(node);

    if (token !== undefined) {
      text += token;
    } else if (node.nodeName === 'BR') {
      text += root.childNodes.length > 1 ? '\n' : '';
    } else if (node instanceof Text) {
      text += node.data;
    } else {
      text += visibleText(node);
    }
  }

  return text;
}

export function placeCaret(root: HTMLElement, anchor: number, focus: number) {
  function locate(target: number): [Node, number] {
    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
      (node) =>
        node.parentElement?.closest(chips)
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    );

    let left = target;
    let last: [Node, number] = [root, 0];
    let paragraphs = 0;

    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const token = tokenOf(node);

      if (token !== undefined) {
        const parent = node.parentNode!;
        const at = [...parent.childNodes].indexOf(node as ChildNode);

        if (left <= 0) {
          return [parent, at];
        }

        left = Math.max(0, left - token.length);
        last = [parent, at + 1];
      } else if (node instanceof Text) {
        if (left <= node.length) {
          return [node, left];
        }

        left -= node.length;
        last = [node, node.length];
      } else if (node.nodeName === 'P') {
        if (paragraphs++ && left-- <= 0) {
          return last;
        }

        last = [node, 0];
      } else if (node.nodeName === 'BR' && node.parentNode?.textContent) {
        if (left <= 0) {
          return last;
        }

        left--;
        const at = [...node.parentNode.childNodes].indexOf(node as ChildNode);
        last = [node.parentNode, at + 1];
      }
    }

    return last;
  }

  window.getSelection()?.setBaseAndExtent(...locate(anchor), ...locate(focus));
}

/** The single replaced range between two versions of a text. */
export function difference(before: string, after: string) {
  let from = 0;

  while (
    from < before.length &&
    from < after.length &&
    before[from] === after[from]
  ) {
    from++;
  }

  let to = before.length;
  let end = after.length;

  while (to > from && end > from && before[to - 1] === after[end - 1]) {
    to--;
    end--;
  }

  return { from, to, insert: after.slice(from, end) };
}

const plainNode = (fromText('x').state.root as NodeData).children![0]!
  .children![0]!;

/** An earlier answer inside formatted text. */
export const answerNode = (id: string, label: string): NodeData => ({
  ...plainNode,
  type: 'mention',
  mode: 'token',
  text: '@' + label,
  id,
  label,
  entityType: 'answer',
  trigger: '@',
});

const written = (value: unknown) =>
  typeof value === 'string' ? value.length : 0;

/** Replace a range and keep every format, link and mention around it. */
export function spliceDocument(
  doc: EditorDocument,
  from: number,
  { to, insert }: { to: number; insert: string | NodeData },
): EditorDocument {
  let position = 0;
  let placed = !insert;

  const lines = (node: NodeData, text: string): Array<NodeData> =>
    text
      .split('\n')
      .flatMap((line, i) => [
        ...(i ? [{ type: 'linebreak', version: 1 } as NodeData] : []),
        ...(line ? [{ ...node, text: line }] : []),
      ]);

  const added = () =>
    typeof insert === 'string' ? lines(plainNode, insert) : [insert];

  function edit(nodes: ReadonlyArray<NodeData>): Array<NodeData> {
    const result: Array<NodeData> = [];

    for (const node of nodes) {
      if (node.children) {
        const children = edit(node.children);

        if (children.length) {
          result.push({ ...node, children });
        }

        continue;
      }

      const text = typeof node.text === 'string' ? node.text : undefined;
      let length = text?.length ?? 0;

      if (node.type === 'linebreak') {
        length = 1;
      }

      if (node.type === 'mention') {
        length = written(node.trigger) + written(node.label);
      }

      const start = position;
      const end = (position += length);

      if (node.type === 'text' && text !== undefined) {
        const cut = (n: number) => Math.max(0, Math.min(length, n - start));
        let next = text.slice(0, cut(from));

        const here = !placed && from >= start && from <= end;

        if (here) {
          placed = true;
        }

        if (here && typeof insert !== 'string') {
          result.push(...lines(node, next), insert);
          next = '';
        } else if (here && typeof insert === 'string') {
          next += insert;
        }

        result.push(...lines(node, next + text.slice(cut(to))));
        continue;
      }

      if (!placed && from === start) {
        result.push(...added());
        placed = true;
      }

      if (!(length && start < to && end > from)) {
        result.push(node);
      }
    }

    return result;
  }

  const blocks: Array<NodeData> = [];

  for (const [i, block] of (
    (doc.state.root as NodeData).children ?? []
  ).entries()) {
    const joined = i > 0 && position >= from && position < to;

    if (i > 0) {
      position++;
    }

    const children = edit(block.children ?? []);

    if (!placed && from <= position) {
      children.push(...added());
      placed = true;
    }

    const last = blocks.at(-1);

    if (joined && last?.children) {
      blocks[blocks.length - 1] = {
        ...last,
        children: [...last.children, ...children],
      };
    } else {
      blocks.push(block.children ? { ...block, children } : block);
    }
  }

  return fromBlocks(blocks);
}

export function plainText(doc: EditorDocument) {
  const { text, empty } = inspectDocument(doc);
  return empty ? '' : text;
}
