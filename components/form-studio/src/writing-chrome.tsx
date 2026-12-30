'use client';
import {
  ChevronDown,
  ChevronRight,
  Ellipsis,
  GripVertical,
  Plus,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { isColumns } from '@kit/forms/model';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@kit/ui/dropdown-menu';

import { findBlock } from './block-actions';
import { focusOf, type BlockRef } from './contracts';
import { useDragHandle, useDragState } from './drag-provider';
import { newPage, title, uid } from './model';
import { nameOf } from './names';
import { PageAction } from './writing-action';
import {
  useSessionRevision,
  useStoreValue,
  useWriting,
} from './writing-context';
import { linesFragment } from './writing-keys';

const refOf = (el: HTMLElement | null | undefined): BlockRef | undefined => {
  const page = el?.closest<HTMLElement>('[data-page]')?.dataset.page;
  return page && el?.dataset.block ? { page, id: el.dataset.block } : undefined;
};

/** One handle for the whole form. It follows the pointer or the caret, in the
 * margin beside the block, so nothing in the text moves to make room. */
export function BlockHandle() {
  const session = useWriting();
  const revision = useSessionRevision();
  const [hover, point] = useState<BlockRef>();
  const drag = useDragState();
  const bar = useRef<HTMLDivElement>(null);

  const focus = useStoreValue(({ selection }) => focusOf(selection));
  const at = hover ?? focus;
  const block = at && findBlock(session.studio(), at)?.block;

  useEffect(() => {
    const host = session.host();

    if (!host) {
      return;
    }

    const over = (e: PointerEvent) => {
      if (e.buttons || e.pointerType === 'touch') {
        return;
      }

      const target = e.target as HTMLElement;

      if (target.closest('[data-handle]')) {
        return;
      }

      const next = refOf(target.closest<HTMLElement>('[data-block]'));

      // The margin belongs to the block beside it.
      if (!next && target.closest('[data-page]')) {
        return;
      }

      point((now) =>
        now?.id === next?.id && now?.page === next?.page ? now : next,
      );
    };

    const away = () => point(undefined);

    // The pointer rests while the author types, so what it hovers can go.
    const typed = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      host.dataset.typing = '';
      away();
    };

    const moved = () => delete host.dataset.typing;
    host.addEventListener('pointermove', moved);
    host.addEventListener('pointermove', over);
    host.addEventListener('keydown', typed);
    host.addEventListener('pointerleave', away);

    return () => {
      host.removeEventListener('pointermove', over);
      host.removeEventListener('pointermove', moved);
      host.removeEventListener('keydown', typed);
      host.removeEventListener('pointerleave', away);
    };
  }, [session]);

  useLayoutEffect(() => {
    const el = bar.current;
    const host = session.host();
    const target = at && session.elementOf(at);

    if (!el || !host) {
      return;
    }

    const place = () => {
      if (!target?.isConnected || !target.getClientRects().length) {
        el.style.visibility = 'hidden';
        return;
      }

      const outer = host.getBoundingClientRect();
      const grip = el.lastElementChild as HTMLElement;
      const box = target.getBoundingClientRect();
      const text = target.querySelector('textarea') ?? target;
      const line = text.getBoundingClientRect();
      const style = getComputedStyle(text);

      const height = Math.min(
        parseFloat(style.lineHeight) || line.height,
        line.height,
      );

      // Containers show it at their corner, text beside its first line.
      const top =
        'section' in target.dataset
          ? box.top + 4
          : line.top + (height - grip.offsetHeight) / 2;

      Object.assign(el.style, {
        visibility: 'visible',
        left: Math.max(0, box.left - outer.left - el.offsetWidth - 2) + 'px',
        top: top - outer.top + 'px',
      });
    };

    place();
    const watch = new ResizeObserver(place);
    watch.observe(host);
    return () => watch.disconnect();
  }, [at, revision, session, block]);

  const label = at ? nameOf(session.store.get(), at.page, at.id) : '';

  return (
    <div
      ref={bar}
      data-chrome=""
      data-handle=""
      className={
        'absolute z-20 flex flex-col-reverse items-center transition-opacity duration-100 @min-[640px]:flex-row ' +
        (at && !drag.active ? '' : 'pointer-events-none opacity-0')
      }
      style={{ visibility: 'hidden' }}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Add below"
        title="Add below"
        className="text-muted-foreground/70 hover:text-foreground hover:bg-muted grid h-7 w-6 place-items-center rounded @min-[640px]:h-6 @min-[640px]:w-5"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (!at) {
            return;
          }

          const inside = block?.kind === 'group' && !block.children?.length;

          session.act((x) =>
            x.insert(
              linesFragment(session),
              inside ? { page: at.page, parent: at.id } : session.after(at),
            ),
          );

          session.slash();
        }}
      >
        <Plus className="size-4" />
      </button>
      {at && <Grip at={at} label={label} />}
    </div>
  );
}

function Grip({ at, label }: { at: BlockRef; label: string }) {
  const session = useWriting();

  const handle = useDragHandle(
    { blocks: [at], label },
    { studio: session.studio() },
  );

  return (
    <button
      type="button"
      {...handle}
      tabIndex={-1}
      aria-label={'Move or change ' + (label || 'block')}
      aria-haspopup="menu"
      className="text-muted-foreground/70 hover:text-foreground hover:bg-muted grid h-7 w-6 cursor-grab place-items-center rounded active:cursor-grabbing @min-[640px]:h-6 @min-[640px]:w-5"
      onClick={(e) => {
        const { selection } = session.store.get();

        const part =
          selection.type === 'blocks' &&
          selection.blocks.some((b) => b.page === at.page && b.id === at.id);

        if (!part) {
          session.selectBlocks(at.page, [at.id]);
        }

        session.show({ kind: 'block', at, anchor: e.currentTarget });
      }}
    >
      <GripVertical className="size-4" />
    </button>
  );
}

