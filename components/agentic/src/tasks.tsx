'use client';

import {
  CircleCheck,
  CircleDashed,
  CirclePause,
  CircleSlash,
  CircleX,
  LoaderCircle,
  MessageCircleQuestion,
} from 'lucide-react';
import { useId, useState, type ComponentProps, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';

export type AgentTaskStatus =
  | 'queued'
  | 'running'
  | 'paused'
  | 'waiting'
  | 'completed'
  | 'failed'
  | 'cancelled';
export type AgentTaskFilter = 'all' | 'active' | 'attention' | 'finished';

export interface AgentTaskProgress {
  /** Omit value if the total work is unknown. */
  value?: number;
  max?: number;
  label?: string;
}

export interface AgentTaskAction<K extends string = string> {
  id: K;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  variant?: ComponentProps<typeof Button>['variant'];
  render?: ComponentProps<typeof Button>['render'];
}

export interface AgentTaskRow<T> {
  item: T;
  id: string;
  label: string;
  status: AgentTaskStatus;
  active: boolean;
  attention: boolean;
  pending: boolean;
}

type Translate = (text: string) => string;

export interface AgentTasksProps<T, K extends string = string> {
  /** Items are a projection in display order. Counts and filters apply to this projection only. */
  items: ReadonlyArray<T>;
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  getStatus: (item: T) => AgentTaskStatus;
  getStatusLabel?: (item: T) => string;
  getProgress?: (item: T) => AgentTaskProgress | null | undefined;
  getAttention?: (item: T) => boolean;
  getPending?: (item: T) => boolean;
  active?: string | null;
  onSelect?: (id: string) => void;
  getActions?: (item: T) => ReadonlyArray<AgentTaskAction<K>>;
  /** The caller owns pending state, persistence and recovery independently per task. */
  onAction?: (item: T, id: K) => void;
  showFilters?: boolean;
  filters?: ReadonlyArray<AgentTaskFilter>;
  filter?: AgentTaskFilter;
  defaultFilter?: AgentTaskFilter;
  onFilterChange?: (filter: AgentTaskFilter) => void;
  compact?: boolean;
  label?: string;
  empty?: ReactNode;
  className?: string;
  translate?: Translate;
  renderIcon?: (row: AgentTaskRow<T>) => ReactNode;
  renderMeta?: (row: AgentTaskRow<T>) => ReactNode;
  /** Render each supplied control once. Keep actions beside the selection button. */
  renderRow?: (
    row: AgentTaskRow<T> & { content: ReactNode; actions: ReactNode },
  ) => ReactNode;
  renderDetail?: (row: AgentTaskRow<T>) => ReactNode;
}

const states = {
  queued: [CircleDashed, 'Queued', 'text-muted-foreground'],
  running: [LoaderCircle, 'Running', 'text-sky-700 dark:text-sky-300'],
  paused: [CirclePause, 'Paused', 'text-muted-foreground'],
  waiting: [
    MessageCircleQuestion,
    'Needs input',
    'text-amber-700 dark:text-amber-300',
  ],
  completed: [
    CircleCheck,
    'Completed',
    'text-emerald-700 dark:text-emerald-300',
  ],
  failed: [CircleX, 'Failed', 'text-destructive'],
  cancelled: [CircleSlash, 'Stopped', 'text-muted-foreground'],
} as const;

const names = {
  all: 'All',
  active: 'Active',
  attention: 'Needs attention',
  finished: 'Finished',
};

const defaults = ['all', 'attention', 'active', 'finished'] as const;
const english: Translate = (label) => label;

export function matchesAgentTask(
  status: AgentTaskStatus,
  filter: AgentTaskFilter,
  attention = status === 'waiting' || status === 'failed',
) {
  switch (filter) {
    case 'all':
      return true;
    case 'attention':
      return attention;
    case 'active':
      return status === 'running' || status === 'queued' || status === 'paused';
    case 'finished':
      return (
        status === 'completed' || status === 'cancelled' || status === 'failed'
      );
  }
}

export function AgentTaskIndicator({
  status,
  label,
  compact = false,
  className,
}: {
  status: AgentTaskStatus;
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  const [Icon, defaultLabel, color] = states[status];

  return (
    <span
      data-slot="agent-task-indicator"
      data-status={status}
      className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${color} ${className ?? ''}`}
    >
      <Icon
        aria-hidden
        className={`size-3.5 ${status === 'running' ? 'motion-safe:animate-spin' : ''}`}
      />
      <span className={compact ? 'sr-only' : ''}>{label ?? defaultLabel}</span>
    </span>
  );
}

export function AgentTaskActions<K extends string>({
  actions,
  onAction,
  pending = false,
  label,
  className,
}: {
  actions: ReadonlyArray<AgentTaskAction<K>>;
  onAction: (id: K) => void;
  pending?: boolean;
  label: string;
  className?: string;
}) {
  if (!actions.length) {
    return null;
  }

  return (
    <div
      data-slot="agent-task-actions"
      role="group"
      aria-label={label}
      aria-busy={pending}
      className={`flex flex-wrap items-center gap-1.5 ${className ?? ''}`}
    >
      {actions.map((action) => (
        <Button
          key={action.id}
          type="button"
          size="sm"
          className="h-auto min-h-7 max-w-full whitespace-normal"
          render={action.render}
          variant={action.variant ?? 'outline'}
          disabled={pending || !!action.disabled}
          onClick={() => onAction(action.id)}
        >
          {action.icon}
          {action.label}
        </Button>
      ))}
    </div>
  );
}

function TaskProgress({
  progress,
  label,
  id,
}: {
  progress: AgentTaskProgress;
  label: string;
  id: string;
}) {
  const { value, max = 100 } = progress;

  const known =
    value !== undefined &&
    Number.isFinite(value) &&
    Number.isFinite(max) &&
    max > 0;

  const current = known ? Math.max(0, Math.min(max, value)) : undefined;

  const text =
    progress.label ??
    (current === undefined
      ? ''
      : String(Math.round((100 * current) / max)) + '%');

  return (
    <span id={id} className="flex min-w-0 items-center gap-2">
      <progress
        aria-label={label}
        aria-valuetext={text || undefined}
        className="accent-primary block h-1 min-w-6 flex-1 overflow-hidden rounded-full"
        value={current}
        max={known ? max : 1}
      />
      {text && (
        <span className="text-muted-foreground min-w-0 text-[11px] leading-4 font-normal wrap-anywhere tabular-nums">
          {text}
        </span>
      )}
    </span>
  );
}

function Task<T, K extends string>({
  row,
  options,
}: {
  row: AgentTaskRow<T>;
  options: AgentTasksProps<T, K>;
}) {
  const {
    getActions,
    onAction,
    getProgress,
    getStatusLabel,
    onSelect,
    translate: t = english,
    compact = false,
    renderDetail,
  } = options;

  const { id, label, status, item, active, pending } = row;
  const description = useId();
  const progressId = useId();
  const panel = useId();
  const progress = getProgress?.(item);
  const meta = options.renderMeta?.(row);
  const icon = options.renderIcon?.(row);
  const actions = getActions?.(item);
  const statusText = getStatusLabel?.(item) ?? t(states[status][1]);

  const body = (
    <>
      {icon}
      <span className="grid min-w-0 grow gap-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 grow basis-24 text-start wrap-anywhere">
            {label}
          </span>
          <span id={description} className="inline-flex">
            <AgentTaskIndicator
              status={status}
              label={statusText}
              compact={compact}
            />
          </span>
        </span>
        {meta != null && (
          <span className="text-muted-foreground min-w-0 text-start text-xs font-normal wrap-anywhere">
            {meta}
          </span>
        )}
        {progress && (
          <TaskProgress id={progressId} progress={progress} label={label} />
        )}
      </span>
    </>
  );

  const sizing = compact ? 'px-2 py-1 text-xs' : 'px-3 py-3 text-[13px]';
  const layout = `flex h-auto w-full min-w-0 items-start justify-start gap-2.5 rounded-lg font-medium whitespace-normal ${sizing}`;

  const content = onSelect ? (
    <Button
      type="button"
      variant="ghost"
      className={`${layout} aria-pressed:bg-muted`}
      aria-label={label}
      aria-describedby={progress ? description + ' ' + progressId : description}
      aria-pressed={active}
      aria-controls={renderDetail ? panel : undefined}
      aria-expanded={renderDetail ? active : undefined}
      onClick={() => onSelect(id)}
    >
      {body}
    </Button>
  ) : (
    <div className={layout}>{body}</div>
  );

  const controls =
    actions?.length && onAction ? (
      <AgentTaskActions
        actions={actions}
        onAction={(action) => onAction(item, action)}
        pending={pending}
        label={label}
        className="px-2 pb-2"
      />
    ) : null;

  const custom = options.renderRow?.({ ...row, content, actions: controls });

  return (
    <li
      data-slot="agent-task"
      data-status={status}
      data-active={active}
      aria-busy={pending}
      className="min-w-0"
    >
      {custom === undefined ? (
        <>
          {content}
          {controls}
        </>
      ) : (
        custom
      )}
      {renderDetail && (
        <div id={panel} hidden={!active}>
          {active && renderDetail(row)}
        </div>
      )}
    </li>
  );
}

export function AgentTasks<T, K extends string = string>(
  props: AgentTasksProps<T, K>,
) {
  const {
    items,
    getId,
    getLabel,
    getStatus,
    getPending,
    getAttention,
    active,
    filter,
    defaultFilter = 'all',
    onFilterChange,
    showFilters = false,
    filters = defaults,
    translate: t = english,
  } = props;

  const [local, setLocal] = useState<AgentTaskFilter>(defaultFilter);
  const selected = filter ?? local;
  const seen = new Set<string>();

  const rows = items.map((item) => {
    const id = getId(item);
    const status = getStatus(item);

    if (!id || seen.has(id)) {
      throw new Error('Task IDs must be unique and nonempty.');
    }

    seen.add(id);

    return {
      item,
      id,
      label: getLabel(item),
      status,
      active: active === id,
      pending: getPending?.(item) ?? false,
      attention: getAttention?.(item) ?? matchesAgentTask(status, 'attention'),
    };
  });

  const visible = rows.filter((row) =>
    matchesAgentTask(row.status, selected, row.attention),
  );

  return (
    <div
      data-slot="agent-tasks"
      className={`min-w-0 space-y-2 ${props.className ?? ''}`}
    >
      {showFilters && (
        <div
          role="group"
          aria-label={t('Filter tasks')}
          className="flex flex-wrap gap-1"
        >
          {filters.map((key) => (
            <Button
              key={key}
              size="sm"
              type="button"
              variant={key === selected ? 'secondary' : 'ghost'}
              aria-pressed={key === selected}
              aria-label={t(names[key])}
              disabled={filter !== undefined && !onFilterChange}
              className="gap-1.5 px-2 text-xs"
              onClick={() => {
                if (filter === undefined) {
                  setLocal(key);
                }

                onFilterChange?.(key);
              }}
            >
              {t(names[key])}
              <span className="text-muted-foreground text-[11px] tabular-nums">
                {
                  rows.filter((row) =>
                    matchesAgentTask(row.status, key, row.attention),
                  ).length
                }
              </span>
            </Button>
          ))}
        </div>
      )}
      <ul aria-label={props.label ?? t('Tasks')} className="grid min-w-0 gap-1">
        {visible.map((row) => (
          <Task key={row.id} row={row} options={props} />
        ))}
      </ul>
      {!visible.length && (
        <div role="status" className="text-muted-foreground p-3 text-sm">
          {props.empty ?? t('No matching tasks')}
        </div>
      )}
    </div>
  );
}
