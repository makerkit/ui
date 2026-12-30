import { Paperclip } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import {
  Attachment,
  AttachmentContent,
  AttachmentTitle,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentActions,
} from '@kit/ui/attachment';
import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kit/ui/dialog';

import { safeLink, type FileReference } from './model';

// Resolve only app-authorized references. Never use a URL extracted from message text.
export function MessageAttachment({
  file,
  resolve,
  onRefresh,
}: {
  file: FileReference;
  resolve: (file: FileReference) => string | null;
  onRefresh?: () => void;
}) {
  const raw = resolve(file);
  const src = raw?.startsWith('blob:') ? raw : raw && safeLink(raw);
  const [broken, set] = useState<string>();
  const available = src && broken !== src;

  function fileDescription() {
    if (available) {
      if (file.size !== undefined) {
        return Math.ceil(file.size / 1024) + ' KB';
      }

      return file.kind;
    }

    return 'Unavailable';
  }

  return (
    <Attachment
      size="sm"
      className="bg-background text-foreground my-1 max-w-full min-w-0"
    >
      <AttachmentMedia>
        <Paperclip size={16} />
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle className="truncate">{file.name}</AttachmentTitle>
        <AttachmentDescription>{fileDescription()}</AttachmentDescription>
      </AttachmentContent>
      <AttachmentActions>
        {available ? (
          <>
            {['image', 'video', 'audio'].includes(file.kind) && (
              <Dialog>
                <DialogTrigger render={<Button size="sm" variant="outline" />}>
                  {file.kind === 'image' ? (
                    <img
                      alt="View image"
                      className="size-6 object-cover"
                      loading="lazy"
                      src={src}
                      onError={() => set(src)}
                    />
                  ) : (
                    'View'
                  )}
                </DialogTrigger>
                <DialogContent>
                  <DialogTitle>{file.name}</DialogTitle>
                  {file.kind === 'image' ? (
                    <img
                      alt={file.name}
                      src={src}
                      className="max-h-[70dvh] object-contain"
                    />
                  ) : (
                    <video
                      controls
                      preload="none"
                      className="max-w-full"
                      src={src}
                      onError={() => set(src)}
                    />
                  )}
                </DialogContent>
              </Dialog>
            )}
            <a
              className="text-xs underline"
              download={file.name}
              href={src}
              rel="noreferrer"
              target="_blank"
            >
              Download
            </a>
          </>
        ) : (
          onRefresh && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                set(undefined);
                onRefresh();
              }}
            >
              Refresh
            </Button>
          )
        )}
      </AttachmentActions>
    </Attachment>
  );
}
export function EmailMessage(p: {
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
}) {
  return (
    <section className="space-y-2">
      <h3 className="font-semibold">{p.subject}</h3>
      <details className="text-xs">
        <summary>From {p.from}</summary>To {p.to}
        {p.cc && <p>CC {p.cc}</p>}
        {p.references && <p>Thread {p.references}</p>}
      </details>
      <p dir="auto" className="whitespace-pre-wrap">
        {p.body}
      </p>
      {p.signature && (
        <details>
          <summary>Signature</summary>
          {p.signature}
        </details>
      )}
      {p.history && (
        <details>
          <summary>Quoted history</summary>
          <blockquote className="border-s-2 ps-3">{p.history}</blockquote>
        </details>
      )}
      {p.attachments}
      <div className="flex flex-wrap gap-1">
        {Object.entries(p.actions ?? {}).map(([label, act]) => (
          <Button key={label} variant="outline" size="sm" onClick={act}>
            {label}
          </Button>
        ))}
      </div>
    </section>
  );
}
export function Translation({
  language,
  original,
  translate,
  onUse,
}: {
  language: string;
  original: string;
  translate: () => Promise<string>;
  onUse?: (value: string) => void;
}) {
  const [result, set] = useState<string>(),
    [status, update] = useState<'failed' | 'busy' | 'idle'>('idle'),
    [visible, show] = useState(false);

  function translationLabel() {
    if (visible) {
      return 'Show original';
    }

    if (status === 'busy') {
      return 'Translating…';
    }

    if (status === 'failed') {
      return 'Translation failed · Retry';
    }

    return 'Translate';
  }

  return (
    <div dir="auto">
      {visible && result != null ? result : original}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {language}
        <Button
          size="sm"
          disabled={status === 'busy'}
          variant="ghost"
          onClick={async () => {
            if (result != null) {
              show(!visible);
              return;
            }

            update('busy');

            try {
              set(await translate());
              show(true);
              update('idle');
            } catch {
              update('failed');
            }
          }}
        >
          {translationLabel()}
        </Button>
        {onUse && visible && result && (
          <Button size="sm" onClick={() => onUse(result)}>
            Use translation
          </Button>
        )}
      </div>
    </div>
  );
}
