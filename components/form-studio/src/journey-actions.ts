import { plainEnding, type FormLayoutBlock as Block } from '@kit/forms/model';

import type { BlockRef, Destination } from './contracts';
import { fragmentOf } from './fragments';
import {
  designEdit,
  designOf,
  selectScreen,
  type JourneyScreen,
  type QuestionScreen,
} from './journey-model';
import {
  Refused,
  type Script,
  perform,
  same,
  siblings,
  parts,
  beside,
  destinationOf,
  openPage,
  pageAfter,
  ownPage,
  fill,
  startOf,
  holding,
  anchor,
  untouched,
} from './journey-script';
import { blockSpot } from './journey-text';
import {
  newPage,
  uid,
  type Branch,
  type FlowDefinition,
  type Studio,
  type Tool,
} from './model';
import { createStructure } from './structure';
import { documentPage } from './studio-document';

export function addQuestion(s: Studio, current: JourneyScreen, tool: Tool) {
  return perform(s, (x) => {
    const after = anchor(x, current);
    const content = fragmentOf({ tool }, s.draft.getSnapshot().editable.id);

    const first = x
      .screens()
      .find((o): o is QuestionScreen => o.kind === 'question');

    const stand = after ?? first;

    if (stand && untouched(x, stand)) {
      const page = stand.step.id;
      const [title] = parts(x, stand);

      const placed = x.run((structure) =>
        structure.insert(content, { page, parent: null }),
      );

      x.run((structure) => structure.remove([title!]));
      return startOf(x, holding(x, placed[0])!);
    }

    // Text on a page of its own keeps it.
    if (!after && first && !first.fields.length) {
      return startOf(x, holding(x, fill(x, content, first.step.id))!);
    }

    if (!after) {
      const placed = x.run((structure) =>
        structure.insert(content, beside(x, first!, 'before')),
      );

      return startOf(x, holding(x, placed[0])!);
    }

    // A page's branches run once it is finished, so what follows them needs a
    // page of its own. A page with only text cannot share its screen either.
    if (
      after.plan.last &&
      (after.step.branches?.length || !after.fields.length)
    ) {
      const placed = fill(x, content, pageAfter(x, after));
      return startOf(x, holding(x, placed)!);
    }

    const placed = x.run((structure) =>
      structure.insert(content, beside(x, after, 'after')),
    );

    return startOf(x, holding(x, placed[0])!);
  });
}

/** Text without a question needs a page, because text on a page with one
 * always belongs to that question. */
export function addStatement(s: Studio, current: JourneyScreen) {
  return perform(s, (x) => {
    const after = anchor(x, current);

    if (after) {
      const local = siblings(x, after);
      const next = local[local.findIndex((o) => o.key === after.key) + 1];

      if (next) {
        openPage(x, next);
      }
    }

    const stand =
      after ??
      x.screens().find((o): o is QuestionScreen => o.kind === 'question');

    const spare = stand && untouched(x, x.find(stand.key)) && stand.step.id;
    const step = newPage(uid('page'), 'Add your message');
    const before = pageAfter(x, after && x.find(after.key));

    x.apply({
      commands: [{ type: 'step.insert', step, ...(before && { before }) }],
    });

    if (
      spare &&
      !x
        .doc()
        .definition.steps.some((o) => o.branches?.some((b) => b.to === spare))
    ) {
      x.apply({ commands: [{ type: 'step.remove', stepId: spare }] });
    }

    return startOf(x, x.find('step:' + step.id));
  });
}

/** Another question on the same screen, which becomes a group if needed. */
export function addToScreen(s: Studio, screen: QuestionScreen, tool: Tool) {
  return perform(s, (x) => {
    const content = fragmentOf({ tool }, s.draft.getSnapshot().editable.id);
    const now = x.find(screen.key);

    const to: Destination = now.plan.group
      ? { page: now.step.id, parent: now.plan.group.id }
      : beside(x, now, 'after');

    const [added] = x.run((structure) => structure.insert(content, to));

    const block = documentPage(
      x.doc().definition.steps.find((o) => o.id === added!.page)!,
      x.doc().presentation,
    ).byId.get(added!.id)!;

    if (!now.plan.group) {
      join(x, [now.key, block.field!]);
    }

    const page = x.find(now.key).step;

    const at = documentPage(page, x.doc().presentation).all.find(
      (b) => b.field === block.field,
    )!;

    const label = page.fields.find((f) => f.id === block.field)!.label;
    return blockSpot(page.id, at.id, 'label').select(0, label.length);
  });
}

