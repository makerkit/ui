# @kit/workflow-builder

Generated with pnpm api-report.

```ts
export * from './model';
export * from './canvas';
export * from './controls';
export * from './builder';
export * from './review';

export * from './definition';
export * from './commands';
export * from './mapping';

export type Scalar = string | boolean | number | null;
export type Json = Scalar | Json[] | Config;
export type Config = {
    [key: string]: Json;
};
export type Kind = 'trigger' | 'action' | 'condition' | 'branch' | 'delay' | 'approval' | 'human' | 'integration' | 'notification' | 'end' | 'state';
export type Step<C extends Config = Config, T extends string = string> = {
    id: string;
    type: T;
    version: number;
    name: string;
    config: C;
    meta?: Config;
    final?: boolean;
};
export type Link = {
    id: string;
    source: string;
    target: string;
    output: string;
    input: string;
    label?: string;
    permission?: string;
    guard?: string;
    meta?: Config;
};
type Base = {
    schema: 1;
    id: string;
    revision: string;
    name: string;
    description?: string;
    meta?: Config;
    nodes: Step[];
    edges: Link[];
};
export type Workflow = Base & ({
    mode: 'automation';
    initial?: never;
} | {
    mode: 'machine';
    initial: string;
});
export type Point = {
    x: number;
    y: number;
};
export type Layout = {
    positions: Record<string, Point>;
    direction: 'down' | 'right';
};
export type Draft = {
    definition: Workflow;
    layout: Layout;
};
export type Port = {
    id: string;
    label?: string;
    fallback?: boolean;
};
export type Field = {
    id: string;
    label: string;
    type: 'text' | 'number' | 'boolean' | 'date' | 'email' | 'url' | 'record';
    description?: string;
    sample?: Scalar;
    group?: string;
};
export type Variable = Field & {
    source: string;
    sourceName: string;
};
export type Reference = {
    source: string;
    field: string;
    kind: 'variable';
};
export type Issue = {
    message: string;
    severity: 'error' | 'warning';
    node?: string;
    edge?: string;
    field?: string;
};
export type Ports = {
    inputs: Port[];
    outputs: Port[];
};
export type DefinitionSpec = {
    type: string;
    version: number;
    kind: Kind;
    name: string;
    defaults: Config;
    ports?: (config: Config) => Ports;
    fields?: (config: Config) => Field[];
    validate?: (config: Config, variables: Variable[], step: Step) => Issue[];
    migrate?: (old: Step) => Config;
    unavailable?: string;
    /** Structural check for older or corrupt application configurations. */
    accepts?: (config: Config) => boolean;
};
export type Catalog = readonly DefinitionSpec[];
export declare const issue: (message: string, field?: string) => Issue;
export declare function createStep(spec: DefinitionSpec, id: string): Step;
export declare function portList(spec: DefinitionSpec | undefined, node: Step): Ports;
export declare function record(v: unknown): v is Record<string, unknown>;
export declare function identifier(v: unknown): v is string;
export declare function parseWorkflow(serialized: string): Workflow;
export declare function migrateWorkflow(w: Workflow, catalog: Catalog): Workflow;
export declare function references(value: Json): Reference[];
export declare function dependencies(w: Workflow, id: string): Step<Config, string>[];
export declare function graphIndex(w: Workflow): {
    nodes: Map<string, Step<Config, string>>;
    incoming: Map<string, Link[]>;
    outgoing: Map<string, Link[]>;
};
export declare function reachable(outgoing: Map<string, Link[]>, start: string): Set<string>;
export declare function variableResolver(w: Workflow, specs: Catalog, context?: Field[]): (id: string) => Variable[];
export declare function connectionProblem(w: Workflow, catalog: Catalog, link: Link, replace?: string): "Choose a different destination" | "Choose two existing steps" | "Joins are unsupported. Choose a step with no incoming route" | "Reconnect the existing route or add a branch" | "Select available ports" | "This would create an automation cycle" | "Transition already declared" | "Triggers start a path and end steps finish it" | undefined;
export declare function checkConnection(w: Workflow, catalog: Catalog, replace?: string): (link: Link) => "Choose a different destination" | "Choose two existing steps" | "Joins are unsupported. Choose a step with no incoming route" | "Reconnect the existing route or add a branch" | "Select available ports" | "This would create an automation cycle" | "Transition already declared" | "Triggers start a path and end steps finish it" | undefined;
export declare function validateWorkflow(w: Workflow, catalog: Catalog, context?: Field[], extra?: (w: Workflow) => Issue[]): Issue[];
export {};

import { type Step, type Draft, type Workflow, type Link, type Point, type Layout, type Catalog } from './definition';
export type Dimensions = Record<string, {
    width: number;
    height: number;
}>;
export declare function arrange(w: Workflow, direction?: Layout['direction'], sizes?: Dimensions): Layout;
export type Command = {
    kind: 'move';
    positions: Record<string, Point>;
} | {
    kind: 'arrange';
    direction: Layout['direction'];
    sizes?: Dimensions;
} | {
    kind: 'add';
    node: Step;
    position: Point;
    after?: Link;
} | {
    kind: 'edit';
    node: Step;
} | {
    kind: 'connect' | 'reconnect';
    edge: Link;
} | {
    kind: 'insert';
    node: Step;
    edge: string;
    newId: string;
} | {
    kind: 'delete';
    ids: string[];
} | {
    kind: 'duplicate';
    ids: string[];
    fresh: () => string;
    from?: Draft;
} | {
    kind: 'earlier';
    id: string;
    context?: import('./definition').Field[];
} | {
    kind: 'initial';
    id: string;
} | {
    kind: 'replace';
    draft: Draft;
};
export declare function applyCommand(d: Draft, catalog: Catalog, cmd: Command): Draft;
export declare function instantiate(w: Workflow, fresh: () => string): Draft;
export type History = {
    past: Draft[];
    present: Draft;
    future: Draft[];
    group?: string;
};
export declare function history(draft: Draft): History;
export declare function advance(h: History, action: Draft | 'undo' | 'redo', group?: string): History;
export declare function restoreDraft(current: Draft, version: Draft): Draft;
export declare function compareDrafts(a: Draft, b: Draft): {
    changes: string[];
    layoutChanged: boolean;
};
export declare function moveEarlier(d: Draft, catalog: Catalog, id: string, context?: import('./definition').Field[]): Draft | undefined;

import { type Reference, type Variable, type Field, type Scalar } from './definition';
export type Destination = Field & {
    required?: boolean;
    fallback?: Scalar;
    currency?: string;
};
export type Binding = {
    value: Scalar | Reference;
    transform?: string;
};
export type Mappings = Record<string, Binding>;
export declare function isMapping(value: unknown): value is Mappings;
export type Operation = {
    id: string;
    label: string;
    type: Field['type'];
    apply: (value: Scalar) => Scalar;
};
export declare function compatible(from: Field, to: Field): boolean;
export declare function matches(value: Scalar, type: Field['type']): boolean;
export declare function mapFields(destinations: Destination[], variables: Variable[], mappings: Mappings, operations?: Operation[], resolve?: (field: Variable) => Scalar): {
    result: Record<string, Scalar>;
    issues: import("./definition").Issue[];
};
export declare const reference: (v: Variable) => Reference;
export declare function textTokens(tokens: (string | Reference)[], values: Variable[]): string;

import { type Node, type Edge, type EdgeProps, type NodeProps, type AriaLabelConfig, type EdgeTypes, type Viewport } from '@xyflow/react';
import { type ReactNode } from 'react';
import { type Registry, type Registration } from './controls';
import { type Step, type Ports, type Point, type Issue, type Draft, type Command, type Link } from './model';
import '@xyflow/react/style.css';
type NodeAction = 'add' | 'duplicate' | 'delete';
type Data = {
    node: Step;
    spec: Registration | undefined;
    ports: Ports;
    right: boolean;
    error: string | undefined;
    status: string | undefined;
    initial: boolean;
    action: ((id: string, action: NodeAction) => void) | undefined;
};
export type FlowStep = Node<Data, 'workflow'>;
export type FlowConnection = Edge<{
    link: Link;
    caption?: string | undefined;
    insertLabel?: string;
    adjacent?: boolean;
    insert: ((id: string) => void) | undefined;
    invalid: boolean;
    machine: boolean;
    status: string | undefined;
}>;
export type Overlay = {
    nodes: Record<string, string>;
    edges: Record<string, string>;
};
export declare const WorkflowNode: import("react").MemoExoticComponent<({ data, id, selected, isConnectable, }: NodeProps<FlowStep>) => import("react").JSX.Element>;
export declare const WorkflowEdge: import("react").MemoExoticComponent<(props: EdgeProps<FlowConnection>) => import("react").JSX.Element>;
export type CanvasProps = {
    value: Draft;
    registry: Registry;
    selection?: string[] | undefined;
    onSelectionChange?: ((ids: string[]) => void) | undefined;
    onCommand?: ((command: Command) => void) | undefined;
    onInsert?: ((edge: string) => void) | undefined;
    onAction?: Data['action'];
    onDropStep?: ((type: string, at: Point) => void) | undefined;
    issues?: Issue[] | undefined;
    hiddenSteps?: ReadonlySet<string> | undefined;
    overlay?: Overlay | undefined;
    minimap?: boolean;
    onStart?: () => void;
    layoutRequest?: number;
    disabled?: boolean;
    edgeTypes?: EdgeTypes | undefined;
    edgeType?: (edge: Link) => string;
    ariaLabelConfig?: Partial<AriaLabelConfig>;
    defaultViewport?: Viewport;
    onViewportChange?: (v: Viewport) => void;
    children?: ReactNode;
    className?: string;
};
export declare function toFlow({ value, registry, selection, issues, onAction, onInsert, hiddenSteps, edgeType, overlay, }: CanvasProps): {
    nodes: FlowStep[];
    edges: FlowConnection[];
};
export declare function WorkflowCanvas(props: CanvasProps): import("react").JSX.Element;
export declare function FlowSurface(props: CanvasProps): import("react").JSX.Element;
export {};

import { type ReactNode, type ComponentType } from 'react';
import { portList, type Config, type DefinitionSpec, type Step, type Workflow, type Variable, type Field, type Reference, type Destination, type Mappings, type Operation, type Issue } from './model';
export type InspectorProps<C extends Config = Config> = {
    node: Step<C>;
    value: C;
    onChange: (config: C) => void;
    variables: Variable[];
    definition: Workflow;
};
export type Registration<C extends Config = Config> = Omit<DefinitionSpec, 'defaults' | 'validate' | 'fields' | 'ports'> & {
    defaults: C;
    category?: string;
    description?: string;
    icon?: ComponentType<{
        className?: string;
    }>;
    Inspector?: ComponentType<InspectorProps<C>>;
    summary?: (value: C, node: Step<C>) => ReactNode;
    render?: (node: Step<C>) => ReactNode;
    routeLabel?: (node: Step<C>, port: string, target: Step) => string | undefined;
    validate?: (value: C, variables: Variable[], node: Step<C>) => Issue[];
    ports?: (config: C) => ReturnType<typeof portList>;
    fields?: (config: C) => Field[];
};
export type Registry = readonly Registration[];
export declare function defineStep<C extends Config, T extends string = string>(spec: Registration<C> & {
    type: T;
}): Registration & {
    type: T;
    defaults: C;
};
export declare function StepIcon({ spec }: {
    spec: Registration | undefined;
}): import("react").JSX.Element;
export declare function Choice({ label, value, options, onChange, disabled, errorId, }: {
    errorId?: string;
    label: string;
    value: string;
    options: {
        id: string;
        label: string;
    }[];
    onChange: (id: string) => void;
    disabled?: boolean;
}): import("react").JSX.Element;
export declare function WorkflowPalette({ registry, onAdd, recent, favorites, disabledReason, }: {
    registry: Registry;
    onAdd: (type: string) => void;
    recent?: string[];
    favorites?: string[];
    disabledReason?: (s: Registration) => string | undefined;
}): import("react").JSX.Element;
type PickerProps = {
    errorId?: string;
    variables: Variable[];
    onChange: (ref: Reference) => void;
    accept?: Field | undefined;
};
export declare function WorkflowVariables({ variables, onChange, accept, }: PickerProps): import("react").JSX.Element;
export declare function VariablePicker({ value, label, ...props }: PickerProps & {
    value?: Reference | undefined;
    label?: string;
}): import("react").JSX.Element;
export declare function FieldMapper({ variables, destinations, value, onChange, operations, suggestions, }: {
    variables: Variable[];
    destinations: Destination[];
    value: Mappings;
    onChange: (next: Mappings) => void;
    operations?: Operation[];
    suggestions?: Mappings;
}): import("react").JSX.Element;
export declare function WorkflowValidator({ definition, issues, onSelect, }: {
    issues: Issue[];
    definition?: Workflow;
    onSelect: (issue: Issue) => void;
}): import("react").JSX.Element;
export declare function WorkflowOutline({ definition, registry, issues, onSelect, onAdd, }: {
    definition: Workflow;
    registry?: Registry;
    issues: Issue[];
    onSelect: (id: string) => void;
    onAdd?: ((id: string) => void) | undefined;
}): import("react").JSX.Element;
export {};

import { type ReactNode } from 'react';
import { type CanvasProps } from './canvas';
import { type Registry } from './controls';
import { type Issue, type Command, type Draft, type Workflow, type Step, type Field } from './model';
type Insert = {
    edge?: string;
    source?: string;
    output?: string;
};
export type SaveRequest = {
    draft: Draft;
    expectedRevision: string;
    requestId: string;
    scopeKey: string;
};
export type SaveResult = {
    status: 'saved';
    revision: string;
} | {
    status: 'conflict' | 'unknown';
    message: string;
};
export type Save = (request: SaveRequest) => Promise<SaveResult>;
export type BuilderProps = Pick<CanvasProps, 'registry' | 'value' | 'selection' | 'onSelectionChange' | 'disabled' | 'overlay' | 'edgeTypes' | 'edgeType' | 'ariaLabelConfig' | 'defaultViewport' | 'onViewportChange'> & {
    scopeKey: string;
    onChange?: (value: Draft) => void;
    readOnly?: boolean;
    loading?: boolean;
    className?: string;
    permissions?: string[];
    context?: Field[];
    validate?: (w: Workflow) => Issue[];
    onSave?: Save;
    onPublish?: Save;
    autosaveMs?: number;
    onRecover?: (local: Draft) => void;
    onTest?: (draft: Draft) => void;
    toolbar?: ReactNode;
    favorites?: string[];
    initialSelection?: string;
    initialPanel?: 'outline' | 'issues' | 'palette' | 'test' | 'versions';
    testPanel?: ReactNode;
    inspectorOverlay?: CanvasProps['overlay'];
    versionPanel?: (restore: (draft: Draft) => void) => ReactNode;
    liveVersion?: Draft;
    review?: (before: Draft, after: Draft) => ReactNode;
    allowRepublish?: boolean;
    unsaved?: boolean;
    details?: (step: Step) => ReactNode;
};
type Dispatch = (cmd: Command, group?: string) => void;
type Inspector = {
    draft: Draft;
    id: string;
    registry: Registry;
    issues: Issue[];
    context: Field[];
    permissions: string[];
    dispatch: Dispatch;
    add: (at: Insert) => void;
    remove: (ids: string[]) => void;
    inspect?: (id: string) => void;
    folded?: string[];
    toggleRoute?: ((id: string) => void) | undefined;
    readOnly: boolean;
    details: BuilderProps['details'];
};
export declare function WorkflowInspector(props: Inspector): import("react").JSX.Element;
export declare function WorkflowToolbar({ children }: {
    children: ReactNode;
}): import("react").JSX.Element;
export declare function WorkflowBuilder(props: BuilderProps): import("react").JSX.Element;
export declare function StateMachineBuilder(props: BuilderProps): import("react").JSX.Element;
export {};

import { type ReactNode } from 'react';
import { type BuilderProps } from './builder';
import type { Overlay } from './canvas';
import type { Registry } from './controls';
import { type Draft, type Workflow } from './model';
export type Attempt = {
    id: string;
    node: string;
    via?: string;
    status: string;
    time: string;
    duration: number;
    attempt: number;
    input?: string;
    output?: string;
    error?: string;
};
export type WorkflowRun = {
    id: string;
    snapshot: Draft;
    events: Attempt[];
    status: string;
};
export declare function executionOverlay(run: WorkflowRun): Overlay;
export declare function WorkflowViewer(props: Omit<BuilderProps, 'onChange' | 'onSave' | 'onPublish'>): import("react").JSX.Element;
export declare function AttemptDetails({ events }: {
    events: Attempt[];
}): import("react").JSX.Element;
type RunProps = {
    run: WorkflowRun;
    scopeKey: string;
    registry: Registry;
    timeline?: (run: WorkflowRun) => ReactNode;
    retryLabel?: string;
    retry?: (run: WorkflowRun) => void;
    resume?: (run: WorkflowRun) => void;
    cancel?: (run: WorkflowRun) => void;
};
export declare function WorkflowRunViewer({ run, scopeKey, registry, timeline, retry, retryLabel, resume, cancel, }: RunProps): import("react").JSX.Element;
export declare function WorkflowPreview<T>({ draft, input, simulate, result: external, onResult, children, }: {
    draft: Draft;
    input: T;
    simulate: (draft: Draft, input: T) => Promise<WorkflowRun> | WorkflowRun;
    result?: WorkflowRun | undefined;
    onResult: (run: WorkflowRun | undefined) => void;
    children: ReactNode;
}): import("react").JSX.Element;
export declare function WorkflowVersionHistory({ versions, current, restore, review, }: {
    versions: Draft[];
    current: Draft;
    restore: (next: Draft) => void;
    review?: (before: Draft, after: Draft) => ReactNode;
}): import("react").JSX.Element;
export declare function WorkflowTemplates({ templates, registry, onChoose, }: {
    templates: Workflow[];
    registry: Registry;
    onChoose: (value: Draft) => void;
}): import("react").JSX.Element;
export {};
```
