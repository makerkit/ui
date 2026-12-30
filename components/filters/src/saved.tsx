import type { ComponentProps, ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import { ActiveFilters, FilterBuilder, FilterSearch } from './builder';
import type { Query } from './query';
import type { Filters, FilterTranslate } from './state';
import { ViewDialog } from './view-dialog';
import { useViewSession } from './view-session';
import type { SavedView, Write } from './views';

export interface LayoutOption<K extends string> {
  value: K;
  label: string;
  icon?: ReactNode;
  disabled?: string;
}

export function ViewSwitcher<K extends string>({
  options,
  value,
  onChange,
  compact = false,
  label = 'Layout',
}: {
  options: ReadonlyArray<LayoutOption<K>>;
  value: K;
  onChange: (value: K) => void;
  compact?: boolean;
  label?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-muted inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          title={option.disabled ?? option.label}
          aria-label={option.label}
          aria-description={option.disabled}
          aria-pressed={option.value === value}
          disabled={!!option.disabled}
          onClick={() => onChange(option.value)}
          className="text-foreground/75 hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground flex min-h-8 shrink-0 items-center gap-1.5 rounded-md px-3 text-xs font-medium disabled:opacity-60 aria-pressed:shadow-xs"
        >
          {option.icon}
          {!compact || !option.icon ? option.label : null}
        </button>
      ))}
    </div>
  );
}

export interface SavedViewsProps<P> {
  /** Reset open dialogs when the list's access scope changes. Defaults to filters.context. */
  scopeKey?: string;
  views: ReadonlyArray<SavedView<P>>;
  activeId: string;
  query: Query;
  presentation?: P;
  onSelect: (view: SavedView<P>) => void;
  onWrite?: (request: Write<P>) => Promise<void>;
  canCreate?: boolean;
  canShare?: boolean;
  limit?: number;
  /** Replace the default name and quota checks on create, duplicate and rename. */
  validateView?: (
    request: Readonly<Write<P>>,
    views: ReadonlyArray<SavedView<P>>,
    limit: number,
  ) => string | undefined;
  translate?: FilterTranslate;
  renderIcon?: (view: SavedView<P>, placement: 'tab' | 'manager') => ReactNode;
  /** Explicit tab order. Other views stay in the manager. Empty means manager only. */
  tabIds?: ReadonlyArray<string>;
  renderViewLabel?: (
    view: SavedView<P>,
    placement: 'tab' | 'current' | 'manager',
    defaults: string,
  ) => ReactNode;
  /** A sibling of the view button, suitable for app actions that need their own focus. */
  renderViewActions?: (view: SavedView<P>, defaults: ReactNode) => ReactNode;
  managerTriggerRender?: ComponentProps<typeof Button>['render'];
  searchDelay?: number;
  label?: string;
  filters?: Filters;
  filterTriggerRender?: ComponentProps<typeof FilterBuilder>['triggerRender'];
  filterTriggerContent?: ReactNode;
  placeholder?: string;
  searchAction?: ReactNode;
}

export function SavedViews<P>(props: SavedViewsProps<P>) {
  return (
    <ViewSession key={props.scopeKey ?? props.filters?.context} {...props} />
  );
}

