'use client';

import { ArrowDown, ArrowUp, Pencil, Play, X } from 'lucide-react';
import { useId, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Textarea } from '@kit/ui/textarea';

import { ScrollShadow } from './scroll-shadow';

/** Keep this draft with the queue owner. Suspend automatic dispatch while it is non-null. */
export interface QueueDraft {
  id: string;
  original: string;
  text: string;
}

const actionDetails = {
  up: ['Move up', ArrowUp],
  down: ['Move down', ArrowDown],
  edit: ['Edit', Pencil],
  run: ['Run now', Play],
  remove: ['Remove', X],
} as const;

export interface QueueAction {
  id: 'up' | 'down' | 'edit' | 'run' | 'remove';
  label: string;
  icon: ReactNode;
  disabled: boolean;
  run: () => void;
}

export interface AgentQueueProps<T> {
  items: ReadonlyArray<T>;
  getId: (item: T) => string;
  getText: (item: T) => string;
  onReorder?: (items: Array<T>) => void;
  onRemove?: (item: T) => void;
  onRunNow?: (item: T) => void;
  editor?: {
    draft: QueueDraft | null;
    onChange: (draft: QueueDraft | null) => void;
    /** Replace this item and clear the draft together after a successful edit. */
    onSave: (item: T, draft: QueueDraft) => void;
  };
  pending?: boolean;
  title?: ReactNode;
  actions?: ReactNode;
  renderItem?: (item: T, text: ReactNode) => ReactNode;
  /** Use the buttons as supplied, or map the same bound actions to a custom menu. */
  renderActions?: (
    item: T,
    controls: ReactNode,
    actions: ReadonlyArray<QueueAction>,
  ) => ReactNode;
  empty?: ReactNode;
  className?: string;
  translate?: (label: string) => string;
}

export function AgentQueue<T>({
  items,
  getId,
  getText,
  onRemove,
  onReorder,
  onRunNow,
  editor,
  pending = false,
  title,
  actions,
  renderItem,
  renderActions,
  empty,
  className,
  translate: t = (label) => label,
}: AgentQueueProps<T>) {
  const id = useId();
  const draft = editor?.draft;
  const locked = pending || !!draft;
  const missing = draft && !items.some((item) => getId(item) === draft.id);

  if (!items.length && !missing) {
    return empty ?? null;
  }

  function row(item: T, index: number) {
    const key = getId(item);
    const text = getText(item);

    function move(by: number) {
      const to = index + by;

      if (locked || to < 0 || to >= items.length) {
        return;
      }

      const next = items.slice();
      next.splice(index, 1);
      next.splice(to, 0, item);
      onReorder?.(next);
    }

    if (editor && draft?.id === key) {
      const stale = text !== draft.original;

      return (
        <li key={key} className="grid min-w-0 gap-1.5 py-1">
          <Textarea
            autoFocus
            aria-label={t('Edit queued message')}
            className="min-h-12 text-sm"
            value={draft.text}
            disabled={pending}
            onChange={(event) =>
              editor.onChange({ ...draft, text: event.currentTarget.value })
            }
            onKeyDown={(event) => {
              if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
                event.stopPropagation();
                editor.onChange(null);
              }
            }}
          />
          {stale && (
            <span role="alert">
              {t('This message changed. Copy your draft before reopening it.')}
            </span>
          )}
          <div className="flex justify-end gap-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => editor.onChange(null)}
            >
              {t('Cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={pending || stale || !draft.text.trim()}
              onClick={() => editor.onSave(item, draft)}
            >
              {t('Save message')}
            </Button>
          </div>
        </li>
      );
    }

    const label = (
      <span className="block truncate" title={text}>
        {text}
      </span>
    );

    const available: Array<QueueAction> = [];

    function add(id: QueueAction['id'], run: () => void, disabled = false) {
      const [name, Icon] = actionDetails[id];
      const blocked = locked || disabled;

      available.push({
        id,
        label: t(name),
        icon: <Icon aria-hidden className="size-3.5" />,
        disabled: blocked,
        run: () => {
          if (!blocked) {
            run();
          }
        },
      });
    }

    if (onReorder) {
      add('up', () => move(-1), index === 0);

      add('down', () => move(1), index === items.length - 1);
    }

    if (editor) {
      add('edit', () => editor.onChange({ id: key, original: text, text }));
    }

    if (onRunNow) {
      add('run', () => onRunNow(item));
    }

    if (onRemove) {
      add('remove', () => onRemove(item));
    }

    const buttons = available.map((action) => (
      <Button
        key={action.id}
        aria-label={action.label + ' ' + text}
        title={action.label}
        type="button"
        size="icon-sm"
        className="size-7"
        variant="ghost"
        disabled={action.disabled}
        onClick={action.run}
      >
        {action.icon}
      </Button>
    ));

    return (
      <li
        key={key}
        className="flex min-w-0 flex-wrap items-center gap-1 py-0.5"
      >
        <div className="min-w-0 flex-1 basis-20">
          {renderItem ? renderItem(item, label) : label}
        </div>
        <div className="flex flex-wrap items-center">
          {renderActions ? renderActions(item, buttons, available) : buttons}
        </div>
      </li>
    );
  }

  return (
    <section
      data-slot="agent-queue"
      aria-labelledby={id}
      aria-busy={pending}
      className={
        'bg-muted/50 min-w-0 rounded-xl border px-3 py-1.5 text-sm ' +
        (className ?? '')
      }
    >
      <div className="text-muted-foreground flex items-center justify-between gap-1 text-xs">
        <span id={id}>
          {title ?? t('Queued')} · {items.length}
        </span>
        {actions}
      </div>
      {missing && editor && (
        <div role="alert" className="text-xs">
          {t('This item left the queue. Your draft is still available.')}
          <Textarea
            readOnly
            value={draft.text}
            aria-label={t('Unsent draft')}
          />
          <Button
            size="sm"
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => editor.onChange(null)}
          >
            {t('Dismiss')}
          </Button>
        </div>
      )}
      <ScrollShadow
        data-slot="queue-list"
        className="[--scroll-shadow-size:9px] [&>[aria-hidden]]:mask-[linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]"
        viewportClassName="max-h-40 overscroll-contain"
      >
        <ol>{items.map(row)}</ol>
      </ScrollShadow>
    </section>
  );
}
