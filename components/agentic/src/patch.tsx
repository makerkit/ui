'use client';

import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  FileCode2,
  FoldVertical,
} from 'lucide-react';
import { useId, useMemo, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import {
  checkDiffSelection,
  diffFile,
  selectHunks,
  type DiffSelection,
  type FileChange,
  type FilePatch,
} from './diff';

type Translate = (label: string) => string;
const english: Translate = (label) => label;

export interface FileDiffProps extends FileChange {
  /** Unchanged lines to retain on each side of an edit. */
  context?: number;
  selection?: DiffSelection | null;
  onSelectionChange?: (selection: DiffSelection) => void;
  disabled?: boolean;
  defaultCollapsed?: boolean;
  actions?: ReactNode;
  className?: string;
  translate?: Translate;
}

type RowKind = 'context' | 'added' | 'removed';

const colors = {
  added:
    'bg-emerald-500/10 text-emerald-950 dark:bg-emerald-400/10 dark:text-emerald-100',
  removed:
    'bg-rose-500/10 text-rose-950 dark:bg-rose-400/10 dark:text-rose-100',
  context: 'text-muted-foreground',
};

const markers = { added: '+', removed: '−', context: ' ' };
const labels = { added: 'Added', removed: 'Removed', context: 'Unchanged' };

function Line({
  text,
  kind,
  oldNumber,
  newNumber,
  t,
}: {
  text: string;
  kind: RowKind;
  oldNumber: number;
  newNumber: number;
  t: Translate;
}) {
  const value = text.replace(/(?:\r\n|[\r\n])$/, '');
  let ending = '';

  if (kind !== 'context') {
    if (text.endsWith('\r\n')) {
      ending = 'CRLF';
    } else if (text.endsWith('\r')) {
      ending = 'CR';
    } else if (!text.endsWith('\n')) {
      ending = t('No newline at end of file');
    }
  }

  return (
    <div
      data-line={kind}
      className={
        'grid grid-cols-[var(--line-width)_var(--line-width)_2ch_minmax(0,1fr)] gap-1 px-2 py-px ' +
        colors[kind]
      }
    >
      <span className="text-end opacity-65 select-none">
        {kind !== 'added' && (
          <>
            <span className="sr-only">{t('Old line')} </span>
            {oldNumber}
          </>
        )}
      </span>
      <span className="text-end opacity-65 select-none">
        {kind !== 'removed' && (
          <>
            <span className="sr-only">{t('New line')} </span>
            {newNumber}
          </>
        )}
      </span>
      <span className="text-center font-semibold select-none">
        <span className="sr-only">{t(labels[kind])} </span>
        <span aria-hidden>{markers[kind]}</span>
      </span>
      <code className="min-w-0 font-mono wrap-anywhere whitespace-pre-wrap [tab-size:2]">
        {value}
        {ending && (
          <span className="ms-2 inline-block rounded bg-current/5 px-1 text-[10px] opacity-75 select-none">
            {ending}
          </span>
        )}
      </code>
    </div>
  );
}

function RangeRows({
  lines,
  start,
  otherStart,
  count,
  kind,
  keepStart,
  keepEnd,
  t,
}: {
  lines: ReadonlyArray<string>;
  start: number;
  otherStart: number;
  count: number;
  kind: RowKind;
  keepStart: number;
  keepEnd: number;
  t: Translate;
}) {
  const [open, expand] = useState(false);
  const hidden = count - keepStart - keepEnd;

  function rows(offset: number, size: number) {
    return Array.from({ length: size }, (_, n) => {
      const index = offset + n;

      return (
        <Line
          key={index}
          text={lines[start + index]!}
          kind={kind}
          oldNumber={start + index + 1}
          newNumber={otherStart + index + 1}
          t={t}
        />
      );
    });
  }

  if (!count) {
    return null;
  }

  if (hidden <= 0) {
    return rows(0, count);
  }

  const summary = String(hidden) + ' ' + t(labels[kind]) + ' ' + t('lines');

  return (
    <>
      {rows(0, keepStart)}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-expanded={open}
        onClick={() => expand(!open)}
        className="bg-muted/50 text-muted-foreground h-auto w-full justify-start rounded-none px-3 py-1 text-xs font-normal whitespace-normal"
      >
        {open ? (
          <FoldVertical aria-hidden className="size-3" />
        ) : (
          <ChevronsUpDown aria-hidden className="size-3" />
        )}
        {open ? t('Fold') : t('Show')} {summary}
      </Button>
      {open && rows(keepStart, hidden)}
      {rows(count - keepEnd, keepEnd)}
    </>
  );
}

function contextSpan(
  patch: FilePatch,
  index: number,
  options: { context: number; t: Translate },
) {
  const prev = patch.hunks[index - 1];
  const next = patch.hunks[index];
  const start = prev ? prev.beforeStart + prev.removed : 0;
  const otherStart = prev ? prev.afterStart + prev.added : 0;
  const count = (next?.beforeStart ?? patch.beforeLines.length) - start;

  return (
    <RangeRows
      kind="context"
      lines={patch.beforeLines}
      start={start}
      otherStart={otherStart}
      count={count}
      keepStart={prev ? options.context : 0}
      keepEnd={next ? options.context : 0}
      t={options.t}
    />
  );
}

export function FileDiff({
  path,
  before,
  after,
  context = 3,
  selection,
  onSelectionChange,
  disabled = false,
  defaultCollapsed = false,
  actions,
  className,
  translate: t = english,
}: FileDiffProps) {
  const id = useId();
  const [collapsed, collapse] = useState(defaultCollapsed);
  const [local, setLocal] = useState<DiffSelection | null>(null);
  const [pageSize, showMore] = useState(100);
  const file = { path, before, after };

  const patch = useMemo(
    () => diffFile({ path, before, after }),
    [path, before, after],
  );

  const { added, removed, hunks, beforeLines, afterLines } = patch;
  const value = selection === undefined ? local : selection;
  const valid = !value || checkDiffSelection(file, value, patch) === 'valid';
  const ids = new Set(valid && value ? value.ids : []);

  const width = String(
    Math.max(10, beforeLines.length, afterLines.length),
  ).length;

  const options = {
    context: Number.isSafeInteger(context) && context >= 0 ? context : 3,
    t,
  };

  const visible = hunks.slice(0, pageSize);

  function update(next: ReadonlyArray<string>) {
    if (!onSelectionChange || disabled) {
      return;
    }

    const nextValue = selectHunks(file, next);

    if (selection === undefined) {
      setLocal(nextValue);
    }

    onSelectionChange(nextValue);
  }

  return (
    <section
      aria-label={path}
      data-slot="file-diff"
      className={className ?? 'bg-muted/20 min-w-0 overflow-hidden rounded-lg'}
    >
      <div className="bg-muted/50 flex min-w-0 flex-wrap items-center justify-between gap-1 px-2 py-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={!collapsed}
          aria-controls={id}
          onClick={() => collapse(!collapsed)}
          className="h-auto min-w-0 shrink justify-start px-1 py-1 font-mono text-xs"
        >
          {collapsed ? (
            <ChevronRight aria-hidden className="size-3" />
          ) : (
            <ChevronDown aria-hidden className="size-3" />
          )}
          <FileCode2 aria-hidden className="size-3.5" />
          <span
            dir="ltr"
            className="min-w-0 text-start wrap-anywhere whitespace-normal"
          >
            {path}
          </span>
        </Button>
        <div className="flex min-w-0 flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
          <span className="text-emerald-700 dark:text-emerald-400">
            +{added}
            <span className="sr-only"> {t('added lines')}</span>
          </span>
          <span className="text-rose-700 dark:text-rose-400">
            −{removed}
            <span className="sr-only"> {t('removed lines')}</span>
          </span>
          {actions}
        </div>
      </div>
      {value && !valid && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 px-3 py-1 text-xs"
        >
          {t('Selection expired. Review the new patch.')}
          {onSelectionChange && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={disabled}
              onClick={() => update([])}
            >
              {t('Reset selection')}
            </Button>
          )}
        </div>
      )}
      <div id={id} hidden={collapsed}>
        {!collapsed && (
          <div
            dir="ltr"
            className="min-w-0 font-mono text-xs leading-5 tabular-nums"
            style={{ ['--line-width' as string]: String(width) + 'ch' }}
          >
            {patch.coarse && (
              <p className="text-muted-foreground p-2 text-xs">
                {t('Large unmatched sections are grouped as replacements.')}
              </p>
            )}
            {!hunks.length && (
              <p className="text-muted-foreground p-2">{t('No changes')}</p>
            )}
            {visible.map((hunk, index) => {
              const selected = ids.has(hunk.id);

              return (
                <div key={hunk.id}>
                  {contextSpan(patch, index, options)}
                  <div data-slot="diff-hunk">
                    {(onSelectionChange || selection !== undefined) && (
                      <div className="flex flex-wrap items-center gap-2 px-2 py-1">
                        <Button
                          type="button"
                          size="xs"
                          variant={selected ? 'secondary' : 'ghost'}
                          aria-pressed={selected}
                          disabled={disabled || !onSelectionChange || !valid}
                          onClick={() =>
                            update(
                              selected
                                ? [...ids].filter((item) => item !== hunk.id)
                                : [...ids, hunk.id],
                            )
                          }
                        >
                          {selected && <Check aria-hidden />}
                          {t('Hunk')} {index + 1}
                        </Button>
                        <span className="text-muted-foreground text-[11px]">
                          @@ -{hunk.beforeStart + (hunk.removed ? 1 : 0)},
                          {hunk.removed} +
                          {hunk.afterStart + (hunk.added ? 1 : 0)},{hunk.added}{' '}
                          @@
                        </span>
                      </div>
                    )}
                    <RangeRows
                      kind="removed"
                      lines={beforeLines}
                      start={hunk.beforeStart}
                      otherStart={0}
                      count={hunk.removed}
                      keepStart={40}
                      keepEnd={20}
                      t={t}
                    />
                    <RangeRows
                      kind="added"
                      lines={afterLines}
                      start={hunk.afterStart}
                      otherStart={hunk.afterStart}
                      count={hunk.added}
                      keepStart={40}
                      keepEnd={20}
                      t={t}
                    />
                  </div>
                </div>
              );
            })}
            {hunks.length > pageSize && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => showMore(pageSize + 100)}
              >
                {t('Show more hunks')} ({hunks.length - pageSize})
              </Button>
            )}
            {hunks.length > 0 &&
              hunks.length <= pageSize &&
              contextSpan(patch, hunks.length, options)}
          </div>
        )}
      </div>
    </section>
  );
}
