'use client';
import {
  ChevronLeft,
  ChevronRight,
  ListTree,
  SlidersHorizontal,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';

import { Sheet, SheetContent, SheetTitle } from '@kit/ui/sheet';

import { Artboards } from './artboards';
import { FormCanvas } from './canvas';
import { DesignInspector, type InspectorTab } from './design-inspector';
import { followPointer } from './handle';
import type { DesignLayout, Studio } from './model';
import { Navigator } from './outline';

/** Outline, canvas and inspector around one selection. */
export function DesignEditor({
  studio: s,
  surface,
  renderDesign,
  manage,
}: {
  studio: Studio;
  renderDesign?: DesignLayout | undefined;
  surface: RefObject<HTMLElement | null>;
  manage?: (() => void) | undefined;
}) {
  const [sheet, open] = useState<'outline' | 'inspector'>();
  const { selection } = s.store.get();
  const page = selection.type === 'page' && !selection.part;
  const [tab, change] = useState<InspectorTab>(page ? 'theme' : 'selection');
  const [wide, resize] = useState<number>();
  const { steps } = s.definition;
  const index = steps.indexOf(s.step);
  const shown = useRef(s.step.id);

  // Selecting something is asking about it. The theme stays a click away.
  const [previous, rememberSelection] = useState(selection);

  if (previous !== selection) {
    rememberSelection(selection);

    if (!page) {
      change('selection');
    }
  }

  useEffect(() => {
    if (shown.current === s.step.id) {
      return;
    }

    shown.current = s.step.id;

    if (page) {
      surface.current?.scrollTo({ top: 0 });
    }
  }, [s.step.id, page, surface]);

  const go = (delta: number) =>
    s.store.select({ type: 'page', page: steps[index + delta]!.id });

  const arrow =
    'hover:bg-card disabled:text-muted-foreground/50 grid size-7 place-items-center rounded-md';

  const pane =
    'bg-card hover:bg-muted flex h-8 items-center gap-1.5 rounded-lg border px-2 text-xs';

  const inspector = <DesignInspector studio={s} tab={tab} change={change} />;

  const outline = (
    <aside
      aria-label="Pages and blocks"
      className="relative row-span-2 hidden min-h-0 min-w-0 border-e @3xl:block"
    >
      <Navigator studio={s} manage={manage} close={() => {}} />
      <Divide wide={wide} change={resize} />
    </aside>
  );

  const canvas = (
    <Artboards
      studio={s}
      surface={surface}
      logic={s.logic}
      navigation={
        <div className="flex items-center gap-1">
          <button
            type="button"
            className={pane + ' @3xl:hidden'}
            aria-label="Pages and fields"
            onClick={() => open('outline')}
          >
            <ListTree className="size-4" />
          </button>
          <button
            type="button"
            className={arrow}
            disabled={!index}
            aria-label="Previous page"
            onClick={() => go(-1)}
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            title="Page settings"
            className="text-foreground/75 hover:text-foreground px-1 text-xs font-medium whitespace-nowrap tabular-nums"
            onClick={() => {
              s.store.select({ type: 'page', page: s.step.id });
              change('selection');
            }}
          >
            Page {index + 1} of {steps.length}
          </button>
          <button
            type="button"
            className={arrow}
            disabled={index + 1 === steps.length}
            aria-label="Next page"
            onClick={() => go(1)}
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      }
      inspector={
        <button
          type="button"
          className={pane + ' @5xl:hidden'}
          aria-label="Open inspector"
          onClick={() => open('inspector')}
        >
          <SlidersHorizontal className="size-4" />
        </button>
      }
    >
      <FormCanvas studio={s} key={s.step.id} />
    </Artboards>
  );

  const inspectorPane = (
    <aside
      aria-label="Inspector"
      className="col-start-3 row-span-2 row-start-1 hidden min-w-0 overflow-y-auto overscroll-contain border-s @5xl:block"
    >
      {inspector}
    </aside>
  );

  const gridProps = {
    className:
      'grid h-[var(--studio-height)] min-h-[28rem] min-w-0 grid-rows-[auto_minmax(0,1fr)] @3xl:grid-cols-[var(--outline,13.5rem)_minmax(0,1fr)] @5xl:grid-cols-[var(--outline,14rem)_minmax(0,1fr)_17rem] @6xl:grid-cols-[var(--outline,16rem)_minmax(0,1fr)_18.5rem]',
    style: wide ? ({ '--outline': wide + 'px' } as CSSProperties) : undefined,
  };

  const defaults = (
    <div {...gridProps}>
      {outline}
      {canvas}
      {inspectorPane}
    </div>
  );

  const layout = renderDesign?.(
    {
      studio: s,
      surface,
      gridProps,
      outline,
      canvas,
      inspector: inspectorPane,
    },
    defaults,
  );

  return (
    <>
      {layout === undefined ? defaults : layout}
      <Sheet
        open={!!sheet}
        onOpenChange={(value) => {
          if (!value) {
            open(undefined);
          }
        }}
      >
        <SheetContent
          side={sheet === 'outline' ? 'left' : 'right'}
          className="max-h-dvh gap-0 overflow-y-auto overscroll-contain"
        >
          <SheetTitle className="border-b px-4 py-4 text-sm">
            {sheet === 'outline' ? 'Pages and blocks' : 'Inspector'}
          </SheetTitle>
          {sheet === 'outline' ? (
            <Navigator
              studio={s}
              manage={manage}
              close={() => open(undefined)}
            />
          ) : (
            inspector
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

const narrow = 200;
const widest = 420;

/** Deep forms need a wider outline. Double-click goes back to the default. */
function Divide({
  wide,
  change,
}: {
  wide: number | undefined;
  change: (width: number | undefined) => void;
}) {
  const clamp = (n: number) => Math.max(narrow, Math.min(widest, n));

  const now = (el: HTMLElement) => el.parentElement!.offsetWidth;

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label="Outline width"
      aria-orientation="vertical"
      aria-valuemin={narrow}
      aria-valuemax={widest}
      aria-valuenow={wide ?? 224}
      className="absolute inset-y-0 -end-1 z-20 w-2 cursor-col-resize touch-none outline-none after:absolute after:inset-y-0 after:start-[3px] after:w-0.5 hover:after:bg-indigo-500/40 focus-visible:after:bg-indigo-500"
      onDoubleClick={() => change(undefined)}
      onKeyDown={(e) => {
        const step = { ArrowLeft: -16, ArrowRight: 16 }[e.key];

        if (!step) {
          return;
        }

        e.preventDefault();
        e.stopPropagation();
        change(clamp(now(e.currentTarget) + step));
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) {
          return;
        }

        const from = now(e.currentTarget);

        followPointer(
          e,
          ({ x }) => change(clamp(from + x)),
          (commit) => {
            if (!commit) {
              change(wide);
            }
          },
        );
      }}
    />
  );
}