/** Turn neighboring screens into one marked group, on one page. */
function join(x: Script, keys: Array<string>) {
  const [firstKey, ...rest] = keys;
  const design = designOf(x.doc(), x.find(firstKey!));

  for (const key of rest) {
    const previous = x.find(keys[keys.indexOf(key) - 1]!);
    const next = x.find(key);

    if (same(previous, next)) {
      continue;
    }

    if (previous.step.branches?.length) {
      throw new Refused(
        'A branch runs between these questions. Remove it first.',
      );
    }

    // Whole pages merge, so their routes and checks come along.
    if (siblings(x, next).every((o) => keys.includes(o.key))) {
      x.run((structure) => structure.mergePage(next.step.id, 'previous'));
    } else {
      x.run((structure) =>
        structure.move(parts(x, next), beside(x, previous, 'after')),
      );
    }
  }

  for (const key of keys) {
    const { group, step } = x.find(key).plan;

    if (group) {
      x.run((structure) => structure.unwrap({ page: step, id: group.id }));
    }
  }

  const first = x.find(firstKey!);

  const refs = keys.flatMap((key) => {
    const { step, blocks } = x.find(key).plan;
    return blocks.map((b) => ({ page: step, id: b.id }));
  });

  // Fields that were in the same group are now separate screens again.
  const members = x
    .screens()
    .filter(
      (o): o is QuestionScreen => o.kind === 'question' && same(o, first),
    );

  const known = new Set(refs.map((r) => r.id));

  const last = members.findLastIndex((o) =>
    o.plan.blocks.some((b) => known.has(b.id)),
  );

  const start = members.findIndex((o) => o.key === first.key);

  const all = members
    .slice(start, last + 1)
    .flatMap((o) => o.plan.blocks.map((b) => ({ page: o.step.id, id: b.id })));

  const [made] = x.run((structure) => structure.wrap(all, 'section'));
  mark(x, made!, { ...design });
}

/** A marked group has no look of its own: its screen is the container. */
function mark(x: Script, ref: BlockRef, screen: Block['screen']) {
  const { definition, presentation } = x.doc();
  const step = definition.steps.find((o) => o.id === ref.page)!;

  const visit = (nodes: Array<Block>): Array<Block> =>
    nodes.map((n) => {
      if (n.id === ref.id) {
        return { ...n, screen: screen ?? {}, style: { gap: 24 } };
      }

      return n.children ? { ...n, children: visit(n.children) } : n;
    });

  x.apply({
    commands: [],
    presentation: {
      ...presentation,
      layouts: {
        ...presentation.layouts,
        [step.id]: visit(documentPage(step, presentation).roots),
      },
    },
  });
}

export function groupScreens(s: Studio, chosen: ReadonlyArray<QuestionScreen>) {
  return perform(s, (x) => {
    if (chosen.length < 2) {
      return;
    }

    if (chosen.some((o) => !o.fields.length)) {
      throw new Refused('Only questions can share a screen.');
    }

    join(
      x,
      chosen.map((o) => o.key),
    );

    return selectScreen(x.find(chosen[0]!.key));
  });
}

export function ungroupScreen(s: Studio, screen: QuestionScreen) {
  return perform(s, (x) => {
    const now = x.find(screen.key);
    const { group } = now.plan;

    if (!group) {
      return;
    }

    const design = designOf(x.doc(), now);

    x.run((structure) => structure.unwrap({ page: now.step.id, id: group.id }));

    // The shared design stays with the first question.
    const first = x.find(screen.key);

    if (design && Object.keys(design).length) {
      x.apply(designEdit(x.doc(), first, design));
    }

    return selectScreen(x.find(screen.key));
  });
}

