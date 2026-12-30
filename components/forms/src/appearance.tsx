'use client';
import { memo, useId } from 'react';

import type { Theme, Appearance, ControlPaint } from './model';

type PaintValues = Omit<ControlPaint, 'tablet' | 'mobile'>;

const older = [
  ['labelSize', 'label', 'size', 14],
  ['labelWeight', 'label', 'weight', 500],
  ['radius', 'answer', 'radius', 8],
  ['height', 'answer', 'height', 40],
] as const;

/** Older forms keep four settings in `style` and `mobile`. They read as paint
 * here, so there is one value to show and to write. Where a form has both, the
 * older one wins, as it always did for respondents. */
export function readAppearance(stored: Appearance): Appearance {
  const { style, mobile, ...rest } = stored;

  if (!style && !mobile) {
    return stored;
  }

  const next: Appearance = { ...rest };

  for (const [key, part, name, usual] of older) {
    const base = style?.[key];
    const small = mobile?.[key];

    if (base == null && small == null) {
      continue;
    }

    const paint = part === 'label' ? next.label : next.skin?.base;

    const without = (values: PaintValues | undefined): PaintValues => {
      const { [name]: _, ...others } = values ?? {};
      return others;
    };

    const tablet = without(paint?.tablet);
    const phone = without(paint?.mobile);

    if (small != null) {
      phone[name] = small;
    }

    const { tablet: _t, mobile: _m, ...large } = paint ?? {};

    const value: ControlPaint = {
      ...large,
      [name]: base ?? usual,
      ...(Object.keys(tablet).length && { tablet }),
      ...(Object.keys(phone).length && { mobile: phone }),
    };

    if (part === 'label') {
      next.label = value;
    } else {
      next.skin = { ...next.skin, base: value };
    }
  }

  return next;
}

export const accents = {
  ink: 'var(--foreground)',
  indigo: '#4f46e5',
  ocean: '#0369a1',
  forest: '#047857',
  rose: '#be185d',
  amber: '#b45309',
};
export function paper(theme: Theme) {
  return [
    'mx-auto w-full min-w-0 rounded-2xl',
    theme.width === 'wide' ? 'max-w-3xl' : 'max-w-[40rem]',
    theme.background === 'muted' ? 'bg-muted' : 'bg-card',
    theme.font === 'serif' && 'font-serif',
    theme.center && 'text-center',
    theme.round && '[&_button]:rounded-full',
  ]
    .filter(Boolean)
    .join(' ');
}
export function ink(theme: Theme) {
  return {
    '--primary': accents[theme.accent ?? 'ink'],
    '--primary-foreground':
      !theme.accent || theme.accent === 'ink' ? 'var(--background)' : 'white',
  } as React.CSSProperties;
}
const scenes = {
  horizon: [
    '#8ca7ee',
    '#f4c9c7',
    '#fff0c5',
    '#777ed6',
    '#545dc0',
    '#353e9b',
    '#202869',
    '#141947',
  ],
  coast: [
    '#80c6c3',
    '#ffe6c3',
    '#fffde3',
    '#68b4af',
    '#429090',
    '#206d77',
    '#124c60',
    '#092f47',
  ],
  ember: [
    '#f79767',
    '#ffe6b3',
    '#fff4e2',
    '#ef986b',
    '#da624a',
    '#b54347',
    '#742d49',
    '#3c223b',
  ],
};
export const FormCover = memo(function FormCover({
  cover,
}: {
  cover: Theme['cover'];
}) {
  const key = useId();

  if (!cover || cover === 'none') {
    return null;
  }

  const [sky, light, sun, a, b, c, d, e] = scenes[cover];

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 160"
      preserveAspectRatio="xMidYMid slice"
      className="block aspect-[5/1] w-full rounded-t-[inherit]"
    >
      <defs>
        <linearGradient id={key + 'sky'} x1="0%" y1="0%" x2="20%" y2="100%">
          <stop stopColor={sky} />
          <stop offset="1" stopColor={light} />
        </linearGradient>
        <radialGradient id={key + 'halo'}>
          <stop stopColor={sun} stopOpacity=".9" />
          <stop offset="1" stopColor={light} stopOpacity="0" />
        </radialGradient>
        <filter id={key + 'grain'}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".72"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
      </defs>
      <path fill={'url(#' + key + 'sky)'} d="M0 0H800V160H0z" />
      <ellipse
        cx="546"
        cy="90"
        rx="260"
        ry="140"
        fill={'url(#' + key + 'halo)'}
      />
      <circle cx="546" cy="79" r="42" fill={sun} />
      <path
        fill={a}
        d="M0 80 120 42 190 75 285 54 302 55 334 43 372 63 432 78 452 73 511 93 561 82 633 47 683 53 709 29 800 35V160H0Z"
      />
      <path
        fill={b}
        d="M0 18 65 27 125 52 190 65 224 74 261 64 342 96 421 82 503 108 580 105 717 66 800 80V160H0Z"
      />
      <path
        fill={c}
        d="M0 0Q104 69 163 73T295 103Q362 129 469 118Q596 102 662 72T800 42V160H0Z"
      />
      <path
        fill={d}
        d="M0 58Q89 55 181 101T402 146Q543 147 660 92T800 67V160H0Z"
      />
      <path
        fill={e}
        d="M0 78Q50 83 104 111T285 160H0ZM430 160Q537 132 644 123T800 81V160Z"
      />
      <g fill="none" stroke={e} strokeWidth="1.7" strokeLinecap="round">
        <path d="M396 36q7 0 11 6 2-5 11-7M437 23q5 0 7 4 2-4 8-5M427 51q4 0 6 3 2-4 7-4" />
      </g>
      <path
        d="M0 0H800V160H0z"
        filter={'url(#' + key + 'grain)'}
        opacity=".27"
        style={{ mixBlendMode: 'soft-light' }}
      />
    </svg>
  );
});
