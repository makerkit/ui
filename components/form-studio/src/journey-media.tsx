'use client';
import { Crosshair, ImagePlus, Images, Trash2, Upload } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { FormCover } from '@kit/forms';
import {
  imageSource,
  type ConversationMedia,
  type ConversationScreen,
} from '@kit/forms/model';
import { Button } from '@kit/ui/button';

import type { MediaAdapter } from './contracts';
import type { Device } from './journey-canvas';
import {
  Color,
  Entry,
  Section,
  Segmented,
  Setting,
  Slider,
} from './journey-controls';
import type { Patch } from './journey-model';
import { StudioSelect } from './picker';

type Phone = NonNullable<ConversationMedia['mobile']>;

const artOf = (source: string) =>
  /\.(mp4|webm|ogv|mov)([?#]|$)/i.test(source) ? 'video' : 'image';

const unusable = (source: string) =>
  imageSource(source) ? undefined : 'Use an https address or a local path.';

export type MediaUpload = {
  percent?: number | undefined;
  problem?: string | undefined;
  send: (file: File) => void;
  cancel: () => void;
};

/** Files sent from one place. Another file for the same target replaces the
 * first, while other targets keep theirs. Leaving cancels all of them. */
export function useMediaUpload(
  media: MediaAdapter | undefined,
  apply: (target: string, patch: Patch<ConversationMedia>) => void,
): ((target: string) => MediaUpload) | undefined {
  const [states, show] = useState<
    Record<string, { percent?: number; problem?: string }>
  >({});

  const active = useRef(new Map<string, AbortController>());
  const done = useRef(apply);
  const upload = media?.upload;

  useLayoutEffect(() => {
    done.current = apply;
  });

  useEffect(() => {
    const running = active.current;

    return () => {
      for (const controller of running.values()) {
        controller.abort();
      }

      running.clear();
    };
  }, []);

  if (!upload) {
    return;
  }

  function update(
    target: string,
    state: { percent?: number; problem?: string },
  ) {
    show((now) => ({ ...now, [target]: state }));
  }

  function cancel(target: string) {
    active.current.get(target)?.abort();
    active.current.delete(target);
    update(target, {});
  }

  async function send(target: string, file: File) {
    cancel(target);

    if (!/^(image|video)\//.test(file.type)) {
      return update(target, { problem: 'Choose an image or a video.' });
    }

    if (media?.maxBytes && file.size > media.maxBytes) {
      return update(target, {
        problem:
          'Choose a file under ' +
          Math.max(1, Math.floor(media.maxBytes / 1_000_000)) +
          ' MB.',
      });
    }

    const controller = new AbortController();
    const current = () => active.current.get(target) === controller;
    active.current.set(target, controller);
    update(target, { percent: 0 });

    try {
      const source = await upload!(file, controller.signal, (percent) => {
        if (current()) {
          update(target, { percent });
        }
      });

      if (!current()) {
        return;
      }

      if (unusable(source)) {
        throw Error('Unusable address');
      }

      active.current.delete(target);
      update(target, {});

      done.current(target, {
        art: file.type.startsWith('video/') ? 'video' : 'image',
        source,
        // The old description belongs to the old picture.
        alt: undefined,
      });
    } catch {
      if (!current()) {
        return;
      }

      active.current.delete(target);
      update(target, { problem: 'The file was not uploaded. Try again.' });
    }
  }

  return (target) => ({
    ...states[target],
    send: (file) => void send(target, file),
    cancel: () => cancel(target),
  });
}

const names = { horizon: 'Horizon', coast: 'Coast', ember: 'Ember' } as const;

const sides = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'top', label: 'Top' },
  { value: 'inline', label: 'Inside the page' },
  { value: 'background', label: 'Background' },
] as const;

const small = [
  { value: 'top', label: 'Top' },
  { value: 'inline', label: 'Inside the page' },
  { value: 'background', label: 'Background' },
  { value: 'none', label: 'Hidden' },
] as const;

