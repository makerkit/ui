'use client';
import { Button } from '@kit/ui/button';

import type { RendererProps } from './respondent';
import { useResponseNavigation } from './response-navigation';

export function ResponseRecovery({
  session: navigation,
  props,
}: {
  session: ReturnType<typeof useResponseNavigation>;
  props: RendererProps;
}) {
  const {
    t,
    session,
    state,
    status,
    report,
    waiting,
    merge,
    resolve,
    run,
    result,
  } = navigation;

  return (
    <>
      {' '}
      {state.recoveryPending && <p>Unfinished edits need recovery.</p>}
      {status === 'uncertain' && (
        <div role="alert">
          {t('The last write may have succeeded.')}{' '}
          <Button
            type="button"
            disabled={waiting}
            onClick={() =>
              void run(async () => {
                result(await session.retry());
              })
            }
          >
            {t('Retry same request')}
          </Button>
        </div>
      )}
      {(status === 'reconciling' ||
        state.recoveryPending ||
        status === 'uncertain') &&
        props.onRecovery && (
          <Button
            type="button"
            onClick={() => void run(async () => props.onRecovery?.(session))}
          >
            {t('Recover response')}
          </Button>
        )}
      {status === 'conflict' && (
        <div role="alert">
          {t('This draft changed elsewhere.')}{' '}
          {props.latest && (
            <Button
              type="button"
              onClick={() =>
                void run(async () => {
                  const latest = await props.latest!();
                  const r = session.rebase(latest);

                  if (r.kind === 'conflict') {
                    resolve({
                      latest,
                      pending: r.conflicts.map((c) => ({
                        kind: c.kind,
                        path: c.path,
                        choice: 'take-server',
                      })),
                    });
                  } else if (r.kind === 'blocked') {
                    report('Reload this draft to continue.');
                  }
                })
              }
            >
              {t('Compare edits')}
            </Button>
          )}
        </div>
      )}
      {merge && status === 'conflict' && (
        <div>
          {merge.pending.map((c, i) => (
            <label className="block py-2" key={i}>
              <input
                type="checkbox"
                checked={c.choice === 'keep-local'}
                onChange={(e) =>
                  resolve({
                    ...merge,
                    pending: merge.pending.map((p, j) =>
                      i === j
                        ? {
                            ...p,
                            choice: e.target.checked
                              ? 'keep-local'
                              : 'take-server',
                          }
                        : p,
                    ),
                  })
                }
              />{' '}
              {t('Keep my edit for {field} instead of saved value').replace(
                '{field}',
                () => c.path.join(' / '),
              )}
            </label>
          ))}
          <Button
            type="button"
            onClick={() => {
              if (
                session.rebase(merge.latest, merge.pending).kind === 'rebased'
              ) {
                resolve(undefined);
                report('Edits merged. Save to confirm.');
              } else {
                report('Reload the latest version.');
              }
            }}
          >
            {t('Merge edits')}
          </Button>
        </div>
      )}
    </>
  );
}