export function duplicateScreen(s: Studio, screen: QuestionScreen) {
  return perform(s, (x) => {
    const now = x.find(screen.key);

    if (!now.fields.length) {
      const id = uid('page');

      x.apply({
        commands: [{ type: 'step.copy', stepId: now.step.id, newStepId: id }],
      });

      return selectScreen(x.find('step:' + id));
    }

    const placed = x.run((structure) => structure.duplicate(parts(x, now)));
    return selectScreen(holding(x, placed.at(-1))!);
  });
}

export function removeScreen(s: Studio, screen: QuestionScreen) {
  return perform(s, (x) => {
    const all = x.screens();
    const at = all.findIndex((o) => o.key === screen.key);
    const now = x.find(screen.key);
    const near = [all[at + 1], all[at - 1]].find((o) => o?.kind === 'question');

    if (siblings(x, now).length === 1 && x.doc().definition.steps.length > 1) {
      const { steps } = x.doc().definition;

      if (steps.some((o) => o.branches?.some((b) => b.to === now.step.id))) {
        throw new Refused('A branch leads here. Change its destination first.');
      }

      x.apply({ commands: [{ type: 'step.remove', stepId: now.step.id }] });
    } else {
      x.run((structure) => structure.remove(parts(x, now)));
    }

    const next = x.screens().find((o) => o.key === near?.key);

    return selectScreen(
      next ?? x.screens().find((o) => o.kind === 'question') ?? all[0]!,
    );
  });
}

/** Text left empty goes away. The author is already somewhere else. */
export function removeText(s: Studio, page: string, id: string) {
  const { definition, presentation } = s.store.get();

  const plan = createStructure(
    { definition, presentation },
    s.extensions,
    s.draft.getSnapshot().editable.id,
  ).remove([{ page, id }]);

  if (!plan.ok) {
    return s.report(plan.reason);
  }

  const { selection: _, ...edit } = plan.edit;
  s.commit(edit);
}

export type Drop = { key: string; side: 'before' | 'after' };

export function moveScreen(s: Studio, screen: QuestionScreen, to: Drop) {
  if (screen.key === to.key) {
    return false;
  }

  return perform(s, (x) => {
    const now = x.find(screen.key);
    const target = x.find(to.key);
    const local = siblings(x, target);
    const edge = to.side === 'before' ? local[0]! : local.at(-1)!;
    const whole = siblings(x, now).length === 1;
    const { steps } = x.doc().definition;

    // Pages with rules of their own, or only text, travel as pages.
    const solid =
      whole &&
      (!now.fields.length ||
        !!now.step.branches?.length ||
        !!now.step.checks?.length ||
        !!now.step.checkpoint ||
        steps.some((o) => o.branches?.some((b) => b.to === now.step.id)));

    const boundary = edge.key === target.key;

    if (whole && !same(now, target) && (boundary || solid)) {
      if (!boundary) {
        openPage(
          x,
          to.side === 'before'
            ? target
            : local[local.findIndex((o) => o.key === target.key) + 1]!,
        );
      }

      const order = x.doc().definition.steps.map((o) => o.id);
      const page = x.find(target.key).step.id;

      const before =
        to.side === 'before' ? page : order[order.indexOf(page) + 1];

      if (before !== now.step.id) {
        x.apply({
          commands: [
            {
              type: 'step.move',
              stepId: now.step.id,
              ...(before && { before }),
            },
          ],
        });
      }

      return selectScreen(x.find(screen.key));
    }

    const blocks = parts(x, now);
    const source = now.step.id;

    // Nothing may slip in front of a route or join a page that is only text.
    if (
      !target.fields.length ||
      (to.side === 'after' &&
        target.plan.last &&
        target.step.branches?.length &&
        !same(now, target))
    ) {
      ownPage(
        x,
        blocks,
        to.side === 'before' ? target.step.id : pageAfter(x, target),
      );
    } else {
      x.run((structure) => structure.move(blocks, beside(x, target, to.side)));
    }

    // A page whose last question left has nothing to show.
    if (whole && x.doc().definition.steps.some((o) => o.id === source)) {
      x.apply({ commands: [{ type: 'step.remove', stepId: source }] });
    }

    return selectScreen(x.find(screen.key));
  });
}

