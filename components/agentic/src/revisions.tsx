'use client';

import { Check, History, RotateCcw } from 'lucide-react';
import { type ReactNode, useId, useRef, useState } from 'react';

import { Button } from '@kit/ui/button';

type Translate = (text: string) => string;
const english: Translate = (text) => text;

export interface CheckpointRequest<T> {
  /** The immutable revision selected for restoration. */
  revision: T;
  /** The exact current version the user saw when opening confirmation. */
  head: T;
}

export interface CheckpointActionProps<T> extends CheckpointRequest<T> {
  getId: (revision: T) => string;
  getLabel: (revision: T) => string;
  onRestore: (request: CheckpointRequest<T>) => void | Promise<void>;
  /** Include actor, access revision and resource identity. */
  scopeKey?: string;
  disabled?: boolean;
  translate?: Translate;
  renderConfirmation?: (request: CheckpointRequest<T>) => ReactNode;
}

/** Capture both versions before confirming. An app must compare them again on the server. */
export function CheckpointAction<T>(props: CheckpointActionProps<T>) {
  return <Restore key={props.scopeKey} {...props} />;
}

function Restore<T>({
  revision,
  head,
  getId,
  getLabel,
  onRestore,
  disabled = false,
  translate: t = english,
  renderConfirmation,
}: CheckpointActionProps<T>) {
  const [review, setReview] = useState<CheckpointRequest<T> | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  const id = useId();
  const current = getId(revision) === getId(head);

  if (!review) {
    if (current) {
      return null;
    }

    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => {
          setFailed(false);
          setReview({ revision, head });
        }}
      >
        <RotateCcw aria-hidden className="size-3.5" />
        {t('Restore version')}
      </Button>
    );
  }

  const stale =
    getId(revision) !== getId(review.revision) ||
    getId(head) !== getId(review.head);

  const custom = renderConfirmation?.(review);

  async function confirm() {
    if (!review || stale || lock.current || disabled || pending || failed) {
      return;
    }

    lock.current = true;
    setPending(true);

    try {
      await onRestore(review);
      setReview(null);
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return (
    <div
      role="group"
      aria-labelledby={id}
      aria-busy={pending}
      data-slot="checkpoint-confirmation"
      className="bg-muted/50 flex w-full min-w-0 flex-wrap items-center gap-2 rounded-lg p-3 text-sm"
    >
      <div id={id} className="min-w-0 grow wrap-anywhere">
        {custom === undefined ? (
          <>
            {t('Restore')} <strong>{getLabel(review.revision)}</strong>{' '}
            {t('as a new version after')}{' '}
            <strong>{getLabel(review.head)}</strong>?
          </>
        ) : (
          custom
        )}
      </div>
      {stale && (
        <span role="alert" className="text-destructive w-full text-xs">
          {t('The selection or latest version changed. Review it again.')}
        </span>
      )}
      {failed && (
        <span role="alert" className="text-destructive w-full text-xs">
          {t('Restore unconfirmed. Refresh the history before trying again.')}
        </span>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={pending}
        onClick={() => setReview(null)}
      >
        {t('Cancel')}
      </Button>
      <Button
        type="button"
        size="sm"
        disabled={disabled || pending || stale || failed}
        onClick={confirm}
      >
        {pending ? t('Restoring…') : t('Confirm restore')}
      </Button>
    </div>
  );
}

export interface RevisionHistoryProps<T> {
  /** Newest first. Every ID must identify a unique, immutable version. */
  items: ReadonlyArray<T>;
  selectedId: string;
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  getDetail?: (item: T) => ReactNode;
  onSelect: (item: T) => void;
  onRestore?: CheckpointActionProps<T>['onRestore'];
  scopeKey?: string;
  disabled?: boolean;
  actions?: ReactNode;
  className?: string;
  label?: string;
  translate?: Translate;
  renderItem?: (
    item: T,
    controls: { selected: boolean; latest: boolean; content: ReactNode },
  ) => ReactNode;
}

export function RevisionHistory<T>({
  items,
  selectedId,
  getId,
  getLabel,
  getDetail,
  onSelect,
  onRestore,
  scopeKey = '',
  disabled = false,
  actions,
  className,
  label,
  translate: t = english,
  renderItem,
}: RevisionHistoryProps<T>) {
  const active = items.find((item) => getId(item) === selectedId);

  return (
    <div
      data-slot="revision-history"
      className={className ?? 'flex min-w-0 flex-wrap items-center gap-2'}
    >
      <div
        role="group"
        aria-label={label ?? t('Version history')}
        className="flex min-w-0 flex-wrap items-center gap-1"
      >
        <History
          aria-hidden
          className="text-muted-foreground me-1 size-4 shrink-0"
        />
        {!items.length && (
          <span className="text-muted-foreground text-xs">
            {t('No versions')}
          </span>
        )}
        {items.map((item, index) => {
          const id = getId(item);
          const selected = id === selectedId;
          const latest = index === 0;

          const content = (
            <Button
              type="button"
              size="sm"
              variant={selected ? 'secondary' : 'ghost'}
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => onSelect(item)}
              className="h-auto min-h-7 max-w-full shrink py-1 text-start wrap-anywhere whitespace-normal"
            >
              {selected && <Check aria-hidden className="size-3.5" />}
              <span>
                {getLabel(item)}
                {getDetail && (
                  <span className="text-muted-foreground block text-xs font-normal">
                    {getDetail(item)}
                  </span>
                )}
              </span>
            </Button>
          );

          const custom = renderItem?.(item, { selected, latest, content });

          return (
            <div key={id} className="max-w-full min-w-0">
              {custom === undefined ? content : custom}
            </div>
          );
        })}
      </div>
      {items.length > 0 && active === undefined && (
        <span role="status" className="text-muted-foreground text-xs">
          {t('Selected version unavailable')}
        </span>
      )}
      {actions}
      {onRestore && active !== undefined && items.length > 0 && (
        <CheckpointAction
          scopeKey={scopeKey}
          revision={active}
          head={items[0]!}
          getId={getId}
          getLabel={getLabel}
          onRestore={onRestore}
          translate={t}
          disabled={disabled}
        />
      )}
    </div>
  );
}

export interface RevisionComparisonProps<T> {
  before: T;
  after: T;
  renderRevision: (item: T, side: 'before' | 'after') => ReactNode;
  renderHeading?: (item: T, side: 'before' | 'after') => ReactNode;
  className?: string;
}

export function RevisionComparison<T>({
  before,
  after,
  renderRevision,
  renderHeading,
  className,
}: RevisionComparisonProps<T>) {
  return (
    <div
      data-slot="revision-comparison"
      className={className ?? 'grid min-w-0 gap-4 md:grid-cols-2'}
    >
      {(['before', 'after'] as const).map((side) => {
        const revision = side === 'before' ? before : after;

        return (
          <div key={side} data-side={side} className="min-w-0 space-y-2">
            {renderHeading?.(revision, side)}
            {renderRevision(revision, side)}
          </div>
        );
      })}
    </div>
  );
}
