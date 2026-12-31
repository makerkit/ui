import { useEffect, useMemo, useState } from 'react';

import {
  matchCompletions,
  type ComposerSuggestions,
  type ComposerSuggestion,
  type ComposerToken,
} from './completion';

type SearchResult = {
  source: ComposerSuggestions;
  token: ComposerToken;
  rows: ReadonlyArray<ComposerSuggestion>;
  failed?: boolean;
};

export function useMatches(
  token: ComposerToken | null,
  source: ComposerSuggestions | undefined,
  delay: number,
) {
  const [result, store] = useState<SearchResult>();

  useEffect(() => {
    if (!token || typeof source !== 'function') {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    const timer = setTimeout(() => {
      void Promise.resolve()
        .then(() =>
          source({ trigger: token.trigger, query: token.query, signal }),
        )
        .then(
          (rows) => {
            if (!signal.aborted) {
              store({ source, token, rows });
            }
          },
          () => {
            if (!signal.aborted) {
              store({ source, token, rows: [], failed: true });
            }
          },
        );
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [source, token, delay]);

  return useMemo(() => {
    const empty = { items: [], busy: false, failed: false };

    if (!token || !source) {
      return empty;
    }

    if (typeof source !== 'function') {
      return { ...empty, items: matchCompletions(source, token) };
    }

    if (result?.token !== token || result.source !== source) {
      return { ...empty, busy: true };
    }

    return {
      ...empty,
      items: matchCompletions(result.rows, token, true),
      failed: !!result.failed,
    };
  }, [source, token, result]);
}
