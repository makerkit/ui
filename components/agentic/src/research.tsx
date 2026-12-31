'use client';

import { BookOpen, Check, FileText, Minus, Plus, X } from 'lucide-react';
import { type ComponentProps, type ReactNode, useId } from 'react';

import { Button } from '@kit/ui/button';

type Translate = (label: string) => string;
const english: Translate = (text) => text;

export interface ResearchSource {
  id: string;
  title: string;
  revision: string;
  text: string;
  origin?: string;
}

/** Authorize the quotation as well as the document before sending these fields to a client. */
export interface SourceQuote {
  sourceId: string;
  revision: string;
  text: string;
  /** UTF-16 offset in the exact source revision. */
  start: number;
}

/** When a quote occurs more than once, the caller must identify its occurrence explicitly. */
export function quoteSource(
  source: ResearchSource,
  text: string,
  start?: number,
): SourceQuote {
  const offset = start ?? source.text.indexOf(text);

  if (
    !source.id ||
    !source.revision ||
    !text.trim() ||
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    !source.text.startsWith(text, offset)
  ) {
    throw new Error('Select a passage from the source revision.');
  }

  if (start === undefined && source.text.indexOf(text, offset + 1) !== -1) {
    throw new Error('A repeated quote needs a start offset.');
  }

  return {
    sourceId: source.id,
    revision: source.revision,
    text,
    start: offset,
  };
}

export type CitationResolution =
  | { status: 'current' | 'relocated'; start: number; end: number }
  | { status: 'missing' | 'ambiguous' | 'unavailable' | 'invalid' };

/** Never trust an old position after the source has changed, even if it still matches. */
export function resolveCitation(
  source: ResearchSource | undefined,
  quote: SourceQuote,
): CitationResolution {
  if (!source || !source.id || quote.sourceId !== source.id) {
    return { status: 'unavailable' };
  }

  const { text, start } = quote;

  if (
    !source.revision ||
    !quote.revision ||
    !text.trim() ||
    !Number.isSafeInteger(start) ||
    start < 0
  ) {
    return { status: 'invalid' };
  }

  if (quote.revision === source.revision) {
    if (!source.text.startsWith(text, start)) {
      return { status: 'invalid' };
    }

    return { status: 'current', start, end: start + text.length };
  }

  const found = source.text.indexOf(text);

  if (found < 0) {
    return { status: 'missing' };
  }

  if (source.text.indexOf(text, found + 1) !== -1) {
    return { status: 'ambiguous' };
  }

  return { status: 'relocated', start: found, end: found + text.length };
}

const messages = {
  current: 'Exact passage',
  relocated: 'The source changed. Check the relocated passage.',
  missing: 'This quote no longer appears in the source.',
  ambiguous: 'Several passages match this quote. Review the source.',
  unavailable: 'Source unavailable',
  invalid: 'The citation does not match this revision.',
};

export interface CitationProps<T extends ResearchSource = ResearchSource> {
  source: T;
  quote: SourceQuote;
  onInspect: (source: T, quote: SourceQuote) => void;
  children?: ReactNode;
  label?: string;
  active?: boolean;
  trigger?: ComponentProps<typeof Button>['render'];
  className?: string;
  translate?: Translate;
}

export function Citation<T extends ResearchSource>({
  source,
  quote,
  onInspect,
  children,
  label,
  active,
  trigger,
  className,
  translate: t = english,
}: CitationProps<T>) {
  const { status } = resolveCitation(source, quote);
  const ready = status === 'current';

  return (
    <Button
      type="button"
      size="xs"
      variant={active ? 'default' : 'secondary'}
      render={trigger}
      disabled={status === 'unavailable'}
      aria-current={active || undefined}
      aria-label={label ?? source.title}
      data-evidence={status}
      title={source.title + ' · ' + t(messages[status])}
      className={
        className ??
        'mx-0.5 inline-flex h-5 max-w-full min-w-5 items-center rounded-full px-1.5 align-super text-[10px] leading-none font-semibold tabular-nums'
      }
      onClick={() => onInspect(source, quote)}
    >
      <span className="truncate">{children ?? source.title}</span>
      {!ready && <span aria-hidden>!</span>}
    </Button>
  );
}

export interface EvidencePanelProps<T extends ResearchSource = ResearchSource> {
  source: T;
  quote?: SourceQuote;
  onClose?: () => void;
  actions?: ReactNode;
  /** Wrap or replace the highlighted source body. Status and recovery stay mounted. */
  renderBody?: (props: {
    source: T;
    resolution: CitationResolution | null;
    content: ReactNode;
  }) => ReactNode;
  className?: string;
  translate?: Translate;
}

