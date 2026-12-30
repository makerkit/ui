'use client';
import { Check, Plug, Search } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';

import {
  integrationActions,
  filterIntegrations,
  type Integration,
  type IntegrationAction,
  type IntegrationPolicy,
  type IntegrationRequest,
} from './model';

export interface ProviderAction {
  id: string;
  label: string;
  run: (request: IntegrationRequest<string>) => Promise<void>;
}
export interface IntegrationCard {
  item: Integration;
  icon: ReactNode;
  status: ReactNode;
  trigger: ReactNode;
}
export interface IntegrationCenterProps {
  items: ReadonlyArray<Integration>;
  onAction: (request: IntegrationRequest) => Promise<void>;
  renderIcon?: (item: Integration) => ReactNode;
  renderStatus?: (item: Integration) => ReactNode;
  renderCard?: (card: IntegrationCard) => ReactNode;
  renderDetails?: (
    item: Integration,
    context: { pending: boolean; details: ReactNode },
  ) => ReactNode;
  allowedActions?: IntegrationPolicy;
  customActions?: (item: Integration) => ReadonlyArray<ProviderAction>;
  filters?: ReadonlyArray<{
    id: string;
    label: string;
    matches: (item: Integration) => boolean;
  }>;
  translate?: (message: string) => string;
  className?: string;
}

const actions = {
  connect: 'Connect',
  sync: 'Sync now',
  disconnect: 'Disconnect',
  reconnect: 'Reconnect',
};

const statuses = {
  available: 'Available',
  connected: 'Connected',
  attention: 'Needs attention',
};

const colors = {
  connected: 'bg-emerald-500',
  attention: 'bg-amber-500',
  available: 'bg-muted-foreground/40',
};

const builtIns = {
  all: 'All apps',
  installed: 'Installed',
  attention: 'Needs attention',
};

function fallback(node: ReactNode, standard: ReactNode) {
  return node === undefined ? standard : node;
}

function label(text: string) {
  return text;
}

