import assert from 'node:assert/strict';

import {
  advanceBatchMigration,
  resumeBatchMigration,
  type MigrationLedger,
  type MigrationRunState,
  type MigrationBatch,
} from '@makerkit/imports/migration';

// A transaction fixture for an existing Internal Tools run. Production supplies
// migrationLedger({tx, runId, scope}) with the same port and locked rows.
export async function checkLedger() {
  const now = new Date('2026-12-01T10:00:00Z');

  let run: MigrationRunState = {
    id: 'migration-7',
    status: 'stopped',
    step: 8,
    updatedAt: now,
  };

  const batch: MigrationBatch = {
    id: 'chunk-2',
    status: 'staged',
    step: 'contacts',
    attempts: 2,
    unresolved: 0,
    importRunId: 'child-19',
  };

  let applied = false;
  let done = false;

  const ledger: MigrationLedger<MigrationRunState, string, string> = {
    async lockRun() {
      return run;
    },
    async updateRun(change) {
      run = { ...run, ...change };
    },
    async nextBatch() {
      return applied ? null : batch;
    },
    async readAttempt(id) {
      assert.equal(id, batch.importRunId);

      return {
        status: done ? 'done' : 'queued',
        created: 1,
        updated: 0,
        unchanged: 0,
        failed: 0,
        error: null,
        failures: [],
      };
    },
    async updateBatch(id, change) {
      assert.equal(id, batch.id);
      assert.equal(change.attempts, 2);
      assert.equal(change.status, 'applied');
      applied = true;
    },
    async touch(updatedAt) {
      run = { ...run, updatedAt };
    },
    async measure() {
      return { revision: 'locked-source', total: 1, rows: 1 };
    },
    // This queued child has no failed attempt to reset.
    async resetUnsuccessfulAttempts() {},
  };

  const resumed = await resumeBatchMigration({
    ledger,
    now,
    actingBy: 'operator',
    stallMs: 60000,
    previewed: null,
  });

  assert.equal(resumed.status, 'started');

  const advance = (expected: number) =>
    advanceBatchMigration({
      ledger,
      expected,
      now,
      unavailable: 'FORBIDDEN',
      missingAttempt: 'ROWS',
      definition: () => ({ steps: ['contacts'] }),
      async prepare() {
        throw Error('Never restage a queued or completed attempt');
      },
    });

  assert.equal((await advance(8)).status, 'idle');
  const phase = await advance(9);
  assert.equal(phase.status, 'work');
  assert.equal(phase.importRunId, 'child-19');
  done = true;
  assert.equal((await advance(9)).status, 'ended');
  assert.equal(run.status, 'done');
  assert.equal(run.id, 'migration-7');
  assert.equal((await advance(9)).status, 'idle');

  console.log(
    'Verified migration resume, stale delivery and existing child identity',
  );
}
