import { useEffect, useState } from 'react';

import { AssigneePicker, entityOption } from '@kit/entity-picker';
import { Button } from '@kit/ui/button';

import type { Assignment } from './assignment';

const staff = [
  { id: 'p1', label: 'Ada Lin' },
  { id: 'p2', label: 'Otis Cole' },
  { id: 'p3', label: 'Maya West', description: 'Outside this project' },
];

async function read(url: string) {
  const result = await fetch(url, { cache: 'no-store' });
  if (!result.ok) throw Error('Directory unavailable');
  const row: Assignment = await result.json();
  return row;
}
export function ServerExample() {
  const [url, setUrl] = useState('');
  const [current, set] = useState<Assignment>();
  const [pending, busy] = useState(false);
  const [error, fail] = useState('');
  const [lost, lose] = useState(false);
  const [attempt, retry] = useState(0);

  useEffect(() => {
    let disposed = false;
    const endpoint = url || '/api/assignment-demo?case=' + crypto.randomUUID();

    if (!url) {
      setUrl(endpoint);
      return;
    }

    void read(endpoint).then(
      (row) => {
        if (!disposed) {
          set(row);
          fail('');
        }
      },
      () => {
        if (!disposed) fail('Could not load owner.');
      },
    );

    return () => {
      disposed = true;
    };
  }, [url, attempt]);

  async function assign(owner: string | null, elsewhere = false) {
    if (!current || pending) return;
    busy(true);
    fail('');

    const body = JSON.stringify({
      requestId: crypto.randomUUID(),
      owner,
      revision: current.revision,
    });

    try {
      const result = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });

      if (result.status === 403) {
        fail('Assignment refused by project policy.');
        return;
      }

      if (result.status === 409) {
        set(await read(url));
        fail('Owner changed elsewhere. Review the new owner.');
        return;
      }

      if (!result.ok || lost) throw Error('Unknown outcome');

      if (elsewhere) {
        fail('Another editor changed this record. Try assigning it.');
        return;
      }

      const row: Assignment = await result.json();
      set(row);
    } catch {
      try {
        set(await read(url));
        fail('Response interrupted. Reloaded the current owner.');
      } catch {
        set(undefined);
        fail('Unknown outcome. Refresh before trying again.');
      }
    } finally {
      busy(false);
      lose(false);
    }
  }

  if (!current)
    return error ? (
      <Button onClick={() => retry((n) => n + 1)}>Retry owner lookup</Button>
    ) : (
      <p role="status">Loading owner…</p>
    );

  return (
    <section className="mx-auto max-w-md space-y-4">
      <h2 className="font-semibold">
        Approval reviewer · Revision {current.revision}
      </h2>
      <AssigneePicker
        {...entityOption}
        label="Reviewer"
        options={staff}
        value={current.owner}
        pending={pending}
        clearable
        eligibleSelf={staff[0]!}
        onChange={(id) => void assign(id)}
        error={error}
      />
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={lost}
          disabled={pending}
          onChange={(e) => lose(e.target.checked)}
        />
        Simulate a lost response
      </label>
      <Button
        disabled={pending}
        variant="outline"
        onClick={() => void assign(current.owner === 'p1' ? 'p2' : 'p1', true)}
      >
        Reassign in another session
      </Button>
    </section>
  );
}