/** Page names and section folding, drawn into places the editor leaves alone. */
export function Headers() {
  const session = useWriting();
  useSessionRevision();
  const host = session.host();

  const pages = useStoreValue(({ definition }) =>
    definition.steps.map((step) => step.id),
  );

  if (!host) {
    return null;
  }

  return (
    <>
      {pages.flatMap((page, i) => {
        const el = host.querySelector(
          '[data-page="' + CSS.escape(page) + '"] > [data-chrome=page]',
        );

        const end = host.querySelector(
          '[data-page="' + CSS.escape(page) + '"] > [data-chrome=action]',
        );

        return [
          el &&
            pages.length > 1 &&
            createPortal(
              <PageHeader page={page} index={i} count={pages.length} />,
              el,
              page,
            ),
          end &&
            createPortal(<PageAction page={page} />, end, 'action:' + page),
        ];
      })}
      {[...host.querySelectorAll<HTMLElement>('[data-section]')].map((el) => {
        const ref = refOf(el);
        const slot = el.querySelector(':scope > [data-chrome=section]');

        return (
          ref &&
          slot &&
          createPortal(<SectionHeader at={ref} />, slot, ref.page + ref.id)
        );
      })}
    </>
  );
}

function PageHeader({
  page,
  index,
  count,
}: {
  page: string;
  index: number;
  count: number;
}) {
  const session = useWriting();
  const folded = session.folded({ page });

  const name = useStoreValue(({ definition }) => {
    const step = definition.steps.find((s) => s.id === page);
    return step ? title(step, definition) : '';
  });

  const s = session.studio();
  const pages = s.store.get().definition.steps.map((x) => x.id);

  const commit = (
    command: Parameters<typeof s.commit>[0]['commands'][number],
  ) => {
    session.store.flush();
    s.commit({ commands: [command] });
  };

  return (
    <div className="group/page text-muted-foreground flex h-14 items-center gap-3 pe-10 text-xs @min-[640px]:pe-0">
      <button
        type="button"
        tabIndex={-1}
        aria-expanded={!folded}
        className="hover:text-foreground relative flex min-w-0 items-center gap-2 rounded py-1"
        onClick={() => session.fold({ page })}
      >
        {folded ? (
          <ChevronRight className="absolute end-full me-1 size-3.5" />
        ) : (
          <ChevronDown className="absolute end-full me-1 size-3.5 opacity-0 group-hover/page:opacity-100 in-data-typing:opacity-0" />
        )}
        <span className="shrink-0">Page {index + 1}</span>
        {folded && <span className="text-foreground truncate">{name}</span>}
      </button>
      <span className="bg-border h-px flex-1" aria-hidden />
      <DropdownMenu>
        <DropdownMenuTrigger
          tabIndex={-1}
          aria-label={'Actions for page ' + (index + 1)}
          className="hover:text-foreground hover:bg-muted grid size-6 place-items-center rounded opacity-0 group-hover/page:opacity-100 focus-visible:opacity-100 in-data-typing:opacity-0 aria-expanded:opacity-100 pointer-coarse:opacity-100"
        >
          <Ellipsis className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem
            onClick={() => {
              const step = newPage(uid('page'), 'New page');
              const before = pages[index + 1];
              session.store.flush();

              s.commit({
                commands: [
                  { type: 'step.insert', step, ...(before && { before }) },
                ],
                selection: { type: 'page', page: step.id },
              });
            }}
          >
            Add page below
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() =>
              commit({
                type: 'step.copy',
                stepId: page,
                newStepId: uid('page'),
              })
            }
          >
            Duplicate
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!index}
            onClick={() =>
              commit({
                type: 'step.move',
                stepId: page,
                before: pages[index - 1]!,
              })
            }
          >
            Move up
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={index === count - 1}
            onClick={() => {
              const before = pages[index + 2];

              commit({
                type: 'step.move',
                stepId: page,
                ...(before && { before }),
              });
            }}
          >
            Move down
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={!index}
            onClick={() => {
              session.act((x) => x.mergePage(page, 'previous'));
            }}
          >
            Join with the page above
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={count === 1}
            onClick={() => commit({ type: 'step.remove', stepId: page })}
          >
            Delete page
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function SectionHeader({ at }: { at: BlockRef }) {
  const session = useWriting();
  const folded = session.folded(at);

  const view = useStoreValue((state) => {
    const parent = findBlock(session.studio(), at)?.parent;
    const { styles } = state.presentation.theme;

    return {
      name: nameOf(state, at.page, at.id),
      // A column folds with its row, and a row with the section around it.
      inner:
        !!parent &&
        (isColumns(parent, styles) || parent.children?.length === 1),
    };
  });

  if (!folded && view.inner) {
    return null;
  }

  return (
    <button
      type="button"
      tabIndex={-1}
      aria-expanded={!folded}
      aria-label={(folded ? 'Show ' : 'Collapse ') + view.name}
      title={folded ? 'Show' : 'Collapse'}
      className={
        folded
          ? 'text-muted-foreground hover:text-foreground flex w-full items-center gap-1.5 py-1 text-sm'
          : 'text-muted-foreground hover:text-foreground absolute end-1 top-1 z-10 grid size-6 place-items-center rounded opacity-0 focus-visible:opacity-100 in-data-typing:opacity-0! [[data-section]:hover>[data-chrome]>&]:opacity-100'
      }
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => session.fold(at)}
    >
      {folded ? (
        <ChevronRight className="size-3.5" />
      ) : (
        <ChevronDown className="size-3.5" />
      )}
      {folded && <span className="truncate">{view.name}</span>}
    </button>
  );
}
