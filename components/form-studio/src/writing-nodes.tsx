'use client';
import type { ReactNode } from 'react';

import {
  $getState,
  $isElementNode,
  $isParagraphNode,
  $setState,
  createState,
  DecoratorNode,
  ElementNode,
  setDOMUnmanaged,
  type ElementDOMSlot,
  type LexicalNode,
} from '@kit/editor/extensions';
import {
  blockStyle,
  columnWeights,
  type FormLayoutBlock as Block,
  type FormStyles,
} from '@kit/forms/model';

import type { BlockRef } from './contracts';
import { WritingBlock } from './writing-blocks';

// Paragraphs, headings and lists stay Lexical's own nodes. They carry the ID
// of their form block here, or none while a line is not part of the form yet.
const blockState = createState('block', {
  parse: (value) => (typeof value === 'string' ? value : ''),
});

export const $idOf = (node: LexicalNode) =>
  node instanceof BlockNode || node instanceof SectionNode
    ? node.__id
    : $getState(node, blockState);

export const $setId = (node: LexicalNode, id: string) =>
  $setState(node, blockState, id);

/** Controls that belong to the surface, not to the form or the clipboard. */
function chromeHost(name: string) {
  const el = document.createElement('div');
  el.contentEditable = 'false';
  el.dataset.chrome = name;
  setDOMUnmanaged(el, { captureSelection: true });
  return el;
}

abstract class Container extends ElementNode {
  isShadowRoot() {
    return true;
  }
  canIndent() {
    return false;
  }
  canInsertTab() {
    return false;
  }
  getDOMSlot(el: HTMLElement): ElementDOMSlot<HTMLElement> {
    return super.getDOMSlot(el).withAfter(el.firstElementChild);
  }
}

export class PageNode extends Container {
  getDOMSlot(el: HTMLElement) {
    return super
      .getDOMSlot(el)
      .withBefore(el.querySelector(':scope > [data-chrome=action]'));
  }
  __page: string;
  constructor(page = '', key?: string) {
    super(key);
    this.__page = page;
  }
  static getType() {
    return 'form-page';
  }
  static clone(node: PageNode) {
    return new PageNode(node.__page, node.__key);
  }
  static importJSON() {
    return new PageNode();
  }
  createDOM() {
    const el = document.createElement('section');
    el.dataset.page = this.__page;
    el.className = 'relative pb-10';
    const chrome = chromeHost('page');
    // The header is drawn a moment later. Its place is there from the start.
    chrome.className = 'min-h-14 in-data-single:min-h-6';
    el.append(chrome, chromeHost('action'));
    return el;
  }
  updateDOM() {
    return false;
  }
}

/** How a section looks while writing: its columns and whether it has a box. */
export type SectionLook = {
  columns?: readonly [desktop: string, tablet: string, mobile: string];
  row?: boolean;
  boxed?: boolean;
  column?: boolean;
};

export function sectionLook(
  block: Block,
  styles: FormStyles | undefined,
  inGrid: boolean,
): SectionLook {
  const sizes = (['desktop', 'tablet', 'mobile'] as const).map((size) =>
    blockStyle(block, size, styles),
  );

  const [style] = sizes as [(typeof sizes)[number]];
  const grid = !style.flow || style.flow === 'grid';

  return {
    ...(grid &&
      (style.columns ?? 1) > 1 && {
        columns: sizes.map((s) =>
          columnWeights(s)
            .map((w) => 'minmax(0,' + w + 'fr)')
            .join(' '),
        ) as unknown as readonly [string, string, string],
      }),
    ...(style.flow === 'row' && { row: true }),
    ...((style.fill || style.border || style.line || style.background) && {
      boxed: true,
    }),
    ...(inGrid && { column: true }),
  };
}

function dress(el: HTMLElement, look: SectionLook) {
  el.className = [
    'relative min-w-0 rounded-xl',
    // Its own padding is the space around the first and last block.
    !look.columns &&
      !look.row &&
      '[&>[data-chrome]+[data-block]]:mt-1 [&>[data-chrome]+img+[data-block]]:mt-1 [&>[data-block]:not(:has(~[data-block]))]:mb-1',
    look.column ? 'min-h-9' : 'my-5',
    look.boxed && !look.column && 'bg-muted/50 px-5 py-4',
    look.boxed && look.column && 'bg-muted/50 px-4 py-3',
    look.columns &&
      'grid items-start gap-x-9 gap-y-4 grid-cols-[var(--mobile)] @min-[448px]:grid-cols-[var(--tablet)] @min-[624px]:grid-cols-[var(--desktop)]',
    look.row &&
      'flex flex-col gap-x-9 gap-y-4 @min-[448px]:flex-row @min-[448px]:[&>[data-block]]:flex-1',
  ]
    .filter(Boolean)
    .join(' ');

  el.toggleAttribute('data-grid', !!look.columns || !!look.row);
  const [desktop, tablet, mobile] = look.columns ?? ['', '', ''];
  el.style.setProperty('--desktop', desktop);
  el.style.setProperty('--tablet', tablet);
  el.style.setProperty('--mobile', mobile);
}

