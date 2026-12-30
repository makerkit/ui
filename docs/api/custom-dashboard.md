# @kit/custom-dashboard

Generated with pnpm api-report.

```ts
export { CustomDashboard, type CustomDashboardProps, type WidgetDefinition, type DashboardWrite, } from './dashboard';
export type { DashboardSnapshot, DashboardWidget, WidgetRule, WidgetSize, } from './model';

import { type Layout } from 'react-grid-layout/core';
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
export declare const columns = 12;
export declare const limit = 100;
export declare function fits(size: WidgetSize, rule: WidgetRule): boolean;
/** Check a decoded JSON array against the current actor's widget catalog. */
export declare function isDashboard(value: unknown, rules: ReadonlyArray<WidgetRule>): value is Array<DashboardWidget>;
export declare function positions(widgets: ReadonlyArray<DashboardWidget>): {
    i: string;
    x: number;
    y: number;
    w: number;
    h: number;
}[];
export declare function reflow(widgets: ReadonlyArray<DashboardWidget>, layout?: Layout): {
    id: string;
    type: string;
    title: string;
    settings: Readonly<Record<string, string>>;
    x: number;
    y: number;
    w: number;
    h: number;
}[];
export declare function placeWidget(widgets: ReadonlyArray<DashboardWidget>, next: DashboardWidget): DashboardWidget[];
export declare function addWidget(widgets: ReadonlyArray<DashboardWidget>, widget: Omit<DashboardWidget, 'x' | 'y'>): readonly DashboardWidget[];

import { type ReactNode } from 'react';
import { type DashboardSnapshot, type DashboardWidget, type WidgetRule, type WidgetSize } from './model';
export interface WidgetDefinition extends WidgetRule {
    label: string;
    description?: string;
    size: WidgetSize;
    defaults?: DashboardWidget['settings'];
    render: (widget: DashboardWidget) => ReactNode;
    renderSettings?: (settings: DashboardWidget['settings'], change: (settings: DashboardWidget['settings']) => void) => ReactNode;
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
export declare function CustomDashboard({ title, translate: t, value, catalog, onSave, className, children, }: CustomDashboardProps): import("react").JSX.Element;

import type { WidgetDefinition } from './dashboard';
import { type DashboardWidget } from './model';
export declare function DashboardGrid({ widgets, catalog, editing, disabled, change, configure, translate: t, }: {
    widgets: ReadonlyArray<DashboardWidget>;
    catalog: ReadonlyArray<WidgetDefinition>;
    editing: boolean;
    disabled: boolean;
    change: (next: ReadonlyArray<DashboardWidget>) => void;
    translate: (label: string) => string;
    configure: (widget: DashboardWidget) => void;
}): import("react").JSX.Element;
```
