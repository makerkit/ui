import type { Definition, LayoutNode, Step } from '@makerkit/forms-core';

import {
  bindBlocks,
  flattenBlocks,
  imageSource,
  type FormLayoutBlock,
  type FormLayouts,
} from './blocks';
import { luminance } from './color';
import type {
  ConversationDesign,
  ConversationMedia,
  ConversationScreen,
} from './model';

/** One screen of a conversation, planned from the page and its layout. */
export type ConversationStep = {
  /** The first question, or `step:<id>` for a page with only text. */
  id: string;
  step: string;
  fields: Array<string>;
  /** Everything shown, in reading order: text and questions. */
  blocks: Array<FormLayoutBlock>;
  /** The marked group, when an author put several questions together. */
  group?: FormLayoutBlock;
  last: boolean;
};

/** Text belongs to the question that follows it. A marked group keeps all of
 * its own text, and text after the last question stays on the last screen. */
export function planConversationStep(
  step: Pick<Step, 'id' | 'fields' | 'layout'>,
  saved: Array<FormLayoutBlock> | undefined,
): Array<ConversationStep> {
  const layout =
    step.layout ??
    step.fields.map((f): LayoutNode => ({ type: 'field', field: f.id }));

  const { roots, index } = bindBlocks(layout, saved);
  const owner = new Map<string, { group: FormLayoutBlock; id: string }>();

  function mark(nodes: Array<FormLayoutBlock>) {
    for (const group of nodes) {
      if (group.kind !== 'group') {
        continue;
      }

      const children = flattenBlocks(group.children ?? []);
      const id = group.screen && children.find((n) => n.field)?.field;

      if (id) {
        for (const child of children) {
          owner.set(child.id, { group, id });
        }
      } else {
        mark(group.children ?? []);
      }
    }
  }

  mark(roots);
  const screens: Array<ConversationStep> = [];
  let pending: Array<FormLayoutBlock> = [];

  for (const block of flattenBlocks(roots)) {
    if (block.kind !== 'slot' || !index.has(block.id)) {
      continue;
    }

    const own = owner.get(block.id);
    let screen = screens.at(-1);

    if (!own || screen?.group !== own.group) {
      if (!own && !block.field) {
        pending.push(block);
        continue;
      }

      screen = {
        id: own?.id ?? block.field!,
        step: step.id,
        fields: [],
        blocks: pending,
        last: false,
        ...(own && { group: own.group }),
      };

      screens.push(screen);
      pending = [];
    }

    screen.blocks.push(block);

    if (block.field) {
      screen.fields.push(block.field);
    }
  }

  if (!screens.length) {
    screens.push({
      id: 'step:' + step.id,
      step: step.id,
      fields: [],
      blocks: [],
      last: true,
    });
  }

  const last = screens.at(-1)!;
  last.blocks.push(...pending);
  last.last = true;
  return screens;
}

export function planConversation(
  definition: Definition,
  layouts?: FormLayouts,
): Array<ConversationStep> {
  const steps =
    definition.formatVersion === 1
      ? [{ id: 'form', fields: definition.fields }]
      : definition.steps;

  return steps.flatMap((step) =>
    planConversationStep(step, layouts?.[step.id]),
  );
}

/** Questions answered together, in the shape a Stack journey expects. */
export function conversationGroups(plan: ReadonlyArray<ConversationStep>) {
  return plan.flatMap((s) => (s.fields.length > 1 ? [s.fields] : []));
}

/** Questions an author placed side by side need more room than a single one. */
export function screenWidth(screen: ConversationStep | undefined) {
  const columns = (block: FormLayoutBlock): boolean =>
    block.kind === 'group' &&
    ((block.style?.columns ?? 1) > 1 || !!block.children?.some(columns));

  return screen?.group && columns(screen.group) ? 'wide' : 'reading';
}

export function screenDesign(
  screen: ConversationStep,
  design: ConversationDesign | undefined,
): ConversationScreen | undefined {
  return screen.group?.screen ?? design?.questions?.[screen.id];
}

/** The ending a form has until the author adds others, also once it has an
 * outcome of its own. */
export const plainEnding = 'ending';

/** Every ending has its own design. None borrows another one's words. */
export function endingDesign(
  design: ConversationDesign | undefined,
  outcome: string | undefined,
): ConversationScreen | undefined {
  return (
    (outcome && design?.outcomes?.[outcome]) ||
    (!outcome || outcome === plainEnding ? design?.ending : undefined)
  );
}

const mediaKeys = [
  'art',
  'source',
  'alt',
  'side',
  'fit',
  'focalX',
  'focalY',
  'zoom',
  'brightness',
  'overlay',
  'mobile',
] as const satisfies ReadonlyArray<keyof ConversationMedia>;

export function mediaOf(screen: ConversationMedia = {}): ConversationMedia {
  return Object.fromEntries(
    mediaKeys.flatMap((key) =>
      screen[key] === undefined ? [] : [[key, screen[key]]],
    ),
  );
}

export function withoutMedia<T extends ConversationMedia>(screen: T) {
  const rest = { ...screen };

  for (const key of mediaKeys) {
    delete rest[key];
  }

  return rest as Omit<T, keyof ConversationMedia>;
}

/** Media is inherited as a whole, so an image never gets another one's crop. */
export function resolveScreen(
  design: ConversationDesign | undefined,
  screen: ConversationScreen | undefined,
): ConversationScreen | undefined {
  const base = {
    ...(design?.navigation && { navigation: design.navigation }),
    ...design?.defaults,
  };

  if (!Object.keys(base).length) {
    return screen;
  }

  return screen?.art
    ? { ...withoutMedia(base), ...screen }
    : { ...base, ...(screen && withoutMedia(screen)) };
}

/** The media respondents can see, or undefined when it is off or unsafe. */
export function visibleMedia(screen: ConversationScreen | undefined) {
  const art = screen?.art;

  if (!art || art === 'none') {
    return;
  }

  const source = imageSource(screen.source);

  if ((art === 'image' || art === 'video') && !source) {
    return;
  }

  return { ...mediaOf(screen), art, source: source ?? '' };
}

export function veil(screen: ConversationMedia) {
  return Math.max(-100, Math.min(100, screen.brightness ?? -40));
}

/** Whether text on this media should be light. */
export function lightText(screen: ConversationMedia) {
  const amount = veil(screen);

  if (screen.overlay && /^#[0-9a-f]{6}$/i.test(screen.overlay) && amount) {
    return luminance(screen.overlay) < 0.4;
  }

  return amount < 0;
}
