import { useState, type ReactNode } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import { messages, type Translate } from './model';
const avatarColors = [
  'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
  'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200',
  'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200',
];
export function LockMark({ label = 'Locked' }: { label?: string }) {
  return (
    <span
      title={label}
      className="text-muted-foreground inline-flex size-5 shrink-0 items-center justify-center"
    >
      <svg
        aria-hidden="true"
        className="size-3.5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <rect x="5" y="10" width="14" height="11" rx="2.5" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3M12 15v2" />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}
export interface DisplayProps {
  translate?: Translate | undefined;
  label: string;
  description?: string | undefined;
  avatar?: string | undefined;
  icon?: ReactNode;
  status?: ReactNode;
  children?: ReactNode;
  size?: 'compact' | 'small' | 'standard' | 'comfortable';
  avatarOnly?: boolean;
  unavailable?: boolean;
  loading?: boolean;
  href?: string;
}
export function EntityDisplay({
  translate,
  label,
  description,
  avatar,
  icon,
  status,
  children,
  size = 'standard',
  avatarOnly,
  unavailable,
  loading,
  href,
}: DisplayProps) {
  const [failed, setFailed] = useState<string>();

  if (loading) {
    return (
      <span
        role="status"
        className="bg-muted block h-6 w-28 rounded motion-safe:animate-pulse"
      >
        <span className="sr-only">{translate?.('Loading') ?? 'Loading'}</span>
      </span>
    );
  }

  const initials = label
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase();

  const tone =
    unavailable || icon || !initials
      ? 'bg-secondary text-secondary-foreground'
      : avatarColors[(initials.codePointAt(0) ?? 0) % avatarColors.length];

  const avatarSize = () => {
    if (size === 'compact') {
      return 'size-5.5 text-[9px] leading-none';
    }

    if (size === 'small') {
      return 'size-6 text-[10px] leading-none';
    }

    if (size === 'comfortable') {
      return 'size-10 text-xs';
    }

    return 'size-8 text-xs';
  };

  const content = (
    <span className="inline-flex max-w-full min-w-0 items-center gap-2 text-start align-middle">
      <span
        aria-hidden
        className={
          'grid shrink-0 place-items-center overflow-hidden rounded-full font-medium ' +
          tone +
          ' ' +
          avatarSize()
        }
      >
        {icon ??
          (avatar && avatar !== failed ? (
            <img
              alt=""
              className="size-full object-cover"
              src={avatar}
              onError={() => setFailed(avatar)}
            />
          ) : (
            initials
          ))}
      </span>
      <span className={avatarOnly ? 'sr-only' : 'min-w-0'}>
        <span
          className={
            'block truncate text-sm ' +
            (unavailable ? 'text-muted-foreground' : 'font-medium')
          }
        >
          {label}
        </span>
        {description && (
          <span className="text-foreground/75 block truncate text-xs">
            {description}
          </span>
        )}
      </span>
      {status}
      {children}
    </span>
  );

  return href ? (
    <a href={href} className="min-w-0 hover:underline">
      {content}
    </a>
  ) : (
    content
  );
}
export interface ChipProps extends DisplayProps {
  onRemove?: (() => void) | undefined;
  disabled?: boolean | undefined;
  locked?: boolean | undefined;
}
export function EntityChip({
  onRemove,
  disabled,
  locked,
  description,
  ...display
}: ChipProps) {
  const t = messages(display.translate);

  return (
    <span
      title={description}
      className="bg-muted inline-flex min-h-7 max-w-full min-w-0 items-center gap-1 rounded-full px-1 text-xs"
    >
      <EntityDisplay size="compact" {...display} />
      {description && <span className="sr-only">{description}</span>}
      {locked ? (
        <LockMark label={t('Locked')} />
      ) : (
        onRemove && (
          <button
            type="button"
            className="text-muted-foreground hover:bg-background hover:text-foreground grid size-6 shrink-0 place-items-center rounded-full disabled:opacity-50"
            disabled={disabled}
            aria-label={t('Remove {label}').replace(
              '{label}',
              () => display.label,
            )}
            onClick={onRemove}
          >
            <svg
              aria-hidden="true"
              className="size-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="m6 6 12 12M6 18 18 6" />
            </svg>
          </button>
        )
      )}
    </span>
  );
}
export function EntityGroup({
  items,
  total = items.length,
  limit = 3,
  avatars,
  add,
  overflow = true,
  translate,
}: {
  items: ReadonlyArray<ChipProps & { id: string }>;
  total?: number;
  limit?: number;
  avatars?: boolean;
  add?: ReactNode;
  overflow?: boolean;
  translate?: Translate | undefined;
}) {
  const t = messages(translate);
  const shown = items.slice(0, Math.max(0, limit));
  const count = total - shown.length;

  const more = (
    <span
      className={
        avatars && !overflow
          ? 'bg-muted grid size-8 shrink-0 place-items-center rounded-full font-medium'
          : undefined
      }
      aria-label={t('{count} more entities', count)}
    >
      +{count}
    </span>
  );

  return (
    <span
      className={
        avatars
          ? 'inline-flex min-w-0 items-center -space-x-1.5 text-xs'
          : 'flex min-w-0 flex-wrap items-center gap-1.5 text-xs'
      }
    >
      {shown.map(({ id, ...item }) =>
        avatars ? (
          <span
            key={id}
            title={item.label}
            className="inline-flex shrink-0 rounded-full"
          >
            <EntityDisplay {...item} avatarOnly />
          </span>
        ) : (
          <EntityChip key={id} translate={translate} {...item} />
        ),
      )}
      {count > 0 &&
        (overflow && items.length > shown.length ? (
          <Popover>
            <PopoverTrigger className="bg-secondary z-10 h-8 rounded-full px-2">
              {more}
            </PopoverTrigger>
            <PopoverContent
              aria-label={t('More entities')}
              className="max-h-64 items-start overflow-auto"
            >
              {items.slice(shown.length).map(({ id, ...item }) => (
                <EntityChip key={id} translate={translate} {...item} />
              ))}
              {total > items.length && (
                <span>
                  {t('{count} more not loaded', total - items.length)}
                </span>
              )}
            </PopoverContent>
          </Popover>
        ) : (
          more
        ))}
      {add}
    </span>
  );
}
