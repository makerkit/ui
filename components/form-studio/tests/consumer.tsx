'use client';
import { useState } from 'react';

import {
  createAuthoringDraft,
  FormBuilder,
  instantiate,
  lead,
  type AuthoringRemote,
  type BuilderProps,
  type Presentation,
} from '../src';

export function StudioConsumer({
  scope,
  save,
  publish,
}: Pick<BuilderProps, 'scope' | 'save' | 'publish'>) {
  const [draft] = useState(() => createAuthoringDraft(instantiate(lead)));

  return (
    <FormBuilder
      draft={draft}
      scope={scope}
      {...(save && { save })}
      {...(publish && { publish })}
    />
  );
}

type StoredForm = AuthoringRemote & { presentation: Presentation };

type Actions = {
  load(): Promise<StoredForm>;
  save(
    input: Pick<StoredForm, 'definition' | 'presentation'> & {
      form: StoredForm['editable'];
    },
  ): Promise<StoredForm['editable']>;
  publish: NonNullable<BuilderProps['publish']>;
};

/** The complete example in the README. Keep the two the same. */
export function FormEditor({
  access,
  form,
  actions,
}: {
  access: string;
  form: StoredForm;
  actions: Actions;
}) {
  const [draft] = useState(() => createAuthoringDraft(form));

  return (
    <FormBuilder
      scope={access + ':' + form.editable.id}
      draft={draft}
      presentation={form.presentation}
      autosaveMs={1500}
      load={() => actions.load()}
      save={(candidate, presentation) =>
        actions.save({
          form: candidate.form,
          definition: candidate.definition,
          presentation,
        })
      }
      saveOutcomes={async (candidate, definition) => {
        const { presentation } = await actions.load();
        await actions.save({ form: candidate.form, definition, presentation });
        return actions.load();
      }}
      publish={actions.publish}
    />
  );
}
