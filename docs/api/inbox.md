# @kit/inbox

Generated with pnpm api-report.

```ts
export * from './workspace';
export * from './conversation';

export type Scope = {
    tenantId: string;
    actorId: string;
    conversationId: string;
    accessRevision: string | number;
};
export type Mode = 'reply' | 'note' | 'propose';
export declare function scopeKey(s: Scope): string;
export declare function draftKey(s: Scope, mode: Mode, channel: string, recipient: string): string;
export type Actor = {
    id: string;
    name: string;
    role: 'customer' | 'agent' | 'assistant' | 'autonomous' | 'bot' | 'system' | 'custom';
    label?: string;
    presence?: 'online' | 'away' | 'busy' | 'offline';
};
export type ChannelFeature = 'text' | 'rich' | 'attachments' | 'audio' | 'video' | 'reactions' | 'typing' | 'read' | 'edit' | 'references' | 'templates' | 'actions' | 'receipts' | 'initiate' | 'mentions' | 'subject' | 'schedule' | 'translate' | 'assist';
export type Channel = {
    id: string;
    name: string;
    features: readonly ChannelFeature[];
    maxLength?: number;
    maxBytes?: number;
    accept?: string[];
    unavailable?: string;
};
export type TicketState = 'waiting_for_team' | 'waiting_for_customer' | 'closed';
export type Ticket = {
    conversationId: string;
    state: TicketState;
    assigneeId: string | null;
    revision: number;
    lastActivityAt: string;
    waitingSince: string | null;
    firstResponseAt: string | null;
    pendingReview: boolean;
    automationPaused: boolean;
};
export type Delivery = {
    status: 'pending' | 'queued' | 'sent' | 'delivered' | 'read' | 'failed' | 'unknown' | 'retrying' | 'cancelled';
    revision: number;
    attempt?: number;
    retryable?: boolean;
};
export declare function recovery(d: Delivery): "reconcile" | "retry" | null;
export type FileReference = {
    id: string;
    name: string;
    kind: 'file' | 'image' | 'audio' | 'video' | 'voice';
    size?: number;
};
export type Part<T = never> = {
    type: 'text';
    text: string;
} | {
    type: 'attachment';
    file: FileReference;
} | {
    type: 'link' | 'article';
    title: string;
    href: string;
} | {
    type: 'choices';
    options: readonly {
        id: string;
        label: string;
    }[];
} | {
    type: 'custom';
    value: T;
    fallback: string;
};
export type Message<T = never> = {
    id: string;
    author: Actor;
    visibility: 'staff' | 'shared';
    at: string;
    parts: readonly Part<T>[];
    channel?: string;
    replyTo?: string | null;
    requestId?: string;
    revision?: number;
    delivery?: Delivery;
};
export type Review = {
    id: string;
    body: string;
    authorId: string;
    conversationRevision: number;
};
export type PageAction = {
    cursor: string;
    pending?: boolean;
    load: (cursor: string) => void;
};
export declare function canReply(mode: Mode, parent: Pick<Message, 'visibility'>): boolean;
export declare function groupable(a: Message<unknown> | undefined, b: Message<unknown>): boolean;
export declare function mergePage<T extends {
    id: string;
    revision?: number;
}>(current: readonly T[], incoming: readonly T[]): T[];
export declare function mergeMessages<T>(current: readonly Message<T>[], incoming: readonly Message<T>[]): Message<T>[];
export type Projection<T> = {
    scope: string;
    id: string;
    kind: 'stream' | 'optimistic';
    message: Message<T>;
    confirmedId?: string;
};
export declare function project<T>(scope: string, canonical: readonly Message<T>[], temporary: readonly Projection<T>[]): Message<T>[];
export type RealtimeEvent = {
    id: string;
    sequence: number;
    scope: string;
    kind: 'received' | 'confirmed' | 'delivery' | 'ticket' | 'assignment' | 'typing' | 'stopped' | 'presence' | 'generating' | 'generated' | 'call' | 'transcript';
};
export declare function subscribeScoped(scope: string, after: number, subscribe: (receive: (event: RealtimeEvent) => void) => () => void, receive: (event: RealtimeEvent) => void, refetch: () => void): () => void;
export declare function template(text: string, fields: Readonly<Record<string, string>>): {
    body: string;
    missing: string[];
};
export declare function safeLink(value: string): string | undefined;

import { type ReactNode } from 'react';
import type { Actor, PageAction } from './model';
export type Queue = {
    id: string;
    label: string;
    icon?: ReactNode;
    count?: number;
    group?: string;
};
export declare function InboxSidebar({ items, active, onSelect, onNew, }: {
    items: readonly Queue[];
    active: string;
    onSelect: (id: string) => void;
    onNew?: () => void;
}): import("react").JSX.Element;
export type ListItem = {
    id: string;
    customer: Actor;
    subject: string;
    preview: string;
    time: string;
    unread?: boolean;
    icon?: ReactNode;
    indicator?: ReactNode;
};
export declare function ConversationList<T>({ items, getItem, active, onSelect, title, search, filters, tools, bulk, page, compact, onMenu, empty, }: {
    items: readonly T[];
    getItem: (record: T) => ListItem;
    active: string | null;
    onSelect: (id: string) => void;
    title: ReactNode;
    search?: {
        value: string;
        onChange: (value: string) => void;
    };
    tools?: ReactNode;
    filters?: ReactNode;
    bulk?: {
        selected: ReadonlySet<string>;
        toggle: (id: string) => void;
        actions: ReactNode;
    };
    page?: PageAction;
    compact?: boolean;
    onMenu?: (item: T, event: React.MouseEvent) => void;
    empty?: ReactNode;
}): import("react").JSX.Element;
export declare function Inbox({ sidebar, list, children, details, selected, onBack, bar, listWidth, defaultDetailsOpen, detailsWidth, }: {
    sidebar?: ReactNode;
    list: ReactNode;
    children: ReactNode | ((detailsButton: ReactNode) => ReactNode);
    defaultDetailsOpen?: boolean;
    details?: ReactNode;
    selected: string | null;
    onBack: () => void;
    bar?: ReactNode;
    listWidth?: number;
    detailsWidth?: number;
}): import("react").JSX.Element;
export declare function ConversationDetails({ header, sections, }: {
    header: ReactNode;
    sections: readonly {
        id: string;
        title: string;
        content: ReactNode;
        open?: boolean;
    }[];
}): import("react").JSX.Element;
export declare function SLAIndicator({ now, waitingSince, firstResponseAt, deadline, paused, completed, dueSoon, }: {
    now: number;
    waitingSince: string | null;
    firstResponseAt?: string | null;
    deadline?: number;
    paused?: boolean;
    completed?: boolean;
    dueSoon?: number;
}): import("react").JSX.Element;
export declare function SupportActions({ actions, }: {
    actions: readonly {
        id: string;
        label: string;
        confirm?: string;
        run: () => void;
        disabled?: boolean;
    }[];
}): import("react").JSX.Element;

export * from './thread';
export * from './media';
export type * from './model';

import { type ReactNode } from 'react';
import { type Actor, type Message, type PageAction, type FileReference, type Delivery } from './model';
export declare function AgentPresence({ status, }: {
    status: NonNullable<Actor['presence']>;
}): import("react").JSX.Element;
export declare function AgentAvatar({ actor }: {
    actor: Actor;
}): import("react").JSX.Element;
export declare function AgentIdentity({ actor }: {
    actor: Actor;
}): import("react").JSX.Element;
export declare function Conversation({ header, children, composer, }: {
    header?: ReactNode;
    children: ReactNode;
    composer?: ReactNode;
}): import("react").JSX.Element;
export declare function ConversationHeader({ title, subtitle, avatar, actions, }: {
    title: ReactNode;
    subtitle?: ReactNode;
    avatar?: ReactNode;
    actions?: ReactNode;
}): import("react").JSX.Element;
export declare function DeliveryIndicator({ value, onRecover, }: {
    value: Delivery;
    onRecover?: (action: 'retry' | 'reconcile', revision: number) => void;
}): import("react").JSX.Element;
export declare function LoadPage({ page, children, }: {
    page: PageAction;
    children: ReactNode;
}): import("react").JSX.Element;
export type ThreadProps<T> = {
    messages: readonly Message<T>[];
    audience?: 'staff' | 'participant';
    viewerId?: string;
    unreadId?: string;
    next?: PageAction;
    previousWindow?: PageAction;
    locale?: string;
    timeZone?: string;
    renderCustom?: (part: T, message: Message<T>) => ReactNode;
    renderAttachment?: (file: FileReference, message: Message<T>) => ReactNode;
    onChoice?: (message: Message<T>, choice: string) => void;
    onReply?: (message: Message<T>) => void;
    renderFooter?: (message: Message<T>) => ReactNode;
    trailing?: ReactNode;
};
export declare function ConversationThread<T = never>(p: ThreadProps<T>): import("react").JSX.Element;
export declare function TypingIndicator({ name, expiresAt, }: {
    name: string;
    expiresAt: number;
}): import("react").JSX.Element | null;

import { type ReactNode } from 'react';
import { type FileReference } from './model';
export declare function MessageAttachment({ file, resolve, onRefresh, }: {
    file: FileReference;
    resolve: (file: FileReference) => string | null;
    onRefresh?: () => void;
}): import("react").JSX.Element;
export declare function EmailMessage(p: {
    subject: string;
    from: string;
    to: string;
    cc?: string;
    body: string;
    signature?: string;
    history?: string;
    references?: string;
    attachments?: ReactNode;
    actions?: Partial<Record<'Reply' | 'Reply all' | 'Forward', () => void>>;
}): import("react").JSX.Element;
export declare function Translation({ language, original, translate, onUse, }: {
    language: string;
    original: string;
    translate: () => Promise<string>;
    onUse?: (value: string) => void;
}): import("react").JSX.Element;

export * from './compose';

import { type ReactNode } from 'react';
import { type ComposerProps, type EditorDocument, type FileDraft, type ComposerValue } from '@kit/editor';
import { type Channel, type Mode, type Message, type Scope } from './model';
type Attempt = {
    id: string;
    signature: string;
    submitted?: EditorDocument;
    state: 'pending' | 'unknown' | 'failed';
};
type Draft = {
    document?: EditorDocument;
    files?: FileDraft[];
    attempt?: Attempt | undefined;
    reset?: number;
};
export declare function createDrafts(): {
    read: (key: string) => Draft;
    subscribe: (fn: () => void) => () => void;
    update: (key: string, value: Draft) => void;
    clear: () => void;
    reconcile(key: string, id: string, saved: boolean): void;
};
export type Drafts = ReturnType<typeof createDrafts>;
export type Submission = {
    scope: Scope;
    channel: string;
    recipient: string;
    mode: Mode;
    value: ComposerValue;
    requestId: string;
    signal: AbortSignal;
    replyTo?: string;
};
export declare function stackBody(value: ComposerValue): string;
export type ComposerOptions = {
    scope: Scope;
    drafts: Drafts;
    mode: Mode;
    channel: Channel;
    recipient: string;
    parent?: Message<unknown> | undefined;
    removeParent?: () => void;
    onSubmit: (submission: Submission) => ReturnType<ComposerProps['onSubmit']>;
    onCheck?: (requestId: string, key: string) => void;
    controls?: ReactNode;
    recorder?: ReactNode;
    editor?: Pick<ComposerProps, 'keyboard' | 'translate' | 'mentions' | 'attachments' | 'images' | 'actions' | 'disabled' | 'autoFocus' | 'placeholder' | 'onReady' | 'renderSubmit'>;
};
export declare function ConversationComposer(p: ComposerOptions): import("react").JSX.Element;
export type SavedReply = {
    id: string;
    title: string;
    body: string;
    category: string;
    owner: 'personal' | 'team';
    favorite?: boolean;
    recent?: boolean;
};
export declare function SavedReplies({ items, fields, onInsert, onReplace, onEdit, }: {
    items: readonly SavedReply[];
    fields: Record<string, string>;
    onInsert: (text: string) => void;
    onReplace?: (text: string) => void;
    onEdit?: (item: SavedReply) => void;
}): import("react").JSX.Element;
export {};

export * from './widget';

import { type ReactNode } from 'react';
import { type ThreadProps } from './thread';
export declare function ChatLauncher({ unread, onClick, }: {
    unread?: number;
    onClick?: () => void;
}): import("react").JSX.Element;
export declare function ChatWidget({ open, onOpenChange, title, children, mode, unread, onBack, }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: ReactNode;
    children: ReactNode;
    mode?: 'floating' | 'embedded' | 'page';
    unread?: number;
    onBack?: () => void;
}): import("react").JSX.Element;
export declare function SupportAvailability({ children }: {
    children: ReactNode;
}): import("react").JSX.Element;
export declare function ChatHome({ greeting, availability, children, onNew, }: {
    greeting: ReactNode;
    availability?: ReactNode;
    children?: ReactNode;
    onNew: () => void;
}): import("react").JSX.Element;
export declare function ChatConversationList({ items, onSelect, }: {
    items: readonly {
        id: string;
        label: string;
    }[];
    onSelect: (id: string) => void;
}): import("react").JSX.Element;
export declare function ChatConversation<T = never>({ composer, ...p }: Omit<ThreadProps<T>, 'audience'> & {
    composer?: ReactNode;
}): import("react").JSX.Element;
export declare function QuickReplies({ items, onSelect, }: {
    items: readonly string[];
    onSelect: (item: string) => void;
}): import("react").JSX.Element;
export declare function ArticleSuggestions({ items, }: {
    items: readonly {
        title: string;
        href: string;
    }[];
}): import("react").JSX.Element;
export declare function PreChatForm({ children, onSubmit, disabled, submitLabel, }: {
    children: ReactNode;
    onSubmit: (data: FormData) => Promise<void>;
    disabled?: boolean;
    submitLabel?: string;
}): import("react").JSX.Element;
export declare function FeedbackRequest({ scale, sent, onSubmit, }: {
    scale?: 'stars' | 'emoji' | 'thumbs' | 'csat';
    sent?: boolean;
    onSubmit: (rating: number, text: string) => Promise<void>;
}): import("react").JSX.Element;

export * from './assistant';

import { type ReactNode } from 'react';
import { type Review } from './model';
export type Source = {
    id: string;
    title: string;
    href?: string;
    verified: boolean;
};
export declare function KnowledgeSources({ items }: {
    items: readonly Source[];
}): import("react").JSX.Element;
export declare function ConversationSummary({ revision, current, generatedAt, children, }: {
    revision: number;
    current: number;
    generatedAt: string;
    children: ReactNode;
}): import("react").JSX.Element;
export declare function ToolActivity({ name, state, children, }: {
    name: string;
    state: 'proposed' | 'awaiting approval' | 'running' | 'completed' | 'failed' | 'rejected' | 'cancelled';
    children?: ReactNode;
}): import("react").JSX.Element;
export declare function StreamingText({ text, status, children, }: {
    text: string;
    status: string;
    children?: ReactNode;
}): import("react").JSX.Element;
export type AssistantOptions = {
    scope: string;
    revision: number;
    operations: readonly {
        id: string;
        label: string;
        unavailable?: string;
    }[];
    generate: (operation: string, signal: AbortSignal, revision: number) => AsyncIterable<string>;
    onInsert?: (text: string) => void;
    onReplace?: (text: string) => void;
    sources?: readonly Source[];
};
export declare function AIAssistantPanel(p: AssistantOptions): import("react").JSX.Element;
export declare function SuggestedReply({ body, children, }: {
    body: string;
    children?: ReactNode;
}): import("react").JSX.Element;
export type ReviewOptions = {
    scope: string;
    draft: Review;
    revision: number;
    reviewer: string;
    ticketRevision: number;
    children?: ReactNode;
    regenerate?: () => void;
    onRefresh?: () => Promise<void>;
    onDecision: (input: {
        action: 'approve' | 'reject' | 'repropose';
        body: string;
        draftId: string;
        expectedRevision: number;
        conversationRevision: number;
    }) => Promise<'stale' | 'applied' | 'unavailable'>;
};
export declare function ReplyReview(p: ReviewOptions): import("react").JSX.Element;
export declare function HumanHandoff({ paused, onHandoff, onResume, children, }: {
    paused: boolean;
    onHandoff?: () => void;
    onResume?: () => void;
    children?: ReactNode;
}): import("react").JSX.Element;

export * from './audio';
export * from './calls';

import { type ReactNode } from 'react';
export declare function duration(seconds: number): string;
export declare function AudioWaveform({ peaks, current, total, seek, }: {
    peaks?: readonly number[] | undefined;
    current: number;
    total: number;
    seek: (time: number) => void;
}): import("react").JSX.Element;
export type Playback = {
    src: string;
    peaks?: readonly number[];
    seconds?: number;
    compact?: boolean;
    onRefresh?: () => void;
    onTime?: (time: number) => void;
    seekTo?: number;
};
export declare function AudioPlayer(p: Playback): import("react").JSX.Element;
export declare function VoiceMessage({ sender, playback, status, transcript, retry, children, }: {
    sender: ReactNode;
    playback?: Playback;
    status: string;
    transcript?: ReactNode;
    retry?: () => void;
    children?: ReactNode;
}): import("react").JSX.Element;
export declare function Voicemail(p: Parameters<typeof VoiceMessage>[0]): import("react").JSX.Element;
export type Recording = {
    pause?: () => void;
    resume?: () => void;
    stop: () => Promise<Blob>;
    cancel: () => void;
};
export type RecorderAdapter = (signal: AbortSignal, level: (value: number) => void, limit: number) => Promise<Recording>;
export declare const browserRecorder: RecorderAdapter;
export type RecorderProps = {
    scope: string;
    adapter?: RecorderAdapter;
    maxSeconds?: number;
    maxBytes?: number;
    send: (blob: Blob, context: {
        requestId: string;
        signal: AbortSignal;
        progress: (n: number) => void;
    }) => Promise<void>;
};
export declare function VoiceRecorder(p: RecorderProps): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { type Actor } from './model';
export type CallState = 'idle' | 'connecting' | 'ringing' | 'active' | 'on hold' | 'transferring' | 'reconnecting' | 'ended' | 'failed';
export type CallAction = 'Answer' | 'Decline' | 'End' | 'Mute' | 'Unmute' | 'Hold' | 'Resume' | 'Keypad' | 'Audio device' | 'Transfer' | 'Add participant' | 'Camera' | 'Share screen' | 'Record' | 'Stop recording' | 'Reconnect';
export type Call = {
    id: string;
    state: CallState;
    direction: 'incoming' | 'outgoing';
    kind: 'audio' | 'video';
    party: string;
    recording?: boolean;
    transcribing?: boolean;
    seconds?: number;
    outcome?: 'missed' | 'voicemail' | 'transferred';
};
export type CallAdapter = Partial<Record<CallAction, (call: Call) => void>>;
export declare function CallControls({ call, actions, }: {
    call: Call;
    actions: CallAdapter;
}): import("react").JSX.Element;
export declare function CallCard({ call, actions, children, layout, }: {
    call: Call;
    actions?: CallAdapter;
    children?: ReactNode;
    layout?: 'overlay' | 'bar' | 'card';
}): import("react").JSX.Element;
export type Segment = {
    id: string;
    revision: number;
    at: number;
    speaker: Actor;
    text: string;
    interim?: boolean;
    translation?: string;
    redacted?: boolean;
};
export type TranscriptProps = {
    segments: readonly Segment[];
    current?: number;
    seek?: (seconds: number) => void;
    onExport?: () => void;
};
export declare function LiveTranscript({ segments, current, seek, onExport, }: TranscriptProps): import("react").JSX.Element;
export declare const CallTranscript: typeof LiveTranscript;
```
