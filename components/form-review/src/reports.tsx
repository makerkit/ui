'use client';
import type { SubmissionFunnel } from '@makerkit/forms';

import { MetricCard, MetricGroup } from '@kit/metrics';
import { FunnelChart, TimeSeriesChart } from '@kit/metrics/charts';
import type { Category } from '@kit/metrics/model';
export function FormFunnel({ stages }: { stages: ReadonlyArray<Category> }) {
  return <FunnelChart stages={stages} />;
}
export function FormAnalytics({
  funnel: f,
  volume,
  visits,
  journey,
  source,
  children,
  translate: t = (s) => s,
}: {
  funnel: SubmissionFunnel;
  source: string;
  translate?: (label: string) => string;
  volume?: Array<{ day: string; completed: number; previous?: number }>;
  visits?: number;
  journey?: Array<Category>;
  children?: React.ReactNode;
}) {
  return (
    <section
      aria-label={t('Form analytics')}
      className="mx-auto grid max-w-7xl gap-6 p-4 sm:p-8"
    >
      <header>
        <h2 className="mb-1 text-2xl font-semibold tracking-tight">
          {t('Response overview')}
        </h2>
        <p className="text-muted-foreground text-sm">
          {source} · {t('Revision')} {f.form.revisionId}
        </p>
      </header>
      <MetricGroup>
        {visits !== undefined && (
          <MetricCard label={t('Recorded views')} value={visits} />
        )}
        <MetricCard label={t('Started')} value={f.started} />
        <MetricCard label={t('Drafts')} value={f.drafts} />
        <MetricCard label={t('Completed')} value={f.finalized} />
        {f.started > 0 && (
          <MetricCard
            label={t('Completion')}
            description={t('Finalized / stored starts')}
            value={f.finalized / f.started}
            format={{ type: 'percent', precision: 1 }}
          />
        )}
      </MetricGroup>
      {volume && (
        <div className="min-w-0 rounded-xl border p-5">
          <TimeSeriesChart
            label={t('Completions by day')}
            data={volume}
            x="day"
            series={[
              { key: 'completed', label: t('Completed') },
              ...(volume.every((v) => v.previous !== undefined)
                ? [
                    {
                      key: 'previous' as const,
                      label: t('Prior period'),
                      dash: '4 4',
                    },
                  ]
                : []),
            ]}
          />
        </div>
      )}
      {journey && <FormFunnel stages={journey} />}
      <div className="grid gap-4 text-sm sm:grid-cols-2 [&_h3]:mb-3 [&_p]:border-t [&_p]:py-2 [&>div]:rounded-xl [&>div]:border [&>div]:p-5">
        <div>
          <h3 className="font-medium">{t('Checkpoints')}</h3>
          {f.checkpoints.map((c) => (
            <p key={c.stepId}>
              {c.stepId} · {c.finalized} {t('of')} {c.captured} {t('completed')}
            </p>
          ))}
        </div>
        <div>
          <h3 className="font-medium">{t('Outcomes')}</h3>
          {f.outcomes.map((o) => (
            <p key={o.outcomeId}>
              {o.outcomeId ?? t('Default')} · {o.finalized}
            </p>
          ))}
        </div>
      </div>
      {children}
    </section>
  );
}
