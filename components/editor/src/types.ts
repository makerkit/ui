import type {
  AnyLexicalExtensionArgument,
  CreateEditorArgs,
  LexicalEditor,
} from 'lexical';
import type { ReactNode, ComponentType, CSSProperties } from 'react';

import type {
  EditorDocument,
  ComposerValue,
  EntityReference,
  Asset,
  AttachmentReference,
  DocumentPolicy,
} from './model';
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
  search?: (
    query: string,
    signal: AbortSignal,
  ) => Promise<ReadonlyArray<Suggestion>>;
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
} & (
  | { kind: 'command'; item: EditorCommand }
  | { kind: 'mention'; item: Suggestion }
);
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
  validateFile?: (
    file: File,
    selected: ReadonlyArray<FileDraft>,
  ) => string | undefined;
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
  toolbar?:
    | 'fixed'
    | 'floating'
    | 'both'
    | 'none'
    | ComponentType<EditorActions>;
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
  configureBlockCommands?: (
    defaults: ReadonlyArray<EditorCommand>,
  ) => ReadonlyArray<EditorCommand>;
  /** Return undefined for the default label, group and keyword search. */
  matchesCommand?: (
    command: EditorCommand,
    query: string,
  ) => boolean | undefined;
  /** Replace option contents. Null omits this result from keyboard selection too. */
  renderSuggestion?: (
    context: SuggestionContext,
    content: ReactNode,
  ) => ReactNode;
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
  onSubmit: (
    value: ComposerValue,
    request: { requestId: string; signal: AbortSignal },
  ) => void | 'unknown' | Promise<void | 'unknown'>;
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
