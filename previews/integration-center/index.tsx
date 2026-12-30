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
        renderIcon={(item) => {
          if (item.readOnly) return null;
          if (item.status === 'available') return undefined;

          return (
            <span className="text-lg font-bold text-indigo-500">
              {item.name.slice(0, 2)}
            </span>
          );
        }}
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
