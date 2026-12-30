import {
  verticalCompactor,
  moveElement,
  type Layout,
} from 'react-grid-layout/core';
export interface WidgetSize {
  w: number;
  h: number;
}
export interface DashboardWidget extends WidgetSize {
  readonly id: string;
  readonly type: string;
  readonly title: string;
  readonly x: number;
  readonly y: number;
  readonly settings: Readonly<Record<string, string>>;
}
export interface DashboardSnapshot {
  revision: string;
  widgets: ReadonlyArray<DashboardWidget>;
}
export interface WidgetRule {
  type: string;
  min?: WidgetSize;
  max?: WidgetSize;
  validate?: (settings: DashboardWidget['settings']) => boolean;
}

export const columns = 12;
export const limit = 100;
const integer = (n: number, min: number, max: number) =>
  Number.isInteger(n) && n >= min && n <= max;
export function fits(size: WidgetSize, rule: WidgetRule) {
  return (
    integer(
      size.w,
      Math.max(3, rule.min?.w ?? 3),
      Math.min(columns, rule.max?.w ?? columns),
    ) &&
    integer(
      size.h,
      Math.max(2, rule.min?.h ?? 2),
      Math.min(12, rule.max?.h ?? 12),
    )
  );
}
function overlaps(a: DashboardWidget, b: DashboardWidget) {
  return (
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  );
}

function order(a: DashboardWidget, b: DashboardWidget) {
  return a.y - b.y || a.x - b.x;
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function label(value: unknown) {
  return (
    typeof value === 'string' && value.trim().length > 0 && value.length <= 120
  );
}

/** Check a decoded JSON array against the current actor's widget catalog. */
export function isDashboard(
  value: unknown,
  rules: ReadonlyArray<WidgetRule>,
): value is Array<DashboardWidget> {
  if (!Array.isArray(value) || value.length > limit) {
    return false;
  }

  const ids = new Set<string>();
  const checked: Array<DashboardWidget> = [];

  for (const item of value) {
    if (
      !record(item) ||
      Object.keys(item).some(
        (key) =>
          !['id', 'type', 'title', 'settings', 'x', 'y', 'w', 'h'].includes(
            key,
          ),
      )
    ) {
      return false;
    }

    const widget = item as unknown as DashboardWidget;
    const { id, type, title, settings, x, y, w } = widget;
    const rule = rules.find((r) => r.type === type);

    if (
      !rule ||
      !label(type) ||
      !label(id) ||
      ids.has(id) ||
      !label(title) ||
      !fits(widget, rule) ||
      !integer(x, 0, columns - w) ||
      !integer(y, 0, 1200) ||
      checked.some((other) => overlaps(other, widget))
    ) {
      return false;
    }

    if (
      !record(settings) ||
      Object.keys(settings).length > 32 ||
      !Object.entries(settings).every(
        ([key, v]) => label(key) && typeof v === 'string' && v.length <= 1024,
      ) ||
      !(rule.validate?.(settings) ?? !Object.keys(settings).length)
    ) {
      return false;
    }

    ids.add(id);
    checked.push(widget);
  }

  return true;
}

export function positions(widgets: ReadonlyArray<DashboardWidget>) {
  return widgets.map(({ id, x, y, w, h }) => ({ i: id, x, y, w, h }));
}
export function reflow(
  widgets: ReadonlyArray<DashboardWidget>,
  layout: Layout = positions(widgets),
) {
  const compact = verticalCompactor.compact(layout, columns);

  return widgets
    .map((widget) => {
      const { x, y, w, h } = compact.find((item) => item.i === widget.id)!;
      return { ...widget, x, y, w, h };
    })
    .sort(order);
}
export function placeWidget(
  widgets: ReadonlyArray<DashboardWidget>,
  next: DashboardWidget,
) {
  const updated = widgets.map((w) => (w.id === next.id ? next : w));

  if (
    !fits(next, { type: next.type }) ||
    !integer(next.x, 0, columns - next.w) ||
    !integer(next.y, 0, 1200)
  ) {
    return updated;
  }

  const layout = positions(widgets);
  const item = layout.find((l) => l.i === next.id);

  if (!item) {
    return widgets.slice();
  }

  item.w = next.w;
  item.h = next.h;

  return reflow(
    updated,
    moveElement(layout, item, next.x, next.y, true, false, 'vertical', columns),
  );
}
export function addWidget(
  widgets: ReadonlyArray<DashboardWidget>,
  widget: Omit<DashboardWidget, 'x' | 'y'>,
) {
  if (
    !fits(widget, { type: widget.type }) ||
    widgets.length >= limit ||
    widgets.some((item) => item.id === widget.id)
  ) {
    return widgets;
  }

  for (const y of [
    0,
    ...new Set(widgets.map((w) => w.y + w.h).sort((a, b) => a - b)),
  ]) {
    for (let x = 0; x <= columns - widget.w; x++) {
      const tile = { ...widget, x, y };

      if (!widgets.some((other) => overlaps(tile, other))) {
        return reflow([...widgets, tile]);
      }
    }
  }

  return widgets;
}
