'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Checkbox } from '@kit/ui/checkbox';
import { Input } from '@kit/ui/input';
import { Progress } from '@kit/ui/progress';
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@kit/ui/select';

import type { Option } from './model';

export const TransferLabels = createContext((label: string) => label);
export const useLabels = () => useContext(TransferLabels);
export function Choice({
  label,
  value,
  options,
  onChange,
  renderOption,
}: {
  label: string;
  value: string;
  options: readonly Option[];
  onChange: (id: string) => void;
  renderOption?: ((option: Option) => ReactNode) | undefined;
}) {
  const visible = options.filter((o) => !o.restricted);
  return (
    <Select
      value={value}
      onValueChange={(id) => {
        if (id !== null) onChange(id);
      }}
    >
      <SelectTrigger aria-label={label} className="w-full min-w-0">
        <SelectValue className="truncate">
          <span className="truncate">
            {visible.find((o) => o.id === value)?.label ?? '—'}
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="max-w-[85vw]">
        {visible.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            {renderOption?.(o) ?? o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export function Check({
  children,
  checked,
  onChange,
  disabled = false,
}: {
  children: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex min-w-0 items-center gap-2 text-sm wrap-anywhere">
      <Checkbox
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onChange(v === true)}
      />
      {children}
    </label>
  );
}
export function Search({
  label,
  onChange,
}: {
  label: string;
  onChange: (v: string) => void;
}) {
  return (
    <Input
      type="search"
      placeholder={label}
      aria-label={label}
      className="w-full max-w-64"
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
export type Paging = {
  previous?: () => void;
  next?: () => void;
  label: string;
};
export function Pager({ page }: { page: Paging }) {
  const t = useLabels();
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
      <span>{page.label}</span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!page.previous}
        onClick={page.previous}
      >
        {t('Previous')}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!page.next}
        onClick={page.next}
      >
        {t('Next')}
      </Button>
    </div>
  );
}
export function useSlice<T>(items: readonly T[], size = 20, initial = 0) {
  const [offset, set] = useState(initial);
  const start = Math.min(
    offset,
    Math.max(0, Math.floor((items.length - 1) / size) * size),
  );
  const page: Paging = {
    label:
      (items.length ? start + 1 : 0) +
      '–' +
      Math.min(items.length, start + size) +
      ' / ' +
      items.length,
    ...(start ? { previous: () => set(start - size) } : {}),
    ...(start + size < items.length ? { next: () => set(start + size) } : {}),
  };
  return {
    items: items.slice(start, start + size),
    pager: items.length > size ? <Pager page={page} /> : null,
    reset: () => set(0),
  };
}
export function FileDropzone({
  files,
  onChange,
  multiple = false,
  accept = ['.csv'],
  maxBytes = 2000000,
  maxRows,
  compact = false,
  label,
  busy = false,
  progress,
  onCancel,
}: {
  files: readonly File[];
  onChange: (files: File[]) => void;
  multiple?: boolean;
  accept?: readonly string[] | undefined;
  maxBytes?: number | undefined;
  maxRows?: number | undefined;
  compact?: boolean;
  label?: string;
  busy?: boolean;
  progress?: number;
  onCancel?: () => void;
}) {
  const t = useLabels();
  const [error, set] = useState(''),
    [drag, setDrag] = useState(false);
  function choose(list: FileList | null) {
    if (busy || !list?.length) return;
    const next = Array.from(list);
    function reject(message: string) {
      set(t(message));
    }
    if (!multiple && next.length > 1) return reject('Choose one file');
    for (const f of next) {
      if (
        !accept.some((a) => {
          if (a.startsWith('.'))
            return f.name.toLowerCase().endsWith(a.toLowerCase());
          if (a.endsWith('/*')) return f.type.startsWith(a.slice(0, -1));
          return a === f.type;
        })
      )
        return reject('Unsupported file type');
      if (!f.size || f.size > maxBytes)
        return reject('Choose a non-empty file within the size limit');
    }
    set('');
    onChange(next);
  }
  const small = compact || !!files.length;
  const smallLimit =
    maxBytes >= 1000
      ? (maxBytes / 1000).toLocaleString() + ' KB'
      : maxBytes + ' B';
  const limit =
    maxBytes >= 1_000_000
      ? (maxBytes / 1_000_000).toLocaleString() + ' MB'
      : smallLimit;
  const help =
    accept.map((s) => s.replace(/^\./, '').toUpperCase()).join(', ') +
    ' · ' +
    t('up to') +
    ' ' +
    limit +
    (maxRows ? ' · ' + maxRows.toLocaleString() + ' ' + t('rows') : '');
  return (
    <div className="min-w-0 space-y-2">
      <div className={small ? 'flex min-w-0 flex-wrap items-center gap-2' : ''}>
        {files.map((file, i) => (
          <div
            key={i}
            className="flex min-w-0 flex-1 basis-40 items-center gap-2"
          >
            <span
              title={file.name}
              className="min-w-0 flex-1 truncate font-medium"
            >
              {file.name}
            </span>
            <span className="text-xs text-muted-foreground">
              {file.size >= 1000
                ? (file.size / 1000).toLocaleString() + ' KB'
                : file.size + ' B'}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                set('');
                onChange(files.filter((_, j) => i !== j));
              }}
            >
              {t('Remove')}
            </Button>
          </div>
        ))}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            choose(e.dataTransfer.files);
          }}
          className={
            'relative flex items-center gap-2 rounded-lg border text-center transition-colors focus-within:ring-2 focus-within:ring-ring ' +
            (small
              ? 'px-3 py-2 text-xs font-medium '
              : 'flex-col border-dashed px-4 py-7 ') +
            (drag
              ? 'border-primary bg-accent'
              : 'border-muted-foreground/40 bg-muted/20 hover:bg-muted/60')
          }
        >
          {!small && (
            <>
              {' '}
              <svg
                aria-hidden="true"
                className="mb-1 size-7 text-muted-foreground"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 16V3m-5 5 5-5 5 5M3 14v4a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-4" />
              </svg>
              <strong className="font-medium">
                {t('Drop your file here')}
              </strong>
              <span className="text-xs text-muted-foreground">{help}</span>
            </>
          )}
          <span
            aria-hidden="true"
            className={
              small
                ? ''
                : 'rounded-lg border bg-background px-3 py-1.5 text-sm font-medium shadow-xs'
            }
          >
            {files.length ? t('Replace file') : t('Choose file')}
          </span>
          <input
            type="file"
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            aria-label={[
              files.length ? t('Replace file') : t('Choose file'),
              label,
            ]
              .filter(Boolean)
              .join(' ')}
            title={help}
            accept={accept.join(',')}
            multiple={multiple}
            disabled={busy}
            onChange={(e) => {
              choose(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
      </div>
      {busy && (
        <Progress aria-label={t('File progress')} value={progress ?? null} />
      )}
      {busy && onCancel && (
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('Cancel transfer')}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
