'use client';

import { useSyncExternalStore } from 'react';

import type { DashboardSnapshot } from '@kit/custom-dashboard';

export const stats = [
  { key: 'visitors', label: 'Visitors', color: '#3b82f6' },
  { key: 'trials', label: 'Trial starts', color: '#8b5cf6' },
  { key: 'customers', label: 'New customers', color: '#0d9488' },
  { key: 'revenue', label: 'Revenue', color: '#f59e0b' },
] as const;

const layout: DashboardSnapshot = {
  revision: '1',
  widgets: [
    ...stats.map(({ key, label }, i) => ({
      id: key,
      type: key,
      title: label,
      settings: {},
      x: i * 3,
      y: 0,
      w: 3,
      h: 2,
    })),
    {
      id: 'traffic',
      title: 'Visitors by device',
      type: 'traffic',
      settings: {},
      x: 0,
      y: 2,
      w: 8,
      h: 4,
    },
    {
      id: 'devices',
      title: 'Traffic share',
      type: 'devices',
      settings: {},
      x: 8,
      y: 2,
      w: 4,
      h: 4,
    },
    {
      id: 'conversion',
      title: 'Trial conversion',
      type: 'conversion',
      settings: {},
      x: 0,
      y: 6,
      w: 5,
      h: 4,
    },
    {
      id: 'sales',
      title: 'Daily revenue',
      type: 'sales',
      settings: {},
      x: 5,
      y: 6,
      w: 7,
      h: 4,
    },
  ],
};

const compactLayout: DashboardSnapshot = {
  revision: 'compact',
  widgets: [
    {
      id: 'totals',
      title: 'Key metrics',
      type: 'totals',
      settings: {},
      x: 0,
      y: 0,
      w: 12,
      h: 2,
    },
    ...layout.widgets.filter((widget) => widget.y > 0),
  ],
};

const narrow = () => window.matchMedia('(max-width: 759px)');

function watchWidth(update: () => void) {
  const query = narrow();
  query.addEventListener('change', update);
  return () => query.removeEventListener('change', update);
}

export function useInitialLayout() {
  const compact = useSyncExternalStore(
    watchWidth,
    () => narrow().matches,
    () => false,
  );

  return compact ? compactLayout : layout;
}

export function dashboardLabel(label: string) {
  if (label === 'Customize') return 'Customize dashboard';

  if (label.startsWith('Drag handles') && narrow().matches)
    return 'Open a widget’s settings to change its title, order or size.';

  return label;
}
