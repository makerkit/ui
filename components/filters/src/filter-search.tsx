import { useLayoutEffect, useRef, useState } from 'react';

import { Input } from '@kit/ui/input';

import type { Filters } from './state';
type Props = { filters: Filters };
import { queryKey } from './query';
import { english } from './state';

export function FilterSearch({
  filters,
  placeholder = (filters.translate ?? english)('Search records…'),
  delay = 240,
  inline = false,
}: Props & { placeholder?: string; delay?: number; inline?: boolean }) {
  const external = filters.query.search;
  const [draft, set] = useState(external);
  const composing = useRef(false);
  const latest = useRef(filters);

  useLayoutEffect(() => {
    latest.current = filters;
  });

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const key = queryKey(filters.query);

  const scope = JSON.stringify([external, key, filters.context]);
  const [previous, reset] = useState(scope);

  if (previous !== scope) {
    reset(scope);
    set(external);
  }

  useLayoutEffect(() => {
    composing.current = false;
    return () => clearTimeout(timer.current);
  }, [external, key, filters.context]);

  function search(text: string, wait: number) {
    clearTimeout(timer.current);
    set(text);

    if (composing.current) {
      return;
    }

    const commit = () => {
      const current = latest.current;
      current.apply({ ...current.query, search: text });
    };

    if (wait) {
      timer.current = setTimeout(commit, wait);
    } else {
      commit();
    }
  }

  return (
    <div
      className={
        inline ? 'relative min-w-36 flex-1' : 'relative w-52 max-w-full'
      }
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="text-foreground/75 pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="10" cy="10" r="7" />
        <path d="m15 15 6 6" />
      </svg>
      <Input
        type="search"
        maxLength={512}
        value={draft}
        aria-label={placeholder.replace(/…$/, '')}
        placeholder={placeholder}
        className={
          inline
            ? 'h-7 border-none ps-8 shadow-none focus-visible:ring-0 md:text-sm'
            : 'ps-8 md:text-xs'
        }
        onCompositionStart={() => {
          composing.current = true;
          clearTimeout(timer.current);
        }}
        onCompositionEnd={(e) => {
          composing.current = false;
          search(e.currentTarget.value, delay);
        }}
        onKeyDown={(e) => {
          if (
            e.defaultPrevented ||
            composing.current ||
            e.nativeEvent.isComposing ||
            e.nativeEvent.keyCode === 229
          ) {
            return;
          }

          if (e.key === 'Enter') {
            e.preventDefault();
            search(draft, 0);
          }

          if (e.key === 'Escape') {
            search('', 0);
          }
        }}
        onChange={(e) => search(e.target.value, delay)}
      />
    </div>
  );
}
