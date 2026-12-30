import { GripVertical, MoveDiagonal2, Settings2 } from 'lucide-react';
import {
  cloneElement,
  type ReactElement,
  Component,
  useState,
  useCallback,
  type ReactNode,
  type KeyboardEvent,
} from 'react';
import {
  GridLayout,
  useContainerWidth,
  type Layout,
  type GridLayoutProps,
  type EventCallback,
} from 'react-grid-layout';

import { Button } from '@kit/ui/button';

import type { WidgetDefinition } from './dashboard';
import {
  columns,
  fits,
  placeWidget,
  positions,
  reflow,
  type DashboardWidget,
} from './model';

// In react-grid-layout 2.3 the pixel offsets live in refs. Between cell
// crossings its memoized GridItem skips painting unless its child changes.
// Refresh only the moving shell, keeping the widget subtree and peers stable.
function LiveGrid({
  children,
  commit,
  ...props
}: Omit<GridLayoutProps, 'children'> & {
  children: Array<ReactElement>;
  commit: (layout: Layout) => void;
}) {
  const [moving, setMoving] = useState<{ id: string }>();

  const follow = useCallback<EventCallback>((_layout, _old, item) => {
    if (item) {
      setMoving({ id: item.i });
    }
  }, []);

  const finish = useCallback(
    (layout: Layout) => {
      setMoving(undefined);
      commit(layout);
    },
    [commit],
  );

  return (
    <GridLayout
      {...props}
      onDrag={follow}
      onResize={follow}
      onDragStop={finish}
      onResizeStop={finish}
    >
      {children.map((child) =>
        moving?.id === child.key ? cloneElement(child) : child,
      )}
    </GridLayout>
  );
}

class Boundary extends Component<{ children: ReactNode; retryLabel: string }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <Button
        type="button"
        variant="outline"
        onClick={() => this.setState({ failed: false })}
      >
        {this.props.retryLabel}
      </Button>
    ) : (
      this.props.children
    );
  }
}

