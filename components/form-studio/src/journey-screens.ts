import {
  endingDesign,
  planConversationStep,
  screenDesign,
  type ConversationScreen,
  type ConversationStep,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import {
  blocks as selectBlocks,
  type DocumentSelection,
  type ScreenId,
} from './contracts';
import { endingName } from './diagnostics';
import {
  title as pageTitle,
  type FlowField,
  type Presentation,
  type Step,
} from './model';
import { plainLabel } from './recall';
import { documentPage, type StudioDocument } from './studio-document';

export type QuestionScreen = {
  kind: 'question';
  key: string;
  title: string;
  step: Step;
  plan: ConversationStep;
  fields: Array<FlowField>;
  /** One-based position among the questions. */
  number: number;
};

export type EndingScreen = {
  kind: 'ending';
  key: 'ending' | `outcome:${string}`;
  title: string;
  outcome?: string;
  /** Where respondents finish when no branch sends them elsewhere. */
  primary: boolean;
};

export type JourneyScreen =
  | { kind: 'welcome'; key: 'welcome'; title: string }
  | QuestionScreen
  | EndingScreen;

const plans = new WeakMap<
  Step,
  { blocks: Array<Block> | undefined; plan: Array<ConversationStep> }
>();

function planOf(step: Step, presentation: Presentation) {
  const blocks = presentation.layouts?.[step.id];
  const cached = plans.get(step);

  if (cached && cached.blocks === blocks) {
    return cached.plan;
  }

  const plan = planConversationStep(step, blocks);
  plans.set(step, { blocks, plan });
  return plan;
}

export function textOf(doc: StudioDocument, step: Step, id: string) {
  const page = documentPage(step, doc.presentation);
  const node = page.layout[page.index.get(id) ?? -1];
  return node && node.type !== 'field' ? node : undefined;
}

export function journeyScreens(doc: StudioDocument): Array<JourneyScreen> {
  const { definition: d, presentation } = doc;
  const design = presentation.theme.conversation;
  const screens: Array<JourneyScreen> = [];
  let number = 0;

  if (design?.welcome) {
    screens.push({
      kind: 'welcome',
      key: 'welcome',
      title: design.welcome.title || 'Welcome',
    });
  }

  for (const step of d.steps) {
    const fields = new Map(step.fields.map((f) => [f.id, f]));

    for (const plan of planOf(step, presentation)) {
      const own = plan.fields.flatMap((id) => fields.get(id) ?? []);

      const text =
        plan.group || !own.length
          ? plan.blocks
              .flatMap((b) => textOf(doc, step, b.id) ?? [])
              .find((n) => n.type === 'heading')?.text
          : undefined;

      screens.push({
        kind: 'question',
        key: plan.id,
        title: plainLabel(d, text || own[0]?.label || pageTitle(step)),
        step,
        plan,
        fields: own,
        number: ++number,
      });
    }
  }

  // Without a default outcome respondents still finish on the plain ending.
  if (!d.defaultOutcome) {
    screens.push({
      kind: 'ending',
      key: 'ending',
      title: endingName(doc, undefined),
      primary: true,
    });
  }

  for (const o of d.outcomes ?? []) {
    screens.push({
      kind: 'ending',
      key: `outcome:${o.id}`,
      outcome: o.id,
      title: endingName(doc, o.id),
      primary: d.defaultOutcome === o.id,
    });
  }

  return screens;
}

function idsIn(node: Block | undefined): Array<string> {
  return node ? [node.id, ...(node.children ?? []).flatMap(idsIn)] : [];
}

/** The screen a selection made in any mode belongs to. */
export function screenAt(
  screens: ReadonlyArray<JourneyScreen>,
  doc: StudioDocument,
  {
    selection,
    last,
  }: { selection: DocumentSelection; last?: string | undefined },
): JourneyScreen {
  const fallback = screens.find((s) => s.kind === 'question') ?? screens[0]!;

  if (selection.type === 'screen') {
    return screens.find((s) => s.key === selection.screen) ?? fallback;
  }

  let page = '';
  let id: string | undefined;

  if (selection.type === 'page') {
    page = selection.page;
  } else {
    ({ page, id } =
      selection.type === 'text' ? selection.focus : selection.blocks[0]);
  }

  const local = screens.filter(
    (s): s is QuestionScreen => s.kind === 'question' && s.step.id === page,
  );

  const first = local[0];

  if (!first) {
    return fallback;
  }

  if (selection.type === 'page') {
    // Other modes know the page but not which of its screens was open.
    const open = selection.screen ?? last;
    const known = local.find((s) => s.key === open);

    if (known) {
      return known;
    }

    if (selection.part === 'action') {
      return local.at(-1)!;
    }
    // Nothing is chosen yet, so begin where respondents do.
    return doc.definition.steps[0]!.id === page ? screens[0]! : first;
  }

  // A selected layout group opens on the first screen inside it.
  const target = documentPage(first.step, doc.presentation).byId.get(id!);
  const ids = new Set(idsIn(target));

  return (
    local.find((s) => s.plan.group?.id === id) ??
    local.find((s) => s.plan.blocks.some((b) => ids.has(b.id))) ??
    first
  );
}

/** The blocks that move, copy and delete together as one screen. */
export function screenBlocks(screen: QuestionScreen): Array<string> {
  const { group, blocks } = screen.plan;
  return group ? [group.id] : blocks.map((b) => b.id);
}

export function selectScreen(screen: JourneyScreen): DocumentSelection {
  if (screen.kind !== 'question') {
    return { type: 'screen', screen: screen.key as ScreenId };
  }

  return selectBlocks(screen.step.id, screenBlocks(screen).slice(-1));
}

export function designOf(
  doc: StudioDocument,
  screen: JourneyScreen,
): ConversationScreen | undefined {
  const design = doc.presentation.theme.conversation;

  if (screen.kind === 'welcome') {
    return design?.welcome;
  }

  if (screen.kind === 'question') {
    return screenDesign(screen.plan, design);
  }

  return endingDesign(design, screen.outcome);
}
