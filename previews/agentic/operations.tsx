'use client';

import {
  ArrowLeft,
  ArrowRight,
  Boxes,
  CheckCheck,
  CircleAlert,
  ClipboardList,
  Image,
  MapPin,
  PackageCheck,
  Pause,
  Play,
  ReceiptText,
  RotateCcw,
  Square,
  Truck,
  Warehouse,
} from 'lucide-react';
import { useEffect, useReducer, useRef, useState, type Dispatch } from 'react';

import {
  AgentQuestion,
  AgentTaskActions,
  AgentTaskIndicator,
  AgentTasks,
  Approval,
  matchesAgentTask,
  type AgentTaskAction,
  type AgentTaskFilter,
} from '@kit/agentic';
import { Button } from '@kit/ui/button';

import {
  initialOperations,
  operationsReducer,
  quantity,
  transferKey,
  type Command,
  type Operation,
  type Operations,
  type WorkId,
} from './operations-state';

const icon = {
  transfer: Boxes,
  orders: Truck,
  catalog: Image,
  rates: MapPin,
  suppliers: Warehouse,
  labels: ReceiptText,
};

const descriptions = {
  catalog:
    'Check the latest product photos for missing angles and low resolution before publishing.',
  rates: 'Compare contracted rates with the shipping quotes shown at checkout.',
  suppliers:
    'Match the supplier feed to warehouse SKUs and refresh available quantities.',
  labels: 'Generate prepaid shipping labels for approved returns.',
  orders: 'Prepare labels using the selected delivery service.',
  transfer: 'Move inventory between warehouses.',
};

type Send = Dispatch<Parameters<typeof operationsReducer>[1]>;
type Controls = { state: Operations; send: Send };

function Pack() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 72 78"
      className="size-16 shrink-0 rounded-xl bg-amber-100/60 dark:bg-amber-900/25"
    >
      <ellipse cx="36" cy="68" rx="22" ry="4" fill="#513b20" opacity=".12" />
      <path
        d="M30 15v-4q0-6 6-6t6 6v4M17 28q-6 4-4 18l3 14m39-32q6 4 4 18l-3 14"
        stroke="#4d4438"
        fill="none"
        strokeWidth="3"
      />
      <path
        d="M17 31q0-19 19-19t19 19v29q0 7-7 7H24q-7 0-7-7z"
        fill="#96764a"
      />
      <path
        d="M20 30q0-16 16-16t16 16v29q0 5-6 5H26q-6 0-6-5z"
        fill="#c49a60"
      />
      <rect x="21" y="38" width="30" height="23" rx="5" fill="#b17d44" />
      <path
        d="M22 44h28m-26-12q0-14 12-14t12 14"
        fill="none"
        stroke="#584332"
        strokeWidth="1.5"
      />
      <path d="M44 44v6" stroke="#443729" strokeWidth="2" />
      <rect x="31" y="25" width="10" height="8" rx="1" fill="#f6dec1" />
      <path d="m33 30 3-3 3 3" stroke="#76522d" fill="none" />
    </svg>
  );
}

function Balance({
  city,
  before,
  after,
}: {
  city: string;
  before: number;
  after: number;
}) {
  return (
    <div className="bg-muted/40 min-w-0 grow basis-32 rounded-xl border p-3">
      <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
        <Warehouse aria-hidden className="size-3.5" />
        {city}
      </span>
      <div className="my-2 flex items-center gap-2 text-lg tabular-nums">
        <span className="text-muted-foreground">{before}</span>
        <ArrowRight aria-hidden className="text-muted-foreground size-3.5" />
        <strong className="font-semibold">{after}</strong>
      </div>
      <div className="bg-muted h-1.5 overflow-hidden rounded-full">
        <div
          className="h-full rounded-full bg-teal-600 dark:bg-teal-400"
          style={{ width: String(after) + '%' }}
        />
      </div>
    </div>
  );
}

