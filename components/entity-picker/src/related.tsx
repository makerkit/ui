import { useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import { EntityDisplay } from './display';
import { messages, unique, type Source, type Translate } from './model';
import { EntityMultiPicker } from './picker';
import { displayOf, type SearchProps } from './search';

export type RelatedProps<T> = Source<T> &
  Pick<SearchProps<T>, 'onCreate' | 'canCreate' | 'createLabel'> & {
    title: string;
    translate?: Translate;
    items: ReadonlyArray<T>;
    total?: number;
    loading?: boolean;
    error?: string;
    retry?: () => void;
    loadMore?: () => void;
    pending?: boolean;
    readOnly?: boolean;
    renderItem?: (item: T) => ReactNode;
    onLink?: (ids: Array<string>) => void;
    onUnlink?: (item: T) => void;
    canUnlink?: (item: T) => boolean;
    confirmUnlink?: boolean;
  };
export function RelatedEntities<T>(props: RelatedProps<T>) {
  return <Relationships key={props.scopeKey} {...props} />;
}
function Relationships<T>(props: RelatedProps<T>) {
  const {
    title,
    getId,
    getLabel,
    total,
    onLink,
    onUnlink,
    loading,
    pending,
    readOnly,
  } = props;

  const { error, ...source } = props;
  const t = messages(props.translate);
  const items = unique(props.items, getId);
  const linked = new Set(items.map(getId));
  const [target, confirm] = useState<T>();
  const busy = !!(pending || loading);
  const current = target && items.find((item) => getId(item) === getId(target));
  const valid = current && props.canUnlink?.(current) !== false;

  return (
    <section
      data-slot="related-entities"
      aria-label={title}
      aria-busy={busy}
      className="space-y-2 text-sm"
    >
      <header className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">
          {title} <span className="text-muted-foreground">{total}</span>
        </h3>
        {!readOnly && onLink && (
          <EntityMultiPicker
            {...source}
            label={t('Link {title}').replace('{title}', () => title)}
            className="gap-1.5"
            renderTrigger={() => (
              <>
                <svg
                  aria-hidden="true"
                  className="size-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M5 12h14M12 5v14" />
                </svg>
                {t('Link')}
              </>
            )}
            pending={busy}
            value={[]}
            confirm
            getDisabled={(item) =>
              linked.has(getId(item))
                ? t('Already linked')
                : props.getDisabled?.(item)
            }
            onChange={(ids) => {
              const fresh = ids.filter((id) => !linked.has(id));

              if (fresh.length) {
                onLink(fresh);
              }
            }}
          />
        )}
      </header>
      {error && (
        <p role="alert">
          {error}{' '}
          {props.retry && (
            <Button disabled={busy} type="button" onClick={props.retry}>
              {t('Retry')}
            </Button>
          )}
        </p>
      )}
      {!items.length && !busy && !error && (
        <p className="text-muted-foreground">{t('No linked records')}</p>
      )}
      <ul className="divide-y">
        {items.map((item) => (
          <li
            key={getId(item)}
            className="flex items-center justify-between gap-2 py-2"
          >
            {props.renderItem?.(item) ?? (
              <EntityDisplay {...displayOf(props, item)} />
            )}
            {!readOnly && onUnlink && props.canUnlink?.(item) !== false && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={busy}
                aria-label={t('Unlink {label}').replace('{label}', () =>
                  getLabel(item),
                )}
                onClick={() =>
                  props.confirmUnlink ? confirm(() => item) : onUnlink(item)
                }
              >
                {t('Unlink')}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {busy && <p role="status">{t(loading ? 'Loading…' : 'Saving…')}</p>}
      {props.loadMore && (
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={props.loadMore}
        >
          {t('Load more {title}').replace('{title}', () => title)}
        </Button>
      )}
      {!readOnly && onUnlink && (
        <Dialog
          open={!!target}
          onOpenChange={(open) => {
            if (!open) {
              confirm(undefined);
            }
          }}
        >
          <DialogContent>
            <DialogTitle>
              {t('Unlink {label}?').replace('{label}', () =>
                target ? getLabel(target) : '',
              )}
            </DialogTitle>
            <p>{t('The record will still exist.')}</p>
            <Button
              type="button"
              disabled={!valid || busy}
              onClick={() => {
                if (valid) {
                  onUnlink(target);
                  confirm(undefined);
                }
              }}
            >
              {t('Confirm unlink')}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => confirm(undefined)}
            >
              {t('Cancel')}
            </Button>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
