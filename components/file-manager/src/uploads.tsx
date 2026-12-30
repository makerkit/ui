import { UploadCloud } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent } from 'react';

import { Button } from '@kit/ui/button';

import {
  accepts,
  reference,
  validFileName,
  type Directory,
  type FileIndex,
  type FileRef,
  type FileResult,
} from './model';

export interface UploadBatch {
  requestId: string;
  destination: FileRef;
  files: ReadonlyArray<File>;
}
export type FileUpload = (
  batch: UploadBatch,
  context: {
    signal: AbortSignal;
    progress: (percent: number) => void;
  },
) => Promise<FileResult>;
interface Transfer {
  batch: UploadBatch;
  name: string;
  percent: number;
  state: 'pending' | 'unknown';
}

export function useTransfers(
  index: FileIndex,
  folder: Directory,
  {
    upload,
    disabled,
    t,
  }: {
    upload: FileUpload | undefined;
    disabled: boolean;
    t: (label: string) => string;
  },
) {
  const input = useRef<HTMLInputElement>(null);
  const running = useRef<AbortController | null>(null);
  const [dragging, drag] = useState(false);
  const [transfer, setTransfer] = useState<Transfer>();
  const [message, notify] = useState('');

  const destination = transfer && index.byId.get(transfer.batch.destination.id);

  const canRetry =
    !!upload &&
    destination?.kind === 'folder' &&
    accepts(destination, 'upload');

  const available =
    !!upload && accepts(folder, 'upload') && !disabled && !transfer;

  useEffect(
    () => () => {
      running.current?.abort();
      running.current = null;
    },
    [],
  );

  async function start(batch: UploadBatch, name: string) {
    const target = index.byId.get(batch.destination.id);

    if (
      !upload ||
      running.current ||
      target?.kind !== 'folder' ||
      !accepts(target, 'upload')
    ) {
      return;
    }

    const controller = new AbortController();
    running.current = controller;
    notify('');
    setTransfer({ batch, name, state: 'pending', percent: 0 });

    const progress = (percent: number) => {
      if (!Number.isFinite(percent) || running.current !== controller) {
        return;
      }

      setTransfer({
        batch,
        name,
        state: 'pending',
        percent: Math.round(Math.max(0, Math.min(percent, 100))),
      });
    };

    let result: FileResult;

    try {
      result = await upload(batch, { signal: controller.signal, progress });
    } catch {
      result = { status: 'unknown' };
    }

    if (running.current !== controller) {
      return;
    }

    running.current = null;

    if (result.status === 'unknown') {
      setTransfer({ batch, name, state: 'unknown', percent: 0 });
      return;
    }

    setTransfer(undefined);

    notify(
      result.status === 'saved'
        ? t('Uploaded to {folder}.').replace('{folder}', () => name)
        : result.message,
    );
  }

  function select(files: FileList | null) {
    if (!available || !files?.length) {
      return;
    }

    const selection = Array.from(files);

    if (selection.some((file) => !validFileName(file.name))) {
      notify(t('Choose files with valid names.'));
      return;
    }

    void start(
      {
        requestId: crypto.randomUUID(),
        files: selection,
        destination: reference(folder),
      },
      folder.name,
    );
  }

  const surface = {
    onDragOver(e: DragEvent) {
      if (!e.dataTransfer.types.includes('Files')) {
        return;
      }

      e.preventDefault();
      e.dataTransfer.dropEffect = available ? 'copy' : 'none';
      drag(available);
    },
    onDragLeave(e: DragEvent) {
      if (
        !(e.relatedTarget instanceof Node) ||
        !e.currentTarget.contains(e.relatedTarget)
      ) {
        drag(false);
      }
    },
    onDrop(e: DragEvent) {
      if (!e.dataTransfer.types.includes('Files')) {
        return;
      }

      e.preventDefault();
      drag(false);
      select(e.dataTransfer.files);
    },
  };

  const trigger =
    upload && accepts(folder, 'upload') ? (
      <>
        <input
          ref={input}
          aria-label={t('Select files')}
          type="file"
          multiple
          hidden
          disabled={!available}
          onChange={(event) => {
            select(event.target.files);
            event.target.value = '';
          }}
        />
        <Button
          type="button"
          size="sm"
          disabled={!available}
          onClick={() => input.current?.click()}
        >
          <UploadCloud />
          {t('Upload')}
        </Button>
      </>
    ) : null;

  const status = (
    <>
      {dragging && available && (
        <div className="bg-background/95 text-primary pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-xl border-2 border-dashed">
          <UploadCloud />
          {t('Drop into {folder}').replace('{folder}', () => folder.name)}
        </div>
      )}
      {transfer && (
        <div
          className="bg-muted/40 flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 text-sm"
          data-slot="file-transfer"
        >
          <span className="max-w-full truncate">
            {transfer.batch.files.map((file) => file.name).join(', ')} →{' '}
            {transfer.name}
          </span>
          {transfer.state === 'pending' ? (
            <>
              <progress
                aria-label={t('Upload progress')}
                max={100}
                value={transfer.percent}
                className="h-2 max-w-full flex-1"
              />
              <span>{transfer.percent}%</span>
            </>
          ) : (
            <>
              <span role="alert">
                {canRetry
                  ? t('Upload unconfirmed. Retry the same request.')
                  : t(
                      'Upload unconfirmed. Refresh to check the original destination.',
                    )}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canRetry}
                onClick={() => void start(transfer.batch, transfer.name)}
              >
                {t('Retry upload')}
              </Button>
            </>
          )}
        </div>
      )}
      {message && (
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <span role="status">{message}</span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => notify('')}
          >
            {t('Dismiss')}
          </Button>
        </div>
      )}
    </>
  );

  return { surface, trigger, status, busy: !!transfer };
}
