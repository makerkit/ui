import { Plus, Settings2, Copy, Trash2 } from 'lucide-react';
import {
  useState,
  useRef,
  useLayoutEffect,
  useMemo,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';

import { DashboardGrid } from './grid';
import {
  addWidget,
  reflow,
  fits,
  isDashboard,
  limit,
  placeWidget,
  type DashboardSnapshot,
  type DashboardWidget,
  type WidgetRule,
  type WidgetSize,
} from './model';

export interface WidgetDefinition extends WidgetRule {
  label: string;
  description?: string;
  size: WidgetSize;
  defaults?: DashboardWidget['settings'];
  render: (widget: DashboardWidget) => ReactNode;
  renderSettings?: (
    settings: DashboardWidget['settings'],
    change: (settings: DashboardWidget['settings']) => void,
  ) => ReactNode;
}
export interface DashboardWrite extends DashboardSnapshot {
  requestId: string;
}
export interface CustomDashboardProps {
  title: string;
  value: DashboardSnapshot;
  catalog: ReadonlyArray<WidgetDefinition>;
  onSave?: (write: DashboardWrite) => Promise<'saved' | 'rejected' | 'unknown'>;
  translate?: (label: string) => string;
  className?: string;
  children?: ReactNode;
}

export function CustomDashboard({
  title,
  translate: t = (s) => s,
  value,
  catalog,
  onSave,
  className,
  children,
}: CustomDashboardProps) {
  const [draft, setDraft] = useState<DashboardSnapshot>();
  const [panel, show] = useState<DashboardWidget | 'add'>();
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState<DashboardWrite>();
  const [error, setError] = useState('');
  const editing = !!draft && !!onSave;
  const widgets = editing ? draft.widgets : value.widgets;
  const stale = editing && draft.revision !== value.revision;
  const locked = stale || pending || !!retry;
  const valid = isDashboard(widgets, catalog);

  function close() {
    setDraft(undefined);
    setRetry(undefined);
    setError('');
    show(undefined);
  }

  function change(next: ReadonlyArray<DashboardWidget>) {
    if (!editing || locked) {
      return;
    }

    setDraft({ ...draft, widgets: next });
    setError('');
    show(undefined);
  }

  function append(widget: Omit<DashboardWidget, 'x' | 'y' | 'id'>) {
    const next = addWidget(widgets, { ...widget, id: crypto.randomUUID() });

    if (next.length === widgets.length || next.some((w) => w.y > 1200)) {
      setError('No space available. Move a widget first.');
      show(undefined);
      return;
    }

    change(next);
  }

  async function save() {
    if (!editing || stale || pending || !valid) {
      return;
    }

    const request = retry ?? { ...draft, requestId: crypto.randomUUID() };
    setPending(true);
    setError('');
    let result;

    try {
      result = await onSave(request);
    } catch {
      result = 'unknown';
    }

    setPending(false);

    if (result === 'saved') {
      close();
    } else if (result === 'rejected') {
      setRetry(undefined);
      setError('Changes rejected. Review the draft and try again.');
    } else {
      setRetry(request);
      setError('Save could not be confirmed. Retry to check the same request.');
    }
  }

  const selected = panel && panel !== 'add' ? panel : undefined;
  const rule = catalog.find((r) => r.type === selected?.type);
  // Commands from a dismissed, superseded or locked editor must stay expired.
  const enabled = editing && !locked && !!rule?.renderSettings;

  const session = useMemo(
    () => ({ draft, selected, enabled }),
    [draft, selected, enabled],
  );

  const isCurrent = useCurrentView(session.enabled ? session : null);

  const action = retry ? t('Retry save') : t('Save changes');
  const applied = selected ? placeWidget(widgets, selected) : [];

  return (
    <div
      data-slot="custom-dashboard"
      className={'grid min-w-0 gap-4 ' + (className ?? '')}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-xl font-semibold tracking-tight">
          {title}
        </h2>
        {children}
        {editing ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={locked || widgets.length >= limit}
              onClick={() => show('add')}
            >
              <Plus />
              {t('Add widget')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={close}
            >
              {stale ? t('Load latest') : t('Discard')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={pending || stale || !valid || widgets === value.widgets}
              onClick={() => void save()}
            >
              {pending ? t('Saving…') : action}
            </Button>
          </div>
        ) : (
          onSave && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                close();
                setDraft(value);
              }}
            >
              <Settings2 />
              {t('Customize')}
            </Button>
          )
        )}
      </div>
      {editing && (
        <p className="text-muted-foreground text-sm">
          {t(
            'Drag handles or use arrow keys to move and resize. Open settings to edit the title, position or size.',
          )}
        </p>
      )}
      {editing && (stale || error || !valid) && (
        <p role="alert">
          {stale
            ? t(
                'Dashboard changed elsewhere. Load latest to discard this draft.',
              )
            : t(
                error || 'Review unavailable or invalid widgets before saving.',
              )}
        </p>
      )}
      {widgets.length === 0 && (
        <div className="text-muted-foreground rounded-xl border border-dashed p-10 text-center">
          {t('No widgets yet.')}
          {editing && ' ' + t('Choose Add widget to get started.')}
        </div>
      )}
      <DashboardGrid
        translate={t}
        widgets={widgets}
        catalog={catalog}
        editing={editing}
        disabled={locked}
        change={change}
        configure={show}
      />
      <Dialog
        open={!!panel && editing && !locked}
        onOpenChange={(open) => {
          if (!open) {
            show(undefined);
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogTitle>
            {selected ? t('Widget settings') : t('Add widget')}
          </DialogTitle>
          <DialogDescription>
            {selected
              ? t('Position and size apply to the desktop grid.')
              : t('Choose a widget to add to your draft.')}
          </DialogDescription>
          {panel === 'add' &&
            catalog.map((item) => (
              <Button
                type="button"
                key={item.type}
                variant="outline"
                disabled={!fits(item.size, item)}
                className="h-auto justify-start py-3 text-left whitespace-normal"
                onClick={() =>
                  append({
                    type: item.type,
                    title: item.label,
                    settings: item.defaults ?? {},
                    ...item.size,
                  })
                }
              >
                <Plus />
                <span>
                  {item.label}
                  <span className="text-muted-foreground block text-xs font-normal">
                    {item.description}
                  </span>
                </span>
              </Button>
            ))}
          {selected && (
            <>
              {rule && (
                <>
                  <label className="grid gap-2 text-sm">
                    {t('Widget title')}
                    <Input
                      maxLength={120}
                      value={selected.title}
                      onChange={(e) =>
                        show({ ...selected, title: e.target.value })
                      }
                    />
                  </label>
                  {rule.renderSettings?.(selected.settings, (settings) => {
                    if (!isCurrent()) {
                      return;
                    }

                    show((current) =>
                      current === selected
                        ? { ...selected, settings }
                        : current,
                    );
                  })}
                  <div className="grid grid-cols-2 gap-3">
                    {(['x', 'y', 'w', 'h'] as const).map((key) => {
                      const offset = key === 'x' || key === 'y' ? 1 : 0;

                      return (
                        <label key={key} className="grid gap-1 text-sm">
                          {
                            {
                              x: t('Column'),
                              y: t('Row'),
                              w: t('Width'),
                              h: t('Height'),
                            }[key]
                          }
                          <Input
                            type="number"
                            min={
                              {
                                x: 1,
                                y: 1,
                                w: rule.min?.w ?? 3,
                                h: rule.min?.h ?? 2,
                              }[key]
                            }
                            max={
                              {
                                x: 12,
                                y: 1201,
                                w: rule.max?.w ?? 12,
                                h: rule.max?.h ?? 12,
                              }[key]
                            }
                            value={
                              Number.isFinite(selected[key])
                                ? selected[key] + offset
                                : ''
                            }
                            onChange={(e) =>
                              show({
                                ...selected,
                                [key]: e.target.valueAsNumber - offset,
                              })
                            }
                          />
                        </label>
                      );
                    })}
                  </div>
                  {!isDashboard(applied, catalog) && (
                    <p role="alert" className="text-sm">
                      {t(
                        'Check title, settings and size. The grid has 12 columns and widgets need at least 3 columns and 2 rows.',
                      )}
                    </p>
                  )}
                </>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    change(reflow(widgets.filter((w) => w.id !== selected.id)))
                  }
                >
                  <Trash2 />
                  {t('Remove')}
                </Button>
                {rule && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={
                        widgets.length >= limit ||
                        !isDashboard([selected], catalog)
                      }
                      onClick={() =>
                        append({
                          type: selected.type,
                          title: selected.title,
                          w: selected.w,
                          h: selected.h,
                          settings: selected.settings,
                        })
                      }
                    >
                      <Copy />
                      {t('Duplicate')}
                    </Button>
                    <Button
                      type="button"
                      className="ml-auto"
                      disabled={!isDashboard(applied, catalog)}
                      onClick={() => change(applied)}
                    >
                      {t('Apply')}
                    </Button>
                  </>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// A renderer can retain an action after its view was replaced or closed.
function useCurrentView(view: object | null) {
  const current = useRef<object | null>(null);

  useLayoutEffect(() => {
    current.current = view;

    return () => {
      current.current = null;
    };
  }, [view]);

  return () => view !== null && current.current === view;
}
