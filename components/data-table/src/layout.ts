import { useLayoutEffect, useRef, useState } from 'react';
export function offsets(
  widths: Array<number>,
  left: number,
  { right, viewport }: { right: number; viewport: number },
) {
  const end = widths.length - right;

  const used = widths.reduce(
    (sum, w, i) => (i < left || i >= end ? sum + w : sum),
    0,
  );

  if (used > viewport - 120) {
    return [];
  }

  let start = 0,
    finish = 0;

  const result: Array<number> = [];

  for (let i = 0; i < left; i++) {
    result[i] = start;
    start += widths[i] ?? 0;
  }

  for (let i = widths.length - 1; i >= end; i--) {
    result[i] = finish;
    finish += widths[i] ?? 0;
  }

  return result;
}
export function useLayout(
  left: number,
  right: number,
  {
    signature,
    trailing = 0,
  }: { signature: string; trailing?: number | undefined },
) {
  const root = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);

  useLayoutEffect(() => {
    const el = root.current;

    if (!el) {
      return;
    }

    const columns = Array.from(
      el.querySelectorAll(':scope > table > colgroup > col'),
    );

    const actions = trailing ? columns.pop() : undefined;
    let rightLimit = 0;
    let pinsFit = false;

    function updateShadows() {
      if (!el) {
        return;
      }

      const x = el.scrollLeft;
      const scrolled = pinsFit && x > 0;

      el.style.setProperty(
        '--pin-left-shadow',
        scrolled && left ? '5px 0 9px -6px rgb(0 0 0 / 22%)' : 'none',
      );

      el.style.setProperty(
        '--pin-right-shadow',
        scrolled && right && x < rightLimit
          ? '-5px 0 9px -6px rgb(0 0 0 / 22%)'
          : 'none',
      );
    }

    function measure() {
      if (!el) {
        return;
      }

      const width = el.clientWidth;
      setNarrow(width < 680);

      if (!columns.length || !(left + right)) {
        return;
      }

      const positions = offsets(
        columns.map((c) => c.getBoundingClientRect().width),
        left,
        { right, viewport: width },
      );

      pinsFit = positions.length > 0;
      // The right pin stops overlapping content before the trailing actions scroll into view.
      rightLimit =
        el.scrollWidth - width - (actions?.getBoundingClientRect().width ?? 0);

      updateShadows();

      columns.forEach((_, i) =>
        el.style.setProperty(
          '--pin-' + i,
          positions[i] === undefined ? 'auto' : positions[i] + 'px',
        ),
      );
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);

    if (left + right) {
      columns.forEach((c) => observer.observe(c));
    }

    if (columns.length && (left || right)) {
      el.addEventListener('scroll', updateShadows, { passive: true });
    }

    return () => {
      el.removeEventListener('scroll', updateShadows);
      observer.disconnect();
    };
  }, [left, right, signature, narrow, trailing]);

  return { root, narrow };
}
