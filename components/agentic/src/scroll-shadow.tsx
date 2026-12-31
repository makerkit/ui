'use client';

import {
  useEffect,
  useImperativeHandle,
  useRef,
  type ComponentPropsWithRef,
} from 'react';

export interface ScrollShadowProps extends ComponentPropsWithRef<'div'> {
  /** Size the outer frame. The ref and other HTML attributes target the scrollable viewport. */
  className?: string;
  viewportClassName?: string;
  contentClassName?: string;
  /** Runs before measuring the edges, for example to keep a log pinned to its end. */
  onViewportResize?: (viewport: HTMLDivElement) => void;
}

function measure(viewport: HTMLDivElement) {
  const remaining = viewport.scrollHeight - viewport.clientHeight;
  const overflows = viewport.clientHeight > 0 && remaining > 1;

  viewport.toggleAttribute(
    'data-overflow-top',
    overflows && viewport.scrollTop > 1,
  );

  viewport.toggleAttribute(
    'data-overflow-bottom',
    overflows && remaining - viewport.scrollTop > 1,
  );
}

/** Show the edges of content hidden above or below an independently scrolling viewport. */
export function ScrollShadow({
  ref,
  children,
  className = '',
  viewportClassName = '',
  contentClassName = '',
  onViewportResize,
  onScroll,
  ...props
}: ScrollShadowProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => viewport.current!, []);

  useEffect(() => {
    const node = viewport.current;
    const body = content.current;

    if (!node || !body) {
      return;
    }

    function resize() {
      if (node) {
        onViewportResize?.(node);
        measure(node);
      }
    }

    resize();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', resize);
      return () => window.removeEventListener('resize', resize);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(node);
    observer.observe(body);
    return () => observer.disconnect();
  }, [onViewportResize]);

  const shade =
    'pointer-events-none absolute inset-x-0 h-[var(--scroll-shadow-size,14px)] max-h-1/2 from-black/10 via-black/3 to-transparent opacity-0 motion-safe:transition-opacity dark:from-black/35 dark:via-black/10 ';

  return (
    <div
      data-slot="scroll-shadow"
      className={'relative flex min-h-0 min-w-0 flex-col ' + className}
    >
      <div
        {...props}
        ref={viewport}
        className={
          'peer/viewport min-h-0 min-w-0 grow overflow-auto ' +
          viewportClassName
        }
        onScroll={(event) => {
          onScroll?.(event);
          measure(event.currentTarget);
        }}
      >
        <div ref={content} className={'flow-root min-w-0 ' + contentClassName}>
          {children}
        </div>
      </div>
      <div
        data-slot="scroll-shadow-top"
        aria-hidden
        className={
          shade +
          'top-0 bg-linear-to-b peer-data-overflow-top/viewport:opacity-100'
        }
      />
      <div
        data-slot="scroll-shadow-bottom"
        aria-hidden
        className={
          shade +
          'bottom-0 bg-linear-to-t peer-data-overflow-bottom/viewport:opacity-100'
        }
      />
    </div>
  );
}
