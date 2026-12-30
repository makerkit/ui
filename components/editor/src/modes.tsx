import { useState } from 'react';

import { Button } from '@kit/ui/button';
import { Textarea } from '@kit/ui/textarea';

import { exportHtml, importHtml } from './html';
import { exportMarkdown, importMarkdown } from './markdown';
import type { EditorDocument } from './model';
import { RichText } from './render';
import type { Translate } from './types';
export function EditorSource({
  value,
  format,
  onApply,
  onCancel,
  translate: t = (s) => s,
}: {
  value: EditorDocument;
  format: 'html' | 'markdown';
  onApply: (doc: EditorDocument) => void;
  onCancel: () => void;
  translate?: Translate;
}) {
  const [base] = useState(value);

  const [source, set] = useState(() =>
    format === 'html' ? exportHtml(value) : exportMarkdown(value),
  );

  const [preview, review] = useState<EditorDocument>();
  const [invalid, fail] = useState(false);
  const conflict = JSON.stringify(base) !== JSON.stringify(value);

  return (
    <div className="space-y-3">
      <Textarea
        aria-label={t('Source')}
        className="min-h-64 font-mono"
        value={source}
        onChange={(e) => {
          set(e.target.value);
          review(undefined);
          fail(false);
        }}
      />
      {invalid && (
        <p role="alert">
          {t('Cannot convert this source. Your original is unchanged.')}
        </p>
      )}
      {conflict && (
        <p role="alert">{t('Content changed. Reopen source to continue.')}</p>
      )}
      {preview && (
        <>
          <p role="status" className="text-sm">
            {t(
              'Review before replacing. Formatting, mentions, images and unsupported elements can be lost.',
            )}
          </p>
          <RichText value={preview} />
        </>
      )}
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          disabled={conflict}
          onClick={() => {
            if (preview) {
              onApply(preview);
              return;
            }

            try {
              review(
                format === 'html' ? importHtml(source) : importMarkdown(source),
              );
            } catch {
              fail(true);
            }
          }}
        >
          {t(preview ? 'Replace document' : 'Review changes')}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          {t('Cancel')}
        </Button>
      </div>
    </div>
  );
}