function Inventory({ state, send }: Controls) {
  const { proposal, stock, receipt, transfer } = state;
  const amount = quantity(proposal);
  const stale = stock.version !== proposal.version;
  const saved = transfer === 'confirmed' || transfer === 'retained';
  const uncertain = transfer === 'unknown' || transfer === 'checking';
  const checking = transfer === 'checking';
  const saving = transfer === 'saving';
  const key = transferKey(state);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Pack />
        <div>
          <p className="font-semibold">Trail pack · Sand</p>
          <p className="text-muted-foreground mt-1 text-xs">
            TP-024 · 24 L · Two warehouses
          </p>
        </div>
      </div>
      <p className="text-muted-foreground text-sm">
        Portland needs 40 packs for tomorrow’s orders. Move spare units from
        Oakland to cover the shortfall.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Balance
          city="Oakland"
          before={proposal.oakland}
          after={saved ? stock.oakland : proposal.oakland - amount}
        />
        <ArrowRight
          aria-hidden
          className="text-muted-foreground hidden size-4 @sm/ops:block"
        />
        <Balance
          city="Portland"
          before={proposal.portland}
          after={saved ? stock.portland : proposal.portland + amount}
        />
      </div>
      {saved && (
        <div
          role="status"
          className="rounded-xl border border-teal-500/20 bg-teal-500/5 p-4"
        >
          <p className="flex items-center gap-2 font-medium">
            <PackageCheck aria-hidden className="size-4 text-teal-600" />
            {receipt
              ? String(receipt.amount) + ' packs transferred'
              : 'Stock unchanged'}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            Oakland {stock.oakland} · Portland {stock.portland} · Inventory
            revision {stock.version}
          </p>
        </div>
      )}
      {uncertain && (
        <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
          <p role="alert" className="font-medium">
            Transfer confirmation missing
          </p>
          <p>
            The inventory service did not respond. Check its receipt before
            sending another transfer.
          </p>
          <Button
            type="button"
            size="sm"
            disabled={checking}
            onClick={() => send({ type: 'check' })}
          >
            {checking ? 'Checking…' : 'Check receipt'}
          </Button>
        </div>
      )}
      {!saved && !uncertain && stale && (
        <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
          <p role="alert" className="font-medium">
            Stock changed after this proposal
          </p>
          <p>
            Portland received 12 packs and now has {stock.portland}. Review the
            new quantities before transferring.
          </p>
          <Button
            type="button"
            size="sm"
            onClick={() => send({ type: 'refresh' })}
          >
            Refresh proposal
          </Button>
        </div>
      )}
      {!saved && !uncertain && !stale && (
        <Approval
          requestKey={key}
          title="Approve inventory transfer?"
          pending={saving}
          choices={[
            {
              value: 'approve',
              label: saving
                ? 'Transferring…'
                : 'Transfer ' + String(amount) + ' packs',
              variant: 'default',
            },
            { value: 'keep', label: 'Keep current stock' },
          ]}
          onChoose={(choice, captured) =>
            send({ type: 'decision', choice, key: captured })
          }
        >
          <p className="text-muted-foreground text-xs">
            This updates both warehouse balances in the local sandbox.
          </p>
        </Approval>
      )}
      {transfer === 'review' && (
        <details className="text-muted-foreground text-xs">
          <summary className="cursor-pointer font-medium">
            Try recovery scenarios
          </summary>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={state.loseReceipt}
                onChange={(event) =>
                  send({ type: 'receipt', lost: event.currentTarget.checked })
                }
              />
              Simulate lost receipt
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={stock.version !== 17}
              onClick={() => send({ type: 'inbound' })}
            >
              Receive 12 packs
            </Button>
          </div>
        </details>
      )}
    </div>
  );
}

function commands(task: Operation): Array<AgentTaskAction<Command>> {
  const stop = {
    id: 'stop',
    label: 'Stop',
    icon: <Square aria-hidden />,
  } as const;

  switch (task.status) {
    case 'running':
      return [
        { id: 'pause', label: 'Pause', icon: <Pause aria-hidden /> },
        stop,
      ];
    case 'paused':
      return [
        {
          id: 'resume',
          label: 'Resume',
          icon: <Play aria-hidden />,
          variant: 'default',
        },
        stop,
      ];
    case 'cancelled':
    case 'failed':
      return [
        {
          id: 'retry',
          label: 'Retry',
          icon: <RotateCcw aria-hidden />,
          variant: 'default',
        },
      ];
    default:
      return [];
  }
}

