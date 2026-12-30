import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@kit/ui/dropdown-menu';
import { Input } from '@kit/ui/input';

import { useViewSession, sections, verbs } from './view-session';

export function ViewDialog<P>({
  session,
}: {
  session: ReturnType<typeof useViewSession<P>>;
}) {
  const {
    screen,
    target,
    name,
    rename,
    search,
    busy,
    error,
    includeSearch,
    include,
    includeLayout,
    layout,
    shared,
    share,
    create,
    available,
    open,
    close,
    select,
    submit,
    viewLabel,
    actions,
    matches,
    naming,
    submitLabel,
    activeId,
    presentation,
    onWrite,
    canShare,

    validateView,
    renderIcon,
    renderViewActions,
    t,
  } = session;

  return (
    <>
      {' '}
      <Dialog
        open={!!screen}
        onOpenChange={(show) => {
          if (!show && !busy) {
            close();
          }
        }}
      >
        {screen && (
          <DialogContent
            className={
              screen === 'manage'
                ? 'max-h-[min(85dvh,36rem)] grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-w-md'
                : 'max-h-[90dvh] overflow-y-auto p-5 sm:max-w-lg'
            }
          >
            <DialogTitle
              className={screen === 'manage' ? 'px-4 py-3 text-base' : 'pe-6'}
            >
              {t(verbs[screen])}
            </DialogTitle>
            {screen === 'manage' ? (
              <>
                <div className="relative mx-4">
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2"
                  >
                    <circle cx="10.5" cy="10.5" r="7" />
                    <path d="m16 16 5 5" />
                  </svg>
                  <Input
                    autoFocus
                    type="search"
                    className="bg-muted/40 h-9 ps-9 focus-visible:ring-1"
                    placeholder={t('Find a view…')}
                    aria-label={t('Find a view')}
                    onChange={(e) => search(e.target.value)}
                  />
                </div>
                <div className="min-h-0 space-y-3 overflow-y-auto px-2.5 py-3">
                  {sections.map(([visibility, heading]) => {
                    const list = matches.filter(
                      (view) => view.visibility === visibility,
                    );

                    if (!list.length) {
                      return null;
                    }

                    return (
                      <section key={visibility} aria-label={t(heading)}>
                        <h3 className="text-muted-foreground flex items-center gap-2 px-2 pb-1.5 text-xs font-medium">
                          {t(heading)}
                          <span className="bg-muted text-foreground/75 rounded-md px-1.5 text-[11px] tabular-nums">
                            {list.length}
                          </span>
                        </h3>
                        {list.map((view) => {
                          const current = view.id === activeId;
                          const commands = actions(view);

                          const favorite = view.pinned
                            ? 'Remove favorite'
                            : 'Add to favorites';

                          const defaults =
                            onWrite && commands.length > 0 ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  aria-label={t('Manage {name}').replace(
                                    '{name}',
                                    () => view.name,
                                  )}
                                  className={
                                    'text-muted-foreground hover:bg-background hover:text-foreground aria-expanded:bg-background aria-expanded:text-foreground grid size-8 shrink-0 place-items-center rounded-md ' +
                                    (current
                                      ? ''
                                      : 'group-focus-within/view:opacity-100 group-hover/view:opacity-100 aria-expanded:opacity-100 pointer-fine:opacity-0')
                                  }
                                >
                                  <svg
                                    aria-hidden
                                    className="size-4"
                                    viewBox="0 0 16 16"
                                    fill="currentColor"
                                  >
                                    <circle cx="2.5" cy="8" r="1.4" />
                                    <circle cx="8" cy="8" r="1.4" />
                                    <circle cx="13.5" cy="8" r="1.4" />
                                  </svg>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="end"
                                  className="w-44"
                                >
                                  {commands.map((action) => (
                                    <DropdownMenuItem
                                      key={action}
                                      variant={
                                        action === 'delete'
                                          ? 'destructive'
                                          : 'default'
                                      }
                                      onClick={() => open(action, view)}
                                    >
                                      {t(
                                        action === 'pin'
                                          ? favorite
                                          : verbs[action],
                                      )}
                                    </DropdownMenuItem>
                                  ))}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            ) : null;

                          const customActions = renderViewActions?.(
                            view,
                            defaults,
                          );

                          return (
                            <div
                              key={view.id}
                              className={
                                'group/view flex items-center rounded-lg pe-1 ' +
                                (current
                                  ? 'bg-muted'
                                  : 'hover:bg-muted/60 focus-within:bg-muted/60')
                              }
                            >
                              <button
                                type="button"
                                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 text-start text-sm font-medium disabled:opacity-65"
                                disabled={!!view.unavailable}
                                aria-current={current ? 'page' : undefined}
                                onClick={() => select(view)}
                              >
                                <span aria-hidden className="shrink-0">
                                  {renderIcon?.(view, 'manager') ??
                                    view.icon ?? (
                                      <span className="bg-background text-foreground/75 grid size-7 place-items-center rounded-lg border text-xs font-semibold uppercase">
                                        {view.name.slice(0, 1)}
                                      </span>
                                    )}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span
                                    className="block truncate"
                                    title={view.name}
                                  >
                                    {viewLabel(view, 'manager')}
                                  </span>
                                  {(view.unavailable || view.description) && (
                                    <span className="text-muted-foreground block text-xs font-normal">
                                      {view.unavailable ?? view.description}
                                    </span>
                                  )}
                                </span>
                                {view.pinned && (
                                  <span
                                    aria-label={t('Favorite')}
                                    className="text-amber-600 dark:text-amber-400"
                                  >
                                    ★
                                  </span>
                                )}
                                {view.isDefault && (
                                  <span className="text-muted-foreground text-xs">
                                    {t('Default')}
                                  </span>
                                )}
                                {current && (
                                  <svg
                                    aria-hidden
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="size-4 shrink-0"
                                  >
                                    <path d="m5 12 4 4 10-10" />
                                  </svg>
                                )}
                              </button>
                              {customActions === undefined
                                ? defaults
                                : customActions}
                            </div>
                          );
                        })}
                      </section>
                    );
                  })}
                  {!matches.length && (
                    <p
                      role="status"
                      className="text-muted-foreground py-6 text-center text-sm"
                    >
                      {t('No matching views')}
                    </p>
                  )}
                </div>
                {create && (
                  <div className="border-t p-2">
                    <Button
                      variant="ghost"
                      className="w-full justify-start gap-2.5"
                      onClick={() => open('create')}
                    >
                      <svg
                        aria-hidden
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        className="size-4"
                      >
                        <path d="M8 2v12M2 8h12" />
                      </svg>
                      {t('Create view')}
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <form
                data-slot="saved-view-form"
                className="grid gap-4 text-sm"
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit();
                }}
              >
                {!available(screen) && (
                  <p role="alert" className="text-destructive">
                    {t(
                      'This view or action is no longer available. Reopen the menu.',
                    )}
                  </p>
                )}
                {available(screen) && (
                  <>
                    {screen === 'switch' && (
                      <p>
                        {t('Discard your changes and open {name}?').replace(
                          '{name}',
                          () => name,
                        )}
                      </p>
                    )}
                    {naming && (
                      <label className="grid gap-1.5 font-medium">
                        {t('Name')}
                        <Input
                          autoFocus
                          value={name}
                          placeholder={t('High-value opportunities')}
                          maxLength={validateView ? undefined : 80}
                          onChange={(e) => rename(e.target.value)}
                        />
                      </label>
                    )}
                    {!naming && screen !== 'switch' && (
                      <p className="break-words">
                        {t(verbs[screen])} · {name}
                        {target?.visibility === 'team'
                          ? ' · ' + t('Shared with your team')
                          : ''}
                      </p>
                    )}
                    {(screen === 'create' || screen === 'update') && (
                      <fieldset className="bg-muted/50 grid gap-3 rounded-lg p-3">
                        <p className="font-medium">
                          {t('Filters and sorting')}
                        </p>
                        {presentation !== undefined && (
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={includeLayout}
                              onChange={(e) => layout(e.target.checked)}
                            />
                            {t('Include layout and display settings')}
                          </label>
                        )}
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={includeSearch}
                            onChange={(e) => include(e.target.checked)}
                          />
                          {t('Include search text')}
                        </label>
                      </fieldset>
                    )}
                    {(screen === 'share' ||
                      (canShare && screen === 'create')) && (
                      <label className="flex gap-2">
                        <input
                          type="checkbox"
                          checked={shared}
                          onChange={(e) => share(e.target.checked)}
                        />
                        {t('Share with my team')}
                      </label>
                    )}
                    {error && (
                      <p role="alert" className="text-destructive">
                        {error}
                      </p>
                    )}
                  </>
                )}
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    disabled={busy}
                    variant="outline"
                    onClick={close}
                  >
                    {t('Cancel')}
                  </Button>
                  <Button
                    type="submit"
                    disabled={busy || !available(screen)}
                    variant={screen === 'delete' ? 'destructive' : 'default'}
                  >
                    {busy ? t('Saving…') : submitLabel}
                  </Button>
                </div>
              </form>
            )}
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
