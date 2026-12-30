'use client';
import { Bell, Settings2, X } from 'lucide-react';
import {
  useState,
  useRef,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  PopoverTitle,
} from '@kit/ui/popover';
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
  SheetClose,
} from '@kit/ui/sheet';

import { badgeText, english, type Translate, type UnreadCount } from './model';

export interface BadgeProps {
  count: UnreadCount;
  max?: number;
  indicator?: 'dot' | 'number';
  showZero?: boolean;
  translate?: Translate;
}
export function NotificationBadge({
  count,
  max,
  indicator,
  showZero,
  translate,
}: BadgeProps) {
  const { label, value } = badgeText(count, max, translate);

  const dot =
    indicator === 'dot' &&
    typeof count === 'number' &&
    Number.isSafeInteger(count) &&
    count > 0;

  return (
    <span className="inline-flex items-center" role="status">
      <span className="sr-only">{label}</span>
      {(count !== 0 || showZero) && (
        <span
          aria-hidden
          className={
            dot
              ? 'bg-primary size-2 rounded-full'
              : 'bg-primary text-primary-foreground inline-grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] leading-none font-semibold tabular-nums'
          }
        >
          {!dot && value}
        </span>
      )}
    </span>
  );
}
export type BellProps = BadgeProps &
  Omit<ComponentProps<typeof Button>, 'children' | 'size' | 'translate'> & {
    icon?: ReactNode;
    label?: string;
    open?: boolean;
  };
export function NotificationBell({
  count,
  max,
  indicator,
  showZero,
  translate: t = english,
  icon,
  label = t('Notifications'),
  open,
  className = '',
  ...button
}: BellProps) {
  return (
    <Button
      type="button"
      size="icon-lg"
      variant="ghost"
      className={
        typeof className === 'function'
          ? (state) => 'relative min-h-10 min-w-10 ' + (className(state) ?? '')
          : 'relative min-h-10 min-w-10 ' + className
      }
      aria-expanded={open}
      aria-label={label + ', ' + badgeText(count, max, t).label}
      {...button}
    >
      {icon ?? <Bell aria-hidden className="size-[18px]" />}
      <span aria-hidden className="absolute -end-1 top-0 flex">
        <NotificationBadge
          count={count}
          translate={t}
          max={max ?? 99}
          indicator={indicator ?? 'number'}
          showZero={showZero ?? false}
        />
      </span>
    </Button>
  );
}
export interface OverlayProps extends BadgeProps {
  children: ReactNode;
  className?: string;
  trigger?: ComponentProps<typeof PopoverTrigger>['render'];
  title?: string;
  actions?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onPreferences?: () => void;
  onViewAll?: () => void;
}
function Overlay({
  sheet,
  className = '',
  children,
  trigger,
  title,
  actions,
  open,
  onOpenChange,
  onPreferences,
  onViewAll,
  ...badge
}: OverlayProps & { sheet: boolean }) {
  const [local, set] = useState(false);
  const t = badge.translate ?? english;
  const heading = title ?? t('Notifications');
  const afterClose = useRef<(() => void) | undefined>(undefined);

  function finish(opened: boolean) {
    if (opened) {
      return;
    }

    const action = afterClose.current;
    afterClose.current = undefined;
    action?.();
  }

  const toggle = (next: boolean) => {
    if (next) {
      afterClose.current = undefined;
    }

    set(next);
    onOpenChange?.(next);
  };

  const header = useRef<HTMLDivElement>(null);
  const Title = sheet ? SheetTitle : PopoverTitle;
  const control = trigger ?? <NotificationBell {...badge} label={heading} />;

  const content = (
    <>
      <div
        ref={header}
        tabIndex={-1}
        className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 py-2 outline-none"
      >
        <Title className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">
          {heading}
        </Title>
        <NotificationBadge {...badge} />
        <div className="ms-auto flex min-w-0 flex-wrap items-center gap-1">
          {actions}
          {onPreferences && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="max-lg:size-11"
              aria-label={t('Preferences')}
              title={t('Preferences')}
              onClick={() => {
                afterClose.current = onPreferences;
                toggle(false);
              }}
            >
              <Settings2 />
            </Button>
          )}
          {sheet && (
            <SheetClose
              aria-label={t('Close')}
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11"
                />
              }
            >
              <X />
            </SheetClose>
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {children}
      </div>
      {onViewAll && (
        <div className="shrink-0 border-t p-1">
          <Button
            type="button"
            variant="ghost"
            className="h-auto min-h-8 w-full [overflow-wrap:anywhere] whitespace-normal max-lg:min-h-11"
            onClick={() => {
              afterClose.current = onViewAll;
              toggle(false);
            }}
          >
            {t('View all notifications')}
          </Button>
        </div>
      )}
    </>
  );

  if (sheet) {
    return (
      <Sheet
        open={open ?? local}
        onOpenChange={toggle}
        onOpenChangeComplete={finish}
      >
        <SheetTrigger render={control} />
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className={
            'max-h-dvh gap-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] data-[side=bottom]:h-dvh motion-reduce:transition-none! ' +
            className
          }
        >
          {content}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Popover
      modal
      open={open ?? local}
      onOpenChange={toggle}
      onOpenChangeComplete={finish}
    >
      <PopoverTrigger render={control} />
      <PopoverContent
        initialFocus={header}
        align="end"
        sideOffset={8}
        className={
          'max-h-[min(var(--available-height),75dvh,38rem)] w-[min(26rem,calc(100vw-1rem))] gap-0 overflow-hidden p-0 motion-reduce:animate-none! ' +
          className
        }
      >
        {content}
      </PopoverContent>
    </Popover>
  );
}
export function NotificationSheet(props: OverlayProps) {
  return <Overlay {...props} sheet />;
}
// The registry supports direct UI exports only. Keep the breakpoint local.
const narrow = '(max-width: 47.999rem)';

function subscribe(resize: () => void) {
  const media = window.matchMedia(narrow);
  media.addEventListener('change', resize);
  return () => media.removeEventListener('change', resize);
}
export function NotificationPopover({
  responsive = true,
  ...props
}: OverlayProps & { responsive?: boolean }) {
  const mobile = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(narrow).matches,
    () => false,
  );

  return <Overlay {...props} sheet={responsive && mobile} />;
}
