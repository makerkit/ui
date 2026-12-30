'use client';
import { lazy, Suspense, useRef, type RefObject } from 'react';

import { DragProvider } from './drag-provider';
import type { Studio } from './model';

const WritingSurface = lazy(() => import('./writing-surface'));

/** The whole form as one document. */
export function WritingView({
  studio,
  surface,
}: {
  studio: Studio;
  surface?: RefObject<HTMLElement | null>;
}) {
  const own = useRef<HTMLElement>(null);
  const scroller = surface ?? own;

  return (
    <DragProvider studio={studio}>
      <div
        className="relative h-[var(--studio-height)] min-h-96"
        data-writing=""
      >
        <section
          aria-label="Writing surface"
          ref={scroller}
          data-writing-scroll=""
          className="h-full scroll-py-20 overflow-y-auto overscroll-contain px-3 pb-32"
        >
          <article className="mx-auto max-w-[46rem]">
            <Suspense
              fallback={
                <div role="status" className="text-muted-foreground p-8">
                  Opening document…
                </div>
              }
            >
              <WritingSurface studio={studio} scroller={scroller} />
            </Suspense>
          </article>
        </section>
      </div>
    </DragProvider>
  );
}