export function EvidencePanel<T extends ResearchSource>({
  source,
  quote,
  onClose,
  actions,
  renderBody,
  className,
  translate: t = english,
}: EvidencePanelProps<T>) {
  const id = useId();
  const result = quote ? resolveCitation(source, quote) : null;
  const match = result && 'start' in result ? result : null;

  const content = match ? (
    <>
      {source.text.slice(0, match.start)}
      <mark
        data-slot="evidence-passage"
        className="rounded-sm bg-amber-200/70 text-inherit dark:bg-amber-400/25"
      >
        {source.text.slice(match.start, match.end)}
      </mark>
      {source.text.slice(match.end)}
    </>
  ) : (
    source.text
  );

  const custom =
    result?.status === 'unavailable'
      ? null
      : renderBody?.({ source, resolution: result, content });

  return (
    <section
      data-slot="evidence-panel"
      aria-labelledby={id}
      className={className ?? 'bg-card min-w-0 space-y-3 rounded-xl border p-4'}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id={id} className="text-sm font-semibold wrap-anywhere">
            <BookOpen aria-hidden className="me-1.5 inline size-4" />
            {source.title}
          </h3>
          <p className="text-muted-foreground mt-1 text-xs wrap-anywhere">
            {source.origin && source.origin + ' · '}
            {source.revision}
          </p>
        </div>
        {onClose && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t('Close evidence')}
            onClick={onClose}
          >
            <X aria-hidden />
          </Button>
        )}
      </header>
      {result && (
        <div
          role="status"
          data-evidence={result.status}
          className={
            match && result.status === 'current'
              ? 'text-muted-foreground text-xs'
              : 'text-xs text-amber-800 dark:text-amber-300'
          }
        >
          {t(messages[result.status])}
        </div>
      )}
      {custom === undefined ? (
        <div className="max-h-72 overflow-y-auto text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">
          {content}
        </div>
      ) : (
        custom
      )}
      {actions}
    </section>
  );
}

export interface SourceContextProps<T extends ResearchSource = ResearchSource> {
  sources: ReadonlyArray<T>;
  selectedIds: ReadonlyArray<string>;
  onSelectionChange?: (ids: Array<string>) => void;
  onInspect?: (source: T) => void;
  getDisabled?: (source: T) => boolean;
  activeId?: string | null;
  disabled?: boolean;
  label?: string;
  empty?: ReactNode;
  className?: string;
  renderSource?: (props: {
    source: T;
    selected: boolean;
    active: boolean;
    content: ReactNode;
  }) => ReactNode;
  translate?: Translate;
}

export function SourceContext<T extends ResearchSource>({
  sources,
  selectedIds,
  onSelectionChange,
  onInspect,
  getDisabled,
  activeId,
  disabled = false,
  label,
  empty,
  className,
  renderSource,
  translate: t = english,
}: SourceContextProps<T>) {
  const included = new Set(selectedIds);

  if (!sources.length) {
    return (
      <div role="status" className="text-muted-foreground text-sm">
        {empty ?? t('No sources')}
      </div>
    );
  }

  return (
    <ul
      aria-label={label ?? t('Sources')}
      data-slot="source-context"
      className={className ?? 'min-w-0 space-y-1'}
    >
      {sources.map((source) => {
        const active = source.id === activeId;
        const selected = included.has(source.id);

        const title = (
          <>
            <FileText
              aria-hidden
              className="text-muted-foreground size-4 shrink-0"
            />
            <span className="min-w-0 flex-1 text-start">
              <span className="block text-[13px] font-medium wrap-anywhere">
                {source.title}
              </span>
              {source.origin && (
                <span className="text-muted-foreground block text-xs font-normal wrap-anywhere">
                  {source.origin}
                </span>
              )}
            </span>
          </>
        );

        const content = (
          <div
            className={
              'flex min-w-0 items-center gap-2 rounded-lg pe-2 ' +
              (active ? 'bg-muted' : '')
            }
          >
            {onInspect ? (
              <Button
                type="button"
                variant="ghost"
                aria-current={active || undefined}
                aria-label={source.title}
                className="h-auto min-w-0 flex-1 justify-start gap-2 px-2 py-2 whitespace-normal"
                onClick={() => onInspect(source)}
              >
                {title}
              </Button>
            ) : (
              <div className="flex min-w-0 flex-1 items-center gap-2 p-2">
                {title}
              </div>
            )}
            {onSelectionChange ? (
              <Button
                type="button"
                variant={selected ? 'secondary' : 'outline'}
                size="icon-xs"
                disabled={disabled || !!getDisabled?.(source)}
                aria-label={
                  t(selected ? 'Exclude' : 'Include') + ' ' + source.title
                }
                title={t(selected ? 'Exclude' : 'Include') + ' ' + source.title}
                className={
                  selected
                    ? 'group bg-emerald-600/10 text-emerald-700 dark:text-emerald-300'
                    : ''
                }
                onClick={() =>
                  onSelectionChange(
                    selected
                      ? selectedIds.filter((id) => id !== source.id)
                      : [...selectedIds, source.id],
                  )
                }
              >
                {selected ? (
                  <>
                    <Check
                      aria-hidden
                      className="size-3.5 group-hover:hidden"
                    />
                    <Minus
                      aria-hidden
                      className="hidden size-3.5 group-hover:block"
                    />
                  </>
                ) : (
                  <Plus aria-hidden className="size-3.5" />
                )}
              </Button>
            ) : (
              <span className="text-muted-foreground text-xs">
                {t(selected ? 'Included' : 'Excluded')}
              </span>
            )}
          </div>
        );

        const custom = renderSource?.({ source, active, selected, content });

        return (
          <li key={source.id} data-selected={selected}>
            {custom === undefined ? content : custom}
          </li>
        );
      })}
    </ul>
  );
}
