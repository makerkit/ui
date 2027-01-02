'use client';

import {
  Check,
  Copy,
  FileText,
  PencilLine,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { useState } from 'react';

import { AgentQuestion } from '@kit/agentic';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Textarea } from '@kit/ui/textarea';

import { Comparison, analyze, channels, format, type Result } from './analysis';
import { rank, simulate, validChange, type Assumption, type Run } from './runs';

export function ScenarioQuestion({
  id,
  value,
  change,
  submit,
  cancel,
}: {
  id: string;
  value: Assumption;
  change: (value: Assumption) => void;
  submit: (value: Assumption) => void;
  cancel: () => void;
}) {
  return (
    <AgentQuestion
      custom
      requestKey={id}
      title={
        <span className="flex items-center gap-2">
          <SlidersHorizontal className="text-primary size-4" />
          Model a change in Q2 orders
        </span>
      }
      description="Adjust one channel. Other channels and the average price per order stay fixed."
      value={value}
      onChange={change}
      validate={(item) =>
        validChange(item)
          ? undefined
          : 'Enter a nonzero change between −100% and +100%.'
      }
      onSubmit={submit}
      submitLabel="Run scenario"
      onSkip={cancel}
      translate={(label) => (label === 'Skip' ? 'Cancel' : label)}
      renderAnswer={({ value: item, onChange }) => {
        const preview = validChange(item) ? simulate(item) : undefined;

        return (
          <div className="space-y-3">
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Sales channel"
            >
              {channels.map(({ name, color }) => (
                <Button
                  key={name}
                  variant="outline"
                  size="sm"
                  aria-pressed={item.channel === name}
                  className="aria-pressed:border-primary aria-pressed:bg-primary/5"
                  onClick={() => onChange({ ...item, channel: name })}
                >
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  {name}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="grid gap-1 text-xs font-medium">
                Order change (%)
                <Input
                  type="number"
                  min={-100}
                  max={100}
                  step="any"
                  className="h-8 w-28 tabular-nums"
                  value={Number.isFinite(item.percent) ? item.percent : ''}
                  onChange={(e) =>
                    onChange({ ...item, percent: e.target.valueAsNumber })
                  }
                />
              </label>
              {[-20, -10, 10, 20].map((percent) => (
                <Button
                  key={percent}
                  variant="secondary"
                  size="sm"
                  onClick={() => onChange({ ...item, percent })}
                >
                  {percent > 0 ? '+' : ''}
                  {percent}%
                </Button>
              ))}
            </div>
            {preview && (
              <p className="text-muted-foreground text-xs" aria-live="polite">
                {item.channel} would go from{' '}
                {format('Orders', preview.original)} to{' '}
                <strong className="text-foreground">
                  {format('Orders', preview.modeled)} orders
                </strong>{' '}
                at {format('Revenue', preview.price)} each.
              </p>
            )}
          </div>
        );
      }}
    />
  );
}

function Scenario({ assumption }: { assumption: Assumption }) {
  const model = simulate(assumption);
  const max = Math.max(model.baseline, model.revenue);

  return (
    <section className="bg-card space-y-4 rounded-2xl border p-4 shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Q2 revenue impact</h3>
        <span className="rounded-full bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">
          Simulation
        </span>
      </header>
      {(
        [
          ['Recorded', model.baseline],
          ['Modeled', model.revenue],
        ] as const
      ).map(([label, total]) => (
        <div key={label} className="space-y-1.5">
          <p className="flex justify-between text-xs">
            {label}
            <strong className="tabular-nums">{format('Revenue', total)}</strong>
          </p>
          <div className="bg-muted h-3 rounded-md">
            <div
              className={
                label === 'Recorded'
                  ? 'h-full rounded-md bg-indigo-400'
                  : 'h-full rounded-md bg-teal-500'
              }
              style={{ width: (total / max) * 100 + '%' }}
            />
          </div>
        </div>
      ))}
      <p className="text-muted-foreground border-t pt-3 text-xs leading-relaxed">
        {assumption.channel} · {format('Orders', model.original)} →{' '}
        {format('Orders', model.modeled)} orders at{' '}
        {format('Revenue', model.price)} each. Other channels are unchanged.
        Orders are rounded to whole units.
      </p>
    </section>
  );
}

function Drivers({ result }: { result: Result }) {
  const average = result.metric === 'Average order';
  const values = rank(result);
  const span = Math.max(...values.map((s) => (average ? s.q2 : s.q2 - s.q1)));

  return (
    <section className="bg-card space-y-4 rounded-2xl border p-4 shadow-xs">
      <h3 className="font-semibold">
        {average
          ? 'Average order value by channel'
          : result.metric + ' growth by channel'}
      </h3>
      {values.map((s) => (
        <div key={s.name}>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
            <span className="font-medium">{s.name}</span>
            <span className="text-muted-foreground ms-auto tabular-nums">
              {format(result.metric, s.q1)} → {format(result.metric, s.q2)}
            </span>
            {!average && (
              <strong className="tabular-nums">
                +{format(result.metric, s.q2 - s.q1)}
              </strong>
            )}
          </div>
          <div className="bg-muted mt-2 h-2.5 overflow-hidden rounded-md">
            <div
              className="h-full rounded-md"
              style={{
                backgroundColor: s.color,
                width: ((average ? s.q2 : s.q2 - s.q1) / span) * 100 + '%',
              }}
            />
          </div>
        </div>
      ))}
    </section>
  );
}

export function CopyText({
  text,
  label = 'Copy answer',
}: {
  text: string;
  label?: string;
}) {
  const [status, set] = useState<'copied' | 'error'>();

  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={!text.trim()}
      title={label}
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set('copied');
        } catch {
          set('error');
        }
      }}
    >
      {status === 'copied' ? <Check /> : <Copy />}
      {status === 'copied' && 'Copied'}
      {status === 'error' && 'Select and copy manually'}
    </Button>
  );
}

