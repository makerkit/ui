# @kit/workflow-builder

Generated with pnpm api-report.

```ts
export * from './model';
export * from './canvas';
export * from './controls';
export * from './builder';
export * from './review';
export * from './graph';

export * from './definition';
export * from './commands';
export * from './mapping';

export { type Scalar, type Json, type Config, type Kind, type Step, type Link, type TransitionChoice, type TransitionRules, type TransitionPolicy, transitionRules, type Workflow, type Point, type Layout, type Draft, type Port, type Field, type Variable, type Reference, type Issue, type Ports, type DefinitionSpec, type Catalog, issue, indexSteps, createStep, portList, record, identifier, parseWorkflow, migrateWorkflow, } from './workflow-schema';
import { type Json, type Step, type Link, type TransitionPolicy, type Workflow, type Field, type Variable, type Reference, type Issue, type Catalog } from './workflow-schema';
export declare function references(value: Json): Array<Reference>;
export declare function dependencies(w: Workflow, id: string): Step<import("./workflow-schema").Config, string>[];
export declare function graphIndex(w: Workflow): {
    nodes: Map<string, Step<import("./workflow-schema").Config, string>>;
    incoming: Map<string, Link[]>;
    outgoing: Map<string, Link[]>;
};
export declare function reachable(outgoing: Map<string, Array<Link>>, start: string): Set<string>;
export declare function variableResolver(w: Workflow, specs: Catalog, context?: Array<Field>): (id: string) => Array<Variable>;
export declare function connectionProblem(w: Workflow, catalog: Catalog, ...[link, replace, transitionPolicy, permissions]: [
    link: Link,
    replace?: string,
    transitionPolicy?: TransitionPolicy,
    permissions?: ReadonlyArray<string>
]): "Choose a different destination" | "Choose two existing steps" | "Joins are unsupported. Choose a step with no incoming route" | "Reconnect the existing route or add a branch" | "Select available ports" | "This would create an automation cycle" | "Transition already declared" | "Transition unavailable" | "Triggers start a path and end steps finish it" | undefined;
export declare function checkConnection(w: Workflow, catalog: Catalog, ...[replace, transitionPolicy, permissions]: [
    replace?: string,
    transitionPolicy?: TransitionPolicy,
    permissions?: ReadonlyArray<string>
]): (link: Link) => "Choose a different destination" | "Choose two existing steps" | "Joins are unsupported. Choose a step with no incoming route" | "Reconnect the existing route or add a branch" | "Select available ports" | "This would create an automation cycle" | "Transition already declared" | "Transition unavailable" | "Triggers start a path and end steps finish it" | undefined;
export declare function validateWorkflow(w: Workflow, catalog: Catalog, ...[context, extra, transitionPolicy, permissions]: [
    context?: Array<Field>,
    extra?: (w: Workflow) => Array<Issue>,
    transitionPolicy?: TransitionPolicy,
    permissions?: ReadonlyArray<string>
]): Issue[];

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
    ids: Array<string>;
} | {
    kind: 'duplicate';
    ids: Array<string>;
    fresh: () => string;
    from?: Draft;
} | {
    kind: 'earlier';
    id: string;
    context?: Array<import('./definition').Field>;
} | {
    kind: 'initial';
    id: string;
} | {
    kind: 'replace';
    draft: Draft;
};
export type StepCreation = {
    operation: 'add' | 'insert' | 'duplicate' | 'paste';
    steps: ReadonlyArray<Pick<Step, 'type' | 'version'>>;
    edge?: string;
    source?: string;
    output?: string;
};
/** An authoring rule for new steps. Validate the full definition separately. */
export type StepCreationPolicy = (creation: Readonly<StepCreation>, definition: Workflow) => string | undefined;
export declare class StepCreationError extends Error {
}
export declare function stepCreationProblem(definition: Workflow, creation: StepCreation, policy?: StepCreationPolicy): string | undefined;
export declare function applyCommand(d: Draft, catalog: Catalog, ...[cmd, creationPolicy]: [cmd: Command, creationPolicy?: StepCreationPolicy]): Draft;
export declare function instantiate(w: Workflow, fresh: () => string): Draft;
export type History = {
    past: Array<Draft>;
    present: Draft;
    future: Array<Draft>;
    group?: string;
};
export declare function history(draft: Draft): History;
export declare function advance(h: History, action: Draft | 'undo' | 'redo', group?: string): History;
export declare function restoreDraft(current: Draft, version: Draft): Draft;
export declare function compareDrafts(a: Draft, b: Draft): {
    changes: string[];
    layoutChanged: boolean;
};
export declare function moveEarlier(d: Draft, catalog: Catalog, ...[id, context]: [
    id: string,
    context?: Array<import('./definition').Field>
]): Draft | undefined;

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
export declare function mapFields(destinations: Array<Destination>, variables: Array<Variable>, ...[mappings, operations, resolve]: [
    mappings: Mappings,
    operations?: Array<Operation>,
    resolve?: (field: Variable) => Scalar
]): {
    result: Record<string, Scalar>;
    issues: import("./workflow-schema").Issue[];
};
export declare const reference: (v: Variable) => Reference;
export declare function textTokens(tokens: Array<string | Reference>, values: Array<Variable>): string;

import type { CSSProperties } from 'react';
import '@xyflow/react/style.css';
export declare const graphTheme: CSSProperties;
export declare function GraphTools({ minimap }: {
    minimap?: boolean;
}): import("react").JSX.Element;

import { type AriaLabelConfig, type EdgeTypes, type Viewport } from '@xyflow/react';
import { type ReactNode } from 'react';
import type { Registry } from './controls';
import { type Step, type Point, type Issue, type Draft, type Command, type Link, type TransitionPolicy } from './model';
import { type Data, type Overlay } from './workflow-node';
export { type FlowStep, type FlowConnection, type Overlay, WorkflowNode, WorkflowEdge, } from './workflow-node';
export { toFlow } from './flow-mapping';
export type CanvasProps = {
    translate?: (label: string, count?: number) => string;
    value: Draft;
    permissions?: ReadonlyArray<string>;
    transitionPolicy?: TransitionPolicy;
    registry: Registry;
    selection?: Array<string> | undefined;
    onSelectionChange?: ((ids: Array<string>) => void) | undefined;
    onCommand?: ((command: Command) => void) | undefined;
    onInsert?: ((edge: string) => void) | undefined;
    onAction?: Data['action'];
    duplicateDisabledReason?: ((node: Step) => string | undefined) | undefined;
    onDropStep?: ((type: string, at: Point) => void) | undefined;
    issues?: Array<Issue> | undefined;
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
export declare function WorkflowCanvas(props: CanvasProps): import("react").JSX.Element;
export declare function FlowSurface(props: CanvasProps): import("react").JSX.Element;

import { type Workflow, type Variable, type Destination, type Mappings, type Operation, type Issue } from './model';
export { type InspectorProps, type Registration, type Registry, defineStep, StepIcon, Choice, type PaletteItemRenderer, WorkflowPalette, WorkflowVariables, VariablePicker, } from './workflow-palette';
import { type Registry } from './workflow-palette';
export declare function FieldMapper({ variables, destinations, value, onChange, operations, suggestions, }: {
    variables: Array<Variable>;
    destinations: Array<Destination>;
    value: Mappings;
    onChange: (next: Mappings) => void;
    operations?: Array<Operation>;
    suggestions?: Mappings;
}): import("react").JSX.Element;
export declare function WorkflowValidator({ definition, issues, onSelect, translate: t, }: {
    issues: Array<Issue>;
    definition?: Workflow;
    onSelect: (issue: Issue) => void;
    translate?: (label: string, count?: number) => string;
}): import("react").JSX.Element;
export declare function WorkflowOutline({ translate: t, definition, registry, issues, onSelect, onAdd, }: {
    definition: Workflow;
    translate?: (label: string) => string;
    registry?: Registry;
    issues: Array<Issue>;
    onSelect: (id: string) => void;
    onAdd?: ((id: string) => void) | undefined;
}): import("react").JSX.Element;

import type { ReactNode } from 'react';
import { type CanvasProps } from './canvas';
import type { PaletteItemRenderer } from './controls';
import { type TransitionPolicy, type StepCreationPolicy, type Issue, type Draft, type Workflow, type Step, type Field } from './model';
export { WorkflowInspector } from './workflow-inspector';
export { WorkflowToolbar } from './workflow-toolbar';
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
export type WorkflowWrite = SaveRequest & {
    operation: 'save' | 'publish';
};
export interface WorkflowTools {
    name: string;
    status: string;
    compact: boolean;
    readOnly: boolean;
    pending: boolean;
    uncertain: boolean;
    dirty: boolean;
    invalid: boolean;
    heading: ReactNode;
    history: ReactNode;
    add: ReactNode;
    outline: ReactNode;
    validation: ReactNode;
    versions: ReactNode;
    extra: ReactNode;
    test: ReactNode;
    save: ReactNode;
    review: ReactNode;
}
export type BuilderProps = Pick<CanvasProps, 'registry' | 'value' | 'selection' | 'onSelectionChange' | 'disabled' | 'overlay' | 'edgeTypes' | 'edgeType' | 'ariaLabelConfig' | 'defaultViewport' | 'onViewportChange'> & {
    scopeKey: string;
    onChange?: (value: Draft) => void;
    readOnly?: boolean;
    loading?: boolean;
    className?: string;
    translate?: (label: string, count?: number) => string;
    permissions?: Array<string>;
    transitionPolicy?: TransitionPolicy;
    creationPolicy?: StepCreationPolicy;
    renderPaletteItem?: PaletteItemRenderer;
    context?: Array<Field>;
    validate?: (w: Workflow) => Array<Issue>;
    onSave?: Save;
    onPublish?: Save;
    /** Restore a submitted operation on mount in its original scope and workflow. */
    initialWrite?: WorkflowWrite;
    /** Persist before dispatch. A null write clears only this request ID. */
    onPendingWrite?: (write: WorkflowWrite | null, requestId: string) => void;
    /** Look up this exact failed write. Only confirm no write after authoritative reconciliation. */
    onReconcile?: (intent: WorkflowWrite) => Promise<SaveResult | {
        status: 'not-saved';
    }>;
    autosaveMs?: number;
    onRecover?: (local: Draft) => void;
    onTest?: (draft: Draft) => void;
    toolbar?: ReactNode;
    /** Compose guarded controls inside the toolbar. Recovery and confirmation remain separate. */
    renderToolbar?: (tools: WorkflowTools, defaults: ReactNode) => ReactNode;
    favorites?: Array<string>;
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
export declare function WorkflowBuilder(props: BuilderProps): import("react").JSX.Element;
export declare function StateMachineBuilder(props: BuilderProps): import("react").JSX.Element;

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
    events: Array<Attempt>;
    status: string;
};
export declare function executionOverlay(run: WorkflowRun): Overlay;
export declare function WorkflowViewer(props: Omit<BuilderProps, 'onChange' | 'onSave' | 'onPublish'>): import("react").JSX.Element;
export declare function AttemptDetails({ events }: {
    events: Array<Attempt>;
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
    versions: Array<Draft>;
    current: Draft;
    restore: (next: Draft) => void;
    review?: (before: Draft, after: Draft) => ReactNode;
}): import("react").JSX.Element;
export declare function WorkflowTemplates({ templates, registry, onChoose, }: {
    templates: Array<Workflow>;
    registry: Registry;
    onChoose: (value: Draft) => void;
}): import("react").JSX.Element;
export {};

import { type Edge, type Connection } from '@xyflow/react';
import type { CanvasProps } from './canvas';
import { type Link } from './model';
import type { FlowStep, FlowConnection } from './workflow-node';
export declare function toFlow({ value, registry, selection, issues, onAction, duplicateDisabledReason, onInsert, hiddenSteps, edgeType, overlay, }: CanvasProps): {
    nodes: FlowStep[];
    edges: FlowConnection[];
};
export declare function link(c: Connection | Edge, id: string): Link;

import type { BuilderProps } from './builder';
export type Insert = {
    edge?: string;
    source?: string;
    output?: string;
};
type Dispatch = (cmd: import('./model').Command, group?: string) => void;
import { type Registry } from './controls';
import { type TransitionPolicy, type Issue, type Draft, type Field } from './model';
export declare const fresh: () => `${string}-${string}-${string}-${string}-${string}`;
type Inspector = {
    draft: Draft;
    id: string;
    registry: Registry;
    issues: Array<Issue>;
    context: Array<Field>;
    permissions?: Array<string> | undefined;
    transitionPolicy?: TransitionPolicy | undefined;
    duplicateDisabledReason?: string | undefined;
    translate?: BuilderProps['translate'];
    dispatch: Dispatch;
    add: (at: Insert) => void;
    remove: (ids: Array<string>) => void;
    inspect?: (id: string) => void;
    folded?: Array<string>;
    toggleRoute?: ((id: string) => void) | undefined;
    readOnly: boolean;
    details: BuilderProps['details'];
};
export declare function WorkflowInspector(props: Inspector): import("react").JSX.Element;
export {};

import { type Node, type Edge, type EdgeProps, type NodeProps } from '@xyflow/react';
import { type Registration } from './controls';
import type { Step, Ports, Link } from './model';
type NodeAction = 'add' | 'duplicate' | 'delete';
export type Data = {
    node: Step;
    spec: Registration | undefined;
    ports: Ports;
    right: boolean;
    error: string | undefined;
    status: string | undefined;
    duplicateDisabledReason?: string | undefined;
    initial: boolean;
    action: ((id: string, action: NodeAction) => void) | undefined;
};
export type FlowStep = Node<Data, 'workflow'>;
export type FlowConnection = Edge<{
    link: Link;
    edit?: () => void;
    labelOffset?: number;
    /** Half the width of the cards a longer route has to pass. */
    clearance?: number;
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
export declare const types: {
    workflow: import("react").MemoExoticComponent<({ data, id, selected, isConnectable, }: NodeProps<FlowStep>) => import("react").JSX.Element>;
};
export declare const defaultEdges: {
    workflow: import("react").MemoExoticComponent<(props: EdgeProps<FlowConnection>) => import("react").JSX.Element>;
};
export {};

import { type ReactNode, type ComponentProps, type ComponentType } from 'react';
import { PopoverTrigger } from '@kit/ui/popover';
import { portList, type Config, type DefinitionSpec, type Step, type Workflow, type Variable, type Field, type Reference, type Issue } from './model';
export type InspectorProps<C extends Config = Config> = {
    node: Step<C>;
    value: C;
    onChange: (config: C) => void;
    variables: Array<Variable>;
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
    validate?: (value: C, variables: Array<Variable>, node: Step<C>) => Array<Issue>;
    ports?: (config: C) => ReturnType<typeof portList>;
    fields?: (config: C) => Array<Field>;
};
export type Registry = ReadonlyArray<Registration>;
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
    options: Array<{
        id: string;
        label: string;
    }>;
    onChange: (id: string) => void;
    disabled?: boolean;
}): import("react").JSX.Element;
export type PaletteItemRenderer = (spec: Registration, defaults: ReactNode, state: {
    category: string;
    disabledReason: string | undefined;
}) => ReactNode;
export declare function WorkflowPalette({ registry, include, translate: t, onAdd, recent, favorites, disabledReason, renderItem, }: {
    registry: Registry;
    /** Filter creation defaults without changing how saved steps resolve. */
    include?: (s: Registration) => boolean;
    translate?: (label: string, count?: number) => string;
    onAdd: (type: string) => void;
    recent?: Array<string>;
    favorites?: Array<string>;
    disabledReason?: (s: Registration) => string | undefined;
    renderItem?: PaletteItemRenderer | undefined;
}): import("react").JSX.Element;
type PickerProps = {
    errorId?: string;
    variables: Array<Variable>;
    onChange: (ref: Reference) => void;
    accept?: Field | undefined;
};
export declare function WorkflowVariables({ variables, onChange, accept, }: PickerProps): import("react").JSX.Element;
export declare function VariablePicker({ value, label, trigger, ...props }: PickerProps & {
    value?: Reference | undefined;
    label?: string;
    trigger?: ComponentProps<typeof PopoverTrigger>['render'];
}): import("react").JSX.Element;
export declare function groupBy<T>(list: ReadonlyArray<T>, key: (item: T) => string): Map<string, T[]>;
export {};

export type Scalar = string | boolean | number | null;
export type Json = Scalar | Array<Json> | Config;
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
export type TransitionChoice = {
    id: string;
    label: string;
};
export type TransitionRules = {
    permissions: ReadonlyArray<TransitionChoice>;
    guards?: ReadonlyArray<TransitionChoice>;
    requireGuard?: boolean;
};
/** Use stable endpoint IDs. Omitted rules keep the current transition defaults. */
export type TransitionPolicy = (route: Readonly<Pick<Link, 'source' | 'target' | 'output' | 'input'>>) => TransitionRules | undefined;
export declare function transitionRules(edge: Link, policy?: TransitionPolicy, permissions?: ReadonlyArray<string>): TransitionRules | undefined;
type Base = {
    schema: 1;
    id: string;
    revision: string;
    name: string;
    description?: string;
    meta?: Config;
    nodes: Array<Step>;
    edges: Array<Link>;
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
    inputs: Array<Port>;
    outputs: Array<Port>;
};
export type DefinitionSpec = {
    type: string;
    version: number;
    /** Select this version in the palette instead of the highest registered version. */
    defaultForNew?: boolean;
    kind: Kind;
    name: string;
    defaults: Config;
    ports?: (config: Config) => Ports;
    fields?: (config: Config) => Array<Field>;
    validate?: (config: Config, variables: Array<Variable>, step: Step) => Array<Issue>;
    migrate?: (old: Step) => Config;
    unavailable?: string;
    /** Structural check for older or corrupt application configurations. */
    accepts?: (config: Config) => boolean;
};
export type Catalog = ReadonlyArray<DefinitionSpec>;
export declare const issue: (message: string, field?: string) => Issue;
/** Resolve saved steps exactly. Only creation and explicit migration choose a version. */
export declare function indexSteps<T extends DefinitionSpec>(catalog: ReadonlyArray<T>): {
    resolve: (step: Pick<Step, 'type' | 'version'>) => T | undefined;
    latest: (type: string) => T | undefined;
    forNew: (type: string) => T | undefined;
    defaults: T[];
    issues: Issue[];
};
export declare function createStep(spec: DefinitionSpec, id: string): Step;
export declare function portList(spec: DefinitionSpec | undefined, node: Step): Ports;
export declare function record(v: unknown): v is Record<string, unknown>;
export declare function identifier(v: unknown): v is string;
export declare function parseWorkflow(serialized: string): Workflow;
export declare function migrateWorkflow(w: Workflow, catalog: Catalog): Workflow;
export {};

import type { ReactNode } from 'react';
export declare function Tool({ label, children, onClick, disabled, }: {
    label: string;
    children: ReactNode;
    onClick: () => void;
    disabled?: boolean;
}): import("react").JSX.Element;
export declare function WorkflowToolbar({ children, label, }: {
    children: ReactNode;
    label?: string;
}): import("react").JSX.Element;
```
