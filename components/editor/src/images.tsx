import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getSelection, $getRoot, $isRangeSelection } from 'lexical';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Progress } from '@kit/ui/progress';

import { validAsset } from './model';
import { ImageNode } from './nodes';
import type { ImageOptions, Translate } from './types';
export default function Images({
  options,
  close,
  t,
}: {
  options: ImageOptions;
  close: () => void;
  t: Translate;
}) {
  const [editor] = useLexicalComposerContext();
  const [file, choose] = useState<File>();

  const [alt, describe] = useState(''),
    [caption, label] = useState('');

  const [pending, set] = useState<number>();
  const [error, fail] = useState(false);
  const job = useRef<AbortController | null>(null);

  const [range] = useState(() =>
    editor.getEditorState().read(() => $getSelection()?.clone()),
  );

  const [state] = useState(() => editor.getEditorState());
  useEffect(() => () => job.current?.abort(), []);

  async function insert() {
    if (job.current) {
      return;
    }

    const controller = new AbortController();
    job.current = controller;
    set(0);
    fail(false);
    const signal = controller.signal;

    try {
      const asset =
        file && options.upload
          ? {
              id: await options.upload(file, {
                signal,
                progress: (n) => {
                  if (!signal.aborted) {
                    set(n);
                  }
                },
              }),
              alt,
              caption,
            }
          : await options.pick?.();

      if (!asset) {
        return;
      }

      if (signal.aborted) {
        if (file) {
          options.abandon?.(asset.id);
        }

        return;
      }

      if (!validAsset(asset) || !editor.isEditable()) {
        throw Error('Invalid image');
      }

      const same =
        JSON.stringify(state.toJSON()) ===
        JSON.stringify(editor.getEditorState().toJSON());

      editor.update(() => {
        const selection =
          same &&
          $isRangeSelection(range) &&
          range.anchor.getNode().isAttached()
            ? range
            : $getRoot().selectEnd();

        selection.insertNodes([new ImageNode(asset)]);
      });

      close();
      editor.focus();
    } catch {
      if (!signal.aborted) {
        fail(true);
      }
    } finally {
      job.current = null;
      set(undefined);
    }
  }

  const imageAction = () => {
    if (error) {
      return 'Retry';
    }

    if (file) {
      return 'Insert image';
    }

    return 'Choose from library';
  };

  return (
    <div
      className="flex w-full flex-wrap items-center gap-2 border-t p-2"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {options.upload && (
        <>
          <Input
            type="file"
            aria-label={t('Choose image')}
            accept="image/*"
            disabled={pending !== undefined}
            onChange={(e) => choose(e.target.files?.[0])}
          />
          <Input
            placeholder={t('Alternative text')}
            aria-label={t('Alternative text')}
            value={alt}
            maxLength={500}
            onChange={(e) => describe(e.target.value)}
          />
          <Input
            placeholder={t('Caption')}
            aria-label={t('Caption')}
            value={caption}
            maxLength={1000}
            onChange={(e) => label(e.target.value)}
          />
        </>
      )}
      {pending !== undefined && (
        <Progress
          className="w-full"
          aria-label={t('Uploading')}
          value={pending}
        />
      )}
      {error && (
        <span role="alert" className="text-destructive text-sm">
          {t('Image upload failed')}
        </span>
      )}
      <Button
        type="button"
        size="sm"
        disabled={pending !== undefined || (!file && !options.pick)}
        onClick={() => void insert()}
      >
        {t(imageAction())}
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={close}>
        {t('Cancel')}
      </Button>
    </div>
  );
}
