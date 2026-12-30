# @kit/integration-center

Generated with pnpm api-report.

```ts
export { IntegrationCenter, type ProviderAction, type IntegrationCard, type IntegrationCenterProps, } from './center';
export type { Integration, IntegrationRequest, IntegrationAction, IntegrationPolicy, } from './model';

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
export type IntegrationPolicy = (item: Integration) => ReadonlyArray<IntegrationAction>;
export declare function integrationActions(item: Integration, allowedActions?: IntegrationPolicy): Array<IntegrationAction>;
export declare function filterIntegrations(items: ReadonlyArray<Integration>, query: string, filter: 'all' | 'installed' | 'attention'): Integration[];

import { type ReactNode } from 'react';
import { type Integration, type IntegrationPolicy, type IntegrationRequest } from './model';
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
    renderDetails?: (item: Integration, context: {
        pending: boolean;
        details: ReactNode;
    }) => ReactNode;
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
export declare function IntegrationCenter(props: IntegrationCenterProps): import("react").JSX.Element;
```
