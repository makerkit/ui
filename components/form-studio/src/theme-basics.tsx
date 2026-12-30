import { Check } from 'lucide-react';

import { accents } from '@kit/forms';
import type { Theme } from '@kit/forms/model';

import type { Studio } from './model';

/** The accent and typeface, for every mode that edits the whole form's look. */
export function ThemeBasics({ studio: s }: { studio: Studio }) {
  const t = s.presentation.theme;

  function change(patch: Theme) {
    s.style({ ...s.presentation, theme: { ...t, ...patch } });
  }

  return (
    <>
      <section>
        <h3>Accent color</h3>
        <div className="flex items-center justify-between gap-1.5">
          {(Object.keys(accents) as Array<keyof typeof accents>).map((k) => (
            <button
              type="button"
              key={k}
              title={k}
              aria-label={k + ' accent'}
              aria-pressed={(t.accent ?? 'ink') === k}
              onClick={() => change({ accent: k })}
              className="ring-offset-background hover:ring-ring aria-pressed:ring-foreground/60 grid size-7 place-items-center rounded-full text-white hover:ring-2 aria-pressed:ring-2 aria-pressed:ring-offset-2"
              style={{ background: accents[k] }}
            >
              {(t.accent ?? 'ink') === k && (
                <Check
                  className={k === 'ink' ? 'text-background size-4' : 'size-4'}
                />
              )}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>Typography</h3>
        <div className="grid grid-cols-2 gap-2">
          {(['sans', 'serif'] as const).map((k) => (
            <button
              type="button"
              aria-pressed={(t.font ?? 'sans') === k}
              key={k}
              onClick={() => change({ font: k })}
              className="hover:bg-muted flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs aria-pressed:border-indigo-500 aria-pressed:bg-indigo-500/5"
            >
              <span
                aria-hidden
                className={
                  'text-xl ' +
                  (k === 'serif' ? 'font-serif' : 'font-medium tracking-tight')
                }
              >
                Aa
              </span>
              {k === 'sans' ? 'Sans' : 'Serif'}
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
