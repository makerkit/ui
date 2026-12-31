# @kit/agentic

Generated with pnpm api-report.

```ts
export * from './model';
export * from './composer';
export * from './controls';
export * from './transcript';
export * from './scroll-shadow';
export * from './patch';
export * from './output';
export * from './activity';
export * from './composer-context';
export * from './navigation';
export * from './workspace';
export * from './queue';
export * from './plan';
export * from './question';
export * from './tasks';
export * from './research';
export * from './revisions';

export * from './session';
export * from './transport';
export { composerToken, insertCompletion, matchCompletions, type ComposerCursor, type ComposerSearch, type ComposerSuggestion, type ComposerSuggestions, type ComposerToken, } from './completion';
export { applyHunks, diffFile, selectHunks, type DiffHunk, type DiffSelection, type FileChange, type FilePatch, } from './diff';
export { changePlan, checkAgentChoices, inspectPlan, type AgentChoiceRule, type AgentPlanStep, type AgentStepStatus, type PlanMutation, type PlanProblem, } from './planning';

/** Presentation data only. Validate and authorize every event at the transport boundary. */
export type AgentToolStatus = 'running' | 'succeeded' | 'failed' | 'denied' | 'cancelled';
export type AgentDecision = 'approved' | 'denied';
export type AgentRequestStatus = 'pending' | AgentDecision | 'cancelled';
export type AgentTurnStatus = 'running' | 'waiting' | 'completed' | 'cancelled' | 'failed';
export interface AgentTextPart {
    readonly type: 'text';
    readonly id: string;
    readonly text: string;
}
export interface AgentToolPart<T> {
    readonly type: 'tool';
    readonly id: string;
    readonly title: string;
    readonly status: AgentToolStatus;
    readonly data: T;
}
export interface AgentRequestPart<T> {
    readonly type: 'request';
    readonly id: string;
    readonly title: string;
    readonly status: AgentRequestStatus;
    readonly data: T;
}
export type AgentPart<T> = AgentTextPart | AgentToolPart<T> | AgentRequestPart<T>;
export interface AgentTurn<T> {
    readonly id: string;
    readonly prompt: string;
    readonly parts: ReadonlyArray<AgentPart<T>>;
    readonly status: AgentTurnStatus;
    readonly error?: string;
}
/** Each tool update replaces its complete projection. Part IDs are unique within a turn. */
export type AgentUpdate<T> = {
    type: 'start';
    prompt: string;
} | {
    type: 'delta';
    id: string;
    text: string;
} | AgentToolPart<T> | Omit<AgentRequestPart<T>, 'status'> | {
    type: 'decision';
    id: string;
    decision: AgentDecision;
} | {
    type: 'finish';
} | {
    type: 'cancel';
} | {
    type: 'failure';
    error: string;
};
/** A session has one contiguous sequence across all turns, starting at one. */
export type AgentEvent<T> = AgentUpdate<T> & {
    readonly sessionId: string;
    readonly scopeKey: string;
    readonly turnId: string;
    readonly sequence: number;
};
/** Check the wire shape. The optional payload guard verifies app-defined request and tool data. */
export declare function isAgentEvent(value: unknown): value is AgentEvent<unknown>;
export declare function isAgentEvent<T>(value: unknown, isData: (data: unknown) => data is T): value is AgentEvent<T>;
export interface AgentSessionIdentity {
    readonly id: string;
    /** Include the actor, tenant and access revision. Recreate the session if this changes. */
    readonly scopeKey: string;
}
export interface AgentSession<T> extends AgentSessionIdentity {
    readonly turns: ReadonlyArray<AgentTurn<T>>;
    /** Last contiguous event applied to this session. Resume a subscription after this cursor. */
    readonly cursor: number;
    /** First missing sequence. Replay after cursor when non-null. */
    readonly gap: number | null;
    readonly buffered: ReadonlyArray<AgentEvent<T>>;
    readonly highWatermark: number;
}
export declare function createSession<T>({ id, scopeKey, }: AgentSessionIdentity): AgentSession<T>;
/**
 * Apply a server-confirmed event, preserving the order of first appearance of parts.
 * Out-of-scope and replayed events are ignored. Late but newly sequenced events
 * consume their sequence without reviving closed turns or resolved requests.
 */
export declare function reduceSession<T>(session: AgentSession<T>, event: AgentEvent<NoInfer<T>>): AgentSession<T>;
/** Local simulations only. For a connected session, dispatch the server's sequenced events. */
export declare function emitSession<T>(session: AgentSession<T>, turnId: string, update: AgentUpdate<NoInfer<T>>): AgentSession<T>;

import type { AgentEvent } from './session';
export interface AgentStreamOptions<T> {
    source: AsyncIterable<AgentEvent<T>>;
    /** Resolve after accepting an event. There is no read-ahead. Use the same signal for in-flight side effects. */
    dispatch: (event: AgentEvent<T>) => void | Promise<void>;
    signal?: AbortSignal;
    /** Optionally end this subscription after a checkpoint. Resume from the reducer cursor. */
    pauseWhen?: (event: AgentEvent<T>) => boolean;
}
export type AgentStreamResult = 'closed' | 'paused' | 'aborted';
/**
 * Consume an application-provided event stream. Closing the subscription is local:
 * cancel provider work separately and reduce its confirmed cancellation event.
 * Network and dispatch errors propagate for caller-owned retry and recovery.
 */
export declare function consumeAgentStream<T>({ source, dispatch, signal, pauseWhen, }: AgentStreamOptions<T>): Promise<AgentStreamResult>;

export type ComposerSuggestion = {
    id: string;
    trigger: '@' | '/';
    label: string;
    value?: string;
    description?: string;
    disabled?: boolean;
};
export type ComposerSearch = {
    trigger: ComposerSuggestion['trigger'];
    query: string;
    signal: AbortSignal;
};
export type ComposerSuggestions = ReadonlyArray<ComposerSuggestion> | ((search: ComposerSearch) => Promise<ReadonlyArray<ComposerSuggestion>>);
export type ComposerToken = {
    trigger: ComposerSuggestion['trigger'];
    query: string;
    from: number;
    to: number;
};
export type ComposerCursor = {
    text: string;
    caret: number;
};
/** Match the token at a collapsed textarea selection, including its untyped suffix. */
export declare function composerToken(text: string, caret: number): ComposerToken | null;
/** Returns a new controlled value and the collapsed selection after insertion. */
export declare function insertCompletion(text: string, token: ComposerToken, item: ComposerSuggestion): ComposerCursor | null;
/** Complete catalogs are ranked locally. Remote results retain server order. */
export declare function matchCompletions(items: ReadonlyArray<ComposerSuggestion>, token: ComposerToken, remote?: boolean): ComposerSuggestion[];
export declare function stepCompletion(items: ReadonlyArray<ComposerSuggestion>, current: number, step: -1 | 1): number;
export type ComposerRecall = {
    original: ComposerCursor;
    entries: ReadonlyArray<string>;
    index: number;
};
/** Freeze history while browsing so a newly completed task cannot reorder drafts. */
export declare function recallPrompt(cursor: ComposerCursor, direction: 'previous' | 'next', options: {
    history: ReadonlyArray<string>;
    recall: ComposerRecall | null;
}): {
    cursor: ComposerCursor;
    recall: ComposerRecall | null;
} | null;
type KeyInput = {
    key: string;
    isComposing?: boolean;
    keyCode?: number;
    shiftKey?: boolean;
    metaKey?: boolean;
    ctrlKey?: boolean;
    altKey?: boolean;
    repeat?: boolean;
};
/** One shortcut policy for the built-in textarea and alternative editors. */
export declare function composerShortcut(event: KeyInput, state: {
    open: boolean;
    active: boolean;
    composing?: boolean;
}): "accept" | "consume" | "dismiss" | "native" | "next" | "next-option" | "previous" | "previous-option" | "submit";
export {};

import { type ComponentProps, type ReactNode } from 'react';
import { Button } from '@kit/ui/button';
import { type ComposerSuggestion, type ComposerSuggestions } from './completion';
export type AgentComposerProps = {
    value: string;
    onChange: (value: string) => void;
    onSubmit: (value: string) => void | Promise<void>;
    onError?: (error: unknown) => void;
    history?: ReadonlyArray<string>;
    suggestions?: ComposerSuggestions;
    renderSuggestion?: (item: ComposerSuggestion, active: boolean) => ReactNode;
    debounceMs?: number;
    pending?: boolean;
    disabled?: boolean;
    allowEmpty?: boolean;
    error?: ReactNode;
    labels?: Partial<{
        submit: string;
        stop: string;
        searching: string;
        suggestions: string;
        loadError: string;
        submitError: string;
        stopError: string;
    }>;
    className?: string;
    children?: ReactNode;
};
type Session = AgentComposerProps & {
    busy: boolean;
    canSubmit: boolean;
    stopping: boolean;
    run: () => void;
    stop: (cancel: () => void | Promise<void>) => void;
    edit: (text: string) => void;
};
export declare function useAgentComposer(): Session;
export declare function AgentComposer(props: AgentComposerProps): import("react").JSX.Element;
export type ComposerInputProps = {
    label?: string;
    placeholder?: string;
    className?: string;
    rows?: number;
    name?: string;
    autoFocus?: boolean;
};
export declare function ComposerInput({ label, placeholder, className, rows, ...other }: ComposerInputProps): import("react").JSX.Element;
type ComposerButtonProps = {
    className?: string;
    children?: ReactNode;
    label?: string;
    disabled?: boolean;
    render?: ComponentProps<typeof Button>['render'];
};
export type ComposerStopProps = ComposerButtonProps & {
    onClick: () => void | Promise<void>;
};
export declare function ComposerSubmit(props: ComposerButtonProps): import("react").JSX.Element;
export declare function ComposerStop(props: ComposerStopProps): import("react").JSX.Element;
export {};

export interface FileChange {
    path: string;
    before: string;
    after: string;
}
export interface DiffHunk {
    id: string;
    /** Zero-based indexes before and after the proposed edit. */
    beforeStart: number;
    afterStart: number;
    removed: number;
    added: number;
}
export interface FilePatch {
    beforeLines: ReadonlyArray<string>;
    afterLines: ReadonlyArray<string>;
    hunks: ReadonlyArray<DiffHunk>;
    added: number;
    removed: number;
    /** Some ranges exceeded the alignment budget and are shown as replacements. */
    coarse: boolean;
}
/** Bound to the complete input, independently of the number of context lines shown. */
export interface DiffSelection extends FileChange {
    ids: ReadonlyArray<string>;
}
export declare function diffFile({ before, after }: FileChange): FilePatch;
export declare function selectHunks({ path, before, after }: FileChange, ids: ReadonlyArray<string>): DiffSelection;
export declare function checkDiffSelection(file: FileChange, selection: DiffSelection, patch: FilePatch): 'valid' | 'stale' | 'invalid';
/** Pure reconstruction only. Check revision and access again in the application's atomic write. */
export declare function applyHunks(file: FileChange, currentText: string, selection: DiffSelection): {
    status: 'applied';
    text: string;
} | {
    status: 'stale' | 'invalid';
};

import { type ReactNode } from 'react';
import { type DiffSelection, type FileChange } from './diff';
type Translate = (label: string) => string;
export interface FileDiffProps extends FileChange {
    /** Unchanged lines to retain on each side of an edit. */
    context?: number;
    selection?: DiffSelection | null;
    onSelectionChange?: (selection: DiffSelection) => void;
    disabled?: boolean;
    defaultCollapsed?: boolean;
    actions?: ReactNode;
    className?: string;
    translate?: Translate;
}
export declare function FileDiff({ path, before, after, context, selection, onSelectionChange, disabled, defaultCollapsed, actions, className, translate: t, }: FileDiffProps): import("react").JSX.Element;
export {};

import { type ReactNode } from 'react';
type Translate = (label: string) => string;
export interface CommandOutputProps {
    command: string;
    output: string;
    /** null indicates a running command. Omit when the status is unknown. */
    exitCode?: number | null;
    /** Number of trailing lines to show while collapsed. Defaults to six. */
    tail?: number;
    expanded?: boolean;
    onExpandedChange?: (expanded: boolean) => void;
    actions?: ReactNode;
    className?: string;
    translate?: Translate;
}
/** Presents the supplied command and plain text only. No terminal emulation or execution. */
export declare function CommandOutput({ command, output, exitCode, tail, expanded, onExpandedChange, actions, className, translate: t, }: CommandOutputProps): import("react").JSX.Element;
export {};

import { type ReactNode } from 'react';
import type { AgentSession, AgentTurn, AgentTextPart, AgentRequestPart, AgentToolPart } from './session';
export interface TranscriptProps {
    children: ReactNode;
    className?: string;
    contentClassName?: string;
    label?: string;
    jumpLabel?: string;
    /** Disable automatic bottom alignment, e.g. when inspecting an archived run. */
    follow?: boolean;
}
export declare function Transcript({ children, className, contentClassName, label, jumpLabel, follow, }: TranscriptProps): import("react").JSX.Element;
export interface TurnRenderers<T> {
    renderPrompt?: ((turn: AgentTurn<T>) => ReactNode) | undefined;
    renderText?: ((part: AgentTextPart, turn: AgentTurn<T>) => ReactNode) | undefined;
    renderTool?: ((part: AgentToolPart<T>, turn: AgentTurn<T>) => ReactNode) | undefined;
    renderRequest?: ((part: AgentRequestPart<T>, turn: AgentTurn<T>) => ReactNode) | undefined;
    renderFooter?: ((turn: AgentTurn<T>) => ReactNode) | undefined;
    translate?: (label: string) => string;
}
export interface AgentTurnViewProps<T> extends TurnRenderers<T> {
    turn: AgentTurn<T>;
}
/** Render a single turn inside a custom history, virtual list or search preview. */
export declare function AgentTurnView<T>({ turn, renderPrompt, renderText, renderRequest, renderTool, renderFooter, translate: t, }: AgentTurnViewProps<T>): import("react").JSX.Element;
export interface AgentTranscriptProps<T> extends Omit<TranscriptProps, 'children'>, TurnRenderers<T> {
    session: AgentSession<T>;
    empty?: ReactNode;
}
export declare function AgentTranscript<T>({ session, renderPrompt, renderText, renderTool, renderRequest, renderFooter, empty, translate: t, ...props }: AgentTranscriptProps<T>): import("react").JSX.Element;

import { type ComponentPropsWithRef } from 'react';
export interface ScrollShadowProps extends ComponentPropsWithRef<'div'> {
    /** Size the outer frame. The ref and other HTML attributes target the scrollable viewport. */
    className?: string;
    viewportClassName?: string;
    contentClassName?: string;
    /** Runs before measuring the edges, for example to keep a log pinned to its end. */
    onViewportResize?: (viewport: HTMLDivElement) => void;
}
/** Show the edges of content hidden above or below an independently scrolling viewport. */
export declare function ScrollShadow({ ref, children, className, viewportClassName, contentClassName, onViewportResize, onScroll, ...props }: ScrollShadowProps): import("react").JSX.Element;

import { type ReactNode } from 'react';
import type { AgentToolStatus } from './session';
export interface ToolCallProps {
    title: ReactNode;
    status: AgentToolStatus;
    statusLabel?: string;
    children?: ReactNode;
    className?: string;
    defaultOpen?: boolean;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}
/** Keep the summary mounted across streamed updates. Children can contain interactive output. */
export declare function ToolCall({ title, status, statusLabel, children, className, defaultOpen, open, onOpenChange, }: ToolCallProps): import("react").JSX.Element;
export interface ApprovalChoice<Value extends string> {
    value: Value;
    label: ReactNode;
    disabled?: boolean;
    variant?: 'default' | 'outline' | 'ghost' | 'destructive';
}
export interface ApprovalProps<Value extends string> {
    /** Change when the actor, request, revision or resource changes. */
    requestKey: string;
    title: ReactNode;
    children?: ReactNode;
    choices: ReadonlyArray<ApprovalChoice<Value>>;
    onChoose: (value: Value, requestKey: string) => void | Promise<void>;
    pending?: boolean;
    disabled?: boolean;
    className?: string;
    errorMessage?: string;
    onError?: (error: unknown) => void;
    renderActions?: (buttons: ReadonlyArray<ReactNode>) => ReactNode;
}
export declare function Approval<Value extends string>(props: ApprovalProps<Value>): import("react").JSX.Element;

import { type ReactNode } from 'react';
type Side = 'navigation' | 'summary';
type Panel = (close: () => void, overlay: boolean) => ReactNode;
export interface AgentWorkspaceProps {
    title: ReactNode;
    children: ReactNode;
    navigation?: Panel;
    summary?: Panel;
    actions?: ReactNode;
    composer?: ReactNode;
    className?: string;
    navigationClassName?: string;
    summaryClassName?: string;
    dialogClassName?: string;
    labels?: Partial<Record<'openNavigation' | 'openSummary' | 'navigation' | 'summary', string>>;
    /** Minimum container widths for persistent panels. Narrow containers use dialogs. */
    breakpoints?: Partial<Record<Side, number>>;
    defaultPanels?: Partial<Record<Side, boolean>>;
}
/** The center stays mounted while a side panel opens or the available width changes. */
export declare function AgentWorkspace({ title, children, navigation, summary, composer, actions, className, navigationClassName, summaryClassName, dialogClassName, labels, breakpoints, defaultPanels, }: AgentWorkspaceProps): import("react").JSX.Element;
export {};

import { type ReactNode } from 'react';
export type SessionActivity = 'idle' | 'running' | 'waiting';
export interface SessionProject {
    id: string;
    label: string;
}
export interface SessionRow<T> {
    item: T;
    id: string;
    label: string;
    project: SessionProject | null;
    active: boolean;
    activity: SessionActivity;
}
export interface SessionNavigationProps<T> {
    /** Supply only authorized rows in newest-first order. */
    items: ReadonlyArray<T>;
    active: string | null;
    getId: (item: T) => string;
    getLabel: (item: T) => string;
    getProject?: (item: T) => string | null | undefined;
    getActivity?: (item: T) => SessionActivity;
    /** Optionally name and order folders, including projects without sessions. */
    projects?: ReadonlyArray<SessionProject>;
    onSelect: (id: string) => void;
    onNew?: (projectId: string | null) => void;
    onClose?: () => void;
    heading?: ReactNode;
    footer?: ReactNode;
    query?: string;
    onQueryChange?: (query: string) => void;
    /** Use false for application-filtered results. */
    filter?: false | ((row: SessionRow<T>, query: string) => boolean);
    loading?: boolean;
    expandedProjects?: ReadonlySet<string>;
    defaultExpandedProjects?: ReadonlyArray<string>;
    onExpandedChange?: (ids: ReadonlySet<string>) => void;
    recentLimit?: number;
    /** Replace the noninteractive label within its bound button. */
    renderItem?: (row: SessionRow<T>) => ReactNode;
    /** Add independent actions alongside the selection button. */
    renderActions?: (row: SessionRow<T>) => ReactNode;
    renderProject?: (project: SessionProject & {
        count: number;
        expanded: boolean;
    }) => ReactNode;
    labels?: Partial<{
        sessions: string;
        close: string;
        search: string;
        dismiss: string;
        newChat: string;
        newIn: (project: string) => string;
        projects: string;
        recents: string;
        results: string;
        empty: string;
        noResults: string;
        searching: string;
        more: string;
        less: string;
        running: string;
        waiting: string;
    }>;
    className?: string;
}
export declare function SessionNavigation<T>(props: SessionNavigationProps<T>): import("react").JSX.Element;

import { type ComponentProps, type ReactNode } from 'react';
import { Button } from '@kit/ui/button';
import { type FileChange } from './diff';
type Translate = (text: string) => string;
interface DisclosureOptions {
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    className?: string;
    translate?: Translate;
    trigger?: ComponentProps<typeof Button>['render'];
}
export interface Subagent {
    id: string;
    name: string;
    status: 'running' | 'succeeded' | 'failed' | 'cancelled';
    detail?: ReactNode;
}
export type SubagentCounts = Readonly<Record<Subagent['status'] | 'total', number>>;
export interface SubagentGroupProps<T extends Subagent = Subagent> extends DisclosureOptions {
    agents: ReadonlyArray<T>;
    /** Only one activity is expanded at a time. Use stable IDs across snapshots. */
    activeId?: string | null;
    defaultActiveId?: string;
    onActiveChange?: (id: string | null) => void;
    renderSummary?: (counts: SubagentCounts) => ReactNode;
    renderDetail?: (agent: T) => ReactNode;
    renderIcon?: (agent: T) => ReactNode;
    empty?: ReactNode;
}
export declare function SubagentGroup<T extends Subagent>(props: SubagentGroupProps<T>): import("react").JSX.Element;
export interface ChangeTotals {
    files: number;
    added: number;
    removed: number;
    coarse: boolean;
}
export interface ChangeSummaryProps<T extends FileChange = FileChange> extends DisclosureOptions {
    files: ReadonlyArray<T>;
    label?: string;
    icon?: ReactNode;
    actions?: ReactNode | ((totals: ChangeTotals) => ReactNode);
    getId?: (file: T) => string;
    renderTotals?: (totals: ChangeTotals) => ReactNode;
    /** Return undefined for the built-in file diff or null to omit the file. */
    renderFile?: (file: T, content: ReactNode) => ReactNode;
    context?: number;
    empty?: ReactNode;
}
export declare function ChangeSummary<T extends FileChange>(props: ChangeSummaryProps<T>): import("react").JSX.Element;
export {};

import { type ComponentProps, type ReactNode } from 'react';
import { DropdownMenuTrigger } from '@kit/ui/dropdown-menu';
type LayoutProps = {
    className?: string;
    children?: ReactNode;
};
export declare function ComposerBody({ children, className }: LayoutProps): import("react").JSX.Element;
export declare function ComposerToolbar({ children, className, label, }: LayoutProps & {
    label?: string;
}): import("react").JSX.Element;
export type ComposerAttachment = {
    id: string;
    label: string;
    icon?: ReactNode;
    disabled?: boolean;
};
export type ComposerAttachmentsProps = {
    items: ReadonlyArray<ComposerAttachment>;
    value: ReadonlyArray<string>;
    onChange: (ids: Array<string>) => void;
    maxItems?: number;
    disabled?: boolean;
    children: ReactNode;
};
export declare function useComposerAttachments(): {
    catalog: Map<string, ComposerAttachment>;
    selected: Set<string>;
    canToggle: (id: string) => boolean;
    toggle: (id: string) => void;
    locked: boolean;
    full: boolean;
};
/** Shared selection and availability rules for the chooser, chips and custom controls. */
export declare function ComposerAttachments(props: ComposerAttachmentsProps): import("react").JSX.Element;
export type ComposerAttachProps = {
    label?: string;
    title?: string;
    limitLabel?: string;
    trigger?: ComponentProps<typeof DropdownMenuTrigger>['render'];
    renderItem?: (item: ComposerAttachment) => ReactNode;
};
export declare function ComposerAttach({ label, title, limitLabel, trigger, renderItem, }: ComposerAttachProps): import("react").JSX.Element;
export type ComposerAttachedProps = {
    className?: string;
    unavailable?: string;
    removeLabel?: (label: string) => string;
    renderItem?: (item: ComposerAttachment) => ReactNode;
};
export declare function ComposerAttached({ className, unavailable, removeLabel, renderItem, }: ComposerAttachedProps): import("react").JSX.Element | null;
export type ComposerOption<Id extends string = string> = {
    value: Id;
    label: string;
    icon?: ReactNode;
    disabled?: boolean;
};
export type ComposerSelectProps<Id extends string> = {
    label: string;
    value: Id;
    items: ReadonlyArray<ComposerOption<Id>>;
    onChange: (id: Id) => void;
    disabled?: boolean;
    className?: string;
    renderValue?: (item: ComposerOption<Id>) => ReactNode;
};
export declare function ComposerSelect<Id extends string>({ label, value, items, onChange, disabled, className, renderValue, }: ComposerSelectProps<Id>): import("react").JSX.Element;
export {};

import { type ComposerSuggestions, type ComposerSuggestion, type ComposerToken } from './completion';
export declare function useMatches(token: ComposerToken | null, source: ComposerSuggestions | undefined, delay: number): {
    busy: boolean;
    failed: boolean;
    items: ComposerSuggestion[];
};

export type AgentStepStatus = 'pending' | 'running' | 'completed' | 'skipped' | 'failed' | 'blocked';
export interface AgentPlanStep {
    id: string;
    title: string;
    description?: string;
    status?: AgentStepStatus;
    dependsOn?: ReadonlyArray<string>;
    locked?: boolean;
}
export type PlanMutation = {
    type: 'add';
    step: AgentPlanStep;
} | {
    type: 'edit';
    original: AgentPlanStep;
    changes: Pick<AgentPlanStep, 'title' | 'description' | 'dependsOn'>;
} | {
    type: 'move';
    id: string;
    direction: 'up' | 'down';
} | {
    type: 'remove';
    id: string;
};
export type PlanProblem = 'duplicate' | 'missing' | 'order' | 'empty' | 'dependency';
/** Validate the supplied order. Missing prerequisites, cycles and ambiguous IDs must be resolved by the owner. */
export declare function inspectPlan(steps: ReadonlyArray<AgentPlanStep>): {
    problem: PlanProblem | null;
    completed: number;
    total: number;
    controls: (id: string) => {
        edit: boolean;
        remove: boolean;
        up: boolean;
        down: boolean;
    };
    find: (id: string) => AgentPlanStep | undefined;
};
export declare function samePlanStep(base: AgentPlanStep, step: AgentPlanStep | undefined): boolean;
/** Apply a single draft intent to the freshest authorized snapshot, or return null when no longer valid. */
export declare function changePlan(steps: ReadonlyArray<AgentPlanStep>, change: PlanMutation): Array<AgentPlanStep> | null;
export type AgentChoiceRule<Value extends string> = {
    options: ReadonlyArray<{
        value: Value;
        disabled?: boolean;
    }>;
    min?: number;
    max?: number;
};
/** Validate against the current option catalog on every render and before submission. */
export declare function checkAgentChoices<Value extends string>(selected: ReadonlyArray<Value>, { options, min, max }: AgentChoiceRule<Value>): "duplicate" | "few" | "limits" | "many" | "unavailable" | null;

import { type ReactNode } from 'react';
import { type AgentPlanStep } from './planning';
export interface AgentPlanSummary {
    completed: number;
    total: number;
    canApprove: boolean;
}
export interface AgentPlanProps {
    steps: ReadonlyArray<AgentPlanStep>;
    onChange?: (steps: Array<AgentPlanStep>) => void;
    /** Change this to discard open editors when the authorized plan changes. */
    planKey?: string;
    createId?: () => string;
    title?: ReactNode;
    description?: ReactNode;
    pending?: boolean;
    disabled?: boolean;
    children?: ReactNode;
    actions?: ReactNode | ((summary: AgentPlanSummary) => ReactNode);
    renderDetails?: (step: AgentPlanStep) => ReactNode;
    renderStatus?: (step: AgentPlanStep) => ReactNode;
    className?: string;
    translate?: (label: string) => string;
}
export declare function AgentPlan(props: AgentPlanProps): import("react").JSX.Element;

import { type ReactElement, type ReactNode } from 'react';
export interface AgentQuestionOption<Value extends string = string> {
    value: Value;
    label: ReactNode;
    description?: ReactNode;
    disabled?: boolean;
}
export interface QuestionTextDraft {
    active: boolean;
    text: string;
}
interface Presentation {
    /** Include request identity, actor, access scope and revision. */
    requestKey: string;
    title: ReactNode;
    description?: ReactNode;
    children?: ReactNode;
    pending?: boolean;
    disabled?: boolean;
    error?: ReactNode;
    onError?: (error: unknown, requestKey: string) => void;
    submitLabel?: string;
    /** Skip without validating or submitting the current answer. */
    onSkip?: (requestKey: string) => void | Promise<void>;
    /** An alternative to a preset answer. Keep its draft scoped to the request. */
    customText?: {
        draft: QuestionTextDraft | null;
        onChange: (draft: QuestionTextDraft) => void;
        onSubmit: (text: string, requestKey: string) => void | Promise<void>;
        validate?: (text: string) => string | undefined;
        placeholder?: string;
        submitLabel?: string;
    };
    renderActions?: (submit: ReactNode, busy: boolean) => ReactNode;
    className?: string;
    translate?: (text: string) => string;
}
type Submission<Answer> = Presentation & {
    validate?: (answer: Answer) => string | undefined;
    onSubmit: (answer: Answer, requestKey: string) => void | Promise<void>;
};
type ChoiceFields<Value extends string> = {
    custom?: false;
    options: ReadonlyArray<AgentQuestionOption<Value>>;
    renderOption?: (option: AgentQuestionOption<Value>, selected: boolean) => ReactNode;
};
export type SingleQuestionProps<Value extends string = string> = Submission<Value> & ChoiceFields<Value> & {
    multiple?: false;
    value: Value | null;
    onChange: (next: Value) => void;
};
export type MultipleQuestionProps<Value extends string = string> = Submission<Array<Value>> & ChoiceFields<Value> & {
    multiple: true;
    value: ReadonlyArray<Value>;
    onChange: (next: Array<Value>) => void;
    min?: number;
    max?: number;
};
export type CustomQuestionProps<Answer> = Submission<Answer> & {
    custom: true;
    value: Answer;
    onChange: (next: Answer) => void;
    renderAnswer: (props: {
        value: Answer;
        onChange: (next: Answer) => void;
        disabled: boolean;
        error: string | undefined;
    }) => ReactNode;
};
export type AgentQuestionProps<Value extends string = string, Answer = unknown> = SingleQuestionProps<Value> | MultipleQuestionProps<Value> | CustomQuestionProps<Answer>;
export declare function AgentQuestion<const Value extends string>(props: SingleQuestionProps<Value>): ReactElement;
export declare function AgentQuestion<const Value extends string>(props: MultipleQuestionProps<Value>): ReactElement;
export declare function AgentQuestion<Answer>(props: CustomQuestionProps<Answer>): ReactElement;
export declare function AgentQuestion<Value extends string, Answer>(props: AgentQuestionProps<Value, Answer>): ReactElement;
export {};

import { type ReactNode } from 'react';
/** Keep this draft with the queue owner. Suspend automatic dispatch while it is non-null. */
export interface QueueDraft {
    id: string;
    original: string;
    text: string;
}
export interface QueueAction {
    id: 'up' | 'down' | 'edit' | 'run' | 'remove';
    label: string;
    icon: ReactNode;
    disabled: boolean;
    run: () => void;
}
export interface AgentQueueProps<T> {
    items: ReadonlyArray<T>;
    getId: (item: T) => string;
    getText: (item: T) => string;
    onReorder?: (items: Array<T>) => void;
    onRemove?: (item: T) => void;
    onRunNow?: (item: T) => void;
    editor?: {
        draft: QueueDraft | null;
        onChange: (draft: QueueDraft | null) => void;
        /** Replace this item and clear the draft together after a successful edit. */
        onSave: (item: T, draft: QueueDraft) => void;
    };
    pending?: boolean;
    title?: ReactNode;
    actions?: ReactNode;
    renderItem?: (item: T, text: ReactNode) => ReactNode;
    /** Use the buttons as supplied, or map the same bound actions to a custom menu. */
    renderActions?: (item: T, controls: ReactNode, actions: ReadonlyArray<QueueAction>) => ReactNode;
    empty?: ReactNode;
    className?: string;
    translate?: (label: string) => string;
}
export declare function AgentQueue<T>({ items, getId, getText, onRemove, onReorder, onRunNow, editor, pending, title, actions, renderItem, renderActions, empty, className, translate: t, }: AgentQueueProps<T>): string | number | bigint | boolean | import("react").JSX.Element | Iterable<ReactNode> | Promise<string | number | bigint | boolean | Iterable<ReactNode> | import("react").ReactElement<unknown, string | import("react").JSXElementConstructor<any>> | import("react").ReactPortal | null | undefined> | null;

import { type ComponentProps, type ReactNode } from 'react';
import { Button } from '@kit/ui/button';
export type AgentTaskStatus = 'queued' | 'running' | 'paused' | 'waiting' | 'completed' | 'failed' | 'cancelled';
export type AgentTaskFilter = 'all' | 'active' | 'attention' | 'finished';
export interface AgentTaskProgress {
    /** Omit value if the total work is unknown. */
    value?: number;
    max?: number;
    label?: string;
}
export interface AgentTaskAction<K extends string = string> {
    id: K;
    label: string;
    icon?: ReactNode;
    disabled?: boolean;
    variant?: ComponentProps<typeof Button>['variant'];
    render?: ComponentProps<typeof Button>['render'];
}
export interface AgentTaskRow<T> {
    item: T;
    id: string;
    label: string;
    status: AgentTaskStatus;
    active: boolean;
    attention: boolean;
    pending: boolean;
}
type Translate = (text: string) => string;
export interface AgentTasksProps<T, K extends string = string> {
    /** Items are a projection in display order. Counts and filters apply to this projection only. */
    items: ReadonlyArray<T>;
    getId: (item: T) => string;
    getLabel: (item: T) => string;
    getStatus: (item: T) => AgentTaskStatus;
    getStatusLabel?: (item: T) => string;
    getProgress?: (item: T) => AgentTaskProgress | null | undefined;
    getAttention?: (item: T) => boolean;
    getPending?: (item: T) => boolean;
    active?: string | null;
    onSelect?: (id: string) => void;
    getActions?: (item: T) => ReadonlyArray<AgentTaskAction<K>>;
    /** The caller owns pending state, persistence and recovery independently per task. */
    onAction?: (item: T, id: K) => void;
    showFilters?: boolean;
    filters?: ReadonlyArray<AgentTaskFilter>;
    filter?: AgentTaskFilter;
    defaultFilter?: AgentTaskFilter;
    onFilterChange?: (filter: AgentTaskFilter) => void;
    compact?: boolean;
    label?: string;
    empty?: ReactNode;
    className?: string;
    translate?: Translate;
    renderIcon?: (row: AgentTaskRow<T>) => ReactNode;
    renderMeta?: (row: AgentTaskRow<T>) => ReactNode;
    /** Render each supplied control once. Keep actions beside the selection button. */
    renderRow?: (row: AgentTaskRow<T> & {
        content: ReactNode;
        actions: ReactNode;
    }) => ReactNode;
    renderDetail?: (row: AgentTaskRow<T>) => ReactNode;
}
export declare function matchesAgentTask(status: AgentTaskStatus, filter: AgentTaskFilter, attention?: boolean): boolean;
export declare function AgentTaskIndicator({ status, label, compact, className, }: {
    status: AgentTaskStatus;
    label?: string;
    compact?: boolean;
    className?: string;
}): import("react").JSX.Element;
export declare function AgentTaskActions<K extends string>({ actions, onAction, pending, label, className, }: {
    actions: ReadonlyArray<AgentTaskAction<K>>;
    onAction: (id: K) => void;
    pending?: boolean;
    label: string;
    className?: string;
}): import("react").JSX.Element | null;
export declare function AgentTasks<T, K extends string = string>(props: AgentTasksProps<T, K>): import("react").JSX.Element;
export {};

import { type ComponentProps, type ReactNode } from 'react';
import { Button } from '@kit/ui/button';
type Translate = (label: string) => string;
export interface ResearchSource {
    id: string;
    title: string;
    revision: string;
    text: string;
    origin?: string;
}
/** Authorize the quotation as well as the document before sending these fields to a client. */
export interface SourceQuote {
    sourceId: string;
    revision: string;
    text: string;
    /** UTF-16 offset in the exact source revision. */
    start: number;
}
/** When a quote occurs more than once, the caller must identify its occurrence explicitly. */
export declare function quoteSource(source: ResearchSource, text: string, start?: number): SourceQuote;
export type CitationResolution = {
    status: 'current' | 'relocated';
    start: number;
    end: number;
} | {
    status: 'missing' | 'ambiguous' | 'unavailable' | 'invalid';
};
/** Never trust an old position after the source has changed, even if it still matches. */
export declare function resolveCitation(source: ResearchSource | undefined, quote: SourceQuote): CitationResolution;
export interface CitationProps<T extends ResearchSource = ResearchSource> {
    source: T;
    quote: SourceQuote;
    onInspect: (source: T, quote: SourceQuote) => void;
    children?: ReactNode;
    label?: string;
    active?: boolean;
    trigger?: ComponentProps<typeof Button>['render'];
    className?: string;
    translate?: Translate;
}
export declare function Citation<T extends ResearchSource>({ source, quote, onInspect, children, label, active, trigger, className, translate: t, }: CitationProps<T>): import("react").JSX.Element;
export interface EvidencePanelProps<T extends ResearchSource = ResearchSource> {
    source: T;
    quote?: SourceQuote;
    onClose?: () => void;
    actions?: ReactNode;
    /** Wrap or replace the highlighted source body. Status and recovery stay mounted. */
    renderBody?: (props: {
        source: T;
        resolution: CitationResolution | null;
        content: ReactNode;
    }) => ReactNode;
    className?: string;
    translate?: Translate;
}
export declare function EvidencePanel<T extends ResearchSource>({ source, quote, onClose, actions, renderBody, className, translate: t, }: EvidencePanelProps<T>): import("react").JSX.Element;
export interface SourceContextProps<T extends ResearchSource = ResearchSource> {
    sources: ReadonlyArray<T>;
    selectedIds: ReadonlyArray<string>;
    onSelectionChange?: (ids: Array<string>) => void;
    onInspect?: (source: T) => void;
    getDisabled?: (source: T) => boolean;
    activeId?: string | null;
    disabled?: boolean;
    label?: string;
    empty?: ReactNode;
    className?: string;
    renderSource?: (props: {
        source: T;
        selected: boolean;
        active: boolean;
        content: ReactNode;
    }) => ReactNode;
    translate?: Translate;
}
export declare function SourceContext<T extends ResearchSource>({ sources, selectedIds, onSelectionChange, onInspect, getDisabled, activeId, disabled, label, empty, className, renderSource, translate: t, }: SourceContextProps<T>): import("react").JSX.Element;
export {};

import { type ReactNode } from 'react';
type Translate = (text: string) => string;
export interface CheckpointRequest<T> {
    /** The immutable revision selected for restoration. */
    revision: T;
    /** The exact current version the user saw when opening confirmation. */
    head: T;
}
export interface CheckpointActionProps<T> extends CheckpointRequest<T> {
    getId: (revision: T) => string;
    getLabel: (revision: T) => string;
    onRestore: (request: CheckpointRequest<T>) => void | Promise<void>;
    /** Include actor, access revision and resource identity. */
    scopeKey?: string;
    disabled?: boolean;
    translate?: Translate;
    renderConfirmation?: (request: CheckpointRequest<T>) => ReactNode;
}
/** Capture both versions before confirming. An app must compare them again on the server. */
export declare function CheckpointAction<T>(props: CheckpointActionProps<T>): import("react").JSX.Element;
export interface RevisionHistoryProps<T> {
    /** Newest first. Every ID must identify a unique, immutable version. */
    items: ReadonlyArray<T>;
    selectedId: string;
    getId: (item: T) => string;
    getLabel: (item: T) => string;
    getDetail?: (item: T) => ReactNode;
    onSelect: (item: T) => void;
    onRestore?: CheckpointActionProps<T>['onRestore'];
    scopeKey?: string;
    disabled?: boolean;
    actions?: ReactNode;
    className?: string;
    label?: string;
    translate?: Translate;
    renderItem?: (item: T, controls: {
        selected: boolean;
        latest: boolean;
        content: ReactNode;
    }) => ReactNode;
}
export declare function RevisionHistory<T>({ items, selectedId, getId, getLabel, getDetail, onSelect, onRestore, scopeKey, disabled, actions, className, label, translate: t, renderItem, }: RevisionHistoryProps<T>): import("react").JSX.Element;
export interface RevisionComparisonProps<T> {
    before: T;
    after: T;
    renderRevision: (item: T, side: 'before' | 'after') => ReactNode;
    renderHeading?: (item: T, side: 'before' | 'after') => ReactNode;
    className?: string;
}
export declare function RevisionComparison<T>({ before, after, renderRevision, renderHeading, className, }: RevisionComparisonProps<T>): import("react").JSX.Element;
export {};
```
