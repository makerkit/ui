import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from 'react';

import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';

import { ActiveFilters } from './builder';
import { queryKey, validateFilters, type Group, type Query } from './query';
import { english, type Filters } from './state';

export interface AiSearchProps {
  filters: Filters;
  triggerRender?: ComponentProps<typeof Button>['render'];
  triggerContent?: ReactNode;
  suggestions?: ReadonlyArray<string>;
  placeholder?: string;
  description?: string;
  /** Return the proposed filter group, or null for a prompt that needs clarification. */
  onSearch: (request: {
    prompt: string;
    current: Group;
    signal: AbortSignal;
  }) => Promise<Group | null>;
}

export function AiSearch(props: AiSearchProps) {
  const { filters } = props;
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <SearchSession
      trigger={trigger}
      key={JSON.stringify([filters.context, queryKey(filters.query)])}
      {...props}
    />
  );
}

function SearchSession({
  trigger,
  triggerRender,
  triggerContent,
  filters,
  suggestions,
  placeholder,
  description,
  onSearch,
}: AiSearchProps & { trigger: RefObject<HTMLButtonElement | null> }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [proposal, setPreview] = useState<Query>();
  const t = filters.translate ?? english;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);

  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => request.current?.abort(), []);

  // Definitions and limits can change independently of the query or request.
  function check(value: Query) {
    try {
      return validateFilters(value, filters.fields, filters.limits);
    } catch {
      return undefined;
    }
  }

  const preview = proposal && check(proposal);

  if (proposal && !preview) {
    setPreview(undefined);
    setError('These filters are no longer available. Try again.');
  }

  function reset(value: string) {
    request.current?.abort();
    setBusy(false);
    setText(value);
    setError('');
    setPreview(undefined);
  }

  function close() {
    reset('');
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  async function search(value: string) {
    const prompt = value.trim();

    if (!prompt) {
      return;
    }

    reset(prompt);
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setBusy(true);

    try {
      const where = await onSearch({
        prompt,
        current: structuredClone(filters.query.where),
        signal,
      });

      if (signal.aborted) {
        return;
      }

      if (!where) {
        setError('No matching filters. Try a different description.');
        return;
      }

      if (!where.rules.length) {
        throw Error('Empty result');
      }

      setPreview({ ...filters.query, where });
    } catch {
      if (!signal.aborted) {
        setError('Couldn’t build valid filters. Try again.');
      }
    } finally {
      if (!signal.aborted) {
        setBusy(false);
      }
    }
  }

  return (
    <>
      <Button
        {...(triggerRender && { render: triggerRender })}
        ref={trigger}
        type="button"
        size="sm"
        variant="ghost"
        aria-haspopup="dialog"
        aria-expanded={open}
        className="gap-1.5 px-2 text-xs hover:bg-violet-500/10 aria-expanded:bg-violet-500/10"
        onClick={() => setOpen(true)}
      >
        {triggerContent ?? (
          <>
            <svg
              aria-hidden
              className="size-4 text-violet-600 dark:text-violet-400"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M10 3Q11 11 19 12Q11 13 10 21Q9 13 1 12Q9 11 10 3M19 0Q19.5 4.5 24 5Q19.5 5.5 19 10Q18.5 5.5 14 5Q18.5 4.5 19 0" />
            </svg>
            {t('Ask AI')}
          </>
        )}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!value) {
            close();
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] gap-4 overflow-y-auto p-5 sm:max-w-lg">
          <DialogTitle className="text-base">{t('Ask AI')}</DialogTitle>
          <div className="bg-background flex min-w-0 items-center gap-1 rounded-xl border p-1 shadow-xs focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-500/15">
            <Input
              autoFocus
              ref={input}
              aria-label={t('Describe filters')}
              placeholder={placeholder ?? t('Describe the records you want…')}
              value={text}
              maxLength={512}
              className="min-w-0 flex-1 border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
              onChange={(event) => reset(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter' &&
                  !event.defaultPrevented &&
                  !event.nativeEvent.isComposing &&
                  event.nativeEvent.keyCode !== 229
                ) {
                  event.preventDefault();

                  if (!busy) {
                    void search(text);
                  }
                }
              }}
            />
            <Button
              type="button"
              size="icon-sm"
              aria-label={t('Generate filters')}
              disabled={busy || !text.trim()}
              onClick={() => void search(text)}
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="size-4"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
              >
                <path d="M12 20V4m-7 7 7-7 7 7" />
              </svg>
            </Button>
          </div>
          {busy && (
            <p
              role="status"
              className="text-muted-foreground text-sm motion-safe:animate-pulse"
            >
              {t('Building filters…')}
            </p>
          )}
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {t(error)}
            </p>
          )}
          {preview ? (
            <>
              <div className="grid gap-2">
                <p
                  role="status"
                  className="text-muted-foreground text-xs font-medium"
                >
                  {t('Match {mode}').replace('{mode}', () =>
                    t(preview.where.match),
                  )}
                </p>
                <ActiveFilters
                  chipsOnly
                  filters={{
                    ...filters,
                    query: preview,
                    apply: (next) =>
                      setPreview(next.where.rules.length ? next : undefined),
                  }}
                />
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <Button type="button" size="sm" variant="ghost" onClick={close}>
                  {t('Cancel')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    try {
                      filters.apply(preview);
                      close();
                    } catch {
                      setError('Couldn’t apply filters. Try again.');
                    }
                  }}
                >
                  {t('Apply filters')}
                </Button>
              </div>
            </>
          ) : (
            !busy &&
            !!suggestions?.length && (
              <div className="grid gap-0.5">
                <p className="text-muted-foreground mb-1 text-xs font-medium">
                  {t('Try asking')}
                </p>
                {suggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className="hover:bg-muted focus-visible:bg-muted -mx-2 flex items-center gap-2 rounded-lg px-2 py-2 text-start text-sm"
                    onClick={() => {
                      input.current?.focus();
                      void search(item);
                    }}
                  >
                    <svg
                      aria-hidden
                      viewBox="0 0 16 16"
                      className="text-muted-foreground size-4 shrink-0"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      fill="none"
                    >
                      <path d="M3 13 13 3M4 3h9v9" />
                    </svg>
                    {item}
                  </button>
                ))}
              </div>
            )
          )}
          {description && (
            <p className="text-muted-foreground text-xs">{description}</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