function Work({ task, state, send }: { task: Operation } & Controls) {
  const done = task.status === 'completed';
  const percent = Math.round((100 * task.count) / task.total);
  const checkpoint = task.status === 'cancelled' || task.status === 'failed';
  const route = state.route === 'air' ? 'Air express' : 'Regional vans';

  const results = {
    catalog:
      String(Math.floor(task.count / 12)) + ' photos flagged for retouching',
    rates: String(Math.floor(task.count / 45)) + ' rate differences found',
    labels: String(task.count) + ' labels ready to print',
    suppliers: String(task.count) + ' SKUs synchronized',
    orders: String(task.count) + ' orders assigned to ' + route,
    transfer: '',
  };

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground leading-relaxed">
        {descriptions[task.id]}
      </p>
      <div className="bg-muted/30 space-y-4 rounded-xl border p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-2xl font-semibold tracking-tight tabular-nums">
            {percent}%
          </span>
          <span className="text-muted-foreground text-xs tabular-nums">
            {task.count} / {task.total} {task.unit}
          </span>
        </div>
        <div className="bg-muted h-2 overflow-hidden rounded-full">
          <div
            className="h-full rounded-full bg-teal-600 motion-safe:transition-all dark:bg-teal-400"
            style={{ width: String(percent) + '%' }}
          />
        </div>
        <p className="flex items-center gap-2 font-medium">
          {done && <CheckCheck aria-hidden className="size-4 text-teal-600" />}
          {results[task.id]}
        </p>
      </div>
      {checkpoint && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
          <CircleAlert
            aria-hidden
            className="mt-0.5 size-4 shrink-0 text-amber-600"
          />
          <div>
            <p className="font-medium">
              {task.status === 'failed'
                ? 'Supplier connection interrupted'
                : 'Stopped by operator'}
            </p>
            <p className="text-muted-foreground mt-1 text-xs">
              Retry to resume at {task.count + 1} without repeating completed
              work.
            </p>
          </div>
        </div>
      )}
      {task.attempt > 1 && (
        <p className="text-muted-foreground text-xs">
          Attempt {task.attempt} · Resumed after {task.checkpoint} {task.unit}
        </p>
      )}
      <AgentTaskActions
        label="Task controls"
        actions={commands(task)}
        onAction={(command) =>
          send({ type: 'action', id: task.id, attempt: task.attempt, command })
        }
      />
    </div>
  );
}

