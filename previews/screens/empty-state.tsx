import type { ComponentProps } from 'react';

import { Button } from '@kit/ui/button';

// If your project already provides these slots, replace this file with
// export * from '@kit/ui/empty-state';
export function EmptyState({
  children,
  className = '',
  ...props
}: ComponentProps<'div'>) {
  return (
    <div
      {...props}
      className={
        'flex min-w-0 flex-1 items-center justify-center rounded-lg border border-dashed shadow-xs ' +
        className
      }
    >
      <div className="flex min-w-0 flex-col items-center gap-1 text-center">
        {children}
      </div>
    </div>
  );
}

export function EmptyMedia({
  variant = 'default',
  className = '',
  ...props
}: ComponentProps<'div'> & { variant?: 'default' | 'icon' }) {
  return (
    <div
      {...props}
      data-slot="empty-icon"
      data-variant={variant}
      className={
        'data-[variant=icon]:bg-muted data-[variant=icon]:text-foreground mb-2 flex shrink-0 items-center justify-center data-[variant=icon]:size-10 data-[variant=icon]:rounded-lg ' +
        className
      }
    />
  );
}

export function EmptyStateHeading({
  className = '',
  ...props
}: ComponentProps<'h3'>) {
  return (
    <h3
      {...props}
      className={'text-lg font-medium tracking-tight ' + className}
    />
  );
}

export function EmptyStateText({
  className = '',
  ...props
}: ComponentProps<'p'>) {
  return (
    <p {...props} className={'text-muted-foreground text-sm ' + className} />
  );
}

export function EmptyStateButton({
  className = '',
  ...props
}: ComponentProps<typeof Button>) {
  return <Button {...props} className={'mt-4 ' + className} />;
}
