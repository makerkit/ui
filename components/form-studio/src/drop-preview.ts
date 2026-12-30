import { blockStyle, flattenBlocks } from '@kit/forms/model';

import type { BlockRef, Destination, EditPlan } from './contracts';
import type {
  DragContent,
  Surface,
  Active,
  createDragSession,
} from './drag-session';
import { findBox, measure } from './geometry';
import { nameOf } from './names';
import {
  carried,
  resolve,
  sameSlot,
  type Candidate,
  type Moving,
  type Resolved,
} from './placement';
import { createStage, refKey, type Preview } from './stage';
import { documentPage } from './studio-document';

export function createDropPreview(
  env: Parameters<typeof createDragSession>[0],
  {
    surfaces,
    moving,
    sceneOf,
    announce,
    current,
  }: {
    surfaces: Set<Surface>;
    moving: (content: DragContent) => Moving;
    sceneOf: (surface: Surface) => ReturnType<typeof measure>;
    announce: (message: string) => void;
    current: () => Active;
  },
) {
  function elementOf(content: DragContent) {
    if (content.type !== 'blocks') {
      return;
    }

    const { page, id } = content.blocks[0]!;

    for (const surface of surfaces) {
      if (surface.preview === 'line') {
        continue;
      }

      for (const root of surface.element.querySelectorAll<HTMLElement>(
        '[data-page]',
      )) {
        if (root.dataset.page === page) {
          for (const el of root.querySelectorAll<HTMLElement>('[data-block]')) {
            if (el.dataset.block === id) {
              return el;
            }
          }
        }
      }
    }

    return;
  }

  function surfaceAt(x: number, y: number) {
    const el = document.elementFromPoint(x, y);

    if (!el) {
      return;
    }

    for (const s of surfaces) {
      if (s.element.contains(el)) {
        return s;
      }
    }

    return;
  }

  function choose(
    surface: Surface | undefined,
    candidate: Candidate,
    y: number,
  ) {
    const d = current();

    if (surface === d.surface && sameSlot(candidate, d.candidate)) {
      return;
    }

    const previous = d.surface;
    d.surface = surface;
    d.candidate = candidate;

    if (!surface) {
      d.resolution = { type: 'none' };
    } else {
      const { presentation, definition } = env.studio().store.get();
      const size = surface.size();

      d.resolution = resolve(
        candidate,
        {
          scene: sceneOf(surface),
          moving: moving(d.content),
          size,
          check: (to) => check(d, to),
          ordered(page, parent) {
            const step = definition.steps.find((s) => s.id === page);

            if (!step) {
              return false;
            }

            const found = documentPage(step, presentation);

            const peers = parent
              ? (found.byId.get(parent)?.children ?? [])
              : found.roots;

            return peers.some(
              (b) => blockStyle(b, size, presentation.theme.styles).order,
            );
          },
        },
        y,
      );
    }

    if (previous && previous !== surface) {
      d.stages.get(previous)?.show(atHome(d.content));
    }

    show(d);
  }

  /** With nowhere new to go, the blocks fade where they are. */
  function atHome(content: DragContent): Preview {
    return {
      layouts: {},
      placed: content.type === 'blocks' ? content.blocks : [],
      origins: new Map(),
      parent: undefined,
      column: false,
    };
  }

  /** What is offered is what a release commits, linked copies included. */
  function check(d: Active, to: Destination): EditPlan {
    const key = JSON.stringify(to);
    const known = d.checked.get(key);

    if (known) {
      return known;
    }

    let plan = planned(d, to);

    if (plan.ok) {
      const allowed = env.studio().store.check(plan.edit);

      if (!allowed.ok) {
        plan = { ok: false, reason: allowed.reason };
      }
    }

    d.checked.set(key, plan);
    return plan;
  }

  /** The blocks that move: the chosen ones, or the column that holds one. */
  function taking(
    d: Active,
    blocks: ReadonlyArray<BlockRef>,
    to: Destination,
  ): ReadonlyArray<BlockRef> {
    const page = blocks[0]?.page;

    if (!page || !d.surface || to.beside || to.page !== page) {
      return blocks;
    }

    const row = findBox(sceneOf(d.surface), page, to.parent);
    const [id, ...rest] = carried(row, moving(d.content).ids);
    return id && !rest.length ? [{ page, id }] : blocks;
  }

  function planned(d: Active, to: Destination): EditPlan {
    const { content } = d;

    switch (content.type) {
      case 'blocks':
        return d.structure.canPlace(taking(d, content.blocks, to), to);

      case 'new':
        return d.structure.insert(content.content, to);

      case 'page':
        return { ok: false, reason: '' };
    }
  }

  function plan(d: Active, target: Resolved) {
    return d.content.type === 'blocks'
      ? d.structure.move(
          taking(d, d.content.blocks, target.destination),
          target.destination,
        )
      : target.plan;
  }

  function show(d: Active) {
    const { surface, resolution } = d;
    const target = resolution.type === 'place' ? resolution.target : undefined;
    const doc = env.studio().store.get();

    announce(
      target
        ? 'Moves into ' + nameOf(doc, target.slot.page, target.slot.parent)
        : '',
    );

    // Written once per change of target, so a test can prove it never flickers.
    document.documentElement.dataset.dropTarget = target
      ? JSON.stringify(target.slot)
      : resolution.type;

    const refused = resolution.type === 'refused' ? resolution.reason : '';
    tell(refused);
    line(d, target);

    if (surface?.preview !== 'live') {
      return;
    }

    let stage = d.stages.get(surface);

    if (!stage) {
      // A new block has no place of its own to show yet.
      if (!target && d.content.type !== 'blocks') {
        return;
      }

      const pages = [
        ...surface.element.querySelectorAll<HTMLElement>('[data-page]'),
      ];

      if (!pages.length) {
        return;
      }

      stage = createStage({
        pages,
        layouts: Object.fromEntries(
          doc.definition.steps.map((step) => [
            step.id,
            documentPage(step, doc.presentation).roots,
          ]),
        ),
        size: surface.size(),
        styles: doc.presentation.theme.styles,
        stamps: env.stamps(),
      });

      d.stages.set(surface, stage);
    }

    if (!target) {
      stage.show(atHome(d.content));
      return;
    }

    const next = plan(d, target);

    if (!next.ok || !next.edit.presentation) {
      stage.show(atHome(d.content));
      return;
    }

    const planned = next.edit.presentation.layouts ?? {};
    const changed: typeof planned = {};

    for (const step of doc.definition.steps) {
      if (planned[step.id] !== doc.presentation.layouts?.[step.id]) {
        changed[step.id] = planned[step.id] ?? [];
      }
    }

    const placed = next.placed ?? [];

    const origins = new Map<string, string>();

    const find = (layouts: typeof planned, { page, id }: BlockRef) =>
      flattenBlocks(layouts[page] ?? []).find((b) => b.id === id);

    if (d.content.type === 'blocks') {
      taking(d, d.content.blocks, target.destination).forEach((ref, i) => {
        const to = placed[i];
        const step = doc.definition.steps.find((s) => s.id === ref.page);

        const before =
          step && documentPage(step, doc.presentation).byId.get(ref.id);

        const after = to && find(planned, to);

        if (!before || !after) {
          return;
        }

        const from = flattenBlocks([before]);

        flattenBlocks([after]).forEach((b, j) => {
          if (from[j]) {
            origins.set(refKey(to.page, b.id), refKey(ref.page, from[j].id));
          }
        });
      });
    }

    if (d.content.type === 'new') {
      const from = flattenBlocks(d.content.content.blocks);

      placed
        .flatMap((ref) => {
          const block = find(planned, ref);

          return block
            ? flattenBlocks([block]).map((b) => [ref.page, b.id])
            : [];
        })
        .forEach(([page, id], i) => {
          if (from[i]) {
            origins.set(refKey(page!, id!), 'new\n' + from[i].id);
          }
        });
    }

    stage.show({
      layouts: changed,
      placed,
      origins,
      parent: { page: target.slot.page, id: target.slot.parent },
      column: target.slot.type === 'beside',
    });
  }

  let label: HTMLElement | undefined;
  let marker: HTMLElement | undefined;

  function tell(reason: string) {
    document.documentElement.dataset.dragging = reason ? 'refused' : '';

    if (!reason) {
      label?.remove();
      label = undefined;
      return;
    }

    if (!label) {
      label = document.createElement('div');
      label.dataset.dragReason = '';

      label.className =
        'bg-popover text-popover-foreground pointer-events-none fixed top-0 left-0 z-[100] max-w-64 rounded-md border px-2.5 py-1.5 text-xs shadow-md';

      document.body.append(label);
    }

    label.textContent = reason;
    announce(reason);
  }

  /** The outline has no room to rearrange, so it draws the slot instead. */
  function line(d: Active, target: Resolved | undefined) {
    marker?.remove();
    marker = undefined;
    const { surface } = d;

    if (surface?.preview !== 'line') {
      return;
    }

    if (!target && !d.page) {
      return;
    }

    const page = target?.slot.page ?? d.page?.before;
    const scene = sceneOf(surface);

    marker = document.createElement('div');
    marker.dataset.dragMark = 'line';

    marker.className =
      'pointer-events-none absolute z-20 h-0.5 rounded-full bg-indigo-500';

    if (d.page) {
      const box = scene.pages.find((p) => p.page === page);
      const rect = (box ?? scene.pages.at(-1)!).rect;

      Object.assign(marker.style, {
        left: rect.left + 'px',
        top: (box ? rect.top : rect.bottom) - 1 + 'px',
        width: rect.right - rect.left + 'px',
      });
    } else if (target) {
      const { slot } = target;
      const root = scene.pages.find((p) => p.page === slot.page)!;

      const parent =
        slot.parent === null
          ? root
          : (function find(boxes): (typeof boxes)[number] | undefined {
              for (const b of boxes) {
                if (b.id === slot.parent) {
                  return b;
                }

                const deep = find(b.children);

                if (deep) {
                  return deep;
                }
              }

              return;
            })(root.children);

      if (!parent) {
        return;
      }

      const before = slot.type === 'between' ? slot.before : undefined;
      const next = parent.children.find((b) => b.id === before);
      const last = parent.children.at(-1);
      const empty = !next && !last;

      const y =
        next?.rect.top ??
        last?.rect.bottom ??
        parent.rect.top + (parent.head || parent.rect.bottom - parent.rect.top);

      const left =
        (next ?? last)?.rect.left ?? parent.rect.left + (empty ? 24 : 0);

      Object.assign(marker.style, {
        left: left + 'px',
        top: y - 1 + 'px',
        width: parent.rect.right - left + 'px',
      });
    }

    surface.element.append(marker);
  }

  function moveLabel(x: number, y: number) {
    if (label) {
      label.style.transform =
        'translate(' + (x + 14) + 'px, ' + (y + 18) + 'px)';
    }
  }

  function clearPreview() {
    marker?.remove();
    label?.remove();
    marker = label = undefined;
  }

  return {
    elementOf,
    surfaceAt,
    choose,
    check,
    taking,
    plan,
    line,
    moveLabel,
    clearPreview,
  };
}
