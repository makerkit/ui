// The four server functions Form Studio needs. Authorize the caller and resolve
// the tenant before each one, and run it in one database transaction.
import type {
  EditableRef,
  FormsTenantClient,
  PublishDefinitionInput,
} from '@makerkit/forms';

import type { FlowDefinition, Presentation } from '@kit/form-studio/model';

/** Your table for layout, theme and styles, next to the Stack form. */
export type Designs = {
  read(key: string): Promise<Presentation>;
  write(key: string, design: Presentation): Promise<void>;
};

export async function loadForm(
  team: FormsTenantClient,
  designs: Designs,
  id: string,
) {
  const form = await team.getEditableForm(id);

  if (!form || !('steps' in form.definition)) throw Error('Not found');

  return {
    editable: form.ref,
    published: (await team.getPublishedForm(form.key))?.ref ?? null,
    definition: form.definition,
    presentation: await designs.read(id),
  };
}

export async function saveForm(
  team: FormsTenantClient,
  designs: Designs,
  input: {
    form: EditableRef;
    definition: FlowDefinition;
    presentation: Presentation;
  },
) {
  // Rejects a version somebody else has replaced.
  const saved = await team.updateDefinition(input);
  await designs.write(saved.id, input.presentation);
  return saved;
}

export async function publishForm(
  team: FormsTenantClient,
  designs: Designs,
  input: PublishDefinitionInput,
  presentation: Presentation,
) {
  // A retry carries the same publicationId and gives the same publication.
  const published = await team.publishDefinition(input);
  await designs.write(published.ref.revisionId, presentation);
  await designs.write(published.ref.id, presentation);
  const form = await team.getEditableForm(published.ref.id);
  return { editable: form!.ref, published: published.ref };
}
