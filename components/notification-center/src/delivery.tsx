'use client';
import { useEffect, useRef, type ReactNode } from 'react';

import { Badge } from '@kit/ui/badge';
import { Button } from '@kit/ui/button';

import { english, type Translate } from './model';

export type DeliveryState =
  | 'pending'
  | 'sending'
  | 'sent'
  | 'failed'
  | 'suppressed';
export interface DeliveryProps {
  delivery: { status: DeliveryState | (string & {}); attempts: number };
  detailed?: boolean;
  safeDescription?: string;
  onRetry?: () => void;
  translate?: Translate;
}
export function NotificationDeliveryStatus({
  delivery: { status, attempts },
  safeDescription,
  detailed,
  onRetry,
  translate: t = english,
}: DeliveryProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <Badge variant={status === 'failed' ? 'destructive' : 'secondary'}>
        <span className="sr-only">{t('Email delivery')} </span>
        {t(status.charAt(0).toUpperCase() + status.slice(1))}
      </Badge>
      {detailed && (
        <span className="text-muted-foreground">
          {t(attempts === 1 ? '{count} attempt' : '{count} attempts', attempts)}{' '}
          {safeDescription}
        </span>
      )}
      {onRetry && (
        <Button type="button" size="sm" variant="outline" onClick={onRetry}>
          {t('Retry')}
        </Button>
      )}
    </div>
  );
}
export interface ToastNotice {
  id: string;
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: { label: string; onClick: () => void };
}
export interface ToastProps {
  scopeKey: string;
  event: ToastNotice | null;
  /** Bridge to the application's existing toaster. Return its dismissal callback. */
  show: (event: ToastNotice) => () => void;
  visible?: boolean;
  inboxOpen?: boolean;
}
export function NotificationToast({ scopeKey, ...props }: ToastProps) {
  return <Incoming key={scopeKey} {...props} />;
}
function Incoming({
  event,
  show,
  visible = true,
  inboxOpen,
}: Omit<ToastProps, 'scopeKey'>) {
  const seen = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dismiss = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    if (!visible || inboxOpen) {
      clearTimeout(timer.current);
      dismiss.current?.();
      dismiss.current = undefined;
    }

    if (!event || seen.current.has(event.id)) {
      return;
    }

    seen.current.add(event.id);

    if (seen.current.size > 256) {
      seen.current.delete(seen.current.values().next().value!);
    }

    if (!visible || inboxOpen) {
      return;
    }
    // Defer presentation past Strict Mode's effect replay and replace bursts.
    clearTimeout(timer.current);

    timer.current = setTimeout(() => {
      dismiss.current?.();
      dismiss.current = show(event);
    }, 80);
  }, [event, visible, inboxOpen, show]);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      dismiss.current?.();
      dismiss.current = undefined;
      seen.current.clear();
    },
    [],
  );

  return null;
}
