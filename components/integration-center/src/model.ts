export interface Integration {
  id: string;
  version: number;
  name: string;
  description: string;
  category: string;
  permissions: ReadonlyArray<string>;
  status: 'available' | 'connected' | 'attention';
  account?: string;
  lastSync?: string;
  issue?: string;
  readOnly?: boolean;
  syncable?: boolean;
}

export type IntegrationAction = 'connect' | 'reconnect' | 'sync' | 'disconnect';
export interface IntegrationRequest<A extends string = IntegrationAction> {
  id: string;
  version: number;
  action: A;
  requestId: string;
}

export type IntegrationPolicy = (
  item: Integration,
) => ReadonlyArray<IntegrationAction>;
export function integrationActions(
  item: Integration,
  allowedActions?: IntegrationPolicy,
): Array<IntegrationAction> {
  const allowed = allowedActions?.(item);
  const defaults = availableActions(item);

  return allowed
    ? defaults.filter((action) => allowed.includes(action))
    : defaults;
}
function availableActions(item: Integration): Array<IntegrationAction> {
  if (item.readOnly) {
    return [];
  }

  if (item.status === 'available') {
    return ['connect'];
  }

  if (item.status === 'attention') {
    return ['reconnect', 'disconnect'];
  }

  return item.syncable ? ['sync', 'disconnect'] : ['disconnect'];
}

export function filterIntegrations(
  items: ReadonlyArray<Integration>,
  query: string,
  filter: 'all' | 'installed' | 'attention',
) {
  const term = query.trim().toLowerCase();

  return items.filter(
    (item) =>
      (filter === 'all' ||
        (filter === 'installed'
          ? item.status !== 'available'
          : item.status === 'attention')) &&
      [item.name, item.description, item.category, item.account].some((value) =>
        value?.toLowerCase().includes(term),
      ),
  );
}