export function IntegrationCenter(props: IntegrationCenterProps) {
  const {
    items,
    onAction,
    allowedActions,
    translate: t = label,
    filters = [],
  } = props;

  const [query, search] = useState('');
  const [selected, select] = useState('all');
  const [active, open] = useState<Pick<Integration, 'id' | 'version'>>();
  const [confirm, setConfirm] = useState(false);
  const [error, fail] = useState(false);
  const [pending, wait] = useState(false);
  const lock = useRef(false);
  const retries = useRef(new Map<string, string>());

  const current = items.find(
    (item) => item.id === active?.id && item.version === active.version,
  );

  const filter = filters.find((option) => 'custom:' + option.id === selected);

  const key = filter || Object.hasOwn(builtIns, selected) ? selected : 'all';

  const matches = filterIntegrations(
    items,
    query,
    Object.hasOwn(builtIns, key) ? (key as keyof typeof builtIns) : 'all',
  );

  const results = filter ? matches.filter(filter.matches) : matches;
  const permitted = current ? integrationActions(current, allowedActions) : [];

  const extras =
    current && !current.readOnly ? (props.customActions?.(current) ?? []) : [];

  const disconnecting = confirm && permitted.includes('disconnect');

  function close() {
    if (lock.current) {
      return;
    }

    open(undefined);
    fail(false);
    setConfirm(false);
  }

  async function run(action: IntegrationAction | ProviderAction) {
    if (!current || lock.current) {
      return;
    }

    if (typeof action === 'string') {
      if (!permitted.includes(action)) {
        return;
      }

      if (action === 'disconnect' && !disconnecting) {
        setConfirm(true);
        return;
      }
    } else if (!extras.includes(action)) {
      return;
    }

    const { id, version } = current;
    const name = typeof action === 'string' ? action : action.id;
    const identity = JSON.stringify([id, version, typeof action, name]);
    const requestId = retries.current.get(identity) ?? crypto.randomUUID();
    retries.current.set(identity, requestId);
    lock.current = true;
    wait(true);
    fail(false);

    try {
      const request = { id, version, requestId };

      if (typeof action === 'string') {
        await onAction({ ...request, action });
      } else {
        await action.run({ ...request, action: action.id });
      }

      retries.current.delete(identity);
      open(undefined);
      setConfirm(false);
    } catch {
      fail(true);
    } finally {
      lock.current = false;
      wait(false);
    }
  }

  const options = [
    ...Object.entries(builtIns).map(([id, text]) => ({ id, label: t(text) })),
    ...filters.map((option) => ({
      id: 'custom:' + option.id,
      label: option.label,
    })),
  ];

  const details = current && (
    <>
      {current.account && (
        <div className="bg-muted rounded-lg p-3 text-sm">
          {current.account}
          {current.lastSync && (
            <p className="text-muted-foreground">
              {t('Last sync')} · {current.lastSync}
            </p>
          )}
        </div>
      )}
    </>
  );

  return (
    <section
      data-slot="integration-center"
      aria-label={t('Integrations')}
      className={'space-y-5 ' + (props.className ?? '')}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1" data-slot="integration-filters">
          {options.map((option) => (
            <Button
              key={option.id}
              type="button"
              size="sm"
              aria-pressed={key === option.id}
              variant={key === option.id ? 'secondary' : 'ghost'}
              onClick={() => select(option.id)}
            >
              {option.label}
            </Button>
          ))}
        </div>
        <div className="relative w-full sm:w-60">
          <Search
            aria-hidden
            className="text-muted-foreground absolute top-2.5 left-3 size-4"
          />
          <Input
            aria-label={t('Search integrations')}
            placeholder={t('Search apps…')}
            className="pl-9"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </div>
      </div>
      <div
        data-slot="integration-grid"
        className="grid [grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-4"
      >
        {results.map((item) => {
          const graphic = props.renderIcon?.(item);

          const icon =
            graphic === null ? null : (
              <span className="grid size-11 place-items-center rounded-xl border shadow-xs">
                {fallback(graphic, <Plug aria-hidden />)}
              </span>
            );

          const status = fallback(
            props.renderStatus?.(item),
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <span className={'size-2 rounded-full ' + colors[item.status]} />
              {t(statuses[item.status])}
            </span>,
          );

          const actionLabel = item.status === 'available' ? 'Set up' : 'Manage';

          const trigger = (
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label={t('View {name}').replace('{name}', () => item.name)}
              onClick={() => open({ id: item.id, version: item.version })}
            >
              {t(item.readOnly ? 'Details' : actionLabel)}
            </Button>
          );

          const custom = props.renderCard?.({ item, icon, status, trigger });

          if (custom === null) {
            return null;
          }

          return (
            <article
              data-slot="integration-card"
              key={item.id}
              className="bg-card flex min-w-0 flex-col gap-3 rounded-xl border p-5 wrap-anywhere shadow-sm"
            >
              {fallback(
                custom,
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {icon}
                    {status}
                  </div>
                  <div>
                    <h3 className="font-semibold">{item.name}</h3>
                    <p className="text-muted-foreground mt-1 text-sm">
                      {item.description}
                    </p>
                  </div>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                    <span className="text-muted-foreground text-xs">
                      {item.category}
                    </span>
                    {trigger}
                  </div>
                </>,
              )}
            </article>
          );
        })}
      </div>
      {!results.length && (
        <p role="status" className="text-muted-foreground py-12 text-center">
          {t('No matching integrations')}
        </p>
      )}
      <Dialog
        open={!!active}
        onOpenChange={(value) => {
          if (!value) {
            close();
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-auto wrap-anywhere">
          <DialogTitle>{current?.name ?? t('Integrations')}</DialogTitle>
          <DialogDescription>
            {current?.description ??
              t(
                'This connection changed. Close and reopen for current details.',
              )}
          </DialogDescription>
          {current && (
            <>
              <div data-slot="integration-details">
                {fallback(
                  props.renderDetails?.(current, { pending, details }),
                  details,
                )}
              </div>
              {current.issue && (
                <p className="text-destructive text-sm">{current.issue}</p>
              )}
              <h4 className="text-sm font-medium">{t('App permissions')}</h4>
              <ul className="space-y-2 text-sm">
                {current.permissions.map((permission) => (
                  <li className="flex gap-2" key={permission}>
                    <Check aria-hidden className="size-4 shrink-0" />
                    {permission}
                  </li>
                ))}
              </ul>
            </>
          )}
          {pending && <p role="status">{t('Working…')}</p>}
          {!pending && (
            <>
              {current && disconnecting && (
                <p role="alert">
                  {t('Disconnect {name} and stop future updates?').replace(
                    '{name}',
                    () => current.name,
                  )}
                </p>
              )}
              {error && (
                <p role="alert">
                  {t(
                    'Could not confirm the change. Check the connection before retrying.',
                  )}
                </p>
              )}
              <div
                data-slot="integration-actions"
                className="flex flex-wrap justify-end gap-2"
              >
                <Button type="button" variant="outline" onClick={close}>
                  {t(disconnecting ? 'Cancel' : 'Close')}
                </Button>
                {!disconnecting &&
                  extras.map((action) => (
                    <Button
                      key={'custom:' + action.id}
                      type="button"
                      variant="outline"
                      onClick={() => void run(action)}
                    >
                      {action.label}
                    </Button>
                  ))}
                {permitted
                  .filter((action) => !disconnecting || action === 'disconnect')
                  .map((action) => (
                    <Button
                      type="button"
                      key={action}
                      variant={
                        action === 'disconnect' ? 'destructive' : 'default'
                      }
                      onClick={() => void run(action)}
                    >
                      {t(
                        disconnecting ? 'Confirm disconnect' : actions[action],
                      )}
                    </Button>
                  ))}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
