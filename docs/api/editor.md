# @kit/editor

Generated with pnpm api-report.

```ts
export * from "./types";
export type { EditorDocument, ComposerValue, AttachmentReference, EntityReference, Asset, } from "./model";
export { RichTextEditor, Composer } from "./lazy";
export { CharacterCount } from "./count";

import type { ReactNode, ComponentType, CSSProperties } from "react";
import type { AnyLexicalExtensionArgument, CreateEditorArgs, LexicalEditor } from "lexical";
import type { EditorDocument, ComposerValue, EntityReference, Asset, AttachmentReference, DocumentPolicy } from "./model";
export type Translate = (label: string) => string;
export interface Suggestion extends Omit<EntityReference, "trigger"> {
    description?: string;
    icon?: ReactNode;
    disabled?: boolean;
}
export interface SuggestionResults {
    items: readonly Suggestion[];
    status: "loading" | "error" | "ready" | "more";
    retry?: () => void;
}
export interface MentionSource {
    trigger?: string;
    debounce?: number;
    search?: (query: string, signal: AbortSignal) => Promise<readonly Suggestion[]>;
    /** A stable hook, for example an adapter over useEntitySearch. */
    useResults?: (query: string, enabled: boolean) => SuggestionResults;
}
export interface EditorCommand {
    id: string;
    label: string;
    icon?: ReactNode;
    description?: string;
    keywords?: string[];
    group?: string;
    disabled?: boolean;
    onSelect: (editor: LexicalEditor) => void;
}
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
    accept?: string[];
    maxFiles?: number;
    maxBytes?: number;
    deferred?: boolean;
    value?: FileDraft[];
    onChange?: (files: FileDraft[]) => void;
    abandon?: (reference: AttachmentReference) => void;
    renderItem?: (file: FileDraft, actions: ReactNode) => ReactNode;
}
export interface EditorActions {
    editor: LexicalEditor;
    insertText: (text: string) => void;
    openLink: () => void;
}
export interface RichTextEditorProps extends DocumentPolicy {
    preset?: "compact" | "document";
    toolbar?: "fixed" | "floating" | "both" | "none" | ComponentType<EditorActions>;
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
    minHeight?: CSSProperties["minHeight"];
    maxHeight?: CSSProperties["maxHeight"];
    maxLength?: number;
    count?: (value: EditorDocument) => number;
    warningAt?: number;
    showCount?: boolean;
    mentions?: MentionSource | readonly MentionSource[];
    pasteMention?: (ref: EntityReference) => EntityReference | null;
    commands?: readonly EditorCommand[];
    commandTrigger?: string;
    images?: ImageOptions;
    codeBlocks?: boolean;
    actions?: (actions: EditorActions) => ReactNode;
    selectionActions?: (actions: EditorActions) => ReactNode;
    pickLink?: () => Promise<string | null>;
    extensions?: readonly AnyLexicalExtensionArgument[];
    nodes?: CreateEditorArgs["nodes"];
    children?: ReactNode;
    translate?: Translate;
}
export interface ComposerProps extends Omit<RichTextEditorProps, "preset"> {
    onSubmit: (value: ComposerValue, request: {
        requestId: string;
        signal: AbortSignal;
    }) => void | "unknown" | Promise<void | "unknown">;
    onCancel?: () => void;
    submitLabel?: string;
    keyboard?: "message" | "multiline";
    attachments?: AttachmentOptions;
    renderSubmit?: (props: {
        pending: boolean;
        disabled: boolean;
        submit: () => void;
    }) => ReactNode;
}
export type SurfaceProps = RichTextEditorProps & Partial<ComposerProps>;

import type { SerializedEditorState, SerializedLexicalNode } from "lexical";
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
    mentions: EntityReference[];
    attachments: AttachmentReference[];
}
export interface LinkPolicy {
    relative?: boolean;
    protocols?: readonly ("https:" | "http:" | "mailto:")[];
}
export interface DocumentPolicy {
    links?: LinkPolicy;
    /** Additional trusted validators, keyed by application node type. */
    custom?: Record<string, (node: Record<string, unknown>) => boolean>;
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
    children?: NodeData[];
};
export declare function validateDocument(input: unknown, policy?: DocumentPolicy): EditorDocument;
export declare function parseDocument(json: string, policy?: DocumentPolicy): EditorDocument;
export declare function element(type: string, children: NodeData[], extra?: Record<string, unknown>): NodeData;
export declare function textNode(text: string, format?: number): NodeData;
export declare function fromBlocks(nodes: NodeData[]): EditorDocument;
export declare function fromText(text: string): EditorDocument;
export declare function inspectDocument(doc: EditorDocument, policy?: DocumentPolicy): {
    text: string;
    mentions: EntityReference[];
    assetIds: string[];
    length: number;
    empty: boolean;
};
export declare function excerpt(doc: EditorDocument, max?: number): string;
export declare function composerValue(document: EditorDocument, attachments?: AttachmentReference[], policy?: DocumentPolicy): ComposerValue;
export declare function legacyComment(value: ComposerValue, { maxLength, maxMentions }?: {
    maxLength?: number | undefined;
    maxMentions?: number | undefined;
}): {
    body: string;
    mentions: string[];
};

export { RichText, RichText as EditorPreview, type RichTextProps } from "./presentation";

import type { RichTextEditorProps, ComposerProps } from "./types";
export declare function RichTextEditor(props: RichTextEditorProps): import("react").JSX.Element;
export declare function Composer(props: ComposerProps): import("react").JSX.Element;

export declare function CharacterCount({ length, maxLength, warningAt, format, }: {
    length: number;
    maxLength: number;
    warningAt?: number | undefined;
    format?: (remaining: number) => string;
}): import("react").JSX.Element;

import { DecoratorNode, TextNode, type NodeKey, type EditorConfig } from "lexical";
import { type Asset, type EntityReference } from "./model";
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

import { type Asset, type EntityReference, type NodeData, type EditorDocument, type DocumentPolicy } from "./model";
export declare const typography = "break-words [overflow-wrap:anywhere] leading-relaxed [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.9em] [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:text-lg [&_h3]:font-semibold [&_img]:inline-block [&_img]:max-h-96 [&_img]:max-w-full [&_img]:rounded-lg [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_hr]:my-4";
export declare const mentionClass = "rounded bg-primary/10 px-0.5 font-medium text-primary";
export declare const marks: readonly [readonly ["strong", 1], readonly ["em", 2], readonly ["s", 4], readonly ["u", 8], readonly ["code", 16], readonly ["sub", 32], readonly ["sup", 64], readonly ["mark", 128]];
export type Tree = string | {
    tag: string;
    children: Tree[];
    attrs?: Record<string, string>;
    mention?: EntityReference;
    asset?: Asset;
    custom?: NodeData;
};
export type Presentation = DocumentPolicy & {
    resolveImage?: (asset: Asset) => string | null;
};
export declare function resolveAsset(asset: Asset, resolve?: Presentation["resolveImage"]): string | null;
export declare function tree(doc: EditorDocument, options?: Presentation): Tree[];

import { type ReactNode } from "react";
import { type Presentation } from "./tree";
import type { Asset, EditorDocument, EntityReference, NodeData } from "./model";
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

import { type Asset, type EditorDocument, type LinkPolicy } from "./model";
import { type Presentation } from "./tree";
export interface HtmlOptions {
    links?: LinkPolicy;
    importImage?: (src: string, alt: string) => Asset | null;
}
export declare function importHtml(html: string, options?: HtmlOptions): EditorDocument;
export declare function exportHtml(doc: EditorDocument, options?: Presentation): string;

import { type EditorDocument } from "./model";
export declare function importMarkdown(markdown: string): EditorDocument;
export declare function exportMarkdown(doc: EditorDocument): string;

export { EditorToolbar, FloatingToolbar, LinkEditor, blockCommands } from "./toolbar";
export { MentionNode, $createMention, ImageNode } from "./nodes";
export { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
export { defineExtension, configExtension, createCommand } from "lexical";

import { type ReactNode } from "react";
import { type LexicalEditor } from "lexical";
import { type LinkPolicy } from "./model";
import type { EditorActions, EditorCommand, Translate } from "./types";
type Controls = EditorActions & {
    t: Translate;
    code?: boolean;
    openImage?: () => void;
    compact?: boolean;
    children?: ReactNode;
};
export declare function blockCommands({ editor, code, openImage, t }: Controls): EditorCommand[];
export declare function EditorToolbar(props: Controls): import("react").JSX.Element;
export declare function FloatingToolbar(props: Controls): import("react").JSX.Element | null;
export declare function LinkEditor({ editor, open, setOpen, t, policy, pick, }: {
    editor: LexicalEditor;
    open: boolean;
    setOpen: (v: boolean) => void;
    t: Translate;
    policy?: LinkPolicy | undefined;
    pick?: (() => Promise<string | null>) | undefined;
}): import("react").JSX.Element;
export {};

export { AttachmentTray } from "./files";
export type { AttachmentOptions, FileDraft, UploadContext } from "./types";

import { type Ref } from "react";
import { type AttachmentReference } from "./model";
import type { AttachmentOptions, FileDraft, Translate } from "./types";
export interface FileHandle {
    add: (files: File[]) => void;
    prepare: () => Promise<AttachmentReference[]>;
    confirm: () => void;
}
export declare function AttachmentTray({ files, remove, retry, renderItem, frozen, t, }: {
    files: readonly FileDraft[];
    remove?: (key: string) => void;
    retry?: (key: string) => void;
    frozen?: boolean;
    t?: Translate;
    renderItem?: AttachmentOptions["renderItem"];
}): import("react").JSX.Element | null;
export default function Files({ ref, options: o, frozen, attached, t, }: {
    ref: Ref<FileHandle>;
    options: AttachmentOptions;
    frozen: boolean;
    attached: (v: boolean) => void;
    t: Translate;
}): import("react").JSX.Element;

export { EditorSource } from "./modes";

import type { EditorDocument } from "./model";
import type { Translate } from "./types";
export declare function EditorSource({ value, format, onApply, onCancel, translate: t, }: {
    value: EditorDocument;
    format: "html" | "markdown";
    onApply: (doc: EditorDocument) => void;
    onCancel: () => void;
    translate?: Translate;
}): import("react").JSX.Element;
```
