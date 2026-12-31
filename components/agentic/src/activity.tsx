'use client';

import { ChevronRight, Diamond, GitBranch } from 'lucide-react';
import {
  useId,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';

import { diffFile, type FileChange } from './diff';
import { FileDiff } from './patch';

type Translate = (text: string) => string;
const english: Translate = (text) => text;

interface DisclosureOptions {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  translate?: Translate;
  trigger?: ComponentProps<typeof Button>['render'];
}

function useDisclosure({
  open,
  defaultOpen = false,
  onOpenChange,
}: DisclosureOptions) {
  const [local, setLocal] = useState(defaultOpen);
  const expanded = open ?? local;
  const id = useId();

  return {
    id,
    expanded,
    button: {
      'aria-expanded': expanded,
      'aria-controls': id,
      disabled: open !== undefined && !onOpenChange,
      onClick: () => {
        if (open === undefined) {
          setLocal(!expanded);
        }

        onOpenChange?.(!expanded);
      },
    },
  };
}

function Chevron({ open }: { open: boolean }) {
  return (
    <ChevronRight
      aria-hidden
      className={
        'text-muted-foreground size-3.5 shrink-0 transition-transform motion-reduce:transition-none ' +
        (open ? 'rotate-90' : '')
      }
    />
  );
}

export interface Subagent {
  id: string;
  name: string;
  status: 'running' | 'succeeded' | 'failed' | 'cancelled';
  detail?: ReactNode;
}

export type SubagentCounts = Readonly<
  Record<Subagent['status'] | 'total', number>
>;

export interface SubagentGroupProps<
  T extends Subagent = Subagent,
> extends DisclosureOptions {
  agents: ReadonlyArray<T>;
  /** Only one activity is expanded at a time. Use stable IDs across snapshots. */
  activeId?: string | null;
  defaultActiveId?: string;
  onActiveChange?: (id: string | null) => void;
  renderSummary?: (counts: SubagentCounts) => ReactNode;
  renderDetail?: (agent: T) => ReactNode;
  renderIcon?: (agent: T) => ReactNode;
  empty?: ReactNode;
}

const labels = {
  running: 'running',
  succeeded: 'done',
  failed: 'failed',
  cancelled: 'cancelled',
};

const statuses = ['running', 'succeeded', 'failed', 'cancelled'] as const;

function countAgents(agents: ReadonlyArray<Subagent>): SubagentCounts {
  const counts = {
    running: 0,
    succeeded: 0,
    failed: 0,
    cancelled: 0,
    total: agents.length,
  };

  for (const agent of agents) {
    counts[agent.status]++;
  }

  return counts;
}

function Diamonds({ count, live }: { count: number; live: boolean }) {
  return (
    <span
      aria-hidden
      className={
        'inline-flex shrink-0 items-center -space-x-1.5 ' +
        (live ? 'motion-safe:animate-pulse' : '')
      }
    >
      {[1, 2, 3].slice(0, count).map((i) => (
        <Diamond
          key={i}
          className="stroke-background size-3.5 fill-violet-500 dark:fill-violet-400"
          strokeWidth={2}
        />
      ))}
    </span>
  );
}

const rowClass =
  'text-muted-foreground hover:text-foreground h-auto min-h-8 min-w-0 justify-start gap-1.5 px-1 py-1 text-start text-[13px] leading-5 font-normal whitespace-normal';

function AgentActivity<T extends Subagent>({
  agent,
  active,
  toggle,
  options,
}: {
  agent: T;
  active: boolean;
  toggle: () => void;
  options: SubagentGroupProps<T>;
}) {
  const id = useId();
  const { translate: t = english, renderDetail, renderIcon } = options;
  const inspectable = !!renderDetail || agent.detail != null;
  const customIcon = renderIcon?.(agent);
  const detail = active ? renderDetail?.(agent) : undefined;
  const description = id + '-status';

  const content = (
    <>
      {customIcon === undefined ? (
        <Diamonds count={1} live={agent.status === 'running'} />
      ) : (
        customIcon
      )}
      <span className="min-w-0 flex-1 text-start wrap-anywhere">
        {agent.name}
      </span>
      <span
        id={description}
        className={
          agent.status === 'failed'
            ? 'text-destructive text-xs'
            : 'text-muted-foreground text-xs'
        }
      >
        {t(labels[agent.status])}
      </span>
    </>
  );

  return (
    <li data-slot="subagent" data-status={agent.status}>
      {inspectable ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={rowClass + ' w-full'}
          aria-expanded={active}
          aria-controls={id}
          aria-label={agent.name}
          aria-describedby={description}
          disabled={options.activeId !== undefined && !options.onActiveChange}
          onClick={toggle}
        >
          {content}
          <Chevron open={active} />
        </Button>
      ) : (
        <div className={rowClass + ' flex items-center'}>{content}</div>
      )}
      {inspectable && (
        <div
          hidden={!active}
          id={id}
          data-slot="subagent-detail"
          className="text-muted-foreground min-w-0 ps-6 pe-1 pb-2 text-xs leading-relaxed wrap-anywhere"
        >
          {active && (detail === undefined ? agent.detail : detail)}
        </div>
      )}
    </li>
  );
}