function ViewSession<P>(props: SavedViewsProps<P>) {
  const { managerTriggerRender, filterTriggerRender } = props;
  const Manager = managerTriggerRender ? Button : 'button';
  const sessionState = useViewSession(props);

  const {
    controls,
    active,
    dirty,

    manager,
    create,

    open,

    select,

    tabs,

    viewLabel,

    expand,
    editing,
    bar,
    startSearch,
    readOnly,
    hideName,

    activeId,
    query,

    onSelect,
    onWrite,

    label,

    renderIcon,

    searchDelay,
    filters,

    filterTriggerContent,
    placeholder,
    t,
    searchAction,
  } = sessionState;

  return (
    <div
      ref={bar}
      data-slot="saved-views"
      className="@container min-w-0 flex-1 basis-60"
    >
      <nav
        aria-label={label ?? t('Saved views')}
        className="flex min-w-0 flex-wrap items-center gap-1.5"
      >
        {!editing && tabs.length > 0 && (
          <div
            data-slot="saved-view-tabs"
            className="hidden min-w-0 flex-wrap items-center gap-0.5 @xl:flex"
          >
            {tabs.map((v, i) => (
              <button
                type="button"
                className={
                  'text-foreground/75 hover:bg-muted/70 hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground h-8 max-w-48 truncate rounded-lg px-3 text-[13px] font-medium disabled:opacity-60 ' +
                  (i >= 2 ? 'hidden @3xl:block' : '')
                }
                key={v.id}
                aria-current={v.id === activeId ? 'page' : undefined}
                onClick={() => select(v)}
                disabled={!!v.unavailable}
                title={v.unavailable ?? v.description ?? v.name}
              >
                {renderIcon?.(v, 'tab') ?? v.icon}
                {viewLabel(v, 'tab')}
                {v.pinned && ' ★'}
              </button>
            ))}
          </div>
        )}
        <span
          className={
            'hover:bg-muted relative flex h-8 max-w-48 min-w-0 items-center gap-1.5 rounded-lg ps-2.5 pe-8 text-[13px] font-medium ' +
            (editing ? 'bg-muted' : 'bg-muted @xl:bg-transparent')
          }
        >
          <span className={'truncate ' + hideName}>
            {active ? viewLabel(active, 'current') : t('Choose view')}
          </span>
          {dirty && (
            <span
              role="status"
              aria-label={t('Modified')}
              title={t('Modified')}
              className="bg-foreground size-1.5 shrink-0 rounded-full"
            />
          )}
          <Manager
            {...(managerTriggerRender && {
              render: managerTriggerRender,
              variant: 'ghost',
              size: 'sm',
            })}
            ref={manager}
            type="button"
            aria-label={t('Manage views')}
            aria-description={active?.name ?? t('Choose view')}
            title={t('Manage views')}
            aria-haspopup="dialog"
            className="absolute inset-0 flex items-center justify-end rounded-lg pe-2.5"
            onClick={() => open('manage')}
          >
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              className="size-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <path d="m4 6 4 4 4-4" />
            </svg>
          </Manager>
        </span>
        {readOnly && (
          <span className="text-foreground/75 text-xs">
            {t('Team · Read only')}
          </span>
        )}
        {(!editing || (!!query.search && !dirty)) && create && (
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={t('Create view')}
            onClick={() => open('create')}
          >
            ＋
          </Button>
        )}
        {controls &&
          (editing ? (
            <div
              className="bg-background focus-within:border-ring order-last flex min-w-0 flex-1 basis-full flex-wrap items-center gap-1 rounded-lg border px-1 py-px @2xl:order-none @2xl:basis-64 [&_[data-filter-trigger]]:h-6 [&_[data-filter-trigger]]:border-0 [&_[data-filter-trigger]]:py-0 [&_[data-filter-trigger]]:shadow-none"
              onKeyDown={(e) => {
                if (
                  e.key === 'Escape' &&
                  !e.defaultPrevented &&
                  !e.nativeEvent.isComposing &&
                  e.nativeEvent.keyCode !== 229 &&
                  e.target instanceof HTMLInputElement
                ) {
                  expand(false);
                }
              }}
            >
              <FilterSearch
                filters={controls}
                {...(searchDelay !== undefined && { delay: searchDelay })}
                placeholder={placeholder ?? t('Search records…')}
                inline
              />
              <ActiveFilters filters={controls} inline />
              <FilterBuilder
                filters={controls}
                label={t('Add filter')}
                triggerRender={filterTriggerRender}
                triggerContent={filterTriggerContent}
              />
            </div>
          ) : (
            <Button
              type="button"
              className="ms-auto gap-1.5 text-xs"
              size="sm"
              variant="outline"
              onClick={startSearch}
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="size-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="10" cy="10" r="7" />
                <path d="m15 15 6 6" />
              </svg>
              {t('Search and filter')}
            </Button>
          ))}
        {searchAction}
        {editing && !dirty && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              expand(false);

              filters?.apply({
                ...query,
                search: '',
                where: { match: 'all', rules: [] },
              });
            }}
          >
            {t(query.search || query.where.rules.length ? 'Clear' : 'Cancel')}
          </Button>
        )}
        {dirty && active && (
          <>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                expand(false);
                onSelect(active);
              }}
            >
              {t('Reset')}
            </Button>
            {create && (
              <Button
                size="sm"
                variant={
                  active.actions.includes('update') ? 'outline' : 'default'
                }
                onClick={() => open('create')}
              >
                {t('Save as')}
              </Button>
            )}
            {onWrite && active.actions.includes('update') && (
              <Button size="sm" onClick={() => open('update', active)}>
                {t('Save')}
              </Button>
            )}
          </>
        )}
      </nav>
      {(!active || active.unavailable) && (
        <p role="alert" className="text-sm">
          {active?.unavailable ?? t('View no longer available')}
        </p>
      )}
      <ViewDialog session={sessionState} />
    </div>
  );
}
