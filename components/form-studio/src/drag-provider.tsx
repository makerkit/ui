'use client';
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  useRef,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';

import { FormCopy, FormFieldRenderer, FormSurface } from '@kit/forms';
import { flattenBlocks, type FormSize } from '@kit/forms/model';

import type { BlockRef } from './contracts';
import {
  createDragSession,
  type DragContent,
  type DragSession,
  type DragState,
  type Surface,
} from './drag-session';
import type { FragmentData } from './fragments';
import { plainLabel } from './labels';
import type { Studio } from './model';
import { outermost, structureOf } from './plan';
import { useStudioAccess } from './studio-access';

export { outermost, structureOf };

const Context = createContext<DragSession | null>(null);
const idle: DragState = { active: false, keys: false, message: '' };
const never = () => () => {};

export function DragProvider({
  studio,
  children,
}: {
  studio: Studio;
  children: ReactNode;
}) {
  const read = useStudioAccess(studio);
  const { stamp, stamps } = useStamps();

  const [session] = useState(() =>
    createDragSession({
      studio: read,
      structure: () => structureOf(read()),
      flush: (run) => flushSync(run),
      stamps,
    }),
  );

  useEffect(() => () => session.cancel(), [session]);

  const state = useSyncExternalStore(
    session.subscribe,
    session.get,
    session.get,
  );

  return (
    <Context.Provider value={session}>
      {children}
      <div aria-live="assertive" className="sr-only">
        {state.message}
      </div>
      {state.content && (
        <div
          ref={stamp}
          inert
          aria-hidden
          className="pointer-events-none fixed top-0 left-[-200vw] w-[40rem]"
        >
          <Stamp studio={studio} content={state.content} />
        </div>
      )}
    </Context.Provider>
  );
}

/** New content drawn once with the respondent's own controls. */
function Stamp({
  studio: s,
  content,
}: {
  studio: Studio;
  content: FragmentData;
}) {
  return (
    <FormSurface theme={s.presentation.theme}>
      {flattenBlocks(content.blocks).map((block) => {
        if (block.kind === 'group') {
          return null;
        }

        const copy = content.copy[block.id];
        const field = content.fields.find((f) => f.id === block.field);

        return (
          <div key={block.id} data-stamp={block.id} className="min-w-0">
            {field && (
              <FormFieldRenderer
                node={{
                  type: 'field',
                  path: [field.id],
                  field,
                  required: 'required' in field && !!field.required,
                  ...('options' in field && { options: field.options }),
                }}
                context={{
                  ...s.samples,
                  label: (text) => plainLabel(s.definition, text),
                  prefix: 'stamp',
                  disabled: false,
                  issues: [],
                  session: null,
                  appearance: content.appearance,
                }}
              />
            )}
            {copy && copy.type !== 'field' && (
              <FormCopy block={block} type={copy.type} text={copy.text} />
            )}
            {block.kind === 'divider' && <hr className="border-border" />}
            {block.kind === 'spacer' && <div style={{ height: 24 }} />}
            {block.kind === 'image' && (
              <div className="bg-muted rounded-xl" style={{ height: 160 }} />
            )}
          </div>
        );
      })}
    </FormSurface>
  );
}

export function useDragState() {
  const session = useContext(Context);

  return useSyncExternalStore(
    session?.subscribe ?? never,
    session?.get ?? (() => idle),
    () => idle,
  );
}

/** Register a scroll container whose pages accept blocks. */
export function useDropSurface(
  ref: RefObject<HTMLElement | null>,
  options: { beside?: boolean; preview?: Surface['preview']; size?: FormSize },
) {
  const session = useContext(Context);
  const latest = useRef(options);

  useLayoutEffect(() => {
    latest.current = options;
  });

  const { beside = false, preview = 'live' } = options;

  useEffect(() => {
    const element = ref.current;

    if (!session || !element) {
      return;
    }

    return session.surface({
      element,
      beside,
      preview,
      size: () => latest.current.size ?? 'desktop',
    });
  }, [session, ref, beside, preview]);
}

export type DragItem =
  | { blocks: ReadonlyArray<BlockRef>; label: string }
  | { content: () => FragmentData; label: string }
  | { page: string; label: string };

/** Props for whatever starts a drag. A press without movement still clicks. */
export function useDragHandle(
  item: DragItem,
  { studio, body = false }: { studio?: Studio; body?: boolean } = {},
) {
  const session = useContext(Context);

  const content = (): DragContent | undefined => {
    if ('page' in item) {
      return { type: 'page', page: item.page };
    }

    if ('content' in item) {
      return { type: 'new', content: item.content() };
    }

    const state = studio?.store.get();

    if (!state) {
      return { type: 'blocks', blocks: item.blocks };
    }

    const { selection } = state;

    const refs =
      selection.type === 'blocks' &&
      item.blocks.every((b) =>
        selection.blocks.some((r) => r.page === b.page && r.id === b.id),
      )
        ? selection.blocks
        : item.blocks;

    const list = outermost(state, refs);
    return list.length ? { type: 'blocks', blocks: list } : undefined;
  };

  const source = { label: item.label, content };

  return {
    ...(!body && {
      'data-drag-handle': '',
      style: { touchAction: 'none' as const },
    }),
    'data-drag-source': '',
    onPointerDown(e: PointerEvent<HTMLElement>) {
      session?.press(source, e.nativeEvent, e.currentTarget);
    },
    ...(!body && {
      onKeyDown(e: KeyboardEvent<HTMLElement>) {
        if (e.key !== ' ' || e.nativeEvent.isComposing) {
          return;
        }

        e.preventDefault();
        e.stopPropagation();
        session?.pickUp(source, e.currentTarget);
      },
      onKeyUp(e: KeyboardEvent<HTMLElement>) {
        if (e.key === ' ') {
          e.preventDefault();
        }
      },
    }),
  };
}

function useStamps() {
  const stamp = useRef<HTMLDivElement>(null);

  return {
    stamp,
    stamps: () =>
      new Map(
        [
          ...(stamp.current?.querySelectorAll<HTMLElement>('[data-stamp]') ??
            []),
        ].map((el) => [el.dataset.stamp!, el]),
      ),
  };
}
