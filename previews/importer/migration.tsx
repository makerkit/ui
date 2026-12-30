'use client';
import { useEffect, useState } from 'react';

import {
  MigrationWizard,
  readCsv,
  type MigrationStep,
  type Run,
  type PreviewRow,
} from '@kit/importer';
import { Button } from '@kit/ui/button';

import { counts } from './records';
import { saveFile } from './table';

const sequence = [
  {
    id: 'companies',
    label: 'Companies',
    text: 'ID,Name\nC1,Sora\nC2,\n',
    parents: [],
  },
  {
    id: 'contacts',
    label: 'Contacts',
    text: 'ID,Company\nP1,C1\nP2,C2\n',
    parents: ['companies'],
  },
  {
    id: 'deals',
    label: 'Deals',
    text: 'ID,Company\nD1,C1\n',
    parents: ['companies'],
  },
  {
    id: 'deal-contacts',
    label: 'Deal contacts',
    text: 'ID,Deal,Contact\nL1,D1,P1\n',
    parents: ['deals', 'contacts'],
  },
];

const empty: MigrationStep[] = sequence.map((s) => ({
  id: s.id,
  label: s.label,
  dependsOn: s.parents,
}));

function samples() {
  return empty.map((s, i) => ({
    ...s,
    file: new File([sequence[i]!.text], s.id + '.csv'),
  }));
}

async function check(steps: MigrationStep[]) {
  const accepted = new Map<string, Set<string>>();
  const next: MigrationStep[] = [];

  for (const [index, step] of steps.entries()) {
    const { headers, rows } = await readCsv(step.file!, { rows: 500 });
    const expected = sequence[index]!.text.split('\n')[0]!;
    if (headers.join(',') !== expected) throw Error('Unexpected columns');
    const ids = new Set<string>();

    const results = rows.map(([id, ...values], i): PreviewRow => {
      const ok =
        !!id &&
        !ids.has(id) &&
        (step.dependsOn?.length
          ? step.dependsOn.every((parent, j) =>
              accepted.get(parent)?.has(values[j] ?? ''),
            )
          : !!values[0]);

      if (ok) ids.add(id);

      return {
        id: step.id + i,
        file: step.file!.name,
        row: i + 2,
        action: ok ? 'create' : 'rejected',
        values: { id: id ?? null },
      };
    });

    accepted.set(step.id, ids);

    next.push({
      ...step,
      preview: {
        token: crypto.randomUUID(),
        mode: 'partial',
        counts: counts(results),
        rows: results,
      },
    });
  }

  return next;
}

type Phase = 'processing' | 'failed' | 'stopped' | 'completed';
export function Migration() {
  const [steps, set] = useState<MigrationStep[]>(empty);
  const [phase, move] = useState<Phase>();
  const [hidden, hide] = useState(false);
  const [error, warn] = useState(false);
  const [busy, wait] = useState(false);
  const [fixture, remember] = useState(false);
  // Only the built-in synthetic scenario can reopen after reload. Never persist a user's file.
  const key = 'makerkit-ui-fixture-migration';

  useEffect(() => {
    const saved = sessionStorage.getItem(key);

    if (
      saved === 'processing' ||
      saved === 'failed' ||
      saved === 'stopped' ||
      saved === 'completed'
    ) {
      let live = true;

      void check(samples()).then((result) => {
        if (live) {
          set(result);
          remember(true);
          move(saved);
        }
      });

      return () => {
        live = false;
      };
    }
  }, []);

  useEffect(() => {
    if (phase && fixture) sessionStorage.setItem(key, phase);
    if (phase !== 'processing') return;
    const timer = setTimeout(() => move('failed'), 1800);
    return () => clearTimeout(timer);
  }, [phase, fixture]);

  const completed = phase === 'completed';
  const settled = completed ? steps.length : Number(!!phase);
  const all = steps.flatMap((s) => s.preview?.rows ?? []);
  const done = steps.slice(0, settled).flatMap((s) => s.preview?.rows ?? []);

  const totals = {
    ...counts(done),
    total: all.length,
    pending: all.length - done.length,
  };

  const run: Run | undefined = phase
    ? {
        id: 'CRM-42',
        status: phase,
        counts: totals,
        canResume: phase === 'failed' || phase === 'stopped',
        canStop: phase === 'processing',
        ...(phase === 'failed'
          ? {
              message:
                'Contact worker interrupted. Companies are already committed.',
            }
          : {}),
        ...(completed
          ? { receipt: { counts: totals, rows: all, reconciled: true } }
          : {}),
      }
    : undefined;

  function reset() {
    set(empty);
    move(undefined);
    remember(false);
    warn(false);
    sessionStorage.removeItem(key);
  }

  if (hidden)
    return <Button onClick={() => hide(false)}>Reopen migration</Button>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {phase ? (
          <>
            <Button variant="outline" onClick={() => hide(true)}>
              Close migration
            </Button>
            {completed && (
              <Button variant="outline" onClick={reset}>
                New migration
              </Button>
            )}
          </>
        ) : (
          <>
            <Button
              disabled={busy}
              onClick={() => {
                reset();
                set(samples());
                remember(true);
              }}
            >
              Load example files
            </Button>
            {sequence.map((s) => (
              <Button
                key={s.id}
                variant="ghost"
                size="sm"
                onClick={() => saveFile(s.id + '.csv', s.text)}
              >
                {s.id}.csv
              </Button>
            ))}
          </>
        )}
      </div>
      {error && (
        <p role="alert">
          Check file columns against the templates and use up to 500 rows.
        </p>
      )}
      <MigrationWizard
        busy={busy}
        steps={steps.map((s, i) => {
          if (i < settled)
            return {
              ...s,
              run: { id: s.id, status: 'completed', receipt: s.preview! },
            };

          if (i === 1 && phase === 'failed')
            return { ...s, run: { id: 'contacts', status: 'failed' } };

          if (i > settled)
            return {
              ...s,
              ...(phase ? { blocked: 'Waiting for the previous step' } : {}),
            };

          return s;
        })}
        run={run}
        onFile={(id, file) => {
          remember(false);
          warn(false);

          set(
            steps.map(({ preview: _, file: old, ...s }) => {
              const next = id === s.id ? file : old;
              return next ? { ...s, file: next } : s;
            }),
          );
        }}
        onPreview={async () => {
          wait(true);
          warn(false);

          try {
            set(await check(steps));
          } catch {
            warn(true);
          } finally {
            wait(false);
          }
        }}
        onConfirm={() => move('processing')}
        onResume={() => move('completed')}
        onStop={() => move('stopped')}
        renderStep={(s) => (
          <div className="text-muted-foreground text-xs">
            Fixed mapping ·{' '}
            {sequence.find((x) => x.id === s.id)!.text.split('\n')[0]}
            {s.preview?.rows
              .filter((r) => r.action === 'rejected')
              .map((r) => (
                <p key={r.id}>
                  Row {r.row} ·{' '}
                  {s.id === 'companies'
                    ? 'Missing company details'
                    : 'Missing or rejected parent'}
                </p>
              ))}
          </div>
        )}
      />
    </div>
  );
}
