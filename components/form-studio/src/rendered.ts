// What the canvas shows where an author set nothing. The host's own styles
// decide that, so it is read from the page instead of guessed.
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

export type Rendered = {
  color?: string | undefined;
  fill?: string | undefined;
  border?: string | undefined;
  size: number;
  weight: number;
  line: number;
  radius: number;
  height: number;
  padding: number;
};

let pen: CanvasRenderingContext2D | null | undefined;

/** A CSS color as #rrggbb over what is behind it, or nothing if see-through. */
function toHex(color: string, behind: ReadonlyArray<string>) {
  pen ??= Object.assign(document.createElement('canvas'), {
    width: 1,
    height: 1,
  }).getContext('2d', { willReadFrequently: true });

  if (!pen) {
    return;
  }

  const draw = (value: string) => {
    pen!.fillStyle = value;
    pen!.fillRect(0, 0, 1, 1);
    return pen!.getImageData(0, 0, 1, 1).data;
  };

  pen.clearRect(0, 0, 1, 1);

  if (draw(color)[3]! < 8) {
    return;
  }

  behind.forEach(draw);
  const [r = 0, g = 0, b = 0] = draw(color);

  return '#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('');
}

/** Backgrounds from the page down to this element's parent. */
function backdrop(el: Element) {
  const colors: Array<string> = [];

  for (let up = el.parentElement; up; up = up.parentElement) {
    colors.unshift(getComputedStyle(up).backgroundColor);
  }

  return ['white', ...colors];
}

function read(el: Element): Rendered {
  const css = getComputedStyle(el);
  const px = (value: string) => Math.round(parseFloat(value)) || 0;
  const line = px(css.borderTopWidth);
  const behind = backdrop(el);
  const own = [...behind, css.backgroundColor];

  return {
    color: toHex(css.color, own),
    fill: toHex(css.backgroundColor, behind),
    border: line ? toHex(css.borderTopColor, own) : undefined,
    size: px(css.fontSize),
    weight: px(css.fontWeight),
    line,
    radius: px(css.borderTopLeftRadius),
    height: px(css.minHeight),
    padding: px(css.paddingLeft),
  };
}

/** Computed values of one element on the board being edited. */
export function useRendered(selector: string): Rendered | undefined {
  const [found, set] = useState<Rendered>();

  const refresh = useCallback(() => {
    const el = document.querySelector('[data-stage]')?.querySelector(selector);

    const next = el ? read(el) : undefined;
    set((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, [selector]);

  useLayoutEffect(() => {
    const frame = requestAnimationFrame(refresh);
    return () => cancelAnimationFrame(frame);
  });

  useEffect(() => {
    const stage = document.querySelector('[data-stage]');
    const observer = new ResizeObserver(refresh);

    if (stage) {
      observer.observe(stage);
    }
    // A color can still be on its way when the edit is drawn.
    document.addEventListener('transitionend', refresh);

    return () => {
      observer.disconnect();
      document.removeEventListener('transitionend', refresh);
    };
  }, [refresh]);

  return found;
}