export default function AgentOperations() {
  const [state, send] = useReducer(
    operationsReducer,
    undefined,
    initialOperations,
  );

  const [filter, setFilter] = useState<AgentTaskFilter>('all');
  const [active, select] = useState<WorkId>('transfer');
  const [mobileDetail, showDetail] = useState(false);
  const [route, setRoute] = useState<string | null>(null);
  const detail = useRef<HTMLDivElement>(null);
  const queue = useRef<HTMLDivElement>(null);

  const running = state.tasks.filter((task) => task.status === 'running');
  const working = running.some((task) => task.batch > 0);

  const focused = state.tasks.find((task) => task.id === active);
  const key = transferKey(state);

  useEffect(() => {
    if (!working) {
      return;
    }

    const timer = window.setInterval(() => send({ type: 'tick' }), 1000);
    return () => window.clearInterval(timer);
  }, [working]);

  useEffect(() => {
    if (state.transfer !== 'saving' && state.transfer !== 'checking') {
      return;
    }

    const timer = window.setTimeout(() => send({ type: 'settle', key }), 720);
    return () => window.clearTimeout(timer);
  }, [state.transfer, key]);

  function inspect(id: string) {
    const task = state.tasks.find((item) => item.id === id);

    if (!task) {
      return;
    }

    select(task.id);
    showDetail(true);

    window.requestAnimationFrame(() => {
      if (
        detail.current?.offsetParent &&
        queue.current?.offsetParent === null
      ) {
        detail.current.focus();
      }
    });
  }

  function filterTasks(next: AgentTaskFilter) {
    setFilter(next);

    const first = state.tasks.find((task) =>
      matchesAgentTask(task.status, next),
    );

    if (first && (!focused || !matchesAgentTask(focused.status, next))) {
      select(first.id);
    }
  }

  return (
    <div
      className="bg-background text-foreground @container/ops mx-auto w-full max-w-6xl text-sm"
      data-testid="agent-operations"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4 @3xl/ops:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
            <Boxes aria-hidden className="size-5" />
          </div>
          <div>
            <p className="text-muted-foreground text-xs">
              Northline Supply · Fulfillment
            </p>
            <h2 className="text-lg font-semibold tracking-tight">
              Agent operations
            </h2>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-muted-foreground flex items-center gap-2 text-xs">
            <span
              className={`size-2 rounded-full ${running.length ? 'bg-teal-600' : 'bg-muted-foreground'}`}
            />
            {running.length} running
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              send({ type: 'restart' });
              select('transfer');
              setFilter('all');
              setRoute(null);
              showDetail(false);
            }}
          >
            Reset demo
          </Button>
        </div>
      </header>
      <div className="@3xl/ops:grid @3xl/ops:grid-cols-[minmax(316px,0.9fr)_minmax(0,1.25fr)]">
        <div
          ref={queue}
          tabIndex={-1}
          className={`min-w-0 p-3 outline-none @3xl/ops:block @3xl/ops:border-e ${mobileDetail ? 'hidden' : 'block'}`}
        >
          <AgentTasks
            items={state.tasks}
            getId={(task) => task.id}
            getLabel={(task) => task.title}
            getStatus={(task) => task.status}
            getProgress={(task) =>
              task.batch && task.status !== 'waiting'
                ? {
                    value: task.count,
                    max: task.total,
                    label: String(task.count) + ' / ' + String(task.total),
                  }
                : null
            }
            getPending={(task) =>
              task.id === 'transfer' &&
              (state.transfer === 'saving' || state.transfer === 'checking')
            }
            renderIcon={({ item }) => {
              const Icon = icon[item.id];

              return (
                <span className="bg-background text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg border">
                  <Icon aria-hidden className="size-4" />
                </span>
              );
            }}
            renderMeta={({ item }) =>
              !item.batch || item.status === 'waiting' ? item.area : null
            }
            showFilters
            filters={['all', 'attention', 'active']}
            filter={filter}
            onFilterChange={filterTasks}
            active={active}
            onSelect={inspect}
          />
        </div>
        {focused && (
          <div
            ref={detail}
            tabIndex={-1}
            className={`min-w-0 space-y-5 p-4 outline-none @3xl/ops:block @3xl/ops:p-6 ${mobileDetail ? 'block' : 'hidden'}`}
          >
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="@3xl/ops:hidden"
              onClick={() => {
                showDetail(false);
                window.requestAnimationFrame(() => queue.current?.focus());
              }}
            >
              <ArrowLeft aria-hidden />
              All tasks
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              <div className="grow">
                <p className="text-muted-foreground flex items-center gap-1 text-xs">
                  <ClipboardList aria-hidden className="size-3.5" />
                  {focused.area} · Attempt {focused.attempt}
                </p>
                <h3 className="mt-1 text-lg font-semibold">{focused.title}</h3>
              </div>
              <AgentTaskIndicator status={focused.status} />
            </div>
            {focused.id === 'transfer' && (
              <Inventory state={state} send={send} />
            )}
            {focused.id === 'orders' && !state.route && (
              <AgentQuestion
                requestKey="northline:ops:priority-4"
                title="Which carrier should handle 12 priority orders?"
                description="Both services have capacity. Air arrives sooner, but costs $84 more for this batch."
                options={[
                  {
                    value: 'van',
                    label: 'Regional vans',
                    description: 'Tomorrow by 5 PM · $72 total',
                  },
                  {
                    value: 'air',
                    label: 'Air express',
                    description: 'Tomorrow by noon · $156 total',
                  },
                ]}
                value={route}
                onChange={setRoute}
                onSubmit={(answer: string) =>
                  send({ type: 'route', route: answer })
                }
                submitLabel="Assign carrier"
              />
            )}
            {focused.id !== 'transfer' &&
              (focused.id !== 'orders' || state.route) && (
                <Work task={focused} state={state} send={send} />
              )}
          </div>
        )}
      </div>
    </div>
  );
}