export function SubagentGroup<T extends Subagent>(
  props: SubagentGroupProps<T>,
) {
  const {
    agents,
    activeId,
    defaultActiveId,
    onActiveChange,
    renderSummary,
    translate: t = english,
    trigger,
    className,
    empty = t('No activity'),
  } = props;

  const [current, setCurrent] = useState<string | null>(
    defaultActiveId ?? null,
  );

  const active = activeId === undefined ? current : activeId;
  const group = useDisclosure(props);
  const counts = countAgents(agents);

  const summary = statuses
    .filter((status) => counts[status] > 0)
    .map((status) => String(counts[status]) + ' ' + t(labels[status]))
    .join(' · ');

  const custom = renderSummary?.(counts);

  if (!agents.length) {
    return (
      <div className={className ?? 'text-muted-foreground text-xs'}>
        {empty}
      </div>
    );
  }

  return (
    <div data-slot="subagent-group" className={className ?? 'min-w-0'}>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className={rowClass + ' w-full'}
        render={trigger}
        {...group.button}
      >
        <Diamonds count={counts.total} live={counts.running > 0} />
        <span
          className="min-w-0 wrap-anywhere"
          aria-live="polite"
          aria-atomic="true"
        >
          {custom === undefined ? summary : custom}
        </span>
        <Chevron open={group.expanded} />
      </Button>
      <ul
        id={group.id}
        hidden={!group.expanded}
        className="min-w-0 space-y-0.5 ps-1.5"
      >
        {group.expanded &&
          agents.map((agent) => (
            <AgentActivity
              key={agent.id}
              agent={agent}
              active={active === agent.id}
              options={props}
              toggle={() => {
                const next = active === agent.id ? null : agent.id;

                if (activeId === undefined) {
                  setCurrent(next);
                }

                onActiveChange?.(next);
              }}
            />
          ))}
      </ul>
    </div>
  );
}

export interface ChangeTotals {
  files: number;
  added: number;
  removed: number;
  coarse: boolean;
}

export interface ChangeSummaryProps<
  T extends FileChange = FileChange,
> extends DisclosureOptions {
  files: ReadonlyArray<T>;
  label?: string;
  icon?: ReactNode;
  actions?: ReactNode | ((totals: ChangeTotals) => ReactNode);
  getId?: (file: T) => string;
  renderTotals?: (totals: ChangeTotals) => ReactNode;
  /** Return undefined for the built-in file diff or null to omit the file. */
  renderFile?: (file: T, content: ReactNode) => ReactNode;
  context?: number;
  empty?: ReactNode;
}

export function ChangeSummary<T extends FileChange>(
  props: ChangeSummaryProps<T>,
) {
  const {
    files,
    label,
    icon = <GitBranch className="size-3.5" aria-hidden />,
    actions,
    getId,
    renderTotals,
    renderFile,
    context = 3,
    className,
    trigger,
    translate: t = english,
    empty = t('No changes'),
  } = props;

  const group = useDisclosure(props);
  const totalsId = useId();

  const totals = useMemo<ChangeTotals>(() => {
    const result = { files: files.length, added: 0, removed: 0, coarse: false };

    for (const file of files) {
      const patch = diffFile(file);
      result.added += patch.added;
      result.removed += patch.removed;
      result.coarse ||= patch.coarse;
    }

    return result;
  }, [files]);

  if (!files.length) {
    return (
      <div className={className ?? 'text-muted-foreground text-xs'}>
        {empty}
      </div>
    );
  }

  const title =
    label ??
    String(files.length) +
      ' ' +
      t(files.length === 1 ? 'file changed' : 'files changed');

  const custom = renderTotals?.(totals);

  return (
    <div data-slot="change-summary" className={className ?? 'min-w-0'}>
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className={rowClass + ' flex-1 flex-wrap'}
          render={trigger}
          aria-label={title}
          aria-describedby={totalsId}
          {...group.button}
        >
          {icon}
          <span
            title={title}
            className="min-w-[3ch] flex-1 truncate text-start"
          >
            {title}
          </span>
          <span
            id={totalsId}
            className="inline-flex items-center gap-1 text-xs tabular-nums"
          >
            {custom === undefined ? (
              <>
                <span className="text-emerald-700 dark:text-emerald-400">
                  +{totals.added}
                  <span className="sr-only"> {t('added lines')}</span>
                </span>
                <span className="text-rose-700 dark:text-rose-400">
                  −{totals.removed}
                  <span className="sr-only"> {t('removed lines')}</span>
                </span>
              </>
            ) : (
              custom
            )}
          </span>
          <Chevron open={group.expanded} />
        </Button>
        {typeof actions === 'function' ? actions(totals) : actions}
      </div>
      <div
        id={group.id}
        hidden={!group.expanded}
        className="min-w-0 space-y-1 py-1"
      >
        {group.expanded &&
          files.map((file) => {
            const content = (
              <FileDiff
                path={file.path}
                before={file.before}
                after={file.after}
                context={context}
                translate={t}
                defaultCollapsed
              />
            );

            const customFile = renderFile?.(file, content);

            if (customFile === null) {
              return null;
            }

            return (
              <div key={getId?.(file) ?? file.path}>
                {customFile === undefined ? content : customFile}
              </div>
            );
          })}
      </div>
    </div>
  );
}