export function MediaSection({
  screen,
  inherited,
  scope,
  device,
  media,
  upload,
  arranging,
  arrange,
  edit,
}: {
  /** What respondents see here, inherited media included. */
  screen: ConversationScreen;
  inherited: boolean;
  scope: 'screen' | 'all';
  device: Device;
  media: MediaAdapter | undefined;
  upload: MediaUpload | undefined;
  arranging: boolean;
  /** Omitted where there is no picture to point at. */
  arrange?: ((on: boolean) => void) | undefined;
  edit: (patch: Patch<ConversationMedia>, typing?: string) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const { art, source, mobile } = screen;
  const shown = !!art && art !== 'none';
  const pictured = art === 'image' || art === 'video';
  const sending = pictured ? 'Replace' : 'Upload';
  const phone = device === 'phone';
  const side = screen.side ?? 'left';

  const phoneSide =
    mobile?.side ?? (side === 'inline' || side === 'background' ? side : 'top');

  /** On the phone canvas these settings apply to phones only. */
  function adjust(patch: Patch<Phone>, typing?: string) {
    if (!phone) {
      return edit(patch as Patch<ConversationMedia>, typing);
    }

    const next: Phone = { ...mobile, ...(patch as Phone) };

    for (const key of Object.keys(next) as Array<keyof Phone>) {
      if (next[key] === undefined) {
        delete next[key];
      }
    }

    edit({ mobile: Object.keys(next).length ? next : undefined }, typing);
  }

  const setting = (key: keyof Phone, name: string) => ({
    label: phone ? name + ' on phones' : name,
    own: phone && mobile?.[key] !== undefined ? true : undefined,
    reset: () => adjust({ [key]: undefined }),
  });

  return (
    <Section
      title="Media"
      action={
        shown ? (
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Remove media"
            title="Remove media"
            onClick={() =>
              // On one screen, removing must also hide what is inherited.
              edit({
                art: scope === 'all' ? undefined : 'none',
                source: undefined,
                alt: undefined,
              })
            }
          >
            <Trash2 />
          </Button>
        ) : undefined
      }
    >
      {inherited && shown && (
        <p className="text-muted-foreground text-xs">From all screens</p>
      )}
      {(upload || media?.select) && (
        <div className="flex flex-wrap gap-2">
          {upload && (
            <>
              <input
                ref={file}
                type="file"
                hidden
                aria-label="Media file"
                accept={media?.accept ?? 'image/*,video/*'}
                onChange={(e) => {
                  const [chosen] = e.target.files ?? [];

                  if (chosen) {
                    upload.send(chosen);
                  }

                  e.target.value = '';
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
                {pictured ? <ImagePlus /> : <Upload />}
                {upload.percent === undefined
                  ? sending
                  : 'Cancel ' + Math.round(upload.percent) + '%'}
              </Button>
            </>
          )}
          {media?.select && (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                void media.select!().then((found) => {
                  if (!found || unusable(found.source)) {
                    return;
                  }

                  edit({
                    art: artOf(found.source),
                    source: found.source,
                    alt: found.alt || undefined,
                  });
                })
              }
            >
              <Images />
              Library
            </Button>
          )}
        </div>
      )}
      {upload?.problem && (
        <p role="alert" className="text-destructive text-xs">
          {upload.problem}
        </p>
      )}
      <Entry
        label="Image or video address"
        placeholder="Image or video address"
        value={pictured ? (source ?? '') : ''}
        invalid={unusable}
        save={(value) =>
          edit(
            value
              ? { art: artOf(value), source: value, alt: undefined }
              : { art: 'none', source: undefined, alt: undefined },
          )
        }
      />
      <div className="grid grid-cols-3 gap-2">
        {(['horizon', 'coast', 'ember'] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-label={'Screen ' + key}
            title={names[key]}
            aria-pressed={art === key}
            onClick={() => edit({ art: key, source: undefined })}
            className="ring-offset-background focus-visible:ring-ring h-11 overflow-hidden rounded-md hover:opacity-85 focus-visible:ring-2 aria-pressed:ring-2 aria-pressed:ring-indigo-500 aria-pressed:ring-offset-2 [&_svg]:h-full"
          >
            <FormCover cover={key} />
          </button>
        ))}
      </div>
      {shown && (
        <>
          <Setting {...setting('side', 'Position')}>
            <StudioSelect
              label="Media position"
              value={phone ? phoneSide : side}
              choices={phone ? small : sides}
              onChange={(value) => adjust({ side: value as Phone['side'] })}
            />
          </Setting>
          {pictured && (
            <>
              <Setting {...setting('fit', 'Fit')}>
                <Segmented
                  label="Media fit"
                  value={
                    (phone ? mobile?.fit : undefined) ?? screen.fit ?? 'cover'
                  }
                  options={[
                    { value: 'cover', label: 'Fill' },
                    { value: 'contain', label: 'Show all' },
                  ]}
                  onChange={(fit) => adjust({ fit })}
                />
              </Setting>
              <Setting {...setting('zoom', 'Crop')}>
                <Slider
                  label="Media crop"
                  value={(phone ? mobile?.zoom : undefined) ?? screen.zoom ?? 1}
                  min={1}
                  max={3}
                  step={0.05}
                  unit="×"
                  onChange={(zoom) => adjust({ zoom }, 'zoom')}
                />
              </Setting>
              {arrange && (
                <Button
                  size="sm"
                  variant="outline"
                  aria-pressed={arranging}
                  className="aria-pressed:border-indigo-500 aria-pressed:bg-indigo-500/10"
                  onClick={() => arrange(!arranging)}
                >
                  <Crosshair />
                  Focal point
                </Button>
              )}
            </>
          )}
          <Setting
            label="Brightness"
            own={screen.brightness === undefined ? undefined : true}
            reset={() => edit({ brightness: undefined })}
          >
            <Slider
              label="Brightness"
              value={screen.brightness ?? (side === 'background' ? -40 : 0)}
              min={-100}
              max={100}
              step={5}
              onChange={(brightness) => edit({ brightness }, 'brightness')}
            />
          </Setting>
          <Setting
            label="Overlay"
            own={screen.overlay === undefined ? undefined : true}
            reset={() => edit({ overlay: undefined })}
          >
            <Color
              label="Overlay color"
              value={screen.overlay}
              fallback="#000000"
              onChange={(overlay) =>
                edit(
                  { overlay, brightness: screen.brightness ?? -40 },
                  'overlay',
                )
              }
            />
          </Setting>
          {pictured && (
            <Setting label="Alternative text">
              <Entry
                label="Alternative text"
                placeholder="Describe it, or leave empty"
                value={screen.alt ?? ''}
                save={(alt) => edit({ alt: alt || undefined })}
              />
            </Setting>
          )}
        </>
      )}
    </Section>
  );
}