export type Snapshot = { run: Run; text: string };
export type Report = Snapshot & {
  id: string;
  title: string;
  sessionId: string;
};

export function reportTitle(run: Run) {
  if (run.mode === 'scenario' && run.assumption)
    return simulate(run.assumption).label;

  if (run.mode === 'brief') return 'Q2 team update';
  if (run.mode === 'drivers') return run.metric + ' by channel';
  return analyze(run).title;
}

export function Output({
  run,
  text,
  edit,
  original,
}: Snapshot & {
  edit?: (draft: string) => void;
  original?: string;
}) {
  const [writing, write] = useState(false);

  if (run.mode === 'scenario' && run.assumption)
    return <Scenario assumption={run.assumption} />;

  if (run.mode === 'drivers') return <Drivers result={analyze(run)} />;
  if (run.mode === 'trend') return <Comparison result={analyze(run)} />;

  return (
    <section className="bg-card overflow-hidden rounded-2xl border shadow-xs">
      <header className="bg-muted/40 flex flex-wrap items-center gap-1 border-b px-3 py-2">
        <FileText className="text-primary size-4" />
        <h3 className="me-auto font-medium">Team update</h3>
        {edit && original && text !== original && (
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Reset draft"
            onClick={() => edit(original)}
          >
            <RotateCcw />
          </Button>
        )}
        {edit && (
          <Button size="sm" variant="outline" onClick={() => write(!writing)}>
            {writing ? <Check /> : <PencilLine />}
            {writing ? 'Done' : 'Edit'}
          </Button>
        )}
        <CopyText key={text} label="Copy update" text={text} />
      </header>
      {writing && edit ? (
        <Textarea
          aria-label="Team update"
          className="min-h-48 border-0 px-4 py-3 text-sm"
          value={text}
          onChange={(e) => edit(e.target.value)}
        />
      ) : (
        <p className="p-4 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">
          {text || 'Edit this update to add text.'}
        </p>
      )}
    </section>
  );
}
