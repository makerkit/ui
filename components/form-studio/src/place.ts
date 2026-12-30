// Questions inside a repeated group live in the definition, not in the layout,
// so they are placed there. Every other block goes through Structure.
import { run } from './block-actions';
import {
  type Studio,
  type StudioPlacement,
  type StudioPlacementSource,
  planStudioPlacement,
} from './model';
import { documentPage } from './studio-document';
import { locate } from './tree';

export function place(
  s: Studio,
  source: StudioPlacementSource,
  {
    destination,
    version,
  }: { destination: StudioPlacement; version?: number | undefined },
) {
  if (
    source.kind === 'existing' &&
    !source.address.groups?.length &&
    !destination.groups?.length &&
    source.address.stepId === s.step.id &&
    destination.stepId === s.step.id &&
    s.presentation.layouts?.[s.step.id]
  ) {
    const page = s.step.id;
    const { all, roots } = documentPage(s.step, s.presentation);
    const block = all.find((n) => n.field === source.address.fieldId);

    const before = destination.before
      ? all.find((n) => n.field === destination.before)
      : undefined;

    if (!block || block === before) {
      return;
    }

    const parent = before ? locate(roots, before.id)?.parent : null;

    return run(s, (x) =>
      x.move([{ page, id: block.id }], {
        page,
        parent: parent ?? null,
        ...(before && { before: before.id }),
      }),
    );
  }

  const result = planStudioPlacement(s.definition, source, destination);

  if (result.kind === 'unavailable') {
    return s.report(
      'Move within the same repeat group, or add a new field in the destination.',
    );
  }

  s.apply(result.commands, result.address, version);
}
