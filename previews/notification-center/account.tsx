'use client';
import { useRef, useState } from 'react';

import {
  NotificationCenter,
  NotificationPreferenceFields,
  reviewPreferences,
  useNotificationWrites,
  type PreferenceChange,
} from '@kit/notification-center';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import { applySettings, notice, now, scope, topics, wait } from './data';

const channels = [
  { id: 'inbox', label: 'Inbox' },
  { id: 'email', label: 'Email' },
];

const alerts = [
  notice(
    'review',
    'Review',
    'You were mentioned',
    'Check the launch notes.',
    10,
  ),
];

export function AccountSettings() {
  const [responsive, setResponsive] = useState(false);

  const [account, commit] = useState({
    name: 'Mei Lin',
    rows: topics.slice(0, 2),
    revision: 1,
  });

  const server = useRef(account);
  const [name, rename] = useState(account.name);
  const [draft, edit] = useState<readonly PreferenceChange[]>([]);
  const [receipt, report] = useState('');
  const [refuse, refuseNext] = useState(false);
  const [lose, loseNext] = useState(false);
  const [available, setAvailable] = useState(true);
  const topicRows = available ? account.rows : [];
  const receiptId = useRef('');
  const offline = useRef(false);
  const writes = useNotificationWrites(scope);
  const status = writes.state('account');
  const pending = status === 'pending';
  const uncertain = status === 'uncertain';
  const changes = reviewPreferences(topicRows, draft, channels);

  function clear() {
    if (!uncertain) writes.clear('account');
    report('');
  }

  async function save() {
    if (!changes || pending) return;
    const patch = { name, changes, revision: account.revision };
    let verifiedPrevious = false;

    const confirmed = await writes.run(
      'account',
      patch,
      {
        async write(next, { signal, requestId }) {
          await wait();
          if (signal.aborted) return 'unknown';

          if (refuse) {
            refuseNext(false);
            return 'rejected';
          }

          const current = server.current;

          if (next.revision !== current.revision) {
            commit(current);
            return 'rejected';
          }

          server.current = {
            name: next.name,
            revision: current.revision + 1,
            rows: applySettings(current.rows, next.changes),
          };

          receiptId.current = requestId;

          if (lose) {
            loseNext(false);
            offline.current = true;
            return 'unknown';
          }

          commit(server.current);
          return 'confirmed';
        },
        async refresh({ requestId, signal }) {
          await wait();
          signal.throwIfAborted();

          if (offline.current) {
            offline.current = false;
            throw Error('Offline');
          }

          commit(server.current);

          if (requestId === receiptId.current) {
            verifiedPrevious = true;
            return 'confirmed';
          }
        },
      },
      JSON.stringify(patch),
    );

    if (confirmed) {
      edit([]);
      const count = patch.changes.length;

      report(
        `Saved ${name} · ${count} channel ${count === 1 ? 'change' : 'changes'}`,
      );
    } else if (verifiedPrevious && name !== server.current.name) {
      report('Earlier save confirmed. Save your new name separately.');
    }
  }

  return (
    <section className="space-y-4 text-sm">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Account settings</h1>
        <NotificationCenter
          variant="compact"
          scopeKey={scope}
          count={1}
          items={alerts}
          now={now}
          overlay={{
            responsive,
            trigger: (props, state) => (
              <Button
                {...props}
                type="button"
                variant={state.open ? 'secondary' : 'outline'}
              >
                Alerts · 1 unread
              </Button>
            ),
          }}
        />
      </header>
      <form
        className="space-y-4"
        aria-label="Account settings"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
        onReset={(event) => {
          event.preventDefault();
          if (pending || uncertain) return;
          clear();
          rename(account.name);
          edit([]);
        }}
      >
        <label className="block space-y-1">
          Display name
          <Input
            required
            value={name}
            disabled={pending}
            onChange={(event) => {
              clear();
              rename(event.target.value);
            }}
          />
        </label>
        <NotificationPreferenceFields
          value={draft}
          onChange={(next, reason) => {
            if (reason !== 'rebase') clear();
            edit(next);
          }}
          topics={topicRows}
          channels={channels}
          status={status}
        >
          <span role="status" className="me-auto">
            {receipt}
          </span>
          <Button
            type="reset"
            disabled={pending || uncertain}
            variant="outline"
          >
            Reset account
          </Button>
          <Button
            type="submit"
            formNoValidate={uncertain}
            disabled={
              pending ||
              !changes ||
              (!uncertain && !changes.length && name === account.name)
            }
          >
            {uncertain ? 'Check earlier save' : 'Save account'}
          </Button>
        </NotificationPreferenceFields>
      </form>
      <div className="flex flex-wrap gap-2 border-t pt-3">
        <Button
          size="sm"
          variant="outline"
          aria-pressed={responsive}
          onClick={() => setResponsive(!responsive)}
        >
          Use sheet on mobile
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={pending || uncertain}
          aria-pressed={refuse}
          onClick={() => refuseNext(!refuse)}
        >
          Reject next save
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={pending || uncertain}
          aria-pressed={lose}
          onClick={() => loseNext(!lose)}
        >
          Lose save confirmation
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={pending || uncertain}
          onClick={() => setAvailable(!available)}
        >
          {available ? 'Hide topics' : 'Restore topics'}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={pending || uncertain}
          onClick={() => {
            const current = server.current;

            server.current = {
              ...current,
              revision: current.revision + 1,
              rows: current.rows.map((row) =>
                row.id === 'mentions'
                  ? {
                      ...row,
                      locked: { email: 'Email is now required.' },
                      preferences: { ...row.preferences, email: true },
                    }
                  : row,
              ),
            };

            report('Policy updated remotely. Save to check the revision.');
          }}
        >
          Require email remotely
        </Button>
      </div>
    </section>
  );
}
