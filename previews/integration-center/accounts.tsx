'use client';
import { Mail } from 'lucide-react';
import { useState } from 'react';

import { IntegrationCenter, type Integration } from '@kit/integration-center';
import { Button } from '@kit/ui/button';

const mailboxes: Integration[] = ['Support', 'Sales'].map((team, index) => ({
  id: team,
  version: 1,
  name: team + ' mailbox',
  account: team.toLowerCase() + '@example.com',
  permissions: ['Read shared conversations'],
  category: 'Email',
  description: 'Route customer replies to the ' + team + ' queue.',
  status: 'connected',
  syncable: true,
  readOnly: index === 1,
}));
export default function Accounts() {
  const [items, setItems] = useState(mailboxes);
  const [receipt, setReceipt] = useState('');

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-5">
      <h2 className="text-xl font-semibold">Shared mailboxes</h2>
      <p className="text-muted-foreground text-sm">
        Open Support and simulate another admin revoking your access. Reopen the
        mailbox to see the updated permissions.
      </p>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setItems(mailboxes);
          setReceipt('');
        }}
      >
        Reset mailboxes
      </Button>
      <IntegrationCenter
        items={items}
        renderIcon={() => <Mail className="size-5 text-blue-500" />}
        renderStatus={(item) => (
          <span className="text-sm">
            {item.readOnly ? 'Viewer' : 'Administrator'}
          </span>
        )}
        renderDetails={(item, { details, pending }) => (
          <div className="space-y-3">
            {details}
            {!item.readOnly && (
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() =>
                  setItems((old) =>
                    old.map((row) =>
                      row.id === item.id
                        ? {
                            ...row,
                            version: row.version + 1,
                            readOnly: true,
                            account: 'Restricted',
                            permissions: [],
                          }
                        : row,
                    ),
                  )
                }
              >
                Simulate access change
              </Button>
            )}
          </div>
        )}
        onAction={async (request) => {
          await new Promise((resolve) => setTimeout(resolve, 300));

          setItems((old) =>
            old.map((row) => {
              if (
                row.id !== request.id ||
                row.version !== request.version ||
                row.readOnly
              )
                return row;

              const { lastSync: _last, account: _account, ...rest } = row;
              const next = { ...rest, version: row.version + 1 };

              if (request.action === 'disconnect')
                return { ...next, status: 'available' };

              return {
                ...next,
                status: 'connected',
                account: row.id.toLowerCase() + '@example.com',
                ...(request.action === 'sync' ? { lastSync: 'Just now' } : {}),
              };
            }),
          );

          setReceipt(request.id + ' · ' + request.action + ' completed');
        }}
      />
      {receipt && <p role="status">{receipt}</p>}
    </div>
  );
}
