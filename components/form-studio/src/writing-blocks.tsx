'use client';
import { useState, type ReactNode } from 'react';

import { BlockFrame } from '@kit/forms';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import type { BlockRef } from './contracts';
import { editBlocks } from './responsive';
import type { StudioState } from './store';
import { documentPage } from './studio-document';
import { useStoreValue, useWriting } from './writing-context';
import { WritingQuestion } from './writing-question';

function blockAt({ definition, presentation }: StudioState, at: BlockRef) {
  const step = definition.steps.find((s) => s.id === at.page);
  return step && documentPage(step, presentation).byId.get(at.id);
}

export function WritingBlock({ page, id }: BlockRef) {
  const at = { page, id };
  const block = useStoreValue((state) => blockAt(state, at));

  if (!block) {
    return null;
  }

  if (block.field) {
    return <WritingQuestion at={at} />;
  }

  if (block.kind === 'image') {
    return (
      <WritingImage
        at={at}
        src={block.style?.source ?? block.src ?? ''}
        alt={block.alt ?? ''}
      >
        <BlockFrame block={block} />
      </WritingImage>
    );
  }

  return (
    <div className={block.kind === 'divider' ? 'py-3' : ''}>
      <BlockFrame block={block} />
    </div>
  );
}

function WritingImage({
  at,
  src,
  alt,
  children,
}: {
  at: BlockRef;
  src: string;
  alt: string;
  children: ReactNode;
}) {
  const session = useWriting();
  const [open, toggle] = useState(false);
  const [pending, wait] = useState(false);
  const { media } = session.studio();

  function save(next: { src?: string; alt?: string }) {
    session.store.flush();

    session.studio().commit(
      editBlocks(session.store.get(), [at], (block) => {
        const { src: before, alt: name, style, ...rest } = block;
        const source = next.src ?? before;
        const text = next.alt ?? name;
        const { source: designed, ...look } = style ?? {};
        const kept = next.src === undefined && designed;

        return {
          ...rest,
          ...(style && {
            style: { ...look, ...(kept && { source: designed }) },
          }),
          ...(source && { src: source }),
          ...(text && { alt: text }),
        };
      }),
    );
  }

  async function bring(
    load: () => Promise<{ source: string; alt?: string } | undefined>,
  ) {
    wait(true);

    try {
      const found = await load();

      if (!found) {
        return;
      }

      save({ src: found.source, ...(found.alt && { alt: found.alt }) });
      toggle(false);
    } catch {
      session.studio().report('The image was not added. Try again.');
    } finally {
      wait(false);
    }
  }

  function upload(file: File | undefined) {
    if (!file || !media?.upload) {
      return;
    }

    if (media.maxBytes && file.size > media.maxBytes) {
      session.studio().report('This image is too large.');
      return;
    }

    const { upload: send } = media;

    void bring(async () => ({
      source: await send(file, new AbortController().signal, () => {}),
    }));
  }

  return (
    <div className="group/image relative">
      {children}
      <Popover open={open} onOpenChange={toggle}>
        <PopoverTrigger
          type="button"
          data-chrome=""
          className="bg-background/90 absolute end-2 top-2 rounded-md border px-2 py-1 text-xs opacity-0 focus-visible:opacity-100 in-data-selected:opacity-100 aria-expanded:opacity-100 pointer-coarse:opacity-100 [[data-writing-host]:not([data-typing])_&]:group-hover/image:opacity-100"
        >
          Change image
        </PopoverTrigger>
        <PopoverContent align="center" className="grid w-72 gap-3 p-3">
          <label className="grid gap-1.5 text-xs">
            Image address
            <Input
              type="url"
              placeholder="https://"
              defaultValue={src}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') {
                  return;
                }

                e.preventDefault();
                toggle(false);
                e.currentTarget.blur();
              }}
              onBlur={(e) => {
                const next = e.target.value.trim();

                if (next !== src) {
                  save({ src: next });
                }
              }}
            />
          </label>
          <label className="grid gap-1.5 text-xs">
            Description for screen readers
            <Input
              defaultValue={alt}
              onBlur={(e) => {
                const next = e.target.value.trim();

                if (next !== alt) {
                  save({ alt: next });
                }
              }}
            />
          </label>
          {media?.upload && (
            <label className="grid gap-1.5 text-xs">
              {pending ? 'Uploading…' : 'Upload'}
              <input
                type="file"
                disabled={pending}
                accept={media.accept ?? 'image/*'}
                onChange={(e) => {
                  upload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          )}
          {media?.select && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => void bring(media.select!)}
            >
              Choose from library
            </Button>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
