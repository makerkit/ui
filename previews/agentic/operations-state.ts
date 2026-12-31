import type { AgentTaskStatus } from '@kit/agentic';

export type WorkId =
  | 'transfer'
  | 'orders'
  | 'catalog'
  | 'rates'
  | 'suppliers'
  | 'labels';
export type Command = 'pause' | 'resume' | 'stop' | 'retry';

export interface Operation {
  id: WorkId;
  title: string;
  area: string;
  status: AgentTaskStatus;
  count: number;
  total: number;
  batch: number;
  unit: string;
  attempt: number;
  checkpoint: number;
}

const jobs: Array<Operation> = [
  {
    id: 'transfer',
    title: 'Rebalance stock',
    area: 'Inventory',
    status: 'waiting',
    count: 0,
    total: 1,
    batch: 0,
    unit: 'transfer',
    attempt: 1,
    checkpoint: 0,
  },
  {
    id: 'orders',
    title: 'Route priority orders',
    area: 'Shipping',
    status: 'waiting',
    count: 0,
    total: 12,
    batch: 2,
    unit: 'orders',
    attempt: 1,
    checkpoint: 0,
  },
  {
    id: 'catalog',
    title: 'Check product photos',
    area: 'Catalog',
    status: 'running',
    count: 86,
    total: 240,
    batch: 3,
    unit: 'photos',
    attempt: 1,
    checkpoint: 0,
  },
  {
    id: 'rates',
    title: 'Verify carrier rates',
    area: 'Logistics',
    status: 'running',
    count: 194,
    total: 480,
    batch: 4,
    unit: 'routes',
    attempt: 1,
    checkpoint: 0,
  },
  {
    id: 'suppliers',
    title: 'Sync supplier inventory',
    area: 'Procurement',
    status: 'failed',
    count: 96,
    total: 108,
    batch: 3,
    unit: 'items',
    attempt: 1,
    checkpoint: 0,
  },
  {
    id: 'labels',
    title: 'Prepare return labels',
    area: 'Returns',
    status: 'completed',
    count: 42,
    total: 42,
    batch: 1,
    unit: 'labels',
    attempt: 1,
    checkpoint: 0,
  },
];

type Stock = { oakland: number; portland: number; version: number };
const stock = { oakland: 86, portland: 8, version: 17 };

export interface Operations {
  run: number;
  tasks: ReadonlyArray<Operation>;
  stock: Stock;
  proposal: Stock;
  transfer:
    | 'review'
    | 'saving'
    | 'unknown'
    | 'checking'
    | 'confirmed'
    | 'retained';
  receipt: { key: string; amount: number; stock: Stock } | null;
  loseReceipt: boolean;
  route: string | null;
}

export function initialOperations(run = 1): Operations {
  return {
    run,
    tasks: jobs,
    stock,
    proposal: stock,
    transfer: 'review',
    receipt: null,
    loseReceipt: false,
    route: null,
  };
}

export function transferKey(value: Operations) {
  return [
    'northline',
    'operator',
    3,
    'trail-pack',
    value.run,
    value.proposal.version,
  ].join(':');
}

export function quantity(source: Stock) {
  return Math.max(0, Math.min(source.oakland, 40 - source.portland));
}

type Event =
  | { type: 'tick' }
  | { type: 'action'; id: WorkId; attempt: number; command: Command }
  | { type: 'route'; route: string }
  | { type: 'receipt'; lost: boolean }
  | { type: 'inbound' }
  | { type: 'refresh' }
  | { type: 'decision'; choice: 'approve' | 'keep'; key: string }
  | { type: 'check' }
  | { type: 'settle'; key: string }
  | { type: 'restart' };

function control(task: Operation, command: Command): Operation {
  const { status } = task;

  if (command === 'pause' && status === 'running') {
    return { ...task, status: 'paused' };
  }

  if (command === 'resume' && status === 'paused') {
    return { ...task, status: 'running' };
  }

  if (command === 'stop' && (status === 'running' || status === 'paused')) {
    return { ...task, status: 'cancelled' };
  }

  if (command === 'retry' && (status === 'cancelled' || status === 'failed')) {
    return {
      ...task,
      status: 'running',
      checkpoint: task.count,
      attempt: task.attempt + 1,
    };
  }

  return task;
}

function setTransfer(
  state: Operations,
  transfer: Operations['transfer'],
): Operations {
  const status = (
    {
      review: 'waiting',
      saving: 'running',
      checking: 'running',
      unknown: 'waiting',
      confirmed: 'completed',
      retained: 'completed',
    } as const
  )[transfer];

  return {
    ...state,
    transfer,
    tasks: state.tasks.map((task) =>
      task.id === 'transfer'
        ? {
            ...task,
            count: status === 'completed' ? 1 : 0,
            status,
          }
        : task,
    ),
  };
}

function tick(task: Operation): Operation {
  if (task.status !== 'running' || !task.batch) {
    return task;
  }

  const count = Math.min(task.total, task.count + task.batch);

  return {
    ...task,
    count,
    status: count === task.total ? 'completed' : 'running',
  };
}

/** The local reducer simulates the transaction and receipt store owned by a real service. */
export function operationsReducer(state: Operations, event: Event): Operations {
  const { transfer, proposal, stock: live } = state;
  const review = transfer === 'review';
  const current = proposal.version === live.version;
  const key = transferKey(state);

  switch (event.type) {
    case 'restart':
      return initialOperations(state.run + 1);
    case 'tick':
      return { ...state, tasks: state.tasks.map(tick) };
    case 'action':
      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === event.id && task.attempt === event.attempt && task.batch
            ? control(task, event.command)
            : task,
        ),
      };
    case 'route':
      if (state.route || !['air', 'van'].includes(event.route)) {
        return state;
      }

      return {
        ...state,
        route: event.route,
        tasks: state.tasks.map((task) =>
          task.id === 'orders' ? { ...task, status: 'running' } : task,
        ),
      };
    case 'receipt':
      return review ? { ...state, loseReceipt: event.lost } : state;
    case 'inbound':
      if (!review || !current || live.version !== stock.version) {
        return state;
      }

      return {
        ...state,
        stock: {
          ...live,
          portland: live.portland + 12,
          version: live.version + 1,
        },
      };
    case 'refresh':
      return review ? { ...state, proposal: live } : state;
    case 'decision':
      if (!review || !current || key !== event.key) {
        return state;
      }

      return setTransfer(
        state,
        event.choice === 'keep' ? 'retained' : 'saving',
      );
    case 'check':
      return transfer === 'unknown' ? setTransfer(state, 'checking') : state;
    case 'settle': {
      if (key !== event.key) {
        return state;
      }

      if (transfer === 'checking' && state.receipt?.key === key) {
        return setTransfer(state, 'confirmed');
      }

      const amount = quantity(live);

      if (transfer !== 'saving' || !current || amount <= 0 || state.receipt) {
        return state;
      }

      const next = {
        oakland: live.oakland - amount,
        portland: live.portland + amount,
        version: live.version + 1,
      };

      const saved = {
        ...state,
        stock: next,
        receipt: { amount, key, stock: next },
      };

      return setTransfer(saved, state.loseReceipt ? 'unknown' : 'confirmed');
    }
  }
}
