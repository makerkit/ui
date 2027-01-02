# Integration Center

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

Connect workspace apps, check access and repair expired connections.

Try the full-page [growth dashboard example](https://ui.makerkit.dev/screens/analytics). Open Integrations to connect or disconnect a sample data source and see the sidebar count update.

## Installation

Run `npx @makerkit/cli plugins add integration-center` at the kit root.

## Workspace apps

Search for HubSpot, reconnect the account and run a sync.

```tsx
'use client';
import { useState } from 'react';

import { IntegrationCenter, type Integration } from '@kit/integration-center';
const catalog: Integration[] = [
  {
    id: 'slack',
    name: 'Slack',
    description: 'Post new deal alerts in a team channel.',
    category: 'Communication',
    status: 'connected',
    account: '#sales',
    permissions: ['List public channels', 'Send messages'],
    version: 1,
  },
  {
    id: 'hubspot',
    name: 'HubSpot',
    description: 'Keep companies and contact details up to date.',
    category: 'CRM',
    status: 'attention',
    issue: 'Access expired. Reconnect to resume syncing.',
    permissions: ['Read contacts', 'Update companies'],
    syncable: true,
    version: 1,
  },
  {
    id: 'stripe',
    name: 'Stripe',
    description: 'Show invoices and subscription history on accounts.',
    category: 'Billing',
    status: 'available',
    permissions: ['Read invoices and subscriptions'],
    syncable: true,
    version: 1,
  },
  {
    id: 'drive',
    name: 'Google Drive',
    description: 'Attach shared project files to customer records.',
    category: 'Storage',
    status: 'available',
    permissions: ['Read selected files'],
    version: 1,
  },
  {
    id: 'linear',
    name: 'Linear',
    description: 'Create issues from support conversations.',
    category: 'Engineering',
    status: 'available',
    permissions: ['Create issues'],
    version: 1,
  },
  {
    id: 'calendar',
    name: 'Google Calendar',
    description: 'Check team availability when scheduling calls.',
    category: 'Scheduling',
    status: 'connected',
    account: 'Operations',
    permissions: ['Read free and busy times'],
    readOnly: true,
    version: 1,
  },
];
export default function Apps() {
  const [items, set] = useState(catalog);

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-5">
      <h2 className="text-2xl font-semibold">Workspace integrations</h2>
      <p className="text-muted-foreground text-sm">
        Try a connection with sample data. No external accounts are accessed.
      </p>
      <IntegrationCenter
        items={items}
        renderIcon={(item) => (
          <span className="text-lg font-bold text-indigo-500">
            {item.name.slice(0, 2)}
          </span>
        )}
        onAction={async ({ id, action, version }) => {
          await new Promise((resolve) => setTimeout(resolve, 450));

          set((previous) =>
            previous.map((item) => {
              if (item.id !== id || item.version !== version) return item;

              const {
                issue: _issue,
                account,
                lastSync: _lastSync,
                ...base
              } = item;

              if (action === 'disconnect')
                return { ...base, status: 'available', version: version + 1 };

              return {
                ...base,
                status: 'connected',
                version: version + 1,
                account: account ?? 'Atlas Studio',
                ...(action === 'sync'
                  ? { lastSync: new Date().toLocaleTimeString() }
                  : {}),
              };
            }),
          );
        }}
      />
    </div>
  );
}
```

## Connect your app

Keep credentials, redirects and token exchange on the server. Reauthorize each action against the workspace, actor and expected version. Deduplicate request IDs, refetch uncertain writes and return updated items before resolving the action. Reset the component key on access changes.

## Enterprise marketplace

Try the **Enterprise marketplace** example. Select **Fail next request**, open HubSpot and test the connection twice. The retry keeps the original request ID. Edit the company source field and sync to see the new history entry. Switch to Spanish or filter the catalog to IT-managed apps.

Use a stable ID per connection, even when two accounts use the same provider. Pass the complete authorized list for local search. Use `allowedActions` to narrow the built-in choices for each item. For example, `allowedActions={() => ['sync']}` lets an operator sync an eligible account without disconnecting it. Read-only items expose no actions. Return only permitted provider operations from `customActions`. Each action needs a unique stable ID, a label and an async `run` handler. Treat IDs as independent of labels and reserve the built-in action names.

```tsx
<IntegrationCenter
  items={accounts}
  onAction={saveConnection}
  allowedActions={() => ['sync']}
  filters={[
    { id: 'crm', label: 'CRM', matches: (app) => app.category === 'CRM' },
  ]}
  customActions={(app) =>
    app.status === 'connected'
      ? [{ id: 'test', label: 'Test connection', run: testConnection }]
      : []
  }
  renderCard={({ item, status, trigger }) => (
    <>
      <strong>{item.name}</strong>
      {status}
      {trigger}
    </>
  )}
/>
```

## Shared mailboxes

Open **Shared mailboxes** and simulate a permission change. Updating the version removes the previous account details and blocks stale actions until the new record is opened. Increment the version on every settings or access change. Key the center by workspace, actor and access revision. Reconcile uncertain results before changing payloads. An unchanged connection ID, version and action reuse the request ID after failure within that mounted center.

- `renderIcon(item)` can supply a mark, return `undefined` to use the plug or return `null` to remove the entire icon frame. [Workspace apps](https://ui.makerkit.dev/examples/integration-center-workspace-apps) uses all three choices.
- `renderCard` replaces card content. Place the supplied trigger once so the center owns the dialog. The icon and status are optional. `renderStatus` replaces the default status indicator.
- `renderDetails` replaces the account summary. Use the supplied `details` to keep it and the `pending` flag to disable custom inputs. Permissions, confirmation, errors and action controls remain in the dialog.
- For these renderers, returning `undefined` keeps the default and `null` hides the content. Keep authorization in the app and validate writes again on the server.
- `translate` receives English strings, including accessible names. Preserve the `{name}` placeholder in translated sentences. Supply localized provider content, timestamps, custom actions and filter labels in the app.
- `className` extends the root. Stable `data-slot` names are `integration-center`, `integration-grid`, `integration-card`, `integration-filters`, `integration-details` and `integration-actions`. Dialog content lives in a portal.
