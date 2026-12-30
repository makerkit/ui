export type Translate = (label: string, count?: number) => string;

export function messages(translate?: Translate): Translate {
  return (label, count) => {
    const text = translate?.(label, count) || label;
    return count === undefined ? text : text.replace('{count}', String(count));
  };
}

export interface EntityOption {
  id: string;
  label: string;
  description?: string;
  avatar?: string;
  disabled?: string;
}
export interface Accessors<T> {
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  getDescription?: (item: T) => string | undefined;
  getAvatar?: (item: T) => string | undefined;
  getDisabled?: (item: T) => string | undefined;
  getGroup?: (item: T) => string | undefined;
}
export const entityOption: Accessors<EntityOption> = {
  getId: (r) => r.id,
  getLabel: (r) => r.label,
  getDescription: (r) => r.description,
  getAvatar: (r) => r.avatar,
  getDisabled: (r) => r.disabled,
};
export interface SearchRequest {
  search: string;
  page: number;
  cursor?: string;
  signal: AbortSignal;
}
export interface SearchPage<T> {
  options: ReadonlyArray<T>;
  more?: boolean;
  nextCursor?: string;
}
export type LoadOptions<T> = (request: SearchRequest) => Promise<SearchPage<T>>;
export type ResolveEntities<T> = (
  ids: Array<string>,
  signal: AbortSignal,
) => Promise<ReadonlyArray<T>>;
export type Source<T> = Accessors<T> & {
  suggestions?: ReadonlyArray<T>;
  debounce?: number;
  minLength?: number;
  resolve?: ResolveEntities<T>;
  initialItems?: ReadonlyArray<T>;
} & (
    | {
        options: ReadonlyArray<T>;
        loadOptions?: never;
        scopeKey?: string;
        /** Match nonempty, whitespace-normalized local search. Undefined keeps the default match. */
        matches?: (item: T, query: string) => boolean | undefined;
      }
    | {
        options?: never;
        loadOptions: LoadOptions<T>;
        scopeKey: string;
        matches?: never;
      }
  );
export function unique<T>(items: ReadonlyArray<T>, id: (item: T) => string) {
  return [...new Map(items.map((item) => [id(item), item])).values()];
}
export function toggle(
  ids: ReadonlyArray<string>,
  id: string,
  {
    locked,
    min,
    max,
  }: { locked: ReadonlyArray<string>; min: number; max: number },
) {
  if (ids.includes(id)) {
    return locked.includes(id) || ids.length <= min
      ? ids
      : ids.filter((v) => v !== id);
  }

  return ids.length >= max ? ids : [...ids, id];
}
export function normalize(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}
export function createSearch<T>(
  load: LoadOptions<T>,
  id: Accessors<T>['getId'],
  publish: (state: Results<T>) => void,
) {
  let generation = 0;
  let timer: ReturnType<typeof setTimeout>;
  let controller: AbortController | undefined;
  let items: Array<T> = [];
  let request: Omit<SearchRequest, 'signal'> = { search: '', page: 1 };
  let next: Omit<SearchRequest, 'signal'> | undefined;
  let status: Results<T>['status'] = 'ready';

  function cancel() {
    generation++;
    clearTimeout(timer);
    controller?.abort();
  }

  function run(delay: number) {
    cancel();
    const current = generation;
    controller = new AbortController();
    const signal = controller.signal;
    next = undefined;
    status = request.page === 1 ? 'loading' : 'more';
    publish({ items, status, more: false });

    timer = setTimeout(async () => {
      try {
        const result = await load({ ...request, signal });

        if (generation !== current) {
          return;
        }

        items = unique([...items, ...result.options], id);

        if (result.more || result.nextCursor !== undefined) {
          next = {
            page: request.page + 1,
            search: request.search,
            ...(result.nextCursor !== undefined
              ? { cursor: result.nextCursor }
              : {}),
          };
        }

        status = 'ready';
        publish({ items, status, more: !!next });
      } catch {
        if (generation === current) {
          status = 'failed';
          publish({ items, status, more: false });
        }
      }
    }, delay);
  }

  return {
    cancel,
    search(search: string, delay: number) {
      items = [];
      request = { search: normalize(search), page: 1 };
      run(delay);
    },
    retry() {
      if (status === 'failed') {
        run(0);
      }
    },
    loadMore() {
      if (next) {
        request = next;
        run(0);
      }
    },
  };
}
export interface Results<T> {
  items: Array<T>;
  status: 'ready' | 'loading' | 'more' | 'failed';
  more: boolean;
}
