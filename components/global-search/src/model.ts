export interface SearchHit {
  id: string;
  title: string;
  description?: string;
  keywords?: ReadonlyArray<string>;
}

export interface SearchRequest {
  query: string;
  limit: number;
  signal: AbortSignal;
}

export type SearchSource<T extends SearchHit = SearchHit> = {
  id: string;
  label: string;
} & (
  | { items: ReadonlyArray<T>; load?: never }
  | {
      load: (request: SearchRequest) => Promise<ReadonlyArray<T>>;
      items?: never;
    }
);

export interface SearchMatch<T extends SearchHit = SearchHit> {
  sourceId: string;
  item: T;
}

export interface SearchAction {
  id: string;
  label: string;
}

export function matchKey({ sourceId, item }: SearchMatch) {
  return JSON.stringify([sourceId, item.id]);
}

export function normalizeQuery(text: string) {
  return text.trim().replace(/\s+/g, ' ');
}

export function uniqueMatches<T extends SearchHit>(
  rows: ReadonlyArray<SearchMatch<T>>,
  limit: number,
) {
  const seen = new Set<string>();
  const result: Array<SearchMatch<T>> = [];

  for (const row of rows) {
    if (result.length >= limit) {
      break;
    }

    const key = matchKey(row);

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(row);
  }

  return result;
}

export function localResults<T extends SearchHit>(
  items: ReadonlyArray<T>,
  query: string,
) {
  const term = normalizeQuery(query).toLowerCase();

  if (!term) {
    return items;
  }

  const tokens = term.split(' ');
  const ranked: Array<Array<T>> = [[], [], [], []];

  for (const item of items) {
    const title = item.title.toLowerCase();

    const text = [title, item.description, ...(item.keywords ?? [])]
      .join(' ')
      .toLowerCase();

    if (!tokens.every((token) => text.includes(token))) {
      continue;
    }

    let score = 3;

    if (title === term) {
      score = 0;
    } else if (title.startsWith(term)) {
      score = 1;
    } else if (title.includes(term)) {
      score = 2;
    }

    ranked[score]!.push(item);
  }

  return ranked.flat();
}

export type SearchState<T extends SearchHit> =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; items: ReadonlyArray<T> };

/** Each loader settles independently, including when a sibling fails. */
export function requestResults<T extends SearchHit>(
  load: NonNullable<SearchSource<T>['load']>,
  query: string,
  ...[limit, delay, publish]: [
    limit: number,
    delay: number,
    publish: (result: SearchState<T>) => void,
  ]
) {
  const controller = new AbortController();
  const signal = controller.signal;

  const timer = setTimeout(async () => {
    try {
      const items = await load({ query, limit, signal });

      if (!signal.aborted) {
        publish({ status: 'ready', items });
      }
    } catch {
      if (!signal.aborted) {
        publish({ status: 'error' });
      }
    }
  }, delay);

  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}