function Content({
  definition,
  widget,
}: {
  definition: WidgetDefinition;
  widget: DashboardWidget;
}) {
  return definition.render(widget);
}

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max));
export function DashboardGrid({
  widgets,
  catalog,
  editing,
  disabled,
  change,
  configure,
  translate: t,
}: {
  widgets: ReadonlyArray<DashboardWidget>;
  catalog: ReadonlyArray<WidgetDefinition>;
  editing: boolean;
  disabled: boolean;
  change: (next: ReadonlyArray<DashboardWidget>) => void;
  translate: (label: string) => string;
  configure: (widget: DashboardWidget) => void;
}) {
  const { width, containerRef, mounted } = useContainerWidth();
  const [announcement, announce] = useState('');
  const narrow = width < 760;
  const enabled = editing && !disabled && !narrow;
  const shown = reflow(widgets);
  const positionsByRow = positions(shown);
  const offsets = [0];

  for (const item of positionsByRow) {
    offsets.push(offsets.at(-1)! + item.h);
  }

  const layout = positionsByRow.map((item, index) => {
    if (narrow) {
      const y = offsets[index]!;
      return { ...item, x: 0, y, w: 1 };
    }

    const rule = catalog.find((r) => r.type === shown[index]?.type);

    return {
      ...item,
      minW: rule?.min?.w ?? 3,
      minH: rule?.min?.h ?? 2,
      maxW: rule?.max?.w ?? 12,
      maxH: rule?.max?.h ?? 12,
    };
  });

  function commit(layout: Layout) {
    if (enabled) {
      change(reflow(widgets, layout));
    }
  }

  function keyboard(
    event: KeyboardEvent,
    tile: DashboardWidget,
    resize: boolean,
  ) {
    if (
      !enabled ||
      !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
    ) {
      return;
    }

    event.preventDefault();

    const dx =
      Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');

    const dy =
      Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');

    const next = resize
      ? { ...tile, w: tile.w + dx, h: tile.h + dy }
      : {
          ...tile,
          x: clamp(tile.x + dx, 0, columns - tile.w),
          y: Math.max(0, tile.y + dy),
        };

    const rule = catalog.find((r) => r.type === tile.type);

    if (!rule || !fits(next, rule) || next.w + next.x > columns) {
      return;
    }

    const result = placeWidget(shown, next);
    const item = result.find((w) => w.id === tile.id)!;

    announce(
      t('{title}, column {column}, row {row}, {width} by {height}')
        .replace('{column}', String(item.x + 1))
        .replace('{row}', String(item.y + 1))
        .replace('{width}', String(item.w))
        .replace('{height}', String(item.h))
        .replace('{title}', () => item.title),
    );

    change(result);
  }

  return (
    <div ref={containerRef} className="min-w-0" data-slot="dashboard-grid">
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
      {mounted && (
        <LiveGrid
          width={width}
          layout={layout}
          gridConfig={{
            cols: narrow ? 1 : columns,
            rowHeight: 84,
            margin: [12, 12],
            containerPadding: [0, 0],
          }}
          dragConfig={{ enabled, handle: '[data-move]' }}
          resizeConfig={{ enabled, handles: ['se'] }}
          commit={commit}
          className="[&_.react-grid-placeholder]:bg-primary/15 relative [&_.react-draggable-dragging]:z-10 [&_.react-grid-placeholder]:rounded-xl [&_.react-resizable-handle]:absolute [&_.react-resizable-handle]:right-0 [&_.react-resizable-handle]:bottom-0 [&_.react-resizable-handle]:size-8 [&_.react-resizable-handle]:cursor-nwse-resize [&_.react-resizable-handle]:touch-none [&_.resizing]:z-10"
        >
          {shown.map((tile) => {
            const definition = catalog.find((d) => d.type === tile.type);

            return (
              <div
                key={tile.id}
                className="motion-safe:[&:not(.react-draggable-dragging,.resizing)]:transition-[transform,width,height]"
              >
                <section
                  aria-label={tile.title}
                  data-slot="dashboard-widget"
                  className="bg-card text-card-foreground flex h-full min-w-0 flex-col overflow-hidden rounded-xl border shadow-xs"
                >
                  <header className="flex min-h-12 items-center gap-1 px-4 pt-2">
                    {enabled && (
                      <Button
                        type="button"
                        data-move=""
                        size="icon"
                        variant="ghost"
                        className="size-8 cursor-grab touch-none active:cursor-grabbing"
                        aria-label={t('Move {title}').replace(
                          '{title}',
                          () => tile.title,
                        )}
                        onKeyDown={(e) => keyboard(e, tile, false)}
                      >
                        <GripVertical />
                      </Button>
                    )}
                    <h3
                      className="text-muted-foreground min-w-0 flex-1 truncate text-sm font-medium"
                      title={tile.title}
                    >
                      {tile.title}
                    </h3>
                    {editing && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={disabled}
                        aria-label={t('Configure {title}').replace(
                          '{title}',
                          () => tile.title,
                        )}
                        onClick={() => configure(tile)}
                      >
                        <Settings2 />
                      </Button>
                    )}
                  </header>
                  <div className="min-h-0 flex-1 overflow-auto px-4 pb-4">
                    {definition ? (
                      <Boundary
                        retryLabel={t('Retry widget')}
                        key={JSON.stringify(tile.settings)}
                      >
                        <Content definition={definition} widget={tile} />
                      </Boundary>
                    ) : (
                      <p>{t('Widget unavailable')}</p>
                    )}
                  </div>
                  {enabled && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="absolute right-0 bottom-0 size-8"
                      aria-label={t('Resize {title}').replace(
                        '{title}',
                        () => tile.title,
                      )}
                      onKeyDown={(e) => keyboard(e, tile, true)}
                    >
                      <MoveDiagonal2 />
                    </Button>
                  )}
                </section>
              </div>
            );
          })}
        </LiveGrid>
      )}
    </div>
  );
}
