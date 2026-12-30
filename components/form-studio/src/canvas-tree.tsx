'use client';
import { useContext, type ReactNode } from 'react';

import { BlockFrame, FormBlockTree, type BlockDecoration } from '@kit/forms';
import { flattenBlocks, type FormLayoutBlock as Block } from '@kit/forms/model';

import { pathTo } from './block-actions';
import { blocks } from './contracts';
import { useDesign } from './design-context';
import { useDragHandle } from './drag-provider';
import { Editing, InlineWriter, RichBlock } from './editing';
import { InsertButton } from './insert-menu';
import { Mirror } from './mirror';
import type { Studio } from './model';
import { blockName } from './names';
import { isHeading } from './rich-text';
import { EMPTY } from './stage';
import { documentPage } from './studio-document';

/** The page drawn exactly as respondents see it. Nothing here takes up space:
 * outlines, handles and menus live in the overlay above it. */
export function CanvasTree({
  studio: s,
  render,
}: {
  studio: Studio;
  render: (index: number) => ReactNode;
}) {
  const { isolated } = useDesign();
  const page = documentPage(s.step, s.presentation);

  const focus =
    isolated?.page === s.step.id ? page.byId.get(isolated.id) : undefined;

  const shown =
    focus &&
    new Set(
      [
        ...pathTo(s, { page: s.step.id, id: focus.id }),
        ...flattenBlocks([focus]),
      ].map((b) => b.id),
    );

  const locked = new Set(
    page.all.flatMap((b) =>
      b.locked ? flattenBlocks(b.children ?? []).map((x) => x.id) : [],
    ),
  );

  return (
    <FormBlockTree
      roots={page.roots}
      index={page.index}
      render={render}
      decorate={({ block, content }: BlockDecoration) =>
        shown && !shown.has(block.id) ? null : (
          <CanvasBlock
            key={block.id}
            studio={s}
            block={block}
            inert={locked.has(block.id)}
          >
            {content}
          </CanvasBlock>
        )
      }
    />
  );
}

function wordsOf(s: Studio, block: Block) {
  if (block.kind === 'spacer' && block.rich) {
    return {
      type: isHeading(block.rich)
        ? ('heading' as const)
        : ('paragraph' as const),
      text: '',
    };
  }

  const page = documentPage(s.step, s.presentation);
  const index = page.index.get(block.id);
  const node = index === undefined ? undefined : page.layout[index];

  return index !== undefined && node && node.type !== 'field'
    ? { type: node.type, text: node.text, index }
    : undefined;
}

function CanvasBlock({
  studio: s,
  block,
  inert,
  children,
}: {
  studio: Studio;
  block: Block;
  /** A locked section holds it. */
  inert: boolean;
  children: ReactNode;
}) {
  const mirror = useContext(Mirror);
  const cursor = useContext(Editing)?.cursor;
  const page = s.step.id;
  const ref = { page, id: block.id };
  const name = blockName(s, page, block);
  // Text without words is stored as a space, but an author can still type
  // here. One editor draws both, so the caret survives the change.
  const words = !mirror && wordsOf(s, block);
  const fixed = block.locked && block.kind === 'slot' && !mirror;
  const cleared = words && block.kind === 'spacer';

  const plain = block.kind !== 'slot' && block.kind !== 'group' && !cleared;

  // Pictures, lines and spaces have nothing to click into, so any part of them
  // is a handle. A long press does the same for every block on touch screens.
  const drag = useDragHandle(
    { blocks: [ref], label: name },
    { studio: s, body: true },
  );

  const writer = !mirror && cursor?.at === block.id && (
    <InlineWriter studio={s} anchor={block} />
  );

  return (
    <BlockFrame
      block={cleared ? { ...block, kind: 'slot' } : block}
      editor={
        mirror
          ? {}
          : {
              inert,
              tabIndex: 0,
              className:
                'outline-none' +
                (plain && !block.locked
                  ? ' cursor-grab select-none [&_img]:pointer-events-none'
                  : ''),
              ...(block.locked && { title: 'Locked' }),
              ...(!block.locked && {
                ...(plain && { 'data-drag-source': '' }),
                onPointerDown(e) {
                  const el = e.target as HTMLElement;

                  if (el.closest('[data-block]') !== e.currentTarget) {
                    return;
                  }

                  const touch = e.pointerType === 'touch';

                  const editing = el.closest(
                    ':focus,:focus-within[data-editor]',
                  );

                  if (plain || (touch && !editing)) {
                    drag.onPointerDown(e);
                  }
                },
              }),
              onClick(e) {
                e.stopPropagation();

                if ((block.kind !== 'slot' && !cleared) || block.locked) {
                  s.store.select(blocks(page, [block.id]));
                }
              },
            }
      }
    >
      {cursor?.before && writer}
      {words && (
        <div inert={block.locked}>
          <RichBlock studio={s} node={block} {...words} />
        </div>
      )}
      {!words && fixed && <div inert>{children}</div>}
      {!words && !fixed && children}
      {!cursor?.before && writer}
      {block.kind === 'group' && !block.children?.length && (
        <div data-preview-empty="" className={EMPTY}>
          {!mirror && (
            <InsertButton
              studio={s}
              to={() => ({ page, parent: block.id })}
              label={'Add block to ' + name}
              className="hover:bg-muted text-muted-foreground hover:text-foreground grid size-8 place-items-center rounded-md"
            />
          )}
        </div>
      )}
    </BlockFrame>
  );
}
