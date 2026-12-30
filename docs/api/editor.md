# @kit/editor

Generated with pnpm api-report.

```ts
export * from './types';
export type { EditorDocument, ComposerValue, AttachmentReference, EntityReference, Asset, } from './model';
export { RichTextEditor, Composer } from './lazy';
export { CharacterCount } from './count';

import type { AnyLexicalExtensionArgument, CreateEditorArgs, LexicalEditor } from 'lexical';
import type { ReactNode, ComponentType, CSSProperties } from 'react';
import type { EditorDocument, ComposerValue, EntityReference, Asset, AttachmentReference, DocumentPolicy } from './model';
export type Translate = (label: string) => string;
export interface Suggestion extends Omit<EntityReference, 'trigger'> {
    description?: string;
    icon?: ReactNode;
    disabled?: boolean;
}
export interface SuggestionResults {
    items: ReadonlyArray<Suggestion>;
    status: 'loading' | 'error' | 'ready' | 'more';
    retry?: () => void;
    more?: boolean;
    loadMore?: () => void;
}
export interface MentionSource {
    trigger?: string;
    debounce?: number;
    search?: (query: string, signal: AbortSignal) => Promise<ReadonlyArray<Suggestion>>;
    /** A stable hook, for example an adapter over useEntitySearch. */
    useResults?: (query: string, enabled: boolean) => SuggestionResults;
}
export interface EditorCommand {
    id: string;
    label: string;
    icon?: ReactNode;
    description?: string;
    keywords?: Array<string>;
    group?: string;
    disabled?: boolean;
    onSelect: (editor: LexicalEditor) => void;
}
export type SuggestionContext = {
    trigger: string;
    query: string;
} & ({
    kind: 'command';
    item: EditorCommand;
} | {
    kind: 'mention';
    item: Suggestion;
});
export interface UploadContext {
    signal: AbortSignal;
    progress: (percent: number) => void;
}
export interface ImageOptions {
    upload?: (file: File, context: UploadContext) => Promise<string>;
    pick?: () => Promise<Asset | null>;
    resolve: (asset: Asset) => string | null;
    abandon?: (id: string) => void;
}
export interface FileDraft {
    key: string;
    file?: File;
    reference?: AttachmentReference;
    progress?: number;
    error?: string;
}
export interface AttachmentOptions {
    upload: (file: File, context: UploadContext) => Promise<string>;
    accept?: Array<string>;
    maxFiles?: number;
    maxBytes?: number;
    /** Reject a new selection before it reaches the tray or upload. */
    validateFile?: (file: File, selected: ReadonlyArray<FileDraft>) => string | undefined;
    deferred?: boolean;
    value?: Array<FileDraft>;
    onChange?: (files: Array<FileDraft>) => void;
    abandon?: (reference: AttachmentReference) => void;
    renderItem?: (file: FileDraft, actions: ReactNode) => ReactNode;
}
export interface EditorActions {
    editor: LexicalEditor;
    insertText: (text: string) => void;
    openLink: () => void;
}
export interface RichTextEditorProps extends DocumentPolicy {
    preset?: 'compact' | 'document';
    toolbar?: 'fixed' | 'floating' | 'both' | 'none' | ComponentType<EditorActions>;
    scopeKey?: string;
    resetKey?: string | number;
    value?: EditorDocument;
    defaultValue?: EditorDocument;
    onChange?: (value: EditorDocument) => void;
    onDirtyChange?: (dirty: boolean) => void;
    onReady?: (editor: LexicalEditor) => void;
    name?: string;
    id?: string;
    label?: string;
    placeholder?: string;
    describedBy?: string | undefined;
    error?: string | undefined;
    disabled?: boolean | undefined;
    readOnly?: boolean;
    autoFocus?: boolean;
    className?: string;
    minHeight?: CSSProperties['minHeight'];
    maxHeight?: CSSProperties['maxHeight'];
    maxLength?: number;
    count?: (value: EditorDocument) => number;
    warningAt?: number;
    showCount?: boolean;
    mentions?: MentionSource | ReadonlyArray<MentionSource>;
    pasteMention?: (ref: EntityReference) => EntityReference | null;
    commands?: ReadonlyArray<EditorCommand>;
    /** Select or reorder the built-in slash commands, before application commands. */
    configureBlockCommands?: (defaults: ReadonlyArray<EditorCommand>) => ReadonlyArray<EditorCommand>;
    /** Return undefined for the default label, group and keyword search. */
    matchesCommand?: (command: EditorCommand, query: string) => boolean | undefined;
    /** Replace option contents. Null omits this result from keyboard selection too. */
    renderSuggestion?: (context: SuggestionContext, content: ReactNode) => ReactNode;
    commandTrigger?: string;
    images?: ImageOptions;
    codeBlocks?: boolean;
    actions?: (actions: EditorActions) => ReactNode;
    selectionActions?: (actions: EditorActions) => ReactNode;
    pickLink?: () => Promise<string | null>;
    extensions?: ReadonlyArray<AnyLexicalExtensionArgument>;
    nodes?: CreateEditorArgs['nodes'];
    children?: ReactNode;
    translate?: Translate;
}
export interface ComposerProps extends Omit<RichTextEditorProps, 'preset'> {
    onSubmit: (value: ComposerValue, request: {
        requestId: string;
        signal: AbortSignal;
    }) => void | 'unknown' | Promise<void | 'unknown'>;
    onCancel?: () => void;
    submitLabel?: string;
    keyboard?: 'message' | 'multiline';
    attachments?: AttachmentOptions;
    renderSubmit?: (props: {
        pending: boolean;
        disabled: boolean;
        submit: () => void;
    }) => ReactNode;
}
export type SurfaceProps = RichTextEditorProps & Partial<ComposerProps>;

import type { SerializedEditorState, SerializedLexicalNode } from 'lexical';
export interface EditorDocument {
    version: 1;
    state: SerializedEditorState;
}
export interface EntityReference {
    entityType: string;
    id: string;
    label: string;
    trigger: string;
}
export interface Asset {
    id: string;
    alt: string;
    caption?: string;
}
export interface AttachmentReference {
    id: string;
    name: string;
    size: number;
    mime: string;
}
export interface ComposerValue {
    document: EditorDocument;
    text: string;
    mentions: Array<EntityReference>;
    attachments: Array<AttachmentReference>;
}
export interface LinkPolicy {
    relative?: boolean;
    protocols?: ReadonlyArray<'https:' | 'http:' | 'mailto:'>;
}
export interface DocumentPolicy {
    links?: LinkPolicy;
    /** Additional trusted validators, keyed by application node type. */
    custom?: Record<string, (node: Record<string, unknown>) => boolean>;
    /** Validated application nodes that carry meaning even without text. */
    meaningfulNodes?: ReadonlyArray<string>;
}
export declare const MAX_SOURCE = 100000;
export declare const MAX_DEPTH = 16;
export declare const MAX_JSON = 1000000;
export declare function safeHref(input: unknown, policy?: LinkPolicy): string | null;
export declare function storedImage(src: string): boolean;
export declare function validAsset(a: unknown): a is Asset;
export declare function validMention(n: unknown): n is EntityReference;
export declare function attachmentsOf(input: unknown): AttachmentReference[];
export type NodeData = SerializedLexicalNode & Record<string, unknown> & {
    children?: Array<NodeData>;
};
export declare function validateDocument(input: unknown, policy?: DocumentPolicy): EditorDocument;
export declare function parseDocument(json: string, policy?: DocumentPolicy): EditorDocument;
export declare function element(type: string, children: Array<NodeData>, extra?: Record<string, unknown>): NodeData;
export declare function textNode(text: string, format?: number): NodeData;
export declare function fromBlocks(nodes: Array<NodeData>): EditorDocument;
export declare function fromText(text: string): EditorDocument;
export declare function inspectDocument(doc: EditorDocument, policy?: DocumentPolicy): {
    text: string;
    mentions: EntityReference[];
    assetIds: string[];
    length: number;
    empty: boolean;
};
export declare function excerpt(doc: EditorDocument, max?: number, policy?: DocumentPolicy): string;
export declare function composerValue(document: EditorDocument, attachments?: Array<AttachmentReference>, policy?: DocumentPolicy): ComposerValue;
export declare function legacyComment(value: ComposerValue, { maxLength, maxMentions }?: {
    maxLength?: number | undefined;
    maxMentions?: number | undefined;
}): {
    body: string;
    mentions: string[];
};

export { RichText, RichText as EditorPreview, type RichTextProps, } from './presentation';

import type { RichTextEditorProps, ComposerProps } from './types';
export declare function RichTextEditor(props: RichTextEditorProps): import("react").JSX.Element;
export declare function Composer(props: ComposerProps): import("react").JSX.Element;

export declare function CharacterCount({ length, maxLength, warningAt, format, }: {
    length: number;
    maxLength: number;
    warningAt?: number | undefined;
    format?: (remaining: number) => string;
}): import("react").JSX.Element;

import { DecoratorNode, TextNode, type NodeKey, type EditorConfig } from 'lexical';
import { type Asset, type EntityReference } from './model';
export declare class MentionNode extends TextNode {
    __ref: EntityReference;
    constructor(ref?: EntityReference, key?: NodeKey);
    static getType(): string;
    static clone(node: MentionNode): MentionNode;
    static importJSON(data: unknown): MentionNode;
    exportJSON(): {
        detail: number;
        format: number;
        mode: import("lexical").TextModeType;
        style: string;
        text: string;
        $?: Record<string, unknown>;
        $slots?: Record<string, import("lexical").SerializedLexicalNode>;
        entityType: string;
        id: string;
        label: string;
        trigger: string;
        type: string;
        version: number;
    };
    createDOM(config: EditorConfig): HTMLElement;
    isTextEntity(): boolean;
    canInsertTextBefore(): boolean;
    canInsertTextAfter(): boolean;
}
export declare function $createMention(ref: EntityReference): MentionNode;
export declare const ImageContext: import("react").Context<((asset: Asset) => string | null) | undefined>;
export declare class ImageNode extends DecoratorNode<React.ReactNode> {
    __asset: Asset;
    constructor(asset?: Asset, key?: NodeKey);
    static getType(): string;
    static clone(node: ImageNode): ImageNode;
    static importJSON(data: unknown): ImageNode;
    exportJSON(): {
        $?: Record<string, unknown>;
        $slots?: Record<string, import("lexical").SerializedLexicalNode>;
        id: string;
        alt: string;
        caption?: string;
        type: string;
        version: number;
    };
    createDOM(): HTMLSpanElement;
    updateDOM(): boolean;
    getTextContent(): string;
    isInline(): boolean;
    decorate(): import("react").JSX.Element;
}

import { type Asset, type EntityReference, type NodeData, type EditorDocument, type DocumentPolicy } from './model';
export declare const typography = "break-words [overflow-wrap:anywhere] leading-relaxed [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.9em] [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:text-lg [&_h3]:font-semibold [&_img]:inline-block [&_img]:max-h-96 [&_img]:max-w-full [&_img]:rounded-lg [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_hr]:my-4";
export declare const mentionClass = "rounded bg-primary/10 px-0.5 font-medium text-primary";
export declare const marks: readonly [readonly ['strong', 1], readonly ['em', 2], readonly ['s', 4], readonly ['u', 8], readonly ['code', 16], readonly ['sub', 32], readonly ['sup', 64], readonly ['mark', 128]];
export type Tree = string | {
    tag: string;
    children: Array<Tree>;
    attrs?: Record<string, string>;
    mention?: EntityReference;
    asset?: Asset;
    custom?: NodeData;
};
export type Presentation = DocumentPolicy & {
    resolveImage?: (asset: Asset) => string | null;
};
export declare function resolveAsset(asset: Asset, resolve?: Presentation['resolveImage']): string | null;
export declare function tree(doc: EditorDocument, options?: Presentation): Tree[];

import { type ReactNode } from 'react';
import type { Asset, EditorDocument, EntityReference, NodeData } from './model';
import { type Presentation } from './tree';
export type RichTextProps = Presentation & {
    value: EditorDocument;
    className?: string;
    fallback?: ReactNode;
    summary?: ReactNode;
    renderMention?: (ref: EntityReference) => ReactNode;
    renderImage?: (asset: Asset) => ReactNode;
    renderNode?: (node: NodeData) => ReactNode;
};
export declare function RichText(p: RichTextProps): import("react").JSX.Element;

import { type Asset, type EditorDocument, type LinkPolicy } from './model';
import { type Presentation } from './tree';
export interface HtmlOptions {
    links?: LinkPolicy;
    importImage?: (src: string, alt: string) => Asset | null;
}
export declare function importHtml(html: string, options?: HtmlOptions): EditorDocument;
export declare function exportHtml(doc: EditorDocument, options?: Presentation): string;

import { type EditorDocument } from './model';
export declare function importMarkdown(markdown: string): EditorDocument;
export declare function exportMarkdown(doc: EditorDocument): string;

export { EditorToolbar, FloatingToolbar, LinkEditor, blockCommands, } from './toolbar';
export { DocumentSurface, type DocumentSurfaceProps } from './document';
export { MentionNode, $createMention, ImageNode } from './nodes';
export { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
export { type ElementTransformer } from '@lexical/markdown';
export { HeadingNode, QuoteNode, $isHeadingNode } from '@lexical/rich-text';
export { ListNode, $isListNode, $isListItemNode, type ListItemNode, } from '@lexical/list';
export { CodeNode } from '@lexical/code-core';
export { HorizontalRuleNode } from '@lexical/extension';
export { defineExtension, configExtension, createCommand, mergeRegister, setDOMUnmanaged, createState, $getState, $setState, DecoratorNode, ElementNode, ParagraphNode, $createParagraphNode, $createRangeSelection, $createRangeSelectionFromDom, $addUpdateTag, $getNodeByKey, $getRoot, $getSelection, $setSelection, $isDecoratorNode, $isElementNode, $isLineBreakNode, $isParagraphNode, $isRangeSelection, $isTextNode, $parseSerializedNode, getNearestEditorFromDOMNode, COMMAND_PRIORITY_HIGH, COMMAND_PRIORITY_CRITICAL, CONTROLLED_TEXT_INSERTION_COMMAND, COPY_COMMAND, CUT_COMMAND, DELETE_CHARACTER_COMMAND, DELETE_LINE_COMMAND, DELETE_WORD_COMMAND, DRAGSTART_COMMAND, DROP_COMMAND, INSERT_LINE_BREAK_COMMAND, INSERT_PARAGRAPH_COMMAND, KEY_DOWN_COMMAND, PASTE_COMMAND, REDO_COMMAND, REMOVE_TEXT_COMMAND, UNDO_COMMAND, SKIP_DOM_SELECTION_TAG, SKIP_SCROLL_INTO_VIEW_TAG, type LexicalEditor, type LexicalNode, type NodeKey, type PointType, type RangeSelection, type ElementDOMSlot, } from 'lexical';

import { type ReactNode } from 'react';
import type { EditorActions, EditorCommand, Translate } from './types';
export { LinkEditor } from './link-editor';
type Controls = EditorActions & {
    t: Translate;
    code?: boolean;
    openImage?: () => void;
    compact?: boolean;
    /** Keep the floating toolbar out of the way while a pointer selects. */
    held?: boolean;
    children?: ReactNode;
};
export declare function blockCommands({ editor, code, openImage, t }: Controls): EditorCommand[];
export declare function EditorToolbar(props: Controls): import("react").JSX.Element;
export declare function FloatingToolbar(props: Controls): import("react").JSX.Element | null;

export { AttachmentTray } from './files';
export type { AttachmentOptions, FileDraft, UploadContext } from './types';

import { type Ref } from 'react';
import { type AttachmentReference } from './model';
import type { AttachmentOptions, FileDraft, Translate } from './types';
export interface FileHandle {
    add: (files: Array<File>) => void;
    prepare: () => Promise<Array<AttachmentReference>>;
    confirm: () => void;
}
export declare function AttachmentTray({ files, remove, retry, renderItem, frozen, t, }: {
    files: ReadonlyArray<FileDraft>;
    remove?: (key: string) => void;
    retry?: (key: string) => void;
    frozen?: boolean;
    t?: Translate;
    renderItem?: AttachmentOptions['renderItem'];
}): import("react").JSX.Element | null;
export default function Files({ ref, options: o, frozen, attached, t, }: {
    ref: Ref<FileHandle>;
    options: AttachmentOptions;
    frozen: boolean;
    attached: (keys: string) => void;
    t: Translate;
}): import("react").JSX.Element;

export { EditorSource } from './modes';

import type { EditorDocument } from './model';
import type { Translate } from './types';
export declare function EditorSource({ value, format, onApply, onCancel, translate: t, }: {
    value: EditorDocument;
    format: 'html' | 'markdown';
    onApply: (doc: EditorDocument) => void;
    onCancel: () => void;
    translate?: Translate;
}): import("react").JSX.Element;

import { type Transformer } from '@lexical/markdown';
import { type CreateEditorArgs, type LexicalEditor } from 'lexical';
import type { ReactNode } from 'react';
import { type LinkPolicy } from './model';
import type { EditorActions } from './types';
export type DocumentSurfaceProps = {
    label: string;
    /** The app's own block and container nodes. */
    nodes: NonNullable<CreateEditorArgs['nodes']>;
    /** Fill the root once. Later changes go through the editor. */
    initialize: () => void;
    /** Bind commands and listeners. Runs once per editor, returns the cleanup. */
    register: (editor: LexicalEditor) => () => void;
    /** Extra Markdown shortcuts, tried before the built-in ones. */
    shortcuts?: ReadonlyArray<Transformer>;
    links?: LinkPolicy;
    /** Tools beside the formatting buttons on a text selection. */
    tools?: (actions: EditorActions) => ReactNode;
    className?: string;
    children?: ReactNode;
};
/**
 * One editor over an app-owned tree of pages, sections and columns. Unlike
 * RichTextEditor it holds no document value, history or validation: the app
 * reads the nodes it needs and stays the owner of the content.
 */
export declare function DocumentSurface(p: DocumentSurfaceProps): import("react").JSX.Element;

import { type LexicalEditor } from 'lexical';
import { type LinkPolicy } from './model';
import type { Translate } from './types';
export declare function LinkEditor({ editor, open, setOpen, t, policy, pick, }: {
    editor: LexicalEditor;
    open: boolean;
    setOpen: (v: boolean) => void;
    t: Translate;
    policy?: LinkPolicy | undefined;
    pick?: (() => Promise<string | null>) | undefined;
}): import("react").JSX.Element;
```