/** Branches belong to the end of a page, so a branch in the middle of one
 * first gives the questions after it their own page. */
export function addBranch(
  s: Studio,
  screen: QuestionScreen,
  { when, to }: { when: Branch['when']; to: JourneyScreen },
) {
  return perform(s, (x) => {
    const local = siblings(x, x.find(screen.key));
    const next = local[local.findIndex((o) => o.key === screen.key) + 1];

    if (next) {
      openPage(x, next);
    }

    if (to.kind === 'question') {
      openPage(x, x.find(to.key));
    }

    const now = x.find(screen.key);

    x.apply({
      commands: [
        {
          type: 'step.branches',
          stepId: now.step.id,
          branches: [
            ...(now.step.branches ?? []),
            { when, to: destinationOf(x, to) },
          ],
        },
      ],
    });

    return selectScreen(x.find(screen.key));
  });
}

/** Branches can only lead to the start of a page. */
export function routeTo(
  s: Studio,
  screen: QuestionScreen,
  { index, to }: { index: number; to: JourneyScreen },
) {
  return perform(s, (x) => {
    if (to.kind === 'question') {
      openPage(x, x.find(to.key));
    }

    const now = x.find(screen.key);

    const next = destinationOf(x, to);

    x.apply({
      commands: [
        {
          type: 'step.branches',
          stepId: now.step.id,
          branches: (now.step.branches ?? []).map((b, i) =>
            i === index ? { ...b, to: next } : b,
          ),
        },
      ],
    });

    return undefined;
  });
}

/** Resolves to the settings the new type drops, before anything changes. */
export function planType(
  s: Studio,
  page: string,
  { block, tool }: { block: string; tool: Tool },
) {
  s.store.flush();
  const { definition, presentation } = s.store.get();

  return createStructure(
    { definition, presentation },
    s.extensions,
    s.draft.getSnapshot().editable.id,
  ).turnInto({ page, id: block }, tool);
}

export function saveBranches(
  s: Studio,
  screen: QuestionScreen,
  branches: ReadonlyArray<Branch>,
) {
  return s.commit({
    commands: [{ type: 'step.branches', stepId: screen.step.id, branches }],
  });
}

/** Changes to the endings a form can have. The host saves them. */
export const endingChanges = {
  add: (id: string, label: string) => (d: FlowDefinition) => ({
    ...d,
    outcomes: [...(d.outcomes ?? []), { id, label }],
  }),
  rename: (id: string, label: string) => (d: FlowDefinition) => ({
    ...d,
    outcomes: d.outcomes?.map((o) => (o.id === id ? { ...o, label } : o)) ?? [],
  }),
  /** The plain ending is only reachable as the default one. Once another takes
   * its place it becomes an ending like the rest, so its content stays. */
  primary: (id: string, plain?: string) => (d: FlowDefinition) => ({
    ...d,
    defaultOutcome: id,
    ...(!d.defaultOutcome &&
      plain && {
        outcomes: [{ id: plainEnding, label: plain }, ...(d.outcomes ?? [])],
      }),
  }),
  remove: (id: string) => (d: FlowDefinition) => {
    const { defaultOutcome, ...rest } = d;

    return {
      ...rest,
      outcomes: d.outcomes?.filter((o) => o.id !== id) ?? [],
      ...(defaultOutcome && defaultOutcome !== id && { defaultOutcome }),
    };
  },
} satisfies Record<
  string,
  (...args: Array<never>) => (d: FlowDefinition) => FlowDefinition
>;

/** The branches that keep an ending in use. */
export function leadsTo(d: FlowDefinition, outcome: string) {
  return d.steps.some((o) =>
    o.branches?.some(
      (b) => b.to && typeof b.to === 'object' && b.to.outcome === outcome,
    ),
  );
}
