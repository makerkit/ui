import type { FormSize } from '@kit/forms/model';

import type { BlockRef, EditPlan } from './contracts';
import { createDropPreview } from './drop-preview';
import type { FragmentData } from './fragments';
import { measure, type Scene } from './geometry';
import type { Studio } from './model';
import {
  currentSlot,
  destinationOf,
  detect,
  sameSlot,
  slots,
  type Candidate,
  type Moving,
  type Resolution,
  type Slot,
} from './placement';
import { opening, selecting } from './plan';
import type { Stage } from './stage';
import type { Structure } from './structure';
import { documentPage } from './studio-document';
export { swallowClick } from './drag-ghost';
import { swallowClick, createGhost } from './drag-ghost';

export type DragContent =
  | { type: 'blocks'; blocks: ReadonlyArray<BlockRef> }
  | { type: 'new'; content: FragmentData }
  | { type: 'page'; page: string };

export type DragSource = {
  label: string;
  content: () => DragContent | undefined;
};

export type Surface = {
  /** The scroll container that holds the pages. */
  element: HTMLElement;
  size: () => FormSize;
  /** Allow new columns at the sides of a block. */
  beside: boolean;
  /** Rearrange a copy of the surface, or only draw a line, as an outline does. */
  preview: 'live' | 'line';
};

export type DragState = {
  active: boolean;
  /** Set while the arrow keys move the block. */
  keys: boolean;
  /** Read to assistive technology. */
  message: string;
  /** New content to render for the preview. */
  content?: FragmentData | undefined;
};

const START = 5;

const PRESS = 320;

const IDLE: DragState = { active: false, keys: false, message: '' };

export type Active = {
  source: DragSource;
  content: DragContent;
  structure: Structure;
  version: number;
  /** One answer per destination: nothing changes while a drag lasts. */
  checked: Map<string, EditPlan>;
  scenes: Map<Surface, Scene>;
  stages: Map<Surface, Stage>;
  surface?: Surface | undefined;
  candidate: Candidate;
  resolution: Resolution;
  page?: { before?: string } | undefined;
  ghost?: HTMLElement;
  grab: { x: number; y: number };
  start: { x: number; y: number };
  /** From the handle to the block it moves. */
  lead: number;
  keys?: { list: Array<Slot>; at: number };
};

export type DragSession = ReturnType<typeof createDragSession>;