export class SectionNode extends Container {
  __id: string;
  __look: SectionLook;
  constructor(id = '', look: SectionLook = {}, key?: string) {
    super(key);
    this.__id = id;
    this.__look = look;
  }
  static getType() {
    return 'form-section';
  }
  static clone(node: SectionNode) {
    return new SectionNode(node.__id, node.__look, node.__key);
  }
  static importJSON() {
    return new SectionNode();
  }
  setLook(look: SectionLook) {
    if (JSON.stringify(look) !== JSON.stringify(this.getLatest().__look)) {
      this.getWritable().__look = look;
    }
  }
  createDOM() {
    const el = document.createElement('div');
    el.dataset.block = this.__id;
    el.dataset.section = '';
    const chrome = chromeHost('section');
    // Outside the grid, where it takes no cell and moves nothing.
    chrome.className =
      'absolute inset-x-0 top-0 in-data-collapsed:static in-data-collapsed:col-span-full';

    el.append(chrome);
    dress(el, this.__look);
    return el;
  }
  updateDOM(before: SectionNode, el: HTMLElement) {
    if (before.__look !== this.__look) {
      dress(el, this.__look);
    }

    return false;
  }
}

export type LeafKind = 'question' | 'image' | 'divider' | 'spacer';

/** A question or an object. Only identity lives here, the view reads the
 * store, so an edit elsewhere never touches it. */
export class BlockNode extends DecoratorNode<ReactNode> {
  __page: string;
  __id: string;
  __kind: LeafKind;
  constructor(
    page = '',
    id = '',
    ...[kind = 'divider', key]: [kind?: LeafKind, key?: string]
  ) {
    super(key);
    this.__page = page;
    this.__id = id;
    this.__kind = kind;
  }
  static getType() {
    return 'form-leaf';
  }
  static clone(node: BlockNode) {
    return new BlockNode(node.__page, node.__id, node.__kind, node.__key);
  }
  static importJSON() {
    return new BlockNode();
  }
  createDOM() {
    const el = document.createElement('div');
    el.dataset.block = this.__id;
    el.dataset.leaf = this.__kind;

    el.className =
      this.__kind === 'question' ? 'relative my-6 min-w-0' : 'relative my-4';

    return el;
  }
  updateDOM() {
    return false;
  }
  isInline() {
    return false;
  }
  decorate() {
    return <WritingBlock page={this.__page} id={this.__id} />;
  }
}

export const writingNodes = [PageNode, SectionNode, BlockNode];

export type ContainerNode = PageNode | SectionNode;
export const $isContainer = (
  node: LexicalNode | null | undefined,
): node is ContainerNode =>
  node instanceof PageNode || node instanceof SectionNode;

/** The page, section or column child that holds `node`, or `node` itself. */
export function $lineOf(node: LexicalNode | null): LexicalNode | undefined {
  let current = node;

  while (current) {
    const parent: LexicalNode | null = current.getParent();

    if ($isContainer(parent)) {
      return current;
    }

    current = parent;
  }

  return;
}

export function $pageOf(node: LexicalNode | null): string {
  for (let n = node; n; n = n.getParent()) {
    if (n instanceof PageNode) {
      return n.__page;
    }
  }

  return '';
}

export function $refOf(node: LexicalNode): BlockRef | undefined {
  const id = $idOf(node);
  return id ? { page: $pageOf(node), id } : undefined;
}

export const $isEmptyLine = (node: LexicalNode | null | undefined) =>
  !!node &&
  $isParagraphNode(node) &&
  !node.getTextContent() &&
  node.getChildrenSize() === 0;

/** A block of rich text can span several nodes, such as a list and a line. */
export function $linesOf(node: LexicalNode): Array<LexicalNode> {
  const id = $idOf(node);

  if (!id || !$isElementNode(node) || $isContainer(node)) {
    return [node];
  }

  const lines = [node as LexicalNode];

  for (
    let n = node.getPreviousSibling();
    n && $idOf(n) === id;
    n = n.getPreviousSibling()
  ) {
    lines.unshift(n);
  }

  for (
    let n = node.getNextSibling();
    n && $idOf(n) === id;
    n = n.getNextSibling()
  ) {
    lines.push(n);
  }

  return lines;
}
