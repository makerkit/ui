'use client';

import { Check, ChevronDown, ChevronUp, Copy, Terminal } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';

type Translate = (label: string) => string;
const english: Translate = (label) => label;

export interface CommandOutputProps {
  command: string;
  output: string;
  /** null indicates a running command. Omit when the status is unknown. */
  exitCode?: number | null;
  /** Number of trailing lines to show while collapsed. Defaults to six. */
  tail?: number;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  actions?: ReactNode;
  className?: string;
  translate?: Translate;
}

// Search from the end, so a streaming transcript doesn't split an ever-growing log.
function tailStart(text: string, count: number) {
  const limit = Math.max(0, text.length - 8192);
  let i = text.length;

  if (text[i - 1] === '\n') {
    i--;

    if (text[i - 1] === '\r') {
      i--;
    }
  } else if (text[i - 1] === '\r') {
    i--;
  }

  let lines = 1;

  while (i > limit) {
    const char = text[i - 1];

    if (char === '\r' || char === '\n') {
      if (lines === count) {
        return i;
      }

      lines++;

      if (char === '\n' && text[i - 2] === '\r') {
        i--;
      }
    }

    i--;
  }

  return limit > 0 && (text.charCodeAt(limit) & 0xfc00) === 0xdc00
    ? limit + 1
    : limit;
}

function CopyText({
  value,
  label,
  t,
}: {
  value: string;
  label: string;
  t: Translate;
}) {
  const [feedback, report] = useState<{ value: string; ok: boolean } | null>(
    null,
  );

  const request = useRef(0);
  const active = feedback?.value === value ? feedback : null;

  useEffect(() => {
    if (!feedback) {
      return;
    }

    const timeout = setTimeout(() => report(null), 2500);
    return () => clearTimeout(timeout);
  }, [feedback]);

  async function copy() {
    const id = ++request.current;

    try {
      await navigator.clipboard.writeText(value);

      if (id === request.current) {
        report({ value, ok: true });
      }
    } catch {
      if (id === request.current) {
        report({ value, ok: false });
      }
    }
  }

  return (
    <>
      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        title={label}
        aria-label={label}
        onClick={copy}
      >
        {active?.ok ? (
          <Check aria-hidden className="size-3 text-emerald-600" />
        ) : (
          <Copy aria-hidden className="size-3" />
        )}
      </Button>
      <span
        role="status"
        className={
          active && !active.ok ? 'text-destructive text-xs' : 'sr-only'
        }
      >
        {active &&
          (active.ok
            ? t('Copied')
            : t('Could not copy. Select the text manually.'))}
      </span>
    </>
  );
}

/** Presents the supplied command and plain text only. No terminal emulation or execution. */
export function CommandOutput({
  command,
  output,
  exitCode,
  tail = 6,
  expanded,
  onExpandedChange,
  actions,
  className,
  translate: t = english,
}: CommandOutputProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const full = expanded ?? open;

  const start = tailStart(
    output,
    Number.isSafeInteger(tail) && tail > 0 ? tail : 6,
  );

  const text = full ? output : output.slice(start);
  const success = exitCode === 0;

  function toggle() {
    if (expanded === undefined) {
      setOpen(!full);
    }

    onExpandedChange?.(!full);
  }

  return (
    <section
      data-slot="command-output"
      aria-label={t('Command output')}
      className={className ?? 'bg-muted/40 min-w-0 overflow-hidden rounded-lg'}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5">
        <Terminal
          className="text-muted-foreground size-3.5 shrink-0"
          aria-hidden
        />
        <code
          dir="ltr"
          className="min-w-[8ch] flex-1 font-mono text-xs leading-5 wrap-anywhere whitespace-pre-wrap"
        >
          {command}
        </code>
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {exitCode === null && (
            <span role="status" className="text-muted-foreground text-xs">
              {t('Running')}
            </span>
          )}
          {typeof exitCode === 'number' && (
            <span
              role="status"
              className={
                'font-mono text-[11px] tabular-nums ' +
                (success
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400')
              }
            >
              {t('Exit')} {exitCode}
            </span>
          )}
          <CopyText value={command} label={t('Copy command')} t={t} />
          {actions}
        </div>
      </div>
      {output && (
        <>
          <pre
            data-slot="command-text"
            id={id}
            tabIndex={0}
            dir="ltr"
            aria-label={t('Output')}
            className="bg-muted/60 text-foreground/85 max-h-96 min-w-0 overflow-auto px-3 py-2 font-mono text-xs leading-5 wrap-anywhere whitespace-pre-wrap [tab-size:2]"
          >
            <code>
              {!full && start > 0 && (
                <span className="text-muted-foreground select-none">
                  …{'\n'}
                </span>
              )}
              {text}
            </code>
          </pre>
          <div className="flex flex-wrap items-center justify-end gap-1 px-2 py-0.5">
            {start > 0 && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className="text-muted-foreground me-auto font-normal"
                aria-expanded={full}
                aria-controls={id}
                onClick={toggle}
              >
                {full ? (
                  <ChevronUp aria-hidden className="size-3" />
                ) : (
                  <ChevronDown aria-hidden className="size-3" />
                )}
                {full ? t('Show tail') : t('Show full output')}
              </Button>
            )}
            <CopyText value={output} label={t('Copy output')} t={t} />
          </div>
        </>
      )}
    </section>
  );
}
