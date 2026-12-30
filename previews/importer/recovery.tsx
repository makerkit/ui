'use client';

import { useState } from 'react';

import { ImportWizard, type ImportAdapter, type Run } from '@kit/importer';
import { Button } from '@kit/ui/button';

const delay = () => new Promise<void>((resolve) => setTimeout(resolve, 500));

const counts = {
  total: 1,
  created: 1,
  updated: 0,
  unchanged: 0,
  rejected: 0,
  pending: 0,
};

export function Recovery() {
  const [attempts, count] = useState(0);
  const [scope, switchScope] = useState(0);
  const [requests] = useState(() => new Map<string, Run>());

  const adapter: ImportAdapter = {
    scope: String(scope),
    requestId: () => crypto.randomUUID(),
    async preview({ file }, { requestId }) {
      await delay();

      return {
        token: requestId,
        mode: 'batches',
        rows: [],
        counts,
        notes: [file.name],
        resumable: true,
      };
    },
    async start(_token, { requestId }) {
      count((n) => n + 1);

      requests.set(requestId, {
        id: requestId,
        status: 'failed',
        message: 'The worker paused at checkpoint zero.',
        canResume: true,
      });

      await delay();
      throw Error('Lost response');
    },
    async lookup(id) {
      return requests.get(id) ?? null;
    },
    async command(id) {
      const run: Run = {
        id,
        status: 'completed',
        receipt: { counts, rows: [], reconciled: true },
      };

      requests.set(id, run);
      return { ok: true, value: run };
    },
  };

  return (
    <div className="space-y-3">
      <p>Simulated lost response · {attempts} start requests</p>
      <Button
        type="button"
        variant="outline"
        onClick={() => switchScope((n) => n + 1)}
      >
        Change scope
      </Button>
      <ImportWizard fields={{}} adapter={adapter} />
    </div>
  );
}
