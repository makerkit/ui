'use client';

import {
  Check,
  ChevronRight,
  CircleDashed,
  LoaderCircle,
  ShieldQuestion,
  X,
} from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import type { AgentToolStatus } from './session';

export interface ToolCallProps {
  title: ReactNode;
  status: AgentToolStatus;
  statusLabel?: string;
  children?: ReactNode;
  className?: string;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** Keep the summary mounted across streamed updates. Children can contain interactive output. */
export function ToolCall({
  title,
  status,
  statusLabel,
  children,
  className,
  defaultOpen = false,
  open,
  onOpenChange,
}: ToolCallProps) {
  const [expanded, setExpanded] = useState(defaultOpen);
  const show = open ?? expanded;
  const id = useId();

  const Icon = {
    succeeded: Check,
    failed: X,
    running: LoaderCircle,
    cancelled: CircleDashed,
    denied: X,
  }[status];

  const tone = {
    succeeded: 'text-emerald-600 dark:text-emerald-400',
    failed: 'text-destructive',
    running: 'motion-safe:animate-spin',
    cancelled: 'text-muted-foreground',
    denied: 'text-muted-foreground',
  }[status];

  const summary = (
    <>
      <Icon aria-hidden className={'size-4 shrink-0 ' + tone} />
      <span className="sr-only">{statusLabel ?? status} </span>
      <span className="min-w-0 text-start wrap-anywhere whitespace-normal">
        {title}
      </span>
    </>
  );

  const layout = 'flex h-auto max-w-full items-center gap-2 py-1 text-sm';

  return (
    <div data-slot="tool-call" data-status={status} className={className}>
      {children == null ? (
        <div className={layout}>{summary}</div>
      ) : (
        <>
          <Button
            type="button"
            variant="ghost"
            className={layout + ' -ms-1 px-1'}
            aria-expanded={show}
            aria-controls={id}
            onClick={() => {
              if (open === undefined) {
                setExpanded(!show);
              }

              onOpenChange?.(!show);
            }}
          >
            {summary}
            <ChevronRight
              aria-hidden
              className={
                'text-muted-foreground size-3 shrink-0 ' +
                (show ? 'rotate-90' : '')
              }
            />
          </Button>
          <div id={id} hidden={!show} className="mt-1 min-w-0">
            {children}
          </div>
        </>
      )}
    </div>
  );
}

export interface ApprovalChoice<Value extends string> {
  value: Value;
  label: ReactNode;
  disabled?: boolean;
  variant?: 'default' | 'outline' | 'ghost' | 'destructive';
}

export interface ApprovalProps<Value extends string> {
  /** Change when the actor, request, revision or resource changes. */
  requestKey: string;
  title: ReactNode;
  children?: ReactNode;
  choices: ReadonlyArray<ApprovalChoice<Value>>;
  onChoose: (value: Value, requestKey: string) => void | Promise<void>;
  pending?: boolean;
  disabled?: boolean;
  className?: string;
  errorMessage?: string;
  onError?: (error: unknown) => void;
  renderActions?: (buttons: ReadonlyArray<ReactNode>) => ReactNode;
}

export function Approval<Value extends string>(props: ApprovalProps<Value>) {
  return <ApprovalForm key={props.requestKey} {...props} />;
}

function ApprovalForm<Value extends string>({
  requestKey,
  title,
  children,
  choices,
  onChoose,
  pending,
  disabled,
  className,
  errorMessage = 'Could not confirm this choice. Check the request and try again.',
  onError,
  renderActions,
}: ApprovalProps<Value>) {
  const [submitting, setSubmitting] = useState<Value | null>(null);
  const lock = useRef(false);
  const [failed, setFailed] = useState(false);
  const id = useId();
  const busy = pending || submitting !== null;

  async function choose(value: Value) {
    if (lock.current || busy || disabled) {
      return;
    }

    lock.current = true;
    setSubmitting(value);
    setFailed(false);

    try {
      await onChoose(value, requestKey);
    } catch (error) {
      setFailed(true);
      onError?.(error);
    } finally {
      lock.current = false;
      setSubmitting(null);
    }
  }

  const buttons = choices.map(
    ({ value, label, variant = 'outline', disabled: unavailable }) => (
      <Button
        key={value}
        type="button"
        size="sm"
        className="h-auto min-h-8 whitespace-normal"
        disabled={!!(busy || disabled || unavailable)}
        variant={variant}
        onClick={() => void choose(value)}
      >
        {submitting === value && (
          <LoaderCircle
            aria-hidden
            className="size-3 motion-safe:animate-spin"
          />
        )}
        {label}
      </Button>
    ),
  );

  return (
    <section
      data-slot="approval"
      aria-labelledby={id}
      aria-busy={!!busy}
      className={
        'grid min-w-0 gap-3 rounded-xl border p-3 text-sm ' + (className ?? '')
      }
    >
      <div
        id={id}
        className="flex items-center gap-2 font-medium wrap-anywhere"
      >
        <ShieldQuestion className="size-4 shrink-0" aria-hidden />
        {title}
      </div>
      {children}
      {renderActions ? (
        renderActions(buttons)
      ) : (
        <div className="flex flex-wrap gap-2">{buttons}</div>
      )}
      {failed && (
        <div className="text-destructive" role="alert">
          {errorMessage}
        </div>
      )}
    </section>
  );
}
