# @kit/form-studio

Generated with pnpm api-report.

```ts
export * from './model';
export * from './builder';
export * from './rules';
export * from './contracts';
export * from './document';
export { FormOutline } from './outline';
export { FormFieldPalette } from './palette';
export { FormBlock } from './question';
export { FormCanvas } from './canvas';
export * from './inspector';
export * from './simulation';
export * from './publication';

import { type StudioFieldAddress, type StudioFieldScope, type AuthoringDraft, type StudioCommand } from '@makerkit/forms-client/authoring';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { type Step, type Branch, type FlowField, type FlowDefinition, type Condition, type CustomFields, type Appearance, type Theme } from '@kit/forms/model';
export { title } from './labels';
export { createStudioScenarios, prepareStudioPublication, setStudioFixtureAnswer, listStudioRuleOperands, createStudioRuleClause, inspectStudioRoutes, inspectStudioFallthroughChanges, inspectStudioDefinition, studioFieldsAt, studioLayoutOf, planStudioPlacement, locateStudioDiagnostic, inspectStudioFieldRemoval, inspectStudioFieldDecisions, createAuthoringDraft, previewStudioDefinition, previewStudioFinalization, listStudioConditionSources, type AuthoringSnapshot, type AuthoringCandidate, type AuthoringEditResult, type AuthoringRemote, type AuthoringReconcileResult, type AuthoringDraft, type AuthoringDraftOptions, type StudioPreviewOptions, type StudioConditionSource, type StudioCommand, type StudioCutover, type StudioDiagnosticTarget, type StudioFallthroughChange, type StudioFieldAddress, type StudioFieldDecision, type StudioFieldScope, type StudioIdentityChange, type StudioOutlineField, type StudioOutlineStep, type StudioPlacement, type StudioPlacementResult, type StudioPlacementSource, type StudioReference, type StudioRoutePage, type StudioRuleOperand, type StudioRuleOperator, type StudioScenario, type StudioScenarios, type StudioScenariosOptions, type StudioScenariosSnapshot, applyStudioCommands, compareDefinitions, inspectDefinitionDependencies, } from '@makerkit/forms-client/authoring';
export * from './templates';
export { createStudioDocument, documentPage, planDocumentEdit, type StudioDocument, } from './studio-document';
export type { FlowField, FlowDefinition, Step, Branch, Condition, } from '@kit/forms/model';
export type Selection = StudioFieldScope & {
    fieldId?: string;
};
export type Tool = {
    name: string;
    command: string;
    create: (id: string) => FlowField;
};
export type Presentation = {
    layouts?: import('@kit/forms/model').FormLayouts;
    theme: Theme;
    appearance: Record<string, Appearance>;
};
export type Layout = {
    positions: Record<string, {
        x: number;
        y: number;
    }>;
    viewport?: {
        x: number;
        y: number;
        zoom: number;
    };
};
/** The panes share the active editor session, drag surface and selection. */
export type DesignLayout = (parts: {
    studio: Studio;
    surface: RefObject<HTMLElement | null>;
    /** Spread on the pane container to keep responsive tracks and outline resizing. */
    gridProps: {
        className: string;
        style: CSSProperties | undefined;
    };
    outline: ReactNode;
    canvas: ReactNode;
    inspector: ReactNode;
}, defaults: ReactNode) => ReactNode;
export type Studio = {
    /** The session. Read `store.get()` when acting outside a render. */
    store: import('./store').StudioStore;
    /** Apply a planned edit as one undo step and report why it was refused. */
    commit: (edit: import('./contracts').DocumentEdit, options?: {
        version?: number;
        linked?: boolean;
    }) => boolean;
    media?: import('./contracts').MediaAdapter;
    /** Switch modes, keeping the selection. Absent outside FormBuilder. */
    go?: (view: import('./contracts').StudioView) => void;
    draft: AuthoringDraft;
    definition: FlowDefinition;
    extensions: CustomFields;
    selection: Selection;
    step: Step;
    tools: Array<Tool>;
    samples?: import('@kit/forms/model').FieldOptions;
    isolated?: string | undefined;
    isolate?: (id?: string) => void;
    block?: string | undefined;
    focusBlock?: (id: string) => void;
    layer?: 'input' | 'label' | 'help' | 'action' | `choice:${string}` | number | null;
    select: (selection: Selection, layer?: Studio['layer']) => void;
    apply: (commands: ReadonlyArray<StudioCommand>, next?: Selection, ...options: [version?: number, presentation?: Presentation, typing?: string]) => boolean;
    report: (message: string) => void;
    edit: () => void;
    logic?: () => void;
    action?: () => void;
    presentation: Presentation;
    style: (p: Presentation) => void;
    renderNode?: (step: Step) => ReactNode;
};
export declare function uid(prefix?: string): string;
export declare function newPage(id?: string, name?: string): Step;
export declare function replaceStep(d: FlowDefinition, step: Step): Array<StudioCommand>;
export declare function restoreSteps(d: FlowDefinition, next: FlowDefinition): Array<StudioCommand>;
export declare function convertQuestion(field: FlowField, tool: Tool): FlowField | undefined;
export declare function turnInto(s: Studio, target: StudioFieldAddress, ...[field, tool, version]: [field: FlowField, tool: Tool, version?: number]): boolean;
export declare function typeChange(d: FlowDefinition, target: StudioFieldAddress, field: FlowField): Array<StudioCommand>;
export declare function reviewEdit(d: FlowDefinition, commands: ReadonlyArray<StudioCommand>, extensions: CustomFields): {
    readonly ok: false;
    readonly issues: readonly import("@makerkit/forms-core").Issue[];
} | {
    ok: true;
    value: FlowDefinition;
    changes: readonly import("@makerkit/forms-client/authoring").StudioFallthroughChange[];
};
export declare function routeEdit(d: FlowDefinition, from: string, ...[to, index]: [to: Branch['to'], index?: number]): Array<StudioCommand>;
export declare const operators: {
    equals: string;
    present: string;
    empty: string;
    includes: string;
    lt: string;
    gt: string;
    lte: string;
    gte: string;
};
export declare function describe(d: FlowDefinition, c: Condition): string;

import type { EditableRef, PublishedRef, PublishDefinitionInput } from '@makerkit/forms';
import { type ReactNode } from 'react';
import type { FieldOptions } from '@kit/forms';
import type { CustomFields } from '@kit/forms/model';
import type { MediaAdapter, StudioView } from './contracts';
import type { AuthoringDraft, AuthoringCandidate, AuthoringRemote, Studio, StudioCommand, Presentation, Layout, Tool, FlowDefinition } from './model';
import { type Revision } from './publication';
export { FormTemplates } from './form-templates';
export declare const FormLogicBuilder: import("react").LazyExoticComponent<typeof import("./logic").default>;
export type BuilderProps = {
    scope: string;
    /** The mode the studio opens in. */
    initialView?: StudioView;
    name?: string;
    /** Lets the author rename the form in the header. */
    onRename?: (name: string) => void;
    draft: AuthoringDraft;
    extensions?: CustomFields;
    customTools?: Array<Tool>;
    sampleFields?: FieldOptions;
    /** Upload or pick images and video. Authors can always paste a URL. */
    media?: MediaAdapter;
    presentation?: Presentation;
    onPresentation?: (value: Presentation) => void;
    layout?: Layout;
    onLayout?: (layout: Layout) => void;
    /** Replace or wrap the Design view inside the active editor providers. */
    renderDesign?: import('./model').DesignLayout;
    /** Localize the mode switcher, status and header controls. */
    translate?: (label: string) => string;
    renderNode?: Studio['renderNode'];
    saveOutcomes?: (candidate: AuthoringCandidate, definition: FlowDefinition) => Promise<AuthoringRemote>;
    save?: (candidate: AuthoringCandidate, presentation: Presentation) => Promise<EditableRef>;
    load?: () => Promise<AuthoringRemote & {
        presentation?: Presentation;
    }>;
    autosaveMs?: number;
    revisions?: ReadonlyArray<Revision>;
    publish?: (input: PublishDefinitionInput, presentation: Presentation) => Promise<{
        editable: EditableRef;
        published: PublishedRef;
    }>;
    suggest?: (candidate: AuthoringCandidate, prompt: string) => Promise<ReadonlyArray<StudioCommand>>;
    children?: ReactNode;
};
export declare function FormBuilder(props: BuilderProps): import("react").JSX.Element;

import type { DesignLayout, Studio } from './model';
export declare function DocumentEditor({ writing, ...props }: {
    studio: Studio;
    renderDesign?: DesignLayout | undefined;
    manage?: () => void;
    writing?: boolean;
}): import("react").JSX.Element;

import type { ConditionalChoiceOption } from '@kit/forms/model';
import { type Studio, type FlowField, type StudioFieldAddress } from './model';
export declare function FormPageEditor({ studio: s, showTitle, }: {
    studio: Studio;
    showTitle?: boolean;
}): import("react").JSX.Element;
export declare function ChoiceEditor({ options, change, rename, references, }: {
    options: ReadonlyArray<ConditionalChoiceOption>;
    change: (options: ReadonlyArray<ConditionalChoiceOption>) => void;
    /** Names of what uses a choice. It cannot be removed until they change. */
    references?: (index: number) => Array<string>;
    rename: (from: string, to: string) => void;
}): import("react").JSX.Element;
export declare function FormFieldInspector(props: {
    studio: Studio;
    field: FlowField;
    target: StudioFieldAddress;
}): import("react").JSX.Element;

import { type Condition, type Studio, type Selection } from './model';
export { ConditionEditor } from './condition-editor';
/** A branch the author is still writing. It is not part of the form, so it
 * leads nobody anywhere, until it says when and where. Leaving drops it. */
export declare function BranchDraft({ studio: s, location, question, choices, to: first, word, done, cancel, }: {
    studio: Studio;
    location: Selection;
    question?: string | undefined;
    choices: ReadonlyArray<{
        value: string;
        label: string;
    }>;
    to?: string | undefined;
    word: string;
    done: (when: Condition, to: string) => void;
    cancel: () => void;
}): import("react").JSX.Element;
export declare function FormRouteEditor({ studio: s, selected, draft, settled, }: {
    studio: Studio;
    selected?: number | undefined;
    /** Start a branch, for example one drawn on the graph to a destination. */
    draft?: {
        to: string;
    } | undefined;
    settled?: (index?: number) => void;
}): import("react").JSX.Element;

import type { FieldOptions } from '@kit/forms';
import { type Layout, type Studio, type StudioScenarios } from './model';
export type GraphProps = {
    studio: Studio;
    scenarios: StudioScenarios;
    fields: FieldOptions;
    layout: Layout;
    onLayout: (value: Layout) => void;
    readOnly?: boolean;
};
export default function FormLogicBuilder(props: GraphProps): import("react").JSX.Element;

import { type FieldOptions } from '@kit/forms';
import { type Studio, type StudioScenarios } from './model';
export { ConversationDesigner } from './journey';
export { FormPreview } from './preview';
export declare function useScenario(s: Studio, scenarios: StudioScenarios): {
    snapshot: import("@makerkit/forms-client/authoring").StudioScenariosSnapshot;
    current: import("@makerkit/forms-client/authoring").StudioScenario;
    progress: import("@makerkit/forms-core").Progress | undefined;
};
export declare function FormSimulator({ studio: s, scenarios, fields, }: {
    studio: Studio;
    scenarios: StudioScenarios;
    fields: FieldOptions;
}): import("react").JSX.Element;
export declare function FormThemeEditor({ studio: s }: {
    studio: Studio;
}): import("react").JSX.Element;

import { type StudioCommand } from '@makerkit/forms-client/authoring';
import { type CustomFields, type FormLayoutBlock as Block, type FlowDefinition, type FlowField, type Step, type Appearance } from '@kit/forms/model';
import type { Presentation } from './model';
export { answerText, type FieldLink, fieldLinks, cloneField, impossibleVisibility, } from './document-fields';
type Styles = Presentation['theme']['styles'];
declare function indexPage(step: Step, blocks: Array<Block> | undefined, styles: Styles): {
    step: Step;
    layout: readonly import("@makerkit/forms-core").LayoutNode[];
    roots: Block[];
    index: Map<string, number>;
    all: Block[];
    byId: Map<string, Block>;
    at: Map<number, Block>;
    fields: Map<string, FlowField>;
};
type Page = ReturnType<typeof indexPage>;
export declare function documentPage(step: Step, presentation: Presentation): Page;
export type StudioDocument = {
    definition: FlowDefinition;
    presentation: Presentation;
};
export declare function createStudioDocument(definition: FlowDefinition, presentation: Presentation): StudioDocument;
export declare function remapAnswers(value: unknown, ids: ReadonlyMap<string, string>): void;
export declare function pathOf(key: string): Array<string> | undefined;
export declare function mapAppearance(source: Record<string, Appearance>, target: Record<string, Appearance>, { from, to, copy }: {
    from: Array<string>;
    to: Array<string>;
    copy: boolean;
}): void;
export declare function planDocumentEdit(doc: StudioDocument, commands: ReadonlyArray<StudioCommand>, ...[extensions, provided]: [
    extensions?: CustomFields,
    provided?: Presentation
]): {
    readonly ok: false;
    readonly issues: readonly import("@makerkit/forms-core").Issue[];
} | {
    ok: false;
    issues: {
        reason: string;
        code: string;
        path: string[];
    }[];
    value?: never;
    commands?: never;
} | {
    issues?: never;
    ok: true;
    value: StudioDocument;
    commands: readonly StudioCommand[];
};

import { type CustomFields, type FlowDefinition, type FlowField } from '@kit/forms/model';
import type { Tool, Presentation } from './model';
export declare function field(id: string, label: string, type?: FlowField['type']): FlowField;
export declare function tools(options?: {
    upload?: boolean;
    lookup?: boolean;
    custom?: Array<Tool>;
}): Array<Tool>;
export declare const lead: FlowDefinition;
export declare const vendor: FlowDefinition;
export declare const quote: FlowDefinition;
export declare const survey: FlowDefinition;
export declare const workshop: FlowDefinition;
export declare const workshopDesign: Presentation;
export declare const templates: Record<string, FlowDefinition>;
export declare function instantiate(definition: FlowDefinition, extensions?: CustomFields): {
    editable: {
        id: string;
        version: number;
    };
    published: null;
    definition: FlowDefinition;
    extensions: CustomFields;
};

import { type AuthoringRemote, type Studio, type FlowDefinition, type AuthoringCandidate, type StudioCutover } from './model';
export type { Revision } from './revision-preview';
import { type Revision } from './revision-preview';
/** Mistakes show while editing. Everything else can wait for publishing: a new
 * ending has no branch yet, and saying so at once only gets in the way. */
export declare function FormValidationPanel({ studio: s, warnings, }: {
    studio: Studio;
    warnings?: boolean;
}): import("react").JSX.Element | null;
export declare function Differences({ studio: s, before, after, }: {
    studio: Studio;
    before: FlowDefinition;
    after: FlowDefinition;
}): import("react").JSX.Element;
export declare function FormPublicationReview({ studio: s, candidate, previous, confirm, pending, name, }: {
    studio: Studio;
    name?: string | undefined;
    candidate: AuthoringCandidate;
    previous: Revision | undefined;
    confirm: (policy: StudioCutover) => void;
    pending: boolean;
}): import("react").JSX.Element;
export declare function FormVersionHistory({ studio: s, revisions, close, }: {
    studio: Studio;
    revisions: ReadonlyArray<Revision>;
    close: () => void;
}): import("react").JSX.Element;
export declare function OutcomeEditor({ studio: s, save, close, }: {
    studio: Studio;
    save: (candidate: AuthoringCandidate, definition: FlowDefinition) => Promise<AuthoringRemote>;
    close: () => void;
}): import("react").JSX.Element;

import type { FormSize } from '@kit/forms/model';
import type { Presentation, StudioCommand } from './model';
import type { StudioDocument } from './studio-document';
/** Block IDs are unique within a page, not across the form. */
export type BlockRef = {
    page: string;
    id: string;
};
/** An editable or stylable part of a block. Plain prose blocks only have text. */
export type Part = 'text' | 'label' | 'help' | 'input' | 'placeholder' | `choice:${string}`;
/** Fields nested in a repeat are addressed below the block that holds it. */
export type FieldPath = readonly [string, ...Array<string>];
/** `offset` counts characters of the rendered text of that part. */
export type TextPoint = BlockRef & {
    part: Part;
    offset: number;
    field?: FieldPath;
};
/** Journey screens that have no block in the document. */
export type ScreenId = 'welcome' | 'ending' | `outcome:${string}`;
/**
 * The only selection. Exactly one of these is current, so two rings can never
 * compete: a caret and a selected block are different states, not two layers.
 */
export type DocumentSelection = 
/** Nothing inside the page is selected. `action` is the page's button. */
{
    type: 'page';
    page: string;
    part?: 'action';
    /** The question that opens the Journey screen this button belongs to. */
    screen?: string;
    /** The caret in that part, while its text is being edited. */
    offset?: number;
}
/** A caret when both points match, otherwise a range across any blocks. */
 | {
    type: 'text';
    anchor: TextPoint;
    focus: TextPoint;
}
/** Whole blocks, containers included, in document order. */
 | {
    type: 'blocks';
    blocks: readonly [BlockRef, ...Array<BlockRef>];
    /** Where a Shift extension started. */
    anchor?: BlockRef;
    /** The inspected part, only with a single block. */
    part?: Part;
    field?: FieldPath;
} | {
    type: 'screen';
    screen: ScreenId;
    part?: 'title' | 'text' | 'action';
    /** Where a selected range starts. Omit for a caret. */
    anchor?: number;
    offset?: number;
};
/** A position between siblings, before anything has been changed. */
export type Destination = {
    page: string;
    /** The container, or null for the page itself. */
    parent: string | null;
    /** The sibling to precede. Omit to append. */
    before?: string;
    /** Place next to a sibling, creating columns or adding one to its grid. */
    beside?: {
        id: string;
        side: 'left' | 'right';
    };
    /** Reorder peers at one size only. Reading order and other sizes stay put. */
    visual?: {
        size: FormSize;
        after?: string;
    };
};
/**
 * A planned change. Structural commands return one without touching the draft,
 * so a drag preview and the committed drop come from the same calculation.
 */
export type DocumentEdit = {
    commands: ReadonlyArray<StudioCommand>;
    /** The matching design. Omit to derive it from the commands alone. */
    presentation?: Presentation;
    /** Where the author continues. Omit to keep the current selection. */
    selection?: DocumentSelection | ((after: StudioDocument) => DocumentSelection);
    /** The selection undo returns to, if the surface already moved the caret. */
    from?: DocumentSelection;
    /** Consecutive edits with the same key within a pause undo together. */
    typing?: string;
};
export type EditPlan = {
    ok: true;
    edit: DocumentEdit;
    /** The moved or inserted top-level blocks, with their final IDs. */
    placed?: ReadonlyArray<BlockRef>;
    /** Settings that cannot come along, in words. Ask before committing. */
    loses?: ReadonlyArray<string>;
}
/** `unchanged` is a drop onto itself: ignore it silently. */
 | {
    ok: false;
    reason: string;
    unchanged?: boolean;
};
/** What an undo step or a mode switch returns the author to. */
export type EditingContext = {
    selection: DocumentSelection;
    /** The first visible block and its distance from the top of the surface. */
    scroll?: BlockRef & {
        offset: number;
    };
};
export declare function pageOf(selection: DocumentSelection): string | undefined;
/** The single block an inspector or a toolbar follows. */
export declare function focusOf(selection: DocumentSelection): BlockRef | undefined;
/** Only whole-block selections draw a ring. */
export declare function selectedIds(selection: DocumentSelection, page: string): ReadonlyArray<string>;
export declare function caret(point: TextPoint): DocumentSelection;
export declare function blocks(page: string, ids: ReadonlyArray<string>): DocumentSelection;
/** The host's own storage or asset library. Both parts are optional. */
export type MediaAdapter = {
    accept?: string;
    maxBytes?: number;
    upload?: (file: File, signal: AbortSignal, progress: (percent: number) => void) => Promise<string>;
    select?: () => Promise<{
        source: string;
        alt?: string;
    } | undefined>;
};
export type StudioView = 'writing' | 'design' | 'journey' | 'logic' | 'preview';

import { type AuthoringDraft, type StudioCommand } from '@makerkit/forms-client/authoring';
import type { CustomFields, FlowDefinition } from '@kit/forms/model';
import type { DocumentEdit, DocumentSelection, EditingContext } from './contracts';
import { type Presentation } from './model';
import { type Issues } from './refusal';
export type StudioState = {
    definition: FlowDefinition;
    presentation: Presentation;
    selection: DocumentSelection;
    /** Rises when code, not the author's pointer, moved the selection. A surface
     * answers a new number by placing the DOM caret and revealing the block. */
    focus: number;
    /** Set with `focus` when undo or a mode switch also restores the scroll. */
    scroll?: EditingContext['scroll'];
    version: number;
    canUndo: boolean;
    canRedo: boolean;
};
export type CommitResult = 
/** `notice` tells the author about a consequence they may not have seen. */
{
    ok: true;
    notice?: string;
}
/** `issues` is set when the definition itself refused the edit. */
 | {
    ok: false;
    reason: string;
    issues?: Issues;
};
export type StudioStoreOptions = {
    draft: AuthoringDraft;
    presentation: Presentation;
    extensions: CustomFields;
    onPresentation?: (value: Presentation) => void;
};
export type StudioStore = ReturnType<typeof createStudioStore>;
export declare function createStudioStore(options: StudioStoreOptions): {
    get: () => StudioState;
    subscribe: (listener: () => void) => () => undefined;
    commit: (edit: DocumentEdit, { version, linked }?: {
        version?: number;
        linked?: boolean;
    }) => CommitResult;
    /** Whether an edit would be accepted now. A drag asks before it offers. */
    check(edit: DocumentEdit): CommitResult;
    undo: () => boolean;
    redo: () => boolean;
    /** Move the selection. Pass `reveal` when the DOM has to follow. */
    select(selection: DocumentSelection, reveal?: boolean): void;
    /** Host-supplied design, for example after loading a remote revision. */
    adopt(presentation: Presentation): void;
    /** Surfaces that batch keystrokes register how to write what is pending. */
    writer(write: () => void): () => void;
    /** Write pending keystrokes before planning any other edit. */
    flush: () => void;
    /** The mounted surface describes its scroll position for undo. */
    surface(read: () => EditingContext['scroll']): () => void;
    /** Scroll positions per surface, kept outside React so scrolling is free. */
    scroll: Map<string, import("./contracts").BlockRef & {
        offset: number;
    }>;
};
/** Rewrite only the pages that differ, so one keystroke stays one page. */
export declare function restoreCommands(from: FlowDefinition, to: FlowDefinition): Array<StudioCommand>;

import { type Studio, type StudioFieldScope } from './model';
export declare function Fields({ studio: s, scope, }: {
    studio: Studio;
    scope: StudioFieldScope;
}): import("react").JSX.Element;
export declare function FormCanvas({ studio: s }: {
    studio: Studio;
}): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { type Studio, type StudioFieldAddress, type FlowField } from './model';
export declare function FormBlock({ studio: s, field: f, target, order, nested: children, }: {
    studio: Studio;
    field: FlowField;
    target: StudioFieldAddress;
    order: Array<string>;
    /** The questions of a repeat group, drawn below it. */
    nested?: ReactNode;
}): import("react").JSX.Element;

import { type RefObject } from 'react';
import { type Studio } from './model';
/** Every page and block of the form. Small enough to scan, and the exact place
 * to reach a block that is hidden, nested deeply or under another one. */
export declare function FormOutline({ studio: s, surface, done, }: {
    studio: Studio;
    surface: RefObject<HTMLElement | null>;
    /** Something was chosen. A sheet makes way for the canvas. */
    done?: () => void;
}): import("react").JSX.Element;
export declare function Navigator({ studio: s, manage, close, }: {
    studio: Studio;
    manage?: (() => void) | undefined;
    close: () => void;
}): import("react").JSX.Element;

import { type Tool, type Studio, type StudioPlacement } from './model';
export declare function paletteItem(s: Studio, t: Tool, destination: StudioPlacement): void | boolean;
/** Click to add after the selection, or drag to an exact place. */
export declare function FormFieldPalette({ studio: s, done, }: {
    studio: Studio;
    done?: () => void;
}): import("react").JSX.Element;
export declare function FieldMenu({ studio: s, destination, last, page, }: {
    studio: Studio;
    destination: StudioPlacement;
    last?: boolean;
    page?: number;
}): import("react").JSX.Element;

import { type Condition, type Studio, type Selection } from './model';
export declare function ConditionEditor({ studio: s, location, condition, label, question, open, onChange, }: {
    studio: Studio;
    location: Selection;
    condition: Condition | undefined;
    label: string;
    /** Where a new rule starts. Otherwise at the first question. */
    question?: string | undefined;
    /** Start with the rule open, for one that was just asked for. */
    open?: boolean;
    onChange: (value: Condition | undefined) => void;
}): import("react").JSX.Element;

import type { DocumentSelection } from './contracts';
import { type Presentation, type FlowDefinition } from './model';
export declare function FormTemplates({ onCreate, choices, }: {
    onCreate: (definition: FlowDefinition, presentation?: Presentation) => void;
    choices?: Record<string, FlowDefinition>;
}): import("react").JSX.Element;
/** A form without a name of its own goes by the title at its top. */
export declare function formName(d: FlowDefinition, { theme }: Presentation): string;
/** A new form has one title nobody has written. Typing or pasting over it is
 * the first thing an author does, so it starts selected. */
export declare function newTitle(d: FlowDefinition): DocumentSelection | undefined;
export declare function FormName({ translate: t, name, rename, }: {
    name: string;
    translate: (label: string) => string;
    rename?: (name: string) => void;
}): import("react").JSX.Element;

import type { MediaAdapter } from './contracts';
import { type SaveEndings } from './journey-panel';
import type { Studio, StudioScenario } from './model';
/** The conversation as respondents see it, edited in place. */
export declare function ConversationDesigner({ studio: s, scenario, media, endings, }: {
    studio: Studio;
    scenario?: StudioScenario;
    media?: MediaAdapter | undefined;
    /** Endings live outside draft history, so the app saves them. */
    endings?: SaveEndings | undefined;
}): import("react").JSX.Element;

import { type FlowDefinition } from '@kit/forms/model';
export { answerToken, plainLabel, recalled, recallParts, type RecallPart, } from '@kit/forms/model';
/** What an author calls a page: its heading, or else its first question. */
export declare function title(step: FlowDefinition['steps'][number], d?: FlowDefinition): string;

import { type FieldOptions } from '@kit/forms';
import { type JourneyScreen } from './journey-model';
import type { Studio, StudioScenario } from './model';
type Size = 'Desktop' | 'Tablet' | 'Mobile';
export declare function FormPreview({ studio: s, fields, scenario, }: {
    studio: Studio;
    fields: FieldOptions;
    scenario: StudioScenario;
}): import("react").JSX.Element;
/** Try the journey from one screen without leaving the editor behind it. */
export declare function JourneyPlayer({ studio: s, fields, scenario, screen, size: initial, close, }: {
    studio: Studio;
    fields: FieldOptions;
    scenario: Pick<StudioScenario, 'answers' | 'context'>;
    screen: JourneyScreen;
    size: Size;
    close: () => void;
}): import("react").JSX.Element;
export {};

import { type Studio, type FlowDefinition, type Presentation } from './model';
export type Revision = {
    id: string;
    definition: FlowDefinition;
    presentation?: Presentation;
};
export declare function DesignComparison({ studio: s, revision: r, }: {
    studio: Studio;
    revision: Revision;
}): import("react").JSX.Element;
export declare function publicationChecks(s: Studio): string[];
```
