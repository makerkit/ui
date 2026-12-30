'use client';
import { Settings2 } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import { Feed, type ListProps } from './feed';
import { english, type Notice, type UnreadCount } from './model';
import { NotificationBadge, NotificationPopover } from './navigation';
import { useNotificationCenter } from './state';

export interface NotificationCenterProps<
  T extends Notice,
> extends ListProps<T> {
  count: UnreadCount;
  className?: string;
  variant?: 'compact' | 'page' | 'panel';
  heading?: string;
  toolbar?: ReactNode;
  actions?: ReactNode;
  onPreferences?: () => void;
  overlay?: Omit<
    ComponentProps<typeof NotificationPopover>,
    | 'children'
    | 'count'
    | 'className'
    | 'title'
    | 'onPreferences'
    | 'actions'
    | 'open'
    | 'onOpenChange'
  >;
}

export function NotificationCenter<T extends Notice>({
  count,
  className = '',
  variant = 'panel',
  heading,
  toolbar,
  actions,
  onPreferences,
  overlay,
  open,
  onOpenChange,
  ...props
}: NotificationCenterProps<T>) {
  // Own requests above the transient portal, including across breakpoint changes.
  const center = useNotificationCenter(props);
  const t = props.translate ?? english;
  const title = heading ?? t('Notifications');
  const compact = variant === 'compact';

  const list = (
    <>
      {toolbar}
      <Feed
        key={props.scopeKey}
        {...props}
        center={center}
        density={compact ? 'compact' : props.density}
      />
    </>
  );

  if (compact) {
    return (
      <NotificationPopover
        key={props.scopeKey}
        {...overlay}
        className={className}
        translate={t}
        count={count}
        title={title}
        actions={actions}
        {...(onPreferences && { onPreferences })}
        {...(open !== undefined && { open })}
        {...(onOpenChange && { onOpenChange })}
      >
        {list}
      </NotificationPopover>
    );
  }

  const Heading = variant === 'page' ? 'h1' : 'h2';

  return (
    <section
      data-slot="notification-center"
      aria-label={title}
      className={'min-w-0 [overflow-wrap:anywhere] ' + className}
    >
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-3 sm:px-5">
        <Heading
          className={
            variant === 'page'
              ? 'text-xl font-semibold tracking-tight'
              : 'text-base font-semibold'
          }
        >
          {title}
        </Heading>
        <NotificationBadge count={count} translate={t} showZero />
        <div className="ms-auto flex min-w-0 flex-wrap items-center gap-2">
          {actions}
          {onPreferences && (
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={onPreferences}
            >
              <Settings2 />
              {t('Preferences')}
            </Button>
          )}
        </div>
      </div>
      {list}
    </section>
  );
}
