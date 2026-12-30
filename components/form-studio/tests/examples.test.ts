import { expect, it } from 'vite-plus/test';

import { formExamples } from '../../../previews/form-studio/examples';
import { createAuthoringDraft, instantiate } from '../src/model';
import { documentPage } from '../src/studio-document';

it.each(formExamples)(
  '$name opens as a valid draft with every block in place',
  ({ initial, presentation }) => {
    createAuthoringDraft(instantiate(initial));

    for (const step of initial.steps) {
      const page = documentPage(step, presentation);

      const field = (id: string) =>
        page.all.find((b) => b.id === id || b.field === id);

      for (const f of step.fields) expect(field(f.id)).toBeDefined();
      const layout = presentation.layouts?.[step.id];
      if (!layout) continue;
      const saved = JSON.stringify(layout);

      for (const b of page.all)
        if (!b.id.startsWith('column:'))
          expect(saved).toContain('"' + b.id + '"');
    }
  },
);
