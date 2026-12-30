import { useState, useId, type ReactNode, type CSSProperties } from 'react';

import { Button } from '@kit/ui/button';

import type { Translate } from './types';

export function PropertyList({
  children,
  density = 'comfortable',
  layout = 'responsive',
  labelWidth = '35%',
  dividers = false,
  className = '',
}: {
  children: ReactNode;
  density?: 'compact' | 'comfortable';
  layout?: 'horizontal' | 'stacked' | 'responsive';
  labelWidth?: string;
  dividers?: boolean;
  className?: string;
}) {
  const style = { '--property-label': labelWidth } as CSSProperties;

  return (
    <div
      data-slot="property-list"
      className={'@container min-w-0 ' + className}
    >
      <dl
        data-layout={layout}
        data-density={density}
        style={style}
        className={
          'group/properties min-w-0 text-sm ' + (dividers ? 'divide-y' : '')
        }
      >
        {children}
      </dl>
    </div>
  );
}
export function PropertyGroup({
  title,
  children,
  description,
  icon,
  actions,
  collapsible,
  expanded,
  defaultExpanded = true,
  onExpandedChange,
}: {
  title: string;
  children: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  collapsible?: boolean;
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (open: boolean) => void;
}) {
  const id = useId();
  const [local, set] = useState(defaultExpanded);
  const open = !collapsible || (expanded ?? local);

  return (
    <section
      data-slot="property-group"
      className="min-w-0"
      aria-labelledby={id}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3
          id={id}
          className="flex items-center gap-2 text-sm font-semibold tracking-tight"
        >
          {icon}
          {collapsible ? (
            <button
              type="button"
              className="flex min-h-8 items-center gap-2 rounded-sm"
              aria-controls={id + '-content'}
              aria-expanded={open}
              onClick={() => {
                set(!open);
                onExpandedChange?.(!open);
              }}
            >
              {title}
              <span className="text-muted-foreground" aria-hidden>
                {open ? '⌄' : '›'}
              </span>
            </button>
          ) : (
            title
          )}
        </h3>
        {actions}
      </div>
      {description && (
        <div className="text-muted-foreground mb-3 text-sm">{description}</div>
      )}
      <div id={id + '-content'} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
export type PropertyProps = {
  translate?: Translate;
  label: string;
  icon?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  placeholder?: ReactNode;
  actions?: ReactNode;
  copy?: string;
  readOnly?: boolean;
  disabled?: boolean;
};
export function Property({
  label,
  icon,
  description,
  children,
  placeholder = '—',
  actions,
  copy,
  translate: t = (label) => label,
  disabled,
  readOnly,
}: PropertyProps) {
  const [status, set] = useState('');

  return (
    <div
      className="group/row grid min-w-0 grid-cols-1 items-start gap-x-3 gap-y-1 py-2 group-data-[density=compact]/properties:py-0.5 group-data-[layout=horizontal]/properties:grid-cols-[var(--property-label)_minmax(0,1fr)] @min-[19rem]:group-data-[layout=responsive]/properties:grid-cols-[var(--property-label)_minmax(0,1fr)]"
      data-slot="property-row"
      data-readonly={readOnly}
      aria-disabled={disabled}
    >
      <dt className="text-muted-foreground flex min-h-8 min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
        {icon}
        {label}
      </dt>
      <dd
        className="flex min-h-8 min-w-0 items-start gap-1 [overflow-wrap:anywhere]"
        inert={!!disabled}
      >
        <div className="min-w-0 flex-1">
          <div className="min-h-8 content-center">
            {children == null || children === '' ? (
              <span className="text-muted-foreground">{placeholder}</span>
            ) : (
              children
            )}
          </div>
          {description && (
            <div className="text-muted-foreground text-xs">{description}</div>
          )}
        </div>
        {copy !== undefined && (
          <>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label={t('Copy {field}').replace('{field}', () => label)}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(copy);
                  set(t('Copied'));
                } catch {
                  set(t('Copy failed'));
                }
              }}
            >
              {status || t('Copy')}
            </Button>
            <span className="sr-only" role="status">
              {status}
            </span>
          </>
        )}
        {actions}
      </dd>
    </div>
  );
}
