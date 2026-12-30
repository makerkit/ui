'use client';
import type { ReactNode } from 'react';

import { Card } from '@kit/ui/card';

import { MetricStatus, type MetricState } from './cards';
import { ChartToolbar } from './controls';
import type { Placement } from './model';
export function DashboardGrid({
  children,
  compact,
}: {
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className="@container">
      <div
        className={'grid min-w-0 grid-cols-12 ' + (compact ? 'gap-2' : 'gap-4')}
      >
        {children}
      </div>
    </div>
  );
}
const spans = {
  4: '@2xl:col-span-6 @4xl:col-span-4',
  6: '@2xl:col-span-6',
  8: '@2xl:col-span-6 @4xl:col-span-8',
  12: '',
};
export function DashboardWidget({
  title,
  description,
  icon,
  help,
  toolbar,
  actions,
  footer,
  updated,
  children,
  state = 'ready',
  message,
  retry,
  borderless,
  span = 12,
  rows = 1,
}: {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  help?: ReactNode;
  toolbar?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  updated?: string;
  children?: ReactNode;
  state?: MetricState;
  message?: ReactNode;
  retry?: () => void;
  borderless?: boolean;
  span?: Placement['span'];
  rows?: number;
}) {
  const Box = borderless ? 'section' : Card;

  return (
    <Box
      style={{ gridRow: 'span ' + String(rows) }}
      className={
        'col-span-full flex min-w-0 flex-col gap-3 ' +
        spans[span] +
        (borderless ? '' : ' px-4')
      }
    >
      {state !== 'restricted' && (title || toolbar || actions) && (
        <ChartToolbar
          title={
            <>
              {icon}
              {title}
            </>
          }
          description={description}
          help={help}
          actions={actions}
        >
          {toolbar}
        </ChartToolbar>
      )}
      <MetricStatus state={state} message={message} retry={retry}>
        {children}
        {(footer || updated) && (
          <div className="text-muted-foreground mt-auto text-xs">
            {footer}
            {updated && <span>Updated {updated}</span>}
          </div>
        )}
      </MetricStatus>
    </Box>
  );
}
