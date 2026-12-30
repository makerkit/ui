'use client';
import {
  AtSign,
  Columns2,
  Copy,
  Group,
  Repeat2,
  Trash2,
  type LucideIcon,
} from 'lucide-react';

import { act, type BlockAction } from './block-actions';
import { useStoreValue, useWriting } from './writing-context';

const actions: ReadonlyArray<readonly [BlockAction, string, LucideIcon]> = [
  ['section', 'Group in a section', Group],
  ['columns', 'Make columns', Columns2],
  ['duplicate', 'Duplicate', Copy],
  ['remove', 'Delete', Trash2],
];

/** What can be done with several blocks at once. One block has its handle. */
export function SelectionActions() {
  const session = useWriting();

  const count = useStoreValue(({ selection }) =>
    selection.type === 'blocks' ? selection.blocks.length : 0,
  );

  if (count < 2) {
    return null;
  }

  return (
    <div
      role="toolbar"
      aria-label="Selected blocks"
      className="bg-popover text-popover-foreground absolute bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border p-1 shadow-lg"
      // The selection and the keyboard stay where they are.
      onMouseDown={(e) => e.preventDefault()}
    >
      <span className="text-muted-foreground px-2 text-xs whitespace-nowrap">
        {count} selected
      </span>
      {actions.map(([action, label, Icon]) => (
        <button
          key={action}
          type="button"
          aria-label={label}
          title={label}
          className="hover:bg-muted grid size-8 place-items-center rounded-md"
          onClick={() => {
            session.store.flush();
            act(session.studio(), action, session.currentRefs());
          }}
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  );
}

/** Beside the formatting of selected words: what holds them, and what else
 * can follow them. */
export function TextTools() {
  const session = useWriting();

  const one = useStoreValue(
    ({ selection: s }) =>
      s.type === 'text' &&
      s.anchor.id === s.focus.id &&
      s.anchor.page === s.focus.page,
  );

  if (!one) {
    return null;
  }

  const style =
    'hover:bg-muted hover:text-foreground grid size-8 place-items-center rounded-md [&_svg]:size-4';

  return (
    <>
      <button
        type="button"
        aria-label="Turn into"
        title="Turn into…"
        className={style}
        onClick={(e) => {
          session.track();
          const [at] = session.currentRefs();
          const rect = e.currentTarget.getBoundingClientRect();
          // The button leaves with the selection, its place stays.
          const anchor = { getBoundingClientRect: () => rect };

          if (at) {
            session.show({ kind: 'type', at, anchor });
          }
        }}
      >
        <Repeat2 />
      </button>
      <button
        type="button"
        aria-label="Show an answer"
        title="Show an answer"
        className={style}
        onClick={() => session.slash('@')}
      >
        <AtSign />
      </button>
    </>
  );
}