export function createDragSession(env: {
  studio: () => Studio;
  structure: () => Structure;
  /** Rendered new content, by block ID. */
  stamps: () => ReadonlyMap<string, HTMLElement>;
  /** Apply state before the next paint, so stamps exist when measured. */
  flush: (run: () => void) => void;
}) {
  const surfaces = new Set<Surface>();
  const listeners = new Set<() => void>();
  let state = IDLE;
  let drag: Active | undefined;
  let stop = () => {};
  let frame = 0;
  let pointer = { x: 0, y: 0 };

  function publish(next: DragState) {
    state = next;

    env.flush(() => {
      for (const listener of Array.from(listeners)) {
        listener();
      }
    });
  }

  function moving(content: DragContent): Moving {
    return content.type === 'blocks'
      ? {
          page: content.blocks[0]!.page,
          ids: new Set(content.blocks.map((b) => b.id)),
        }
      : { ids: new Set() };
  }

  function sceneOf(surface: Surface) {
    let scene = drag!.scenes.get(surface);

    if (!scene) {
      const { definition, presentation } = env.studio().store.get();

      scene = measure(
        surface.element,
        { definition, presentation },
        surface.beside && surface.size() !== 'mobile',
      );

      drag!.scenes.set(surface, scene);
    }

    return scene;
  }

  function begin({
    source,
    handle,
    at,
    keys,
  }: {
    source: DragSource;
    handle: HTMLElement;
    at: { x: number; y: number };
    keys: boolean;
  }) {
    const s = env.studio();
    s.store.flush();
    const content = source.content();

    if (!content) {
      return false;
    }

    const { definition, presentation, version } = s.store.get();

    if (content.type === 'blocks') {
      const locked = content.blocks.some(({ page, id }) => {
        const step = definition.steps.find((x) => x.id === page);

        return !step || documentPage(step, presentation).byId.get(id)?.locked;
      });

      if (locked) {
        s.report('Unlock this layer to move it.');
        return false;
      }
    }

    publish({
      active: true,
      keys,
      message: keys
        ? source.label +
          ' picked up. Use the arrow keys to move, Enter to place, Escape to cancel.'
        : '',
      ...(content.type === 'new' && { content: content.content }),
    });

    const origin = elementOf(content);
    const box = (origin ?? handle).getBoundingClientRect();
    const grip = handle.getBoundingClientRect();

    drag = {
      source,
      content,
      structure: env.structure(),
      version,
      checked: new Map(),
      scenes: new Map(),
      stages: new Map(),
      candidate: null,
      resolution: { type: 'none' },
      start: at,
      grab: { x: at.x - box.left, y: at.y - box.top },
      lead: grip.right <= box.left + 4 ? box.left + 12 - at.x : 0,
    };

    if (!keys) {
      drag.ghost = createGhost(origin ?? handle, box, drag.grab);
    }

    document.documentElement.dataset.dragging = '';
    return true;
  }

  const {
    elementOf,
    surfaceAt,
    choose,
    check,
    taking,
    plan,
    line,
    moveLabel,
    clearPreview,
  } = createDropPreview(env, {
    surfaces,
    moving,
    sceneOf,
    announce,
    current: () => drag!,
  });

  function announce(message: string) {
    if (!drag || message === state.message) {
      return;
    }

    if (state.keys || !message) {
      publish({ ...state, message });
    }
  }

  function update() {
    const d = drag;

    if (!d || d.keys) {
      return;
    }

    const { x, y } = pointer;

    if (d.ghost) {
      d.ghost.style.transform = `translate(${x}px, ${y}px)`;
    }

    moveLabel(x, y);
    const surface = surfaceAt(x, y);

    if (!surface) {
      d.page = undefined;
      choose(undefined, null, 0);
      return;
    }

    scroll(surface.element, x, y);
    const bounds = surface.element.getBoundingClientRect();

    // A handle beside the block aims where the block is, until the pointer has
    // travelled far enough sideways to aim for itself.
    const reach = Math.max(0, 1 - Math.abs(x - d.start.x) / 80);

    const point = {
      x: x - bounds.left + surface.element.scrollLeft + d.lead * reach,
      y: y - bounds.top + surface.element.scrollTop,
    };

    if (d.content.type === 'page') {
      aimPage(d, surface, point.y);
      return;
    }

    const current = surface === d.surface ? d.candidate : null;

    choose(
      surface,
      detect(sceneOf(surface), point, { moving: moving(d.content), current }),
      point.y,
    );
  }

  function aimPage(d: Active, surface: Surface, y: number) {
    if (d.content.type !== 'page' || surface.preview !== 'line') {
      return;
    }

    const pages = sceneOf(surface).pages;

    const next = pages.find(
      (p) => y < (p.rect.top + Math.min(p.rect.bottom, p.rect.top + 72)) / 2,
    )?.page;

    const from = pages.findIndex(
      (p) => p.page === (d.content as { page: string }).page,
    );

    const same = next === pages[from]?.page || next === pages[from + 1]?.page;
    const page = same ? undefined : { ...(next && { before: next }) };

    if (
      d.surface === surface &&
      !!d.page === !!page &&
      d.page?.before === page?.before
    ) {
      return;
    }

    d.surface = surface;
    d.page = page;
    line(d, undefined);
  }

  function scroll(el: HTMLElement, x: number, y: number) {
    const r = el.getBoundingClientRect();
    const band = Math.min(64, (r.bottom - r.top) / 5);

    const speed = (n: number, from: number, to: number) => {
      if (n < from + band) {
        return -Math.ceil(((from + band - n) / band) ** 2 * 16);
      }

      if (n > to - band) {
        return Math.ceil(((n - to + band) / band) ** 2 * 16);
      }

      return 0;
    };

    const top = Math.max(-16, Math.min(16, speed(y, r.top, r.bottom)));

    if (top) {
      el.scrollTop += top;
    }

    if (el.scrollWidth > el.clientWidth + 1) {
      const left = Math.max(-16, Math.min(16, speed(x, r.left, r.right)));

      if (left) {
        el.scrollLeft += left;
      }
    }
  }

  function loop() {
    frame = requestAnimationFrame(loop);
    update();
  }

  function finish(commit: boolean) {
    const d = drag;
    cancelAnimationFrame(frame);
    stop();
    stop = () => {};

    if (!d) {
      return;
    }

    if (commit) {
      update();
    }

    const s = env.studio();

    if (commit && s.store.get().version !== d.version) {
      s.report('The form changed while you were moving this. Try again.');
      commit = false;
    }

    if (commit && d.content.type === 'page' && d.page) {
      s.commit(
        {
          commands: [
            {
              type: 'step.move',
              stepId: d.content.page,
              ...(d.page.before && { before: d.page.before }),
            },
          ],
          selection: { type: 'page', page: d.content.page },
        },
        { version: d.version },
      );
    }

    if (commit && d.resolution.type === 'place') {
      const { target } = d.resolution;
      const next = plan(d, target);

      if (next.ok) {
        env.flush(() => {
          const edit =
            d.content.type === 'new'
              ? opening(next, d.content.content)
              : selecting(next);

          const own = d.content.type === 'blocks' ? d.content.blocks : [];
          const [first, ...rest] = own;

          // The author moved the block, so it stays selected, not its column.
          const took = first && taking(d, own, target.destination) !== own;

          s.commit(
            took
              ? {
                  ...edit,
                  selection: { type: 'blocks', blocks: [first, ...rest] },
                }
              : edit,
            { version: d.version },
          );
        });
      } else {
        s.report(next.reason);
      }
    }

    drag = undefined;

    for (const stage of d.stages.values()) {
      stage.destroy();
    }

    d.ghost?.remove();
    clearPreview();
    delete document.documentElement.dataset.dragging;
    delete document.documentElement.dataset.dropTarget;
    publish(IDLE);
  }

  function listen(source: DragSource, e: PointerEvent, handle: HTMLElement) {
    const controller = new AbortController();
    const { signal } = controller;
    const touch = e.pointerType === 'touch';
    const at = { x: e.clientX, y: e.clientY };
    const grip = !!handle.closest('[data-drag-handle]');
    let ready = !touch || grip;
    let timer = 0;
    pointer = at;

    stop = () => {
      window.clearTimeout(timer);
      controller.abort();
    };

    function lift() {
      if (!begin({ source, handle, at, keys: false })) {
        stop();
        return false;
      }

      const text = window.getSelection();

      if (text?.type === 'Range') {
        text.collapseToStart();
      }

      frame = requestAnimationFrame(loop);
      return true;
    }

    // Holding still lifts a block by its body, so a swipe still scrolls.
    if (!ready) {
      timer = window.setTimeout(() => {
        ready = true;

        if (lift()) {
          navigator.vibrate?.(8);
        }
      }, PRESS);
    }

    window.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerId !== e.pointerId) {
          return;
        }

        pointer = { x: event.clientX, y: event.clientY };
        // The release happened where no event could reach us.
        if (!touch && !event.buttons) {
          return finish(false);
        }

        const far = Math.hypot(pointer.x - at.x, pointer.y - at.y);

        if (drag) {
          event.preventDefault();
        } else if (!ready && far > 10) {
          stop();
        } else if (ready && far > START) {
          lift();
        }
      },
      { signal, capture: true },
    );

    window.addEventListener(
      'pointerup',
      (event) => {
        if (event.pointerId !== e.pointerId) {
          return;
        }

        if (drag) {
          pointer = { x: event.clientX, y: event.clientY };
          swallowClick();
        }

        finish(true);
      },
      { signal, capture: true },
    );

    for (const name of ['pointercancel', 'blur'] as const) {
      window.addEventListener(name, () => finish(false), { signal });
    }

    window.addEventListener(
      'keydown',
      (event) => {
        if (!drag || event.key !== 'Escape') {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        swallowClick();
        finish(false);
      },
      { signal, capture: true },
    );

    for (const name of ['selectstart', 'dragstart', 'contextmenu'] as const) {
      window.addEventListener(
        name,
        (event) => {
          if (drag || name === 'dragstart') {
            event.preventDefault();
          }
        },
        { signal, capture: true },
      );
    }

    window.addEventListener(
      'touchmove',
      (event) => {
        if (drag) {
          event.preventDefault();
        }
      },
      { signal, passive: false, capture: true },
    );
  }

  function pickUp(source: DragSource, handle: HTMLElement) {
    if (source.content()?.type === 'page') {
      return;
    }

    const surface =
      [...surfaces].find((s) => s.element.contains(handle)) ??
      [...surfaces].find((s) => s.preview === 'live');

    if (
      !surface ||
      !begin({ source, handle, at: { x: 0, y: 0 }, keys: true })
    ) {
      return;
    }

    const d = drag!;
    const scene = sceneOf(surface);
    const list = slots(scene, moving(d.content));
    const own = currentSlot(scene, moving(d.content));

    d.keys = {
      list,
      at: own ? list.findIndex((slot) => sameSlot(slot, own)) : -1,
    };

    const controller = new AbortController();
    const { signal } = controller;
    stop = () => controller.abort();

    window.addEventListener(
      'keydown',
      (event) => {
        const keys = drag?.keys;

        if (!keys) {
          return;
        }

        if (event.key === 'Tab') {
          return finish(false);
        }

        if (
          event.key === 'Escape' ||
          event.key === 'Enter' ||
          event.key === ' '
        ) {
          event.preventDefault();
          event.stopPropagation();
          finish(event.key !== 'Escape');
          return;
        }

        const delta = {
          ArrowDown: 1,
          ArrowRight: 1,
          ArrowUp: -1,
          ArrowLeft: -1,
        }[event.key];

        if (!delta) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        step(surface, keys, delta);
      },
      { signal, capture: true },
    );

    window.addEventListener('pointerdown', () => finish(false), {
      signal,
      capture: true,
    });
  }

  function step(
    surface: Surface,
    keys: NonNullable<Active['keys']>,
    delta: number,
  ) {
    const d = drag!;
    const scene = sceneOf(surface);

    for (let i = keys.at + delta; keys.list[i]; i += delta) {
      const slot = keys.list[i]!;

      const result = check(
        d,
        destinationOf(slot, {
          scene,
          moving: moving(d.content),
          size: surface.size(),
          ordered: () => false,
        }),
      );

      if (!result.ok && !result.unchanged) {
        continue;
      }

      keys.at = i;
      choose(surface, slot, 0);

      const mark = surface.element.querySelector('[data-drag-mark=line]');
      mark?.scrollIntoView({ block: 'nearest' });
      return;
    }
  }

  return {
    get: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    surface(surface: Surface) {
      surfaces.add(surface);

      return () => {
        surfaces.delete(surface);

        if (drag?.scenes.has(surface)) {
          finish(false);
        }
      };
    },
    press(source: DragSource, event: PointerEvent, handle: HTMLElement) {
      if (event.button !== 0 || drag) {
        return;
      }

      stop();
      listen(source, event, handle);
    },
    pickUp,
    cancel: () => finish(false),
  };
}
