# @kit/forms

Generated with pnpm api-report.

```ts
export * from './renderer';
export * from './conversational';

import type { FormSession, FormSessionOptions, FormRenderField } from '@makerkit/forms-client';
import { type AnswerValue, type Issue, type IssueMessages } from '@makerkit/forms-core';
import { type Definition, type CustomFields, type Answers, type ContextValues } from '@makerkit/forms-core';
import type { ReactNode } from 'react';
export { isFormattedValue, normalizeDecimal, isRecord, isWellFormedText, isLookupId, isFieldId, isScalarAnswer, parseSelection, parseLookupIds, createCustomFields, parseCustomAnswer, defineFieldRule, projectHiddenFields, validateContext, readHiddenFields, requiresServerContext, isRepeatItemId, parseRepeatItems, parseRepeatEdits, getRepeatItemFields, projectRespondentDefinition, validateDefinition, moveDefinitionStep, moveDefinitionLayoutNode, moveDefinitionField, inspectDefinitionDependencies, removeDefinitionNode, copyDefinitionStep, compareDefinitions, renameDefinitionId, listAttachmentReferences, lookupParameters, listLookupReferences, defineForm, formatIssue, listFields, validateCheckpointAnswers, validateAnswers, validateFinalAnswers, evaluateFinalResult, evaluatePrivateScores, evaluateProgress, applyStudioCommands, createDraftPlanner, checkBodyLimit, createFormsLimits, analyzeDefinition, exportFormTemplate, importFormTemplate, exportAnswerSchema, parseFormPrefill, compileFormText, collectFormMessages, localizeForm, MAX_FIELDS, MAX_TEXT_LENGTH, CustomFieldConfigurationError, MAX_CONTEXT_FIELDS, MAX_REPEAT_ITEMS, MAX_ANSWER_SLOTS, MAX_REPEAT_NODES, MAX_REPEAT_DEPTH, InvalidFormDefinitionError, FORMS_LIMITS, DEFAULT_MAX_BODY_BYTES, InvalidFormsLimitError, domainFields, surveyFields, questions, type AnswerCheck, type AnswerEvaluationOptions, type AnswerFor, type AnswerSchema, type AnswerValue, type Answers, type AnswersFor, type AttachmentField, type AttachmentReference, type BooleanField, type Branch, type BranchTrace, type CalculatedDecimalField, type CalculatedField, type CheckTrace, type Checked, type CheckpointAnswers, type CheckpointEvaluation, type ChoiceField, type ChoiceOption, type ChronologicalField, type Condition, type ConditionReference, type ConditionalChoiceOption, type ContextField, type ContextFor, type ContextValues, type CopiedDefinitionStep, type CopyDefinitionStepOptions, type CustomAnswer, type CustomField, type CustomFieldExtension, type CustomFields, type DecimalField, type DecimalFormat, type DecimalFormula, type DecimalRounding, type Definition, type DefinitionAnalysis, type DefinitionAnalysisOptions, type DefinitionChange, type DefinitionDependency, type DefinitionMetrics, type DefinitionNodeKind, type DefinitionNodeLocation, type DefinitionWarning, type DraftPlan, type Field, type FieldAnswer, type FieldPredicate, type FieldType, type FinalAnswers, type FinalEvaluation, type FlatDefinition, type FlowDefinition, type FlowField, type FormMessages, type FormTemplate, type FormText, type FormTextPart, type FormTextValues, type FormattedField, type FormsLimits, type Formula, type Issue, type IssueMessages, type JsonValue, type LayoutNode, type LimitViolation, type LookupBinding, type LookupField, type LookupReference, type LookupSource, type MoveDefinitionFieldOptions, type MoveDefinitionLayoutNodeOptions, type MoveDefinitionStepOptions, type MultiChoiceField, type MultiLookupField, type NumberField, type Outcome, type PrivateOutcomeRule, type PrivateScores, type Progress, type ProgressOptions, type ProgressStep, type RatingField, type RemoveDefinitionNodeResult, type RenamedDefinition, type RepeatChildField, type RepeatCount, type RepeatField, type RepeatItem, type RepeatItemProgress, type RepeatStatistic, type RepeatSum, type RepeatUniqueKey, type ScalarAnswer, type ScalarAnswers, type Score, type SpendAnswerBudget, type Step, type StepCheck, type StudioCommand, type StudioFieldAddress, type StudioFieldScope, type TextField, type UnknownFieldReference, type UnresolvedBranch, type UnresolvedConditionInput, type WritableFieldIdFor, } from '@makerkit/forms-core';
export { answerToken, plainLabel, recalled, recallParts, type RecallPart, } from './labels';
export { createFormSession, createFetchFormTransport, createFetchCollectorClient, createFormJourney, startFormAutosave, inspectFormAnswers, projectFormStep, type FormSession, type FormTransport, type FormSessionOptions, type FormRenderField, } from '@makerkit/forms-client';
export declare const surveyExtensions: CustomFields;
export type Publication = NonNullable<FormSessionOptions['publication']>;
export type UploadAdapter = {
    accept?: string;
    maxBytes?: number;
    upload: (file: File, signal: AbortSignal, progress: (percent: number) => void) => Promise<string>;
    display?: (id: string) => ReactNode;
};
export type FieldControl = FormRenderField & {
    id: string;
    disabled: boolean;
    describedBy: string;
    onChange: (value: AnswerValue | undefined) => void;
};
export type FieldOptions = {
    appearance?: Readonly<Record<string, Appearance>>;
    renderControl?: (control: FieldControl) => ReactNode;
    renderAsset?: (assetId: string, alt: string) => ReactNode;
    upload?: UploadAdapter;
    /** Players for hosted video. Direct .mp4 and .webm files need none. */
    renderVideo?: (source: string, alt: string) => ReactNode;
    messages?: IssueMessages;
};
export type FieldStyle = {
    labelSize?: number;
    labelWeight?: number;
    radius?: number;
    height?: number;
};
type PaintValues = {
    fill?: string;
    color?: string;
    border?: string;
    line?: number;
    radius?: number;
    height?: number;
    size?: number;
    weight?: number;
    padding?: number;
};
export type ControlPaint = PaintValues & {
    tablet?: PaintValues;
    mobile?: PaintValues;
};
export declare function devicePaint(p: ControlPaint, size: import('./blocks').FormSize): {
    fill?: string;
    color?: string;
    border?: string;
    line?: number;
    radius?: number;
    height?: number;
    size?: number;
    weight?: number;
    padding?: number;
};
export type ControlSkin = Partial<Record<'base' | 'hover' | 'focus' | 'selected' | 'error' | 'disabled', ControlPaint>>;
export type Appearance = {
    skin?: ControlSkin;
    choices?: Record<string, ControlSkin>;
    tabletLayout?: {
        choiceLayout?: 'auto' | 'stack' | 'row';
        reverse?: boolean;
    };
    mobileLayout?: {
        choiceLayout?: 'auto' | 'stack' | 'row';
        reverse?: boolean;
    };
    choiceLayout?: 'auto' | 'stack' | 'row';
    help?: ControlPaint;
    label?: ControlPaint;
    reverse?: boolean;
    style?: FieldStyle;
    mobile?: FieldStyle;
    description?: string;
    placeholder?: string;
    /** Continue, or submit, once a tap answers this question. Only where it is the
     * last one on its page and nothing else is left to answer. */
    advance?: boolean;
    variant?: 'long' | 'telephone' | 'dropdown' | 'buttons' | 'scale' | 'stars' | 'emoji' | 'cards';
};
export type ConversationMedia = {
    /** `none` shows no media even when the whole conversation has some. */
    art?: 'none' | 'horizon' | 'coast' | 'ember' | 'image' | 'video';
    source?: string;
    alt?: string;
    /** From 672 px. Smaller screens use `mobile.side`, on top by default. */
    side?: 'left' | 'right' | 'top' | 'inline' | 'background';
    fit?: 'cover' | 'contain';
    focalX?: number;
    focalY?: number;
    /** Crops towards the focal point. 1 to 4. */
    zoom?: number;
    /** -100 to 100. Negative values darken, for text on a background. */
    brightness?: number;
    /** Tint used for the veil instead of black or white. */
    overlay?: string;
    mobile?: {
        side?: 'top' | 'inline' | 'background' | 'none';
        fit?: 'cover' | 'contain';
        focalX?: number;
        focalY?: number;
        zoom?: number;
    };
};
export type ConversationStyle = {
    align?: 'start' | 'center';
    navigation?: 'solid' | 'outline' | 'wide';
    background?: string;
    color?: string;
};
export type ConversationScreen = ConversationMedia & ConversationStyle & {
    title?: string;
    description?: string;
    action?: string;
};
export type ConversationDesign = {
    enabled?: boolean;
    /** Media and style every screen inherits unless it sets its own. */
    defaults?: ConversationMedia & ConversationStyle;
    welcome?: ConversationScreen;
    /** Keyed by field ID, or `step:<id>` for a page without questions. */
    questions?: Record<string, ConversationScreen>;
    ending?: ConversationScreen;
    outcomes?: Record<string, ConversationScreen>;
    transition?: 'none' | 'fade' | 'slide';
    navigation?: 'solid' | 'outline' | 'wide';
    progress?: 'bar' | 'counter' | 'none';
};
export type Theme = {
    conversation?: ConversationDesign;
    styles?: import('./blocks').FormStyles;
    button?: ControlSkin;
    nextLabel?: string;
    submitLabel?: string;
    fullButton?: boolean;
    cover?: 'none' | 'horizon' | 'coast' | 'ember';
    accent?: 'indigo' | 'forest' | 'ink' | 'ocean' | 'rose' | 'amber';
    font?: 'serif' | 'sans';
    spacing?: 'compact' | 'roomy';
    width?: 'narrow' | 'wide';
    center?: boolean;
    round?: boolean;
    numbered?: boolean;
    hideProgress?: boolean;
    background?: 'muted' | 'card';
};
export declare const themes: {
    readonly classic: {};
    readonly journal: {
        readonly font: 'serif';
        readonly accent: 'forest';
        readonly spacing: 'roomy';
        readonly width: 'narrow';
    };
    readonly studio: {
        readonly round: true;
        readonly accent: 'indigo';
        readonly numbered: true;
        readonly background: 'muted';
    };
};
export declare function fieldKey(path: ReadonlyArray<string>): string;
export declare function controlId(prefix: string, path: ReadonlyArray<string>): string;
export declare function ids(value: unknown): Array<string>;
export declare function move<T>(values: ReadonlyArray<T>, from: number, to: number): T[];
/** Nothing is stored in a preview, so its receipt has no number to show. */
export declare const PREVIEW = "preview";
export declare function createPreviewSession(definition: Definition, customFields?: CustomFields, ...[answers, context]: [answers?: Answers, context?: ContextValues]): {
    session: FormSession<Definition>;
    publication: {
        ref: {
            id: string;
            revisionId: string;
        };
        definition: Definition;
    };
    customFields: CustomFields;
};
/** Words a problem for the respondent. An app's own message always wins. */
export declare function answerProblem(issue: Issue, type?: string, messages?: IssueMessages): string;
export * from './advance';
export * from './blocks';
export * from './journey';

export * from './appearance';
export * from './controls';
export * from './conversation';
export * from './respondent';
export * from './embed';
export * from './frame';
export * from './surface';

export { ConversationalForm } from './respondent';

import { type FormRenderField } from './model';
import type { FieldControl } from './model';
export { type FieldContext, ChoiceCards, RatingInput, RankingInput, MatrixInput, FormAttachment, } from './field-options';
import { type FieldContext } from './field-options';
export type { UploadAdapter, FieldControl, FieldOptions } from './model';
export declare function RepeatGroup({ control: c, context, }: {
    control: FieldControl;
    context: FieldContext;
}): import("react").JSX.Element;
/** An optional answer that cannot be taken back in the control itself. */
export declare function clearable({ field, value, required }: FormRenderField): boolean;
/** Sits in the gap below what it belongs to, so nothing moves under the
 * pointer that just picked an answer. */
export declare function ClearAnswer({ clear, disabled, }: {
    clear: () => void;
    disabled: boolean;
}): import("react").JSX.Element;
export declare function FormFieldRenderer({ node, context, number, }: {
    node: FormRenderField;
    context: FieldContext;
    number?: number;
}): import("react").JSX.Element;

export type { RendererProps } from './renderer-props';
import type { RendererProps } from './renderer-props';
export { FormDraftIndicator, FormErrorSummary, FormCompletion, } from './form-feedback';
export { ConversationEnding } from './response-content';
export declare function FormRenderer(props: RendererProps): import("react").JSX.Element;
export declare function FormWizard(props: RendererProps): import("react").JSX.Element;
export declare function ConversationalForm(props: RendererProps): import("react").JSX.Element;

import type { Theme, Appearance } from './model';
/** Older forms keep four settings in `style` and `mobile`. They read as paint
 * here, so there is one value to show and to write. Where a form has both, the
 * older one wins, as it always did for respondents. */
export declare function readAppearance(stored: Appearance): Appearance;
export declare const accents: {
    ink: string;
    indigo: string;
    ocean: string;
    forest: string;
    rose: string;
    amber: string;
};
export declare function paper(theme: Theme): string;
export declare function ink(theme: Theme): React.CSSProperties;
export declare const FormCover: import("react").MemoExoticComponent<({ cover, }: {
    cover: Theme['cover'];
}) => import("react").JSX.Element | null>;

import type { LayoutNode } from '@makerkit/forms-core';
export type FormBlockStyle = {
    columns?: number;
    tracks?: Array<number>;
    span?: number;
    start?: number;
    rowSpan?: number;
    self?: 'auto' | 'start' | 'center' | 'end' | 'stretch';
    justifySelf?: 'auto' | 'start' | 'center' | 'end' | 'stretch';
    grow?: number;
    minHeight?: number;
    order?: number;
    hidden?: boolean;
    source?: string;
    fit?: 'contain' | 'cover';
    x?: number;
    y?: number;
    z?: number;
    columnGap?: number;
    rowGap?: number;
    flow?: 'grid' | 'row' | 'stack';
    wrap?: boolean;
    justify?: 'start' | 'center' | 'end' | 'space-between';
    width?: 'fill' | 'auto' | 'px' | '%';
    widthValue?: number;
    minWidth?: number;
    maxWidth?: number;
    margin?: number;
    sides?: Partial<Record<'top' | 'right' | 'bottom' | 'left', number>>;
    margins?: Partial<Record<'top' | 'right' | 'bottom' | 'left', number>>;
    edges?: Partial<Record<'top' | 'right' | 'bottom' | 'left', number>>;
    line?: number;
    stroke?: string;
    dash?: 'solid' | 'dashed' | 'dotted';
    shadow?: 'none' | 'soft' | 'deep';
    family?: 'sans' | 'serif' | 'mono';
    weight?: number;
    leading?: number;
    tracking?: number;
    gradient?: string;
    angle?: number;
    background?: string;
    focalX?: number;
    focalY?: number;
    ratio?: number;
    align?: 'start' | 'center' | 'end' | 'stretch';
    gap?: number;
    padding?: number;
    radius?: number;
    border?: boolean;
    fill?: string;
    height?: number;
    color?: string;
    size?: number;
    textAlign?: 'left' | 'center' | 'right';
};
export type FormLayoutBlock = {
    id: string;
    kind: 'slot' | 'group' | 'divider' | 'spacer' | 'image';
    name?: string;
    field?: string;
    children?: Array<FormLayoutBlock>;
    src?: string;
    alt?: string;
    fit?: 'contain' | 'cover';
    style?: FormBlockStyle;
    tablet?: FormBlockStyle;
    mobile?: FormBlockStyle;
    rich?: import('@kit/editor/model').EditorDocument;
    token?: string;
    locked?: boolean;
    component?: string;
    /** Linked sections: the block this one matches in every copy. */
    part?: string;
    /** Linked sections: settings this copy keeps to itself. */
    overrides?: Array<string>;
    /** Groups only. A conversation shows the questions inside on one screen, with
     * this design. Every other renderer ignores it. */
    screen?: import('./model').ConversationScreen;
};
export type FormLayouts = Record<string, Array<FormLayoutBlock>>;
export declare function flattenBlocks(nodes: Array<FormLayoutBlock>): Array<FormLayoutBlock>;
/** How deep an editor may nest groups and columns. Saved content is always read
 * in full: a reader never drops what an older or newer editor wrote. */
export declare const FORM_LAYOUT_DEPTH = 32;
/** True when the group shows columns at any size. */
export declare function isColumns(block: FormLayoutBlock, styles?: FormStyles): boolean;
/** A group that stacks its children, and can therefore be a column. */
export declare function isStack(block: FormLayoutBlock, styles?: FormStyles): boolean;
/**
 * Columns are the children of a group that shows more than one column at any
 * size, so each child has to be a container. Wraps the others without changing
 * how they render. Safe to run on every read: IDs are derived, untouched
 * branches keep their identity and a second run changes nothing. Hosts can run
 * it once over saved layouts to migrate them.
 */
export declare function normalizeColumns(roots: Array<FormLayoutBlock>, styles?: FormStyles): Array<FormLayoutBlock>;
export declare function bindBlocks(layout: ReadonlyArray<LayoutNode>, saved?: Array<FormLayoutBlock>, styles?: FormStyles): {
    roots: FormLayoutBlock[];
    index: Map<string, number>;
};
export declare function imageSource(value: string | undefined): string | undefined;
export type FormStyles = Record<string, Pick<FormLayoutBlock, 'style' | 'mobile' | 'tablet'>>;
export type FormSize = 'desktop' | 'tablet' | 'mobile';
export declare function columnWeights(s: FormBlockStyle): number[];
export declare function blockStyle(block: FormLayoutBlock, size: FormSize, tokens?: FormStyles): FormBlockStyle;
/** Bind once against the authored page, then prune against the SDK projection.
 * A decoration belongs to its next slot or the last slot at the end of a step. */
export declare function projectedBlocks(layout: ReadonlyArray<LayoutNode>, saved: Array<FormLayoutBlock> | undefined, ...[page, screen, styles]: [
    page: ReadonlyArray<{
        type: 'field';
        field: {
            id: string;
        };
    } | Exclude<LayoutNode, {
        type: 'field';
    }>>,
    screen?: boolean,
    styles?: FormStyles
]): {
    roots: FormLayoutBlock[];
    index: Map<string, number>;
};

import { type CSSProperties, type ReactNode } from 'react';
import { type FormBlockStyle, type FormLayoutBlock as Block } from './blocks';
/** The one translation from a block's design to CSS. The respondent form, the
 * canvas and drag previews all use it. */
export declare function blockBox(s: FormBlockStyle, group: boolean, columns: number): CSSProperties;
export declare function BlockFrame({ block, children, editor, }: {
    block: Block;
    children?: ReactNode;
    editor?: React.HTMLAttributes<HTMLDivElement>;
}): import("react").JSX.Element;
export type BlockDecoration = {
    block: Block;
    parent: string | null;
    next: Block | undefined;
    depth: number;
    horizontal: boolean;
    content: ReactNode;
};
export declare function FormBlockTree({ roots, index, render, decorate, outline, }: {
    outline?: boolean | undefined;
    roots: Array<Block>;
    index: Map<string, number>;
    render: (i: number, block: Block) => ReactNode;
    decorate?: (value: BlockDecoration) => ReactNode;
}): import("react").JSX.Element;

import { type ReactNode, type CSSProperties } from 'react';
import type { FormLayoutBlock as Block, FormSize, FormStyles } from './blocks';
import { type Theme, type ControlSkin, type ControlPaint } from './model';
export declare const SurfaceContext: import("react").Context<{
    size: FormSize;
    styles?: FormStyles | undefined;
}>;
export declare function FormSurface({ theme, children, conversation, }: {
    theme: Theme;
    children: ReactNode;
    /** A conversation keeps its lines short on a screen of any size. */
    conversation?: 'reading' | 'wide' | undefined;
}): import("react").JSX.Element;
export declare function useFormSize(): FormSize;
export declare const copyClass: (type: 'heading' | 'paragraph') => "text-[clamp(1.5rem,5cqi,2.125rem)] leading-tight font-semibold tracking-[-.04em] text-balance [&_:is(h1,h2,h3,h4,h5,h6)]:font-[number:inherit]! [&_:is(h1,h2,h3,h4,h5,h6)]:leading-[inherit]! [&_:is(h1,h2,h3,h4,h5,h6)]:tracking-[inherit]! [&_h1]:text-[1.2em]! [&_h2]:text-[1em]! [&_h3]:text-[.75em]! [&_:is(h4,h5,h6)]:text-[.65em]!" | "text-muted-foreground text-sm leading-relaxed whitespace-pre-line";
export declare function FormCopy({ block, type, text, recall, }: {
    block: Block;
    type: 'heading' | 'paragraph';
    text: string;
    recall?: (value: string) => string;
}): import("react").JSX.Element;
export declare function hex(input?: string): string | undefined;
export declare function paintStyle(paint: ControlPaint | undefined, size: FormSize): CSSProperties;
export declare function Paint({ skin, children, part, preview, }: {
    skin?: ControlSkin | undefined;
    children: ReactNode;
    part?: 'input' | 'option' | 'action';
    preview?: keyof ControlSkin | undefined;
}): import("react").JSX.Element;

import type { ReactNode } from 'react';
export declare function FormEmbed({ mode, title, children, }: {
    title: string;
    mode?: 'inline' | 'page' | 'sheet' | 'dialog' | 'popover';
    children: ReactNode;
}): import("react").JSX.Element;

import type { Definition, Step } from '@makerkit/forms-core';
import { type FormLayoutBlock, type FormLayouts } from './blocks';
import type { ConversationDesign, ConversationMedia, ConversationScreen } from './model';
/** One screen of a conversation, planned from the page and its layout. */
export type ConversationStep = {
    /** The first question, or `step:<id>` for a page with only text. */
    id: string;
    step: string;
    fields: Array<string>;
    /** Everything shown, in reading order: text and questions. */
    blocks: Array<FormLayoutBlock>;
    /** The marked group, when an author put several questions together. */
    group?: FormLayoutBlock;
    last: boolean;
};
/** Text belongs to the question that follows it. A marked group keeps all of
 * its own text, and text after the last question stays on the last screen. */
export declare function planConversationStep(step: Pick<Step, 'id' | 'fields' | 'layout'>, saved: Array<FormLayoutBlock> | undefined): Array<ConversationStep>;
export declare function planConversation(definition: Definition, layouts?: FormLayouts): Array<ConversationStep>;
/** Questions answered together, in the shape a Stack journey expects. */
export declare function conversationGroups(plan: ReadonlyArray<ConversationStep>): string[][];
/** Questions an author placed side by side need more room than a single one. */
export declare function screenWidth(screen: ConversationStep | undefined): "reading" | "wide";
export declare function screenDesign(screen: ConversationStep, design: ConversationDesign | undefined): ConversationScreen | undefined;
/** The ending a form has until the author adds others, also once it has an
 * outcome of its own. */
export declare const plainEnding = "ending";
/** Every ending has its own design. None borrows another one's words. */
export declare function endingDesign(design: ConversationDesign | undefined, outcome: string | undefined): ConversationScreen | undefined;
export declare function mediaOf(screen?: ConversationMedia): ConversationMedia;
export declare function withoutMedia<T extends ConversationMedia>(screen: T): Omit<T, keyof ConversationMedia>;
/** Media is inherited as a whole, so an image never gets another one's crop. */
export declare function resolveScreen(design: ConversationDesign | undefined, screen: ConversationScreen | undefined): ConversationScreen | undefined;
/** The media respondents can see, or undefined when it is off or unsafe. */
export declare function visibleMedia(screen: ConversationScreen | undefined): {
    art: "coast" | "ember" | "horizon" | "image" | "video";
    source: string;
    alt?: string;
    side?: 'left' | 'right' | 'top' | 'inline' | 'background';
    fit?: 'cover' | 'contain';
    focalX?: number;
    focalY?: number;
    zoom?: number;
    brightness?: number;
    overlay?: string;
    mobile?: {
        side?: 'top' | 'inline' | 'background' | 'none';
        fit?: 'cover' | 'contain';
        focalX?: number;
        focalY?: number;
        zoom?: number;
    };
} | undefined;
export declare function veil(screen: ConversationMedia): number;
/** Whether text on this media should be light. */
export declare function lightText(screen: ConversationMedia): boolean;

import { type KeyboardEvent, type ReactNode } from 'react';
import type { ConversationScreen, Theme } from './model';
export { ConversationFrame } from './conversation-frame';
export declare const conversationTitle = "text-[clamp(1.75rem,6cqi,2.5rem)] leading-[1.12] font-semibold tracking-[-.03em] text-balance wrap-anywhere";
export declare const conversationText = "text-muted-foreground max-w-prose text-base leading-relaxed whitespace-pre-wrap wrap-anywhere in-[.text-center]:mx-auto";
/** The welcome screen. Studio passes editable text into the same slots. */
export declare function ConversationIntro({ theme, title, description, action, }: {
    theme: Theme;
    title: ReactNode;
    description?: ReactNode;
    action: ReactNode;
}): import("react").JSX.Element;
export declare function ConversationOutro({ theme, title, description, receipt, }: {
    theme: Theme;
    title: ReactNode;
    description?: ReactNode;
    receipt?: ReactNode;
}): import("react").JSX.Element;
export declare function FormProgress({ position, total, }: {
    position: number;
    total: number;
}): import("react").JSX.Element;
export declare function ConversationProgress({ theme, position, total, }: {
    theme: Theme;
    position: number;
    total: number;
}): import("react").JSX.Element | null;
/** Class and variant shared by the respondent's button and the editable one. */
/** A theme picks its color for the text on it. The usual hover fades the color
 * and can leave the text too faint to read. */
export declare const steadyHover = " hover:bg-primary hover:ring-3 hover:ring-primary/25";
export declare function conversationButton(theme: Theme, screen: ConversationScreen | undefined): {
    variant: "default" | "outline";
    className: string;
};
export declare function ConversationAction({ theme, screen, children, ...props }: {
    theme: Theme;
    screen: ConversationScreen | undefined;
    children: ReactNode;
    type?: 'button' | 'submit';
    disabled?: boolean;
    onClick?: () => void;
}): import("react").JSX.Element;
/** The way on stays in view when a question is taller than the window, unless
 * it would take a quarter of it. Whatever is behind it is covered completely, and
 * an answer that is used always comes out from under it. */
export declare function ConversationActions({ children }: {
    children: ReactNode;
}): import("react").JSX.Element;
/** Says how the keyboard goes on, where there is one. In a long answer Enter
 * starts a new line. */
export declare function ConversationHint({ long }: {
    long: boolean;
}): import("react").JSX.Element;
export declare function conversationKeys(e: KeyboardEvent<HTMLElement>, go: {
    next: () => void;
    back: () => void;
}): void;

import type { Appearance, Field, FlowField } from './model';
/** Whether one tap gives the whole answer. Consent has to be read first. */
export declare function answersInOneTap(field: Field | FlowField, look?: Pick<Appearance, 'variant'>): boolean;
export declare const continuesOnAnswer: (field: Field | FlowField, look?: Pick<Appearance, 'variant' | 'advance'>) => boolean;
/** The questions of a page are one required tap, so its button only shows to
 * somebody who comes back to the answer. */
export declare function continuesByTap(fields: ReadonlyArray<Field | FlowField>, look: (field: Field | FlowField) => Appearance | undefined): boolean;

import { type ReactNode } from 'react';
import { type ConversationDesign, type ConversationScreen, type FieldOptions, type Theme } from './model';
export declare function ConversationFrame({ screen, transition, identity, position, children, theme, renderVideo, tools, front, progress, }: {
    screen?: ConversationScreen | undefined;
    transition?: ConversationDesign['transition'];
    identity: string;
    /** Its place in the conversation, so going back moves the other way. */
    position?: number;
    children: ReactNode;
    theme?: Theme | undefined;
    renderVideo?: FieldOptions['renderVideo'];
    /** Authoring controls inside the media, or above the whole screen. */
    tools?: ReactNode;
    front?: ReactNode;
    /** Stays put along the top edge while screens change. */
    progress?: ReactNode;
}): string | number | bigint | boolean | import("react").JSX.Element | Iterable<ReactNode> | Promise<string | number | bigint | boolean | Iterable<ReactNode> | import("react").ReactElement<unknown, string | import("react").JSXElementConstructor<any>> | import("react").ReactPortal | null | undefined> | null | undefined;

import { type ReactNode } from 'react';
import { type ChoiceOption, type Appearance, type Issue, type FormSession } from './model';
import type { UploadAdapter, FieldControl, FieldOptions } from './model';
export type FieldContext = FieldOptions & {
    prefix: string;
    issues: ReadonlyArray<Issue>;
    session: Pick<FormSession, 'setAnswerAt' | 'editRepeat'> | null;
    editing?: {
        label: ReactNode;
        help?: ReactNode;
        answer: (control: ReactNode) => ReactNode;
        preview?: keyof import('./model').ControlSkin;
        optionPreview?: {
            id: string;
            state: keyof import('./model').ControlSkin;
        };
        option?: (o: ChoiceOption) => ReactNode;
    };
    /** One question at a time, in larger type with keys printed on choices. */
    conversation?: 'large' | 'medium';
    /** The question on this page that continues once it is answered. */
    advances?: string | undefined;
    disabled: boolean;
    busy?: (id: string, pending: boolean) => void;
    label?: (label: string) => string;
};
export declare function KeyHint({ value }: {
    value: string;
}): import("react").JSX.Element;
export declare const scheme = "[color-scheme:var(--control-scheme,inherit)] dark:[color-scheme:var(--control-scheme,dark)]";
export declare function ChoiceCards({ keys, control: c, asset, style, option, preview, }: {
    /** Print the letter that picks each choice. */
    keys?: boolean;
    preview?: {
        id: string;
        state: keyof import('./model').ControlSkin;
    } | undefined;
    style?: Appearance;
    option?: ((o: ChoiceOption) => ReactNode) | undefined;
    control: FieldControl;
    asset?: FieldOptions['renderAsset'];
}): import("react").JSX.Element;
export declare function RatingInput({ control: c, min, max, variant, }: {
    control: FieldControl;
    min?: number;
    max: number;
    variant?: Appearance['variant'];
}): import("react").JSX.Element;
export declare function RankingInput({ control: c, options, count, }: {
    control: FieldControl;
    options: ReadonlyArray<ChoiceOption>;
    count?: number;
}): import("react").JSX.Element;
export declare function MatrixInput({ control: c, rows, columns, }: {
    control: FieldControl;
    rows: ReadonlyArray<ChoiceOption>;
    columns: ReadonlyArray<ChoiceOption>;
}): import("react").JSX.Element;
export declare function FormAttachment({ control: c, adapter, busy, }: {
    control: FieldControl;
    adapter: UploadAdapter;
    busy?: FieldContext['busy'];
}): import("react").JSX.Element;

import type { Receipt } from '@makerkit/forms';
import type { FormSessionSnapshot } from '@makerkit/forms-client';
import type { FieldOptions } from './controls';
import { type Issue } from './model';
export declare function FormDraftIndicator({ state, translate: t, }: {
    state: FormSessionSnapshot;
    translate?: (label: string) => string;
}): import("react").JSX.Element;
export declare function FormErrorSummary({ issues, focus, messages, field, }: {
    issues: ReadonlyArray<Issue>;
    focus: (issue: Issue) => void;
    /** The question an issue belongs to, so every entry says where to go. */
    field?: (issue: Issue) => {
        label: string;
        type: string;
    } | undefined;
    messages?: FieldOptions['messages'];
}): import("react").JSX.Element | null;
export declare function FormCompletion({ receipt, label, }: {
    receipt?: Receipt | undefined;
    label?: string | undefined;
}): import("react").JSX.Element;

import { type Definition } from '@makerkit/forms-core';
export type RecallPart = {
    type: 'text';
    text: string;
}
/** `raw` is what the document stores. Offsets into the text count it. */
 | {
    type: 'answer';
    id: string;
    fallback: string;
    raw: string;
};
export declare const answerToken: (id: string, fallback?: string) => string;
export declare function recallParts(text: string): Array<RecallPart>;
/** The questions whose answers this text shows. */
export declare const recalled: (text: string) => string[];
/**
 * Text with the name of every question it shows, for authors and reviewers.
 * It never holds an answer, so a redacted one cannot appear in a title.
 */
export declare function plainLabel(definition: Definition, text: string, depth?: number): string;

import type { Receipt, Submission } from '@makerkit/forms';
import type { FormJourneyEvent } from '@makerkit/forms-client';
import type { ReactNode } from 'react';
import type { FormLayouts } from './blocks';
import type { FieldOptions } from './controls';
import type { FormSession, CustomFields, Publication, Theme } from './model';
export type RendererProps = FieldOptions & {
    session: Omit<FormSession, 'setAnswer' | 'clearAnswer'>;
    publication: Publication;
    customFields?: CustomFields;
    mode?: 'standard' | 'wizard' | 'conversation';
    server?: boolean;
    groups?: ReadonlyArray<ReadonlyArray<string>>;
    welcome?: ReactNode;
    header?: ReactNode;
    footer?: ReactNode;
    theme?: Theme;
    layouts?: FormLayouts;
    disabled?: boolean;
    readOnly?: boolean;
    saveDraft?: boolean;
    autosaveMs?: number;
    latest?: () => Promise<Submission>;
    onRecovery?: (session: Omit<FormSession, 'setAnswer' | 'clearAnswer'>) => Promise<void>;
    confirm?: () => Promise<string | null>;
    onComplete?: (receipt: Receipt) => void;
    completion?: (receipt: Receipt | undefined) => ReactNode;
    onActivity?: (event: FormJourneyEvent) => void;
    submitLabel?: string;
    translate?: (label: string) => string;
    /** Open a conversation on this question, once earlier answers allow it. */
    startAt?: string | undefined;
    /** Focus the first answer once a conversation has loaded. Off by default, so
     * a form embedded in a page never takes the focus from it. */
    autoFocus?: boolean;
};

import type { FormJourneySnapshot } from '@makerkit/forms-client';
import type { ReactNode, Ref } from 'react';
import type { FieldOptions } from './controls';
import { type ConversationStep, type Answers, type AnswerValue, type FormRenderField, type CustomFields, type Publication, type Theme } from './model';
export declare function currentField(node: FormRenderField, answers: Answers): FormRenderField;
/** Nothing was answered yet. `false` is an answer. */
export declare const isBlank: (value: AnswerValue | undefined) => boolean;
export declare function screenNodes(definition: Publication['definition'], planned: ConversationStep | undefined, current: NonNullable<FormJourneySnapshot['current']>): readonly import("@makerkit/forms-client").FormRenderNode[];
/** Answers inside the words around the questions, before the first one and
 * after the last. One that is hidden, skipped or no longer known leaves the
 * author's own fallback. */
export declare function withAnswers({ definition, answers, customFields, text, }: {
    definition: Publication['definition'];
    answers: Answers;
    customFields: CustomFields | undefined;
    text: string;
}): string;
/** The final screen, also used to play an ending directly from Studio. */
export declare function ConversationEnding({ theme, outcome, label, receipt, recall, renderVideo, ref, }: {
    ref?: Ref<HTMLDivElement>;
    theme: Theme;
    /** Puts answers into the title and the text. */
    recall?: (text: string) => string;
    outcome?: string | undefined;
    label?: string | undefined;
    receipt?: ReactNode;
    renderVideo?: FieldOptions['renderVideo'];
}): import("react").JSX.Element;
```
