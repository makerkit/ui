'use client';
import { ImagePlus, Images } from 'lucide-react';
import { useContext, useRef } from 'react';

import { imageSource, type FormLayoutBlock as Block } from '@kit/forms/model';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import { act } from './block-actions';
import { pictureKeys, Group, Row, Range, Choices } from './block-controls';
import type { Edit } from './block-inspector';
import type { BlockRef } from './contracts';
import { Uploads, useDesign } from './design-context';
import type { Studio } from './model';
import { editBlocks } from './responsive';

function PictureFile({
  studio: s,
  refs,
  replace,
  show,
}: Edit & { replace: boolean; show: (source: string) => void }) {
  const { size } = useDesign();
  const file = useRef<HTMLInputElement>(null);
  const upload = useContext(Uploads)?.(refs[0]!, size);
  const select = s.media?.select;
  const idle = replace ? 'Replace' : 'Upload';

  if (!upload && !select) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {upload && (
        <>
          <input
            ref={file}
            type="file"
            hidden
            aria-label="Image file"
            accept="image/*"
            onChange={(event) => {
              const [chosen] = event.target.files ?? [];
              event.target.value = '';

              if (!chosen) {
                return;
              }

              if (chosen.type.startsWith('image/')) {
                upload.send(chosen);
              } else {
                s.report('Choose an image.');
              }
            }}
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              upload.percent === undefined
                ? file.current?.click()
                : upload.cancel()
            }
          >
            <ImagePlus />
            {upload.percent === undefined
              ? idle
              : 'Cancel ' + Math.round(upload.percent) + '%'}
          </Button>
        </>
      )}
      {select && (
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            void select().then((found) => {
              if (found && imageSource(found.source)) {
                show(found.source);
              }
            })
          }
        >
          <Images />
          Library
        </Button>
      )}
      {upload?.problem && (
        <p role="alert" className="text-destructive w-full text-xs">
          {upload.problem}
        </p>
      )}
    </div>
  );
}

export function Picture(e: Edit) {
  const { size } = useDesign();
  const { block, studio: s, refs, values } = e;
  const address = values.source ?? block.src ?? '';

  const patch = (delta: Partial<Pick<Block, 'src' | 'alt'>>) =>
    s.commit({
      ...editBlocks(s.store.get(), refs, (b) => ({ ...b, ...delta })),
      typing: 'image ' + block.id + Object.keys(delta).join(),
    });

  const show = (source: string) =>
    size === 'desktop' && !e.values.source
      ? patch({ src: source })
      : e.update({ source });

  return (
    <Group title="Image" edit={e} keys={pictureKeys} open>
      <PictureFile {...e} replace={!!address} show={show} />
      <Row {...e} label="Address" keys={['source']}>
        <Input
          aria-label="Image address"
          value={address}
          placeholder="https://… or /images/…"
          onChange={(event) => show(event.target.value)}
        />
        {address && !imageSource(address) && (
          <small role="alert">
            Use an https address or a path that starts with /.
          </small>
        )}
      </Row>
      <label className="grid gap-1.5 text-xs">
        Description for screen readers
        <Input
          value={block.alt ?? ''}
          onChange={(event) => patch({ alt: event.target.value })}
        />
      </label>
      <Choices
        {...e}
        label="Fit"
        name="fit"
        value={values.fit ?? block.fit ?? 'cover'}
        items={[
          ['cover', 'Crop to fill'],
          ['contain', 'Show all'],
        ]}
      />
      {(values.fit ?? block.fit ?? 'cover') === 'cover' && (
        <>
          <Range
            {...e}
            label="Focus across"
            name="focalX"
            max={100}
            fallback={50}
            unit="%"
          />
          <Range
            {...e}
            label="Focus down"
            name="focalY"
            max={100}
            fallback={50}
            unit="%"
          />
        </>
      )}
    </Group>
  );
}

/** Keyboard and pointer alternatives to dragging, always in the same place. */
export function Arrange({
  studio: s,
  refs,
}: {
  studio: Studio;
  refs: ReadonlyArray<BlockRef>;
}) {
  return (
    <div className="flex flex-wrap gap-1.5 border-t pt-4">
      {(
        [
          ['duplicate', 'Duplicate'],
          ['section', 'Group'],
          ['columns', 'Make columns'],
          ['remove', 'Delete'],
        ] as const
      ).map(([action, label]) => (
        <button
          key={action}
          type="button"
          className="hover:bg-muted rounded-md border px-2.5 py-1.5 text-xs"
          onClick={() => act(s, action, refs)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
