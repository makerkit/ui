import type { ReactNode, ComponentType, CSSProperties } from "react";
import type { AnyLexicalExtensionArgument, CreateEditorArgs, LexicalEditor } from "lexical";
import type {
  EditorDocument,
  ComposerValue,
  EntityReference,
  Asset,
  AttachmentReference,
  DocumentPolicy,
} from "./model";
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
  onSubmit: (
    value: ComposerValue,
    request: { requestId: string; signal: AbortSignal },
  ) => void | "unknown" | Promise<void | "unknown">;
  onCancel?: () => void;
  submitLabel?: string;
  keyboard?: "message" | "multiline";
  attachments?: AttachmentOptions;
  renderSubmit?: (props: { pending: boolean; disabled: boolean; submit: () => void }) => ReactNode;
}
export type SurfaceProps = RichTextEditorProps & Partial<ComposerProps>;
