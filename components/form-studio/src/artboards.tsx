'use client';
import {
  Columns2,
  Monitor,
  Tablet,
  Smartphone,
  Minus,
  Plus,
  Scan,
  GitBranch,
} from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
  type ReactNode,
} from 'react';

import type { FormSize } from '@kit/forms/model';

import { BlockMenu } from './block-menu';
import { useDesign } from './design-context';
import { useDesignSurface } from './design-surface';
import { useMarquee } from './marquee';
import { Mirror } from './mirror';
import type { Studio } from './model';
import { box, DesignOverlay } from './overlay';
import { sizeName } from './responsive';

type Device = (typeof sizeName)[FormSize];
type View = Device | 'Compare';

export function Artboards({
  studio: s,
  surface,
  children,
  logic,
  navigation,
  inspector,
}: {
  studio: Studio;
  surface: RefObject<HTMLElement | null>;
  children: ReactNode;
  logic: (() => void) | undefined;
  navigation: ReactNode;
  inspector: ReactNode;
}) {
  const [available, measure] = useState(0);
  const [together, compare] = useState<boolean>();
  const chosen = useRef(false);
  const [manual, scale] = useState<number>();

  const pointer = useRef<{ x: number; y: number; left: number; top: number }>(
    null,
  );

  // The size being edited lives in one place, whoever changes it.
  const { size, resize } = useDesign();
  const active: Device = sizeName[size];

  const view: View =
    size !== 'tablet' && (together ?? available >= 795) ? 'Compare' : active;

  const select = (device: Device) => {
    chosen.current = true;
    resize(device.toLowerCase() as FormSize);
  };

  const events = useDesignSurface(s, surface, !!available);
  const area = useMarquee(s, surface);

  // A phone starts with the layout that fits it.
  useLayoutEffect(() => {
    if (!available || chosen.current) {
      return;
    }

    chosen.current = true;

    if (available < 490) {
      resize('mobile');
    }
  }, [available, resize]);

  const desktop = s.presentation.theme.width === 'wide' ? 768 : 640;
  const gap = 32;

  const width = {
    Compare: desktop + 375 + gap,
    Mobile: 375,
    Tablet: 560,
    Desktop: desktop,
  }[view];

  const padding = available < 480 ? 16 : 48;
  const fit = available ? Math.min(1, (available - padding) / width) : 1;
  const zoom = manual ?? Math.max(view === 'Compare' ? 0.54 : 0.46, fit);

  const devices: Array<Device> =
    view === 'Compare' ? ['Desktop', 'Mobile'] : [view];

  const changeZoom = (delta: number) =>
    scale(Math.max(0.4, Math.min(1.6, Math.round(zoom * 10 + delta) / 10)));

  useLayoutEffect(() => {
    const el = surface.current;

    if (!el) {
      return;
    }

    const update = () => measure(el.clientWidth);
    const observer = new ResizeObserver(update);
    observer.observe(el);
    update();
    return () => observer.disconnect();
  }, [surface]);

  useEffect(() => {
    const el = surface.current;

    if (!el) {
      return;
    }

    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }

      event.preventDefault();
      const x = event.clientX - el.getBoundingClientRect().left;
      const y = event.clientY - el.getBoundingClientRect().top;

      const next = Math.min(
        1.6,
        Math.max(0.4, zoom * Math.exp(-event.deltaY * 0.005)),
      );

      const left = ((el.scrollLeft + x) * next) / zoom - x;
      const top = ((el.scrollTop + y) * next) / zoom - y;
      scale(next);
      requestAnimationFrame(() => el.scrollTo(left, top));
    };

    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [surface, zoom]);

  return (
    <>
      <div className="bg-muted/50 flex min-w-0 items-center justify-between gap-1 border-b px-2 py-2 @lg:px-4">
        {navigation}
        <div
          role="group"
          aria-label="Artboard view"
          className="bg-card text-foreground/75 flex items-center gap-0.5 rounded-lg border p-0.5 shadow-xs"
        >
          {(
            [
              ['Desktop', Monitor],
              ['Tablet', Tablet],
              ['Mobile', Smartphone],
              ['Compare', Columns2],
            ] as const
          ).map(([name, Icon]) => (
            <button
              key={name}
              aria-label={name + ' canvas'}
              title={name + ' canvas'}
              aria-pressed={view === name}
              type="button"
              onClick={() => {
                compare(name === 'Compare');
                scale(undefined);

                if (name !== 'Compare') {
                  select(name);
                } else if (active === 'Tablet') {
                  select('Desktop');
                }

                surface.current?.scrollTo(0, 0);
              }}
              className="hover:bg-muted flex h-7 items-center gap-1.5 rounded-md px-1.5 text-xs font-medium aria-pressed:bg-indigo-500/10 aria-pressed:text-indigo-700 @7xl:px-2 dark:aria-pressed:text-indigo-300"
            >
              <Icon size={15} />
              <span className="hidden @7xl:block">{name}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <div className="text-foreground/75 [&_button:hover]:bg-card hidden items-center @md:flex [&_button]:grid [&_button]:h-7 [&_button]:min-w-7 [&_button]:place-content-center [&_button]:rounded-md">
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out"
              disabled={zoom <= 0.4}
              onClick={() => changeZoom(-1)}
            >
              <Minus size={14} />
            </button>
            <button
              type="button"
              aria-label={Math.round(zoom * 100) + '% · Actual size'}
              title="Actual size"
              className="w-11 text-xs tabular-nums"
              onClick={() => scale(1)}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in"
              disabled={zoom >= 1.6}
              onClick={() => changeZoom(1)}
            >
              <Plus size={14} />
            </button>
            <button
              type="button"
              aria-label="Fit canvas"
              title="Fit canvas"
              onClick={() => {
                scale(undefined);
                surface.current?.scrollTo(0, 0);
              }}
            >
              <Scan size={15} />
            </button>
          </div>
          {inspector}
        </div>
      </div>
      <section
        ref={surface}
        aria-label="Editing surface"
        data-design-surface=""
        tabIndex={0}
        {...events}
        className="dark:bg-muted/40 relative row-start-2 min-w-0 cursor-grab overflow-auto overscroll-contain bg-slate-100/70 pb-14 active:cursor-grabbing @3xl:col-start-2"
        style={{
          backgroundImage:
            'radial-gradient(color-mix(in srgb, var(--foreground) 12%, transparent) .7px,transparent .8px)',
          backgroundSize: '16px 16px',
        }}
        onPointerDown={(e) => {
          if (
            e.button !== 0 ||
            e.pointerType === 'touch' ||
            (e.target as HTMLElement).closest('[data-board],[data-chrome]')
          ) {
            return;
          }

          const el = e.currentTarget;
          el.setPointerCapture(e.pointerId);

          pointer.current = {
            x: e.clientX,
            y: e.clientY,
            left: el.scrollLeft,
            top: el.scrollTop,
          };
        }}
        onPointerMove={(e) => {
          const pos = pointer.current;

          if (!pos || !e.currentTarget.hasPointerCapture(e.pointerId)) {
            return;
          }

          e.currentTarget.scrollTo(
            pos.left + pos.x - e.clientX,
            pos.top + pos.y - e.clientY,
          );
        }}
        onLostPointerCapture={() => {
          pointer.current = null;
        }}
      >
        <div
          className="mx-auto flex w-max items-start gap-8 px-2 pt-4"
          style={{ zoom, maxWidth: available ? undefined : '100%' }}
        >
          {devices.map((device) => {
            const mirror = active !== device;
            const size = { Mobile: 375, Tablet: 560, Desktop: desktop }[device];

            const Icon = { Mobile: Smartphone, Tablet, Desktop: Monitor }[
              device
            ];

            return (
              <div
                key={device}
                data-board={device}
                data-editing={!mirror}
                tabIndex={-1}
                style={{ width: size }}
                className="group/board min-w-0 cursor-auto"
              >
                <div className="text-foreground/75 flex h-10 items-center justify-between gap-3 text-sm font-medium">
                  <button
                    type="button"
                    className="hover:bg-background flex items-center gap-2 rounded-md px-1 py-1 aria-pressed:text-indigo-700 dark:aria-pressed:text-indigo-300"
                    aria-label={'Edit ' + device + ' ' + size + ' px layout'}
                    aria-pressed={!mirror}
                    onClick={() => select(device)}
                  >
                    <Icon size={16} />
                    {device}{' '}
                    <span className="text-foreground/70 text-xs font-normal">
                      {size} px
                    </span>
                  </button>
                  {logic && !mirror && (
                    <button
                      type="button"
                      onClick={logic}
                      aria-label={
                        'Edit page logic' +
                        (s.step.branches?.length
                          ? ' · ' + s.step.branches.length
                          : '')
                      }
                      className="bg-card hover:bg-muted flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs"
                    >
                      <GitBranch size={13} />
                      Logic
                      {s.step.branches?.length
                        ? ' · ' + s.step.branches.length
                        : ''}
                    </button>
                  )}
                </div>
                <Mirror.Provider value={mirror}>
                  <div
                    aria-hidden={mirror || undefined}
                    className={
                      mirror ? 'cursor-pointer [&_*]:cursor-pointer' : ''
                    }
                    onClickCapture={(e) => {
                      if (mirror) {
                        select(device);
                        const target = e.target as HTMLElement;

                        if (target.matches('textarea')) {
                          requestAnimationFrame(() => target.focus());
                        }
                      }
                    }}
                  >
                    {children}
                  </div>
                </Mirror.Provider>
              </div>
            );
          })}
        </div>
        <DesignOverlay studio={s} surface={surface} />
        {area && (
          <div
            data-marquee=""
            className="pointer-events-none absolute z-30 rounded-sm border border-indigo-500 bg-indigo-500/10"
            style={box(area)}
          />
        )}
      </section>
      <BlockMenu studio={s} />
    </>
  );
}
