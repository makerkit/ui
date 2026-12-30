import {
  $addUpdateTag,
  $getNodeByKey,
  $isDecoratorNode,
  $isTextNode,
  $setSelection,
  type LexicalNode,
} from '@kit/editor/extensions';

import { findBlock } from './block-actions';
import type { BlockRef, Destination, DocumentSelection } from './contracts';
import { uid } from './model';
import { documentPage } from './studio-document';
import {
  $idOf,
  $isContainer,
  $isEmptyLine,
  $pageOf,
  $setId,
  PageNode,
} from './writing-nodes';
import { createWritingState, TAG, left } from './writing-state';

export function createViewport(shared: ReturnType<typeof createWritingState>) {
  const { draftState, studio, live, changed } = shared;
  const { store, fresh, collapsed, nodes } = draftState;

  /** The menu closed. A slash that a button typed goes with it, and one that
   * the author typed is theirs to keep. */
  function unslash(chosen = false, searched = false) {
    const at = draftState.opened;
    draftState.opened = undefined;

    if (!at || chosen) {
      return;
    }

    live().update(
      () => {
        const node = $getNodeByKey(at.key);

        if (!$isTextNode(node)) {
          return;
        }

        const typed = node.getTextContent().slice(at.at);

        if (typed === '/' || (searched && /^\/\S*$/.test(typed))) {
          node.spliceText(at.at, typed.length, '');
        }
      },
      { discrete: true, tag: 'skip-dom-selection' },
    );
  }

  /** Before anything is taken off the page, or its height changes first. */
  function leave() {
    unslash();
    store.flush();
    left.set(store, store.get().selection);
    // The author has not seen the page in place yet, so what is known stays.
    if (draftState.settling) {
      return;
    }

    const at = capture();

    if (at) {
      store.scroll.set('writing', at);
    }
  }

  /** Whole blocks have no caret, so the surface itself holds the keyboard. */
  function park() {
    const editing = live();

    editing.update(
      () => {
        $addUpdateTag(TAG);
        $setSelection(null);
      },
      { discrete: true },
    );

    draftState.host?.focus({ preventScroll: true });
    window.getSelection()?.removeAllRanges();
  }

  const elementOf = (ref: BlockRef) =>
    draftState.host?.querySelector<HTMLElement>(
      '[data-page="' +
        CSS.escape(ref.page) +
        '"] [data-block="' +
        CSS.escape(ref.id) +
        '"]',
    ) ?? undefined;

  function reveal(selection: DocumentSelection) {
    let target: Element | undefined;

    if (selection.type === 'text') {
      target = elementOf(selection.focus);
    }

    if (selection.type === 'blocks') {
      target = elementOf(selection.blocks[0]);
    }

    if (selection.type === 'page') {
      target =
        draftState.host?.querySelector(
          '[data-page="' +
            CSS.escape(selection.page) +
            '"]' +
            (selection.part ? ' textarea[data-part=action]' : ''),
        ) ?? undefined;
    }

    const view = scroller();

    if (!target || !view) {
      return;
    }

    const outer = view.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    const top = outer.top + 72;
    const bottom = outer.bottom - 96;

    if (rect.top >= top && rect.top <= bottom - 24) {
      return;
    }

    view.scrollTop += rect.top - (rect.top < top ? top : bottom - 120);
  }

  const scroller = () =>
    draftState.host?.closest<HTMLElement>('[data-writing-scroll]');

  /** The first visible block and how far it is from the top. */
  function capture() {
    const view = scroller();

    if (!view || !draftState.host) {
      return;
    }

    const { top } = view.getBoundingClientRect();

    for (const el of draftState.host.querySelectorAll<HTMLElement>(
      '[data-block]',
    )) {
      if ('section' in el.dataset) {
        continue;
      }

      const rect = el.getBoundingClientRect();

      if (rect.bottom <= top || !rect.height) {
        continue;
      }

      const page = el.closest<HTMLElement>('[data-page]')?.dataset.page;

      if (!page) {
        return;
      }

      return { page, id: el.dataset.block!, offset: rect.top - top };
    }

    return;
  }

  function restore({ offset, ...ref }: BlockRef & { offset: number }) {
    const view = scroller();
    const el = elementOf(ref);

    if (!view || !el) {
      return;
    }

    view.scrollTop +=
      el.getBoundingClientRect().top -
      view.getBoundingClientRect().top -
      offset;
  }

  // --- Whole blocks --------------------------------------------------------

  /** Selection is an attribute, so choosing a block renders nothing. */
  function paint() {
    if (!draftState.host) {
      return;
    }

    const { selection } = store.get();
    const chosen = selection.type === 'blocks' ? selection.blocks : [];
    const next = new Set(chosen.map(elementOf));

    for (const el of draftState.host.querySelectorAll('[data-selected]')) {
      if (!next.has(el as HTMLElement)) {
        el.removeAttribute('data-selected');
      }
    }

    for (const el of next) {
      el?.setAttribute('data-selected', '');
    }

    // A text range highlights words. Questions inside it need their own sign.
    const covered = new Set(
      selection.type === 'text' ? currentRefs().map(elementOf) : [],
    );

    for (const el of draftState.host.querySelectorAll<HTMLElement>(
      '[data-leaf]',
    )) {
      el.toggleAttribute('data-within', covered.size > 1 && covered.has(el));
    }

    for (const el of draftState.host.querySelectorAll<HTMLElement>(
      '[data-collapsed]',
    )) {
      if (!collapsed.has(foldKey(el))) {
        delete el.dataset.collapsed;
      }
    }

    if (collapsed.size) {
      for (const el of draftState.host.querySelectorAll<HTMLElement>(
        '[data-page],[data-section]',
      )) {
        if (collapsed.has(foldKey(el))) {
          el.dataset.collapsed = '';
        }
      }
    }
  }

  const foldKey = (el: HTMLElement) =>
    el.dataset.block
      ? el.closest<HTMLElement>('[data-page]')?.dataset.page +
        '\n' +
        el.dataset.block
      : el.dataset.page + '\n';

  function fold(ref: { page: string; id?: string }, closed?: boolean) {
    const key = ref.page + '\n' + (ref.id ?? '');
    const close = closed ?? !collapsed.has(key);

    if (close) {
      collapsed.add(key);
    } else {
      collapsed.delete(key);
    }

    paint();
    changed();
  }

  /** Never leave the caret inside something folded away. */
  function expand(selection: DocumentSelection) {
    if (!collapsed.size) {
      return;
    }

    let refs: ReadonlyArray<BlockRef> = [];

    if (selection.type === 'text') {
      refs = [selection.focus];
    }

    if (selection.type === 'blocks') {
      refs = selection.blocks;
    }

    for (const ref of refs) {
      if (collapsed.has(ref.page + '\n')) {
        fold({ page: ref.page }, false);
      }

      for (
        let parent = findBlock(studio(), ref)?.parent;
        parent;
        parent = findBlock(studio(), { page: ref.page, id: parent.id })?.parent
      ) {
        if (collapsed.has(ref.page + '\n' + parent.id)) {
          fold({ page: ref.page, id: parent.id }, false);
        }
      }
    }
  }

  /** Every leaf from one block to another, across containers and pages. */
  function between(a: BlockRef, b: BlockRef): ReadonlyArray<BlockRef> {
    if (a.page === b.page && a.id === b.id) {
      return [a];
    }

    const { definition, presentation } = store.get();

    const order = definition.steps.flatMap((step) =>
      documentPage(step, presentation)
        .all.filter((x) => x.kind !== 'group' || !x.children?.length)
        .map((x) => ({ page: step.id, id: x.id })),
    );

    const at = (ref: BlockRef) =>
      order.findIndex((x) => x.page === ref.page && x.id === ref.id);

    const [from, to] = [at(a), at(b)].sort((x, y) => x - y) as [number, number];
    return from < 0 ? [] : order.slice(from, to + 1);
  }

  function currentRefs(): ReadonlyArray<BlockRef> {
    const { selection } = store.get();

    if (selection.type === 'blocks') {
      return selection.blocks;
    }

    if (selection.type !== 'text') {
      return [];
    }

    const { anchor, focus } = selection;

    return between(
      { page: anchor.page, id: anchor.id },
      { page: focus.page, id: focus.id },
    );
  }

  function after(ref: BlockRef): Destination {
    const found = findBlock(studio(), ref);
    const before = found?.siblings[found.index + 1]?.id;

    return {
      page: ref.page,
      parent: found?.parent?.id ?? null,
      ...(before && { before }),
    };
  }

  function $adopt(line: LexicalNode) {
    const parent = line.getParent();

    if (!$isContainer(parent) || $isDecoratorNode(line)) {
      return;
    }

    const page = $pageOf(line);
    const own = $idOf(line);
    const before = line.getPreviousSibling();
    const next = line.getNextSibling();

    const beside = (id: string) =>
      (!!before && $idOf(before) === id) || (!!next && $idOf(next) === id);

    if (own) {
      const key = nodes.get(page + '\n' + own);

      if (!key || key === line.getKey() || beside(own)) {
        return;
      }
      // A pasted copy still carries the ID of the line it was taken from.
      if (!$getNodeByKey(key)?.isAttached()) {
        return;
      }
    } else {
      // The waiting line of a page or an empty container is not a block yet.
      const waits =
        parent.getChildrenSize() === 1 || (parent instanceof PageNode && !next);

      if (waits && $isEmptyLine(line)) {
        return;
      }

      const id = before ? $idOf(before) : '';

      // Text split inside one block stays that block.
      if (id && next && id === $idOf(next)) {
        $setId(line, id);
        return;
      }

      // Markdown and the format buttons swap the node and forget whose it was.
      const place = line.getIndexWithinParent();

      const was = live()
        .getEditorState()
        .read(() => {
          const old = $getNodeByKey(parent.getKey());
          const child = $isContainer(old) && old.getChildAtIndex(place);
          return child ? { id: $idOf(child), key: child.getKey() } : undefined;
        });

      if (was?.id && !$getNodeByKey(was.key)?.isAttached() && !beside(was.id)) {
        $setId(line, was.id);
        return;
      }
    }

    const id = uid('text');
    fresh.add(id);
    $setId(line, id);
  }

  return {
    unslash,
    leave,
    park,
    elementOf,
    reveal,
    scroller,
    capture,
    restore,
    paint,
    fold,
    expand,
    between,
    currentRefs,
    after,
    $adopt,
  };
}
